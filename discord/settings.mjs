// Instellingen die de leider in het dashboard beheert. Lokaal en online gelden dezelfde controles.
import { requireThat,validId } from '../domain.mjs';
import { TOPICS,LAYOUT,ROOMS,VOICE,RANKS,RIGHTS,groupOf,channelName,permissionsFor } from '../public/discord-options.js';
import { message,signature,clean } from './cards.mjs';
import { shareable } from './plan.mjs';
import { BOT_LANGS,say } from './text.mjs';

const find=(list,id)=>id && list?.find(x=>x.id===id);
// Een kaart in een ander kanaal wordt opnieuw geplaatst, niet in het oude kanaal bijgewerkt.
function forgetCards(c,topic) {
  for (const key of Object.keys(c.receipts || {})) if (key.startsWith(topic+':') || key.startsWith('remind:'+topic+':') || key==='start:'+topic) delete c.receipts[key];
}

// De naam en omschrijving die de bot een kanaal geeft, in de gekozen taal. Een spraakkanaal mag hoofdletters en spaties
// hebben en kent geen omschrijving.
const roomText=(lang,k)=>VOICE.includes(k)?{name:say(lang,'dc.topic.'+k)}:{name:channelName(say(lang,'dc.topic.'+k)),about:say(lang,'dc.topic.'+k+'.p')};
const groupText=(lang,g)=>({name:say(lang,'dc.group.'+g)});
const everyLang=(text,k)=>BOT_LANGS.map(l=>text(l,k));
// Een voorbeeld van de kanaalnamen in een taal, voor wie nog moet kiezen.
export const roomExample=lang=>['announcements','defense'].map(k=>'#'+roomText(lang,k).name).join(' · ');
export function saveLang(c,lang) {
  requireThat(BOT_LANGS.includes(lang),'Kies een taal voor de bot.');
  c.lang=lang;
}
// Na een andere taal krijgen kanalen met hun automatische naam de naam in de nieuwe taal. De bot
// herkent die aan de namen in alle talen; een kanaal met een eigen naam blijft zoals het is. Ook categorieën doen mee.
export const renamePlan=c=>[
  ...[...Object.entries(c.routes).map(([k,r])=>[k,r.channel]),...Object.entries(c.rooms || {})].map(([k,id])=>({id,...roomText(c.lang || 'nl',k),known:everyLang(roomText,k)})),
  ...Object.entries(c.groups || {}).map(([g,id])=>({id,...groupText(c.lang || 'nl',g),known:everyLang(groupText,g)}))
];
// Hetzelfde voor de rollen die de bot zelf aanmaakte.
export const rankNames=c=>Object.entries(c.ranks || {}).map(([k,{id}])=>({id,name:say(c.lang || 'nl','dc.rank.'+k),known:BOT_LANGS.map(l=>say(l,'dc.rank.'+k))}));
// De kanalen die geen onderwerp zijn, zoals de chat en spraak, voor zover ze nog bestaan: soort → kanaal-ID.
export const roomsOf=(c,inv)=>Object.fromEntries(Object.entries(c.rooms || {}).filter(([,id])=>find(inv.channels,id) || find(inv.voice,id)));

// Kanalen per onderwerp, rollen, tijden en taal. inv is de lijst kanalen en rollen die de bot kan gebruiken.
export function saveRoutes(c,body,inv,now) {
  const routes={};
  const incoming=body.channelsByTopic;
  requireThat(incoming && typeof incoming==='object' && !Array.isArray(incoming),'Kies per onderwerp een kanaal.');
  for (const [k,id] of Object.entries(incoming)) {
    if (!id) continue;
    const ch=find(inv.channels,id);
    requireThat(Object.hasOwn(TOPICS,k) && ch,'Een gekozen kanaal is niet beschikbaar.');
    requireThat(!ch.public || body.publicOK===true,'Bevestig de zichtbaarheid van openbare kanalen.');
    routes[k]={channel:id,since:c.routes[k]?.channel===id?c.routes[k].since:now,publicOK:!!ch.public && body.publicOK===true};
  }
  requireThat(!body.roleId || find(inv.roles,body.roleId),'De vereiste Discord-rol bestaat niet.');
  requireThat(!body.pingRole || routes.defense && find(inv.roles,body.pingRole)?.mentionable,'Kies een vermeldbare rol en een verdedigingskanaal.');
  requireThat([1,5,10,15,30,60].includes(body.minutes) && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.digest),'Kies een geldige tijd en waarschuwingstermijn.');
  if (body.lang) saveLang(c,body.lang);
  for (const k of ['translate','nicks','tribes','callouts','handout']) if (typeof body[k]==='boolean') c[k]=body[k];
  for (const [k,old] of Object.entries(c.routes)) if (old.channel!==routes[k]?.channel) forgetCards(c,k);
  Object.assign(c,{routes,lang:c.lang || 'nl',roleId:body.roleId || '',pingRole:body.pingRole || '',minutes:body.minutes,digest:body.digest,
    reminders:!!body.reminders,chat:body.chat===true,allowRequests:body.allowRequests===true});
}

// Vroeger maakte de bot één categorie voor alles. Kanalen die daar nog staan met hun automatische naam, kan hij verplaatsen.
const OLD_GROUP='Allytact';
const strays=(c,inv)=>Object.entries(c.routes).flatMap(([k,r])=>{
  const ch=find(inv.channels,r.channel),group=groupOf(k);
  return ch?.category===OLD_GROUP && group!=='info' && everyLang(roomText,k).some(x=>x.name===ch.name)?[{id:ch.id,group}]:[];
});
export const canArrange=(c,inv)=>strays(c,inv).length>0;

// Een rol die de bot eerder aanmaakte en die nog bestaat: het ID, of anders niets.
export const rankOf=(c,inv,key)=>find(inv?.roles,c.ranks?.[key]?.id)?.id || '';
// De rollen die de bot nog moet aanmaken. Alleen de leiding en een eigen rol (own) kunnen extra rechten krijgen.
function planRanks(c,body,inv,lang) {
  const asked=Array.isArray(body.ranks)?body.ranks.slice(0,Object.keys(RANKS).length+1):[];
  const ranks=asked.map(r=>{
    const key=String(r?.key),own=key==='own';
    requireThat(own || Object.hasOwn(RANKS,key),'Kies een rol uit de lijst.');
    const name=own?clean(r.name,50).replace(/＠/g,'').trim():say(lang,'dc.rank.'+key);
    requireThat(name,'Geef de rol een naam.');
    const rights=own || key==='lead'?Object.keys(RIGHTS).filter(k=>Array.isArray(r.rights) && r.rights.includes(k)):[];
    return {key,name,rights,permissions:permissionsFor(rights),...RANKS[key]};
  }).filter((r,i,all)=>!rankOf(c,inv,r.key) && all.findIndex(x=>x.key===r.key)===i);
  requireThat(!ranks.length || inv?.canRoles,'De bot mist het recht Rollen beheren. Open de uitnodiging opnieuw en sta het toe.');
  requireThat(ranks.every(r=>r.rights.every(k=>inv.rights?.includes(k))),'De bot mist zelf een recht dat je aan een rol wilt geven. Open de uitnodiging opnieuw en sta het toe.');
  return ranks;
}

// Kanalen die de bot zelf aanmaakt, in de categorieën van LAYOUT. Wat al een bereikbaar kanaal heeft, blijft zoals het is.
// De bot kan rechten alleen bij het aanmaken meegeven, dus de leider kiest vooraf wie de kanalen ziet. leadRole is de rol
// voor de kanalen van de leiding; zonder die rol zien alleen beheerders van de server ze. new:member en new:lead zijn rollen
// die de bot eerst zelf aanmaakt.
export function planRooms(c,body,inv) {
  const everyone=body.everyone===true,lang=body.lang || c.lang || 'nl';
  const keys=ROOMS.filter(k=>Array.isArray(body.topics) && body.topics.includes(k)),moves=body.arrange===true?strays(c,inv):[];
  // Alleen indelen mag ook. Is dat al gebeurd, bijvoorbeeld net voor een herstart, dan is er niets te doen.
  const settle=keys.length>0 || body.arrange===true;
  requireThat(settle || body.ranks?.length>0,'Kies minstens één kanaal.');
  requireThat(BOT_LANGS.includes(lang),'Kies een taal voor de bot.');
  const ranks=planRanks(c,body,inv,lang);
  if (!settle) return {everyone:false,roleId:'',leadRole:'',lang,ranks,rooms:[],moves:[],groups:[]};
  const pick=(id,key)=>id!=='new:'+key?id || '':rankOf(c,inv,key) || (ranks.some(r=>r.key===key)?id:'');
  const roleId=everyone?'':pick(body.roleId,'member'),leadRole=pick(body.leadRole,'lead'),exists=id=>id.startsWith('new:') || !!find(inv?.roles,id);
  requireThat(everyone || exists(roleId),'Kies wie de nieuwe kanalen mag zien.');
  requireThat(leadRole?exists(leadRole) && leadRole!==roleId:!body.leadRole,'Kies voor de leiding een andere rol dan voor de leden.');
  requireThat(inv.canCreate,'De bot mist het recht Kanalen beheren. Open de uitnodiging opnieuw en sta het toe.');
  // Krijgen leden hun rol pas na het koppelen, dan moet een nieuweling de uitleg met de koppelknop al kunnen zien.
  const gate=!everyone && (roleId==='new:member' || roleId===rankOf(c,inv,'member'));
  const known=roomsOf(c,inv);
  const rooms=keys.filter(k=>!known[k] && !find(inv.channels,c.routes[k]?.channel)).map(k=>{
    const group=groupOf(k),lead=group==='lead',voice=VOICE.includes(k),talk=!voice && k!=='start' && !Object.hasOwn(TOPICS,k);
    return {topic:k,group,lead,voice,talk,...(k==='start' && gate?{open:true}:{}),...roomText(lang,k)};
  });
  const used=Object.keys(LAYOUT).filter(g=>rooms.some(r=>r.group===g) || moves.some(m=>m.group===g));
  return {everyone,roleId,leadRole,lang,ranks,rooms,moves,
    groups:used.map(g=>({group:g,id:c.groups?.[g] || '',lead:g==='lead',talk:g==='talk',...groupText(lang,g)}))};
}
// Zet de meldingen aan voor de aangemaakte kanalen en onthoud de rest. made: soort → kanaal-ID, groups: categorie → ID,
// ranks: soort rol → rol-ID.
export function adoptRooms(c,{made,groups={},ranks={}},{everyone,roleId,leadRole,lang},now) {
  for (const [k,id] of Object.entries(ranks)) if (Object.hasOwn(RANKS,k)) (c.ranks ||= {})[k]={id};
  const real=id=>id.startsWith('new:')?ranks[id.slice(4)] || '':id;
  for (const [k,channel] of Object.entries(made)) {
    if (!Object.hasOwn(TOPICS,k)) {
      if (c.rooms?.[k]!==channel) forgetCards(c,k);
      (c.rooms ||= {})[k]=channel;
      continue;
    }
    if (c.routes[k]?.channel!==channel) forgetCards(c,k);
    c.routes[k]={channel,since:now,publicOK:everyone && groupOf(k)!=='lead'};
  }
  if (Object.keys(groups).length) c.groups={...c.groups,...groups};
  // Wie verdediger wil zijn, wordt vanaf nu vermeld bij een nieuwe oproep.
  if (ranks.defense && !c.pingRole && c.routes.defense) c.pingRole=ranks.defense;
  // De volgende keer staat in het dashboard dezelfde keuze klaar.
  if (everyone || real(roleId)) c.audience={everyone,roleId:real(roleId),leadRole:real(leadRole)};
  c.lang=lang;
}

// Een koppelaanvraag met spelernaam goedkeuren of weigeren. people: goedgekeurde leden met id.
export function review(c,body,people,now) {
  const entry=Object.entries(c.pending || {}).find(([,r])=>r.id===body.id);
  requireThat(entry && entry[1].until>now,'Deze aanvraag is gewijzigd of verlopen.',409);
  const [uid,request]=entry;
  let memberId;
  if (body.action==='approve') {
    requireThat(c.allowRequests && body.checked===true,'Controleer eerst de identiteit buiten Discord.');
    const match=people.find(m=>m.id===body.memberId && m.managed && m.role==='lid' && m.name.trim().toLowerCase()===request.player.toLowerCase());
    requireThat(match && !c.links[uid] && !Object.values(c.links).some(x=>x.memberId===match.id),'Kies het gelijknamige, ongekoppelde beheerprofiel met de rol Lid.');
    c.links[uid]={memberId:match.id,name:request.name,at:now,dm:0};
    memberId=match.id;
  }
  delete c.pending[uid];
  return {request,memberId};
}

// Een testbericht of een direct gedeeld onderwerp. Geeft het kanaal, de inhoud en de vaste sleutel.
export function outgoing(v,c,inv,body) {
  const test=body.action==='test',topic=body.topic;
  const dest=test?body.channel:c.routes[topic]?.channel;
  const ch=find(inv.channels,dest);
  requireThat(ch,'Kies eerst een beschikbaar kanaal.');
  requireThat(test || !ch.public || c.routes[topic]?.publicOK,'Dit kanaal is openbaar geworden. Controleer de kanaalkeuzes opnieuw.');
  if (test) return {dest,payload:message(v.L('hq'),v.L('test'))};
  if (topic==='report') return {dest,payload:v.report()};
  const d=validId(body.id) && v.list(topic).find(r=>r.id===body.id);
  requireThat(shareable(topic,d) && v.current(topic,d),'Dit onderwerp kan niet worden gedeeld.');
  const payload=v.card(topic,d);
  return {dest,payload,key:topic+':'+body.id,hash:signature(payload)};
}
