// Instellingen die de leider in het dashboard beheert. Lokaal en online gelden dezelfde controles.
import { requireThat,validId } from '../domain.mjs';
import { TOPICS } from '../public/discord-options.js';
import { message,signature } from './cards.mjs';
import { shareable } from './plan.mjs';
import { BOT_LANGS } from './text.mjs';

const find=(list,id)=>id && list?.find(x=>x.id===id);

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
  requireThat(!body.lang || BOT_LANGS.includes(body.lang),'Kies een taal voor de bot.');
  // Een kaart in een ander kanaal wordt opnieuw geplaatst, niet in het oude kanaal bijgewerkt.
  if (c.receipts) for (const [k,old] of Object.entries(c.routes)) {
    if (old.channel===routes[k]?.channel) continue;
    for (const key of Object.keys(c.receipts)) if (key.startsWith(k+':') || key.startsWith('remind:'+k+':')) delete c.receipts[key];
  }
  Object.assign(c,{routes,lang:body.lang || c.lang || 'nl',roleId:body.roleId || '',pingRole:body.pingRole || '',minutes:body.minutes,digest:body.digest,
    reminders:!!body.reminders,chat:body.chat===true,allowRequests:body.allowRequests===true});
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
