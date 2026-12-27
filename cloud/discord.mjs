// Discord in de online versie: wat het dashboard toont en wat de leider instelt. De bot draait als
// apart proces (bot.js) en leest deze instellingen uit dezelfde werkruimte. Wat het dashboard wil
// versturen, zoals een testbericht, komt in een wachtrij die de bot binnen enkele seconden afhandelt.
import { createHash,randomBytes } from 'node:crypto';
import { log,requireThat,validId } from '../domain.mjs';
import { TOPICS,BOT_LANGUAGES,CLOUD_PERMISSIONS,botInvite } from '../public/discord-options.js';
import { viewOf } from '../discord/cards.mjs';
import { fresh,pinCode } from '../discord/respond.mjs';
import { saveRoutes,saveLang,planRooms,roomsOf,rankOf,canArrange,review,outgoing } from '../discord/settings.mjs';
import { accountMember } from './workspace.mjs';
import { requireAccess } from './db.mjs';
import { discordStore } from './discord-store.mjs';

export const hash=v=>createHash('sha256').update(String(v)).digest('hex');
// Zo lang na het laatste teken van leven geldt de bot nog als verbonden.
const ALIVE=150000;
const DETAIL={
  koppelen:'Voeg de bot toe aan je Discord-server en koppel hem met een servercode.',
  fout:'De Allytact-bot reageert even niet. Meldingen volgen zodra hij terug is.',
  uitnodigen:'De bot zit niet meer op je Discord-server. Nodig hem opnieuw uit.',
  gepauzeerd:'Discord is gepauzeerd.',
  online:'De bot is verbonden.'
};

const KICK_DAYS=30;
// Ruim koppelingen van vertrokken leden, verlopen aanvragen en verlopen codes op. Verliet iemand de alliantie (left, zie
// markLeavers) en zette de leider dat aan, dan onthoudt kicks welk Discord-account de bot van de server verwijdert.
// Met dry=true alleen nagaan of er iets op te ruimen valt.
export function tidy(state,now,dry=false) {
  const c=state.discord;
  if (!c) return false;
  let dirty=false;
  const drop=(obj,key)=>{dirty=true;if (!dry) delete obj[key];};
  const person=id=>state.docs.members?.[id]?.data,valid=id=>!!person(id)?.approved;
  const kicks=!!state.docs.settings?.alliance?.data?.kickLeft;
  for (const [uid,l] of Object.entries(c.links || {})) if (!valid(l.memberId)) {
    if (kicks && !dry && person(l.memberId)?.left) (c.kicks ||= {})[uid]={memberId:l.memberId,name:person(l.memberId).name,at:now};
    drop(c.links,uid);
  }
  // Weer toegelaten, opnieuw gekoppeld of niet meer gewenst: dan blijft diegene op de server.
  for (const [uid,k] of Object.entries(c.kicks || {})) if (!kicks || c.links?.[uid] || valid(k.memberId) || k.at<now-KICK_DAYS*86400000) drop(c.kicks,uid);
  for (const [uid,r] of Object.entries(c.pending || {})) if (r.until<=now || c.links[uid]) drop(c.pending,uid);
  const codes=state.secret?.discordCodes || {},joins=state.secret?.discordJoin || {};
  for (const [k,r] of Object.entries(codes)) if (r.until<=now || !valid(r.memberId)) drop(codes,k);
  for (const [k,r] of Object.entries(joins)) if (r.until<=now || c.links?.[r.uid]) drop(joins,k);
  return dirty;
}

// Zet iets klaar voor de bot. names: geef de kanalen hun naam in de gekozen taal.
export function enqueue(c,item,now) {
  (c.outbox ||= []).push({...item,id:randomBytes(6).toString('hex'),at:now});
}
const making=c=>(c.outbox || []).some(i=>i.action==='channels');

// De rollen die de bot aanmaakte en die nog bestaan: soort → {id, name, extra}.
const ranksOf=(c,inv)=>Object.fromEntries(Object.keys(c.ranks || {}).filter(k=>rankOf(c,inv,k)).map(k=>[k,inv.roles.find(r=>r.id===c.ranks[k].id)]));

// Wie zijn naam of rol nog niet kreeg, en waarom. De eigenaar van de server kan geen enkele bot hernoemen.
function stuck(c,inv,st,valid) {
  const why=uid=>c.nicks!==false && inv.canNick && uid===inv.owner?'owner':st.names?.[uid];
  return Object.entries(c.links || {}).filter(([uid,l])=>valid(l.memberId) && why(uid)).map(([uid,l])=>({memberId:l.memberId,why:why(uid)}));
}

function summary(state,me,c,row,env,now) {
  const linked=!!row && row.guild_id===c.guildId;
  const live=!!row?.seen_at && now-Date.parse(row.seen_at)<ALIVE;
  const inv=row?.inventory || {},st=row?.status || {};
  const name=!linked?'koppelen':!live?'fout':inv.missing?'uitnodigen':!c.enabled?'gepauzeerd':'online';
  const valid=id=>!!state.docs.members?.[id]?.data?.approved;
  const links=Object.values(c.links || {}).filter(l=>valid(l.memberId));
  const own=links.find(l=>l.memberId===me.id);
  const base={cloud:true,offline:false,state:name,online:name==='online',enabled:linked && !!c.enabled,linked,minutes:c.minutes,chat:!!c.chat,lang:c.lang || '',
    translate:linked && !!st.translate && c.translate!==false,
    names:linked && (c.nicks!==false && !!inv.canNick || c.tribes!==false && !!inv.canRoles),
    self:own?{name:own.name,dm:!!own.dm,warning:own.warning}:null};
  if (me.role!=='leider') return base;
  return {...base,guildName:inv.guildName || '',channels:inv.channels || [],roles:inv.roles || [],detail:DETAIL[name],
    botName:st.botName || '',appId:env.DISCORD_APP_ID,invite:botInvite(env.DISCORD_APP_ID,linked?row.guild_id:'',CLOUD_PERMISSIONS),
    nicks:c.nicks!==false,tribes:c.tribes!==false,canNick:!!inv.canNick,canRoles:!!inv.canRoles,stuck:stuck(c,inv,st,valid),
    kickLeft:!!state.docs.settings?.alliance?.data?.kickLeft,canKick:!!inv.canKick,
    kicks:Object.entries(c.kicks || {}).map(([uid,k])=>({name:k.name,why:uid===inv.owner?'owner':inv.canKick?st.names?.[uid] || '':'right'})),
    canCreate:!!inv.canCreate,making:making(c),canTranslate:!!st.translate,
    guildId:linked?row.guild_id:'',roleId:c.roleId,pingRole:c.pingRole,digest:c.digest,reminders:!!c.reminders,
    channelsByTopic:Object.fromEntries(Object.entries(c.routes || {}).map(([k,r])=>[k,r.channel])),
    rooms:roomsOf(c,inv),arrange:!!c.routes && canArrange(c,inv),audience:c.audience || null,callouts:c.callouts!==false,
    ranks:ranksOf(c,inv),rights:inv.rights || [],handout:c.handout!==false,
    lastSent:st.lastSent || 0,allowRequests:!!c.allowRequests,
    pending:Object.entries(c.pending || {}).filter(([,r])=>r.until>now).map(([userId,r])=>({...r,userId})),
    links:links.map(l=>({memberId:l.memberId,name:l.name,dm:!!l.dm,warning:l.warning})),
    queued:(c.outbox || []).length,unsent:st.unsent || 0,error:st.error || ''};
}

export async function discordApi(db,team,userId,body,env,{store=discordStore(db),now=Date.now()}={}) {
  requireAccess(team);
  requireThat(env.DISCORD_APP_ID,'De Allytact-bot is nog niet beschikbaar.',503);
  const state=team.state;
  const me=accountMember(state,userId);
  requireThat(!me.dualId,'Je mag alleen je eigen account beheren.',403);
  requireThat(me.approved,'Alleen voor goedgekeurde leden.',403);
  const c=state.discord || (({receipts,...settings})=>settings)(fresh());
  let row=await store.guild(team.id);
  const linked=()=>!!row && row.guild_id===c.guildId;
  const show=()=>summary(state,me,c,row,env,now);
  if (!body) return show();
  const save=async(what,label)=>{
    state.discord=c;
    if (what) { log(state,me.name,'settings',what,label);state.rev++; }
    await store.save(team);
    team.revision++;
  };
  const queue=item=>{
    requireThat((c.outbox?.length || 0)<20,'Er staan al veel berichten klaar. Probeer het zo opnieuw.',429);
    enqueue(c,item,now);
  };
  // Een lid klikte in Discord op Koppelen. Eerst toont het dashboard om welk Discord-account het gaat; pas na een
  // bevestiging hoort dat account bij dit profiel. Een doorgestuurde link koppelt dus nooit ongemerkt iemand anders.
  if (body.action==='join') {
    const joins=state.secret?.discordJoin || {},key=hash(body.token),r=Object.hasOwn(joins,key)?joins[key]:null;
    requireThat(linked() && c.enabled && r?.until>now && !c.links[r.uid],'Deze koppellink is ongeldig of verlopen. Klik in Discord opnieuw op de knop.');
    requireThat(!Object.values(c.links).some(l=>l.memberId===me.id),'Je profiel hoort al bij een Discord-account. Ontkoppel dat eerst op de pagina Discord.',409);
    if (body.confirm!==true) return {join:{name:r.name,guild:row.inventory?.guildName || '',player:me.name}};
    delete joins[key];
    if (c.pending) delete c.pending[r.uid];
    for (const [k,x] of Object.entries(state.secret.discordCodes || {})) if (x.memberId===me.id) delete state.secret.discordCodes[k];
    c.links[r.uid]={memberId:me.id,name:r.name,at:now,dm:0};
    await save('Discord gekoppeld',me.name);
    return show();
  }
  const target=String(body.memberId || me.id);
  if (['code','unlink','dm'].includes(body.action)) {
    requireThat(me.id===target || me.role==='leider' && body.action!=='dm','Je mag alleen je eigen account beheren.',403);
    const m=validId(target) && state.docs.members?.[target]?.data;
    requireThat(m?.approved,'Kies een goedgekeurd lid.');
    const link=Object.entries(c.links).find(([,l])=>l.memberId===target);
    if (body.action==='code') {
      requireThat(linked() && c.enabled,'Koppel eerst je Discord-server.');
      requireThat(!link,'Dit lid is al gekoppeld.');
      // De database bewaart alleen een vingerafdruk van de code.
      const codes=state.secret.discordCodes ||= {};
      for (const [k,r] of Object.entries(codes)) if (r.memberId===target || r.until<now) delete codes[k];
      const pin=pinCode();
      codes[hash(pin)]={memberId:target,until:now+900000};
      await save('Discord-code aangemaakt',m.name);
      return {code:pin,minutes:15};
    }
    requireThat(link,'Dit lid heeft nog geen Discord-koppeling.');
    if (body.action==='unlink') {
      delete c.links[link[0]];
      await save('Discord ontkoppeld',m.name);
    } else {
      link[1].dm=body.enabled===true?now:0;
      delete link[1].warning;
      await save('Discord-privéberichten '+(link[1].dm?'aan':'uit'),m.name);
    }
    return show();
  }
  requireThat(me.role==='leider','Dit kan alleen de leider beheren.',403);
  if (body.action==='server') {
    requireThat(!row,'Deze alliantie heeft al een Discord-server. Wis eerst die koppeling.',409);
    const key=randomBytes(12).toString('hex').toUpperCase();
    state.secret.discordServer={hash:hash(key),until:now+1800000};
    await save('Discord-servercode aangemaakt');
    return {code:team.id+'.'+key,minutes:30};
  }
  if (body.action==='forget') {
    if (row) await store.unlink(row.guild_id);
    row=null;
    const {receipts,...settings}=fresh();
    Object.keys(c).forEach(k=>delete c[k]);
    Object.assign(c,settings);
    delete state.secret.discordCodes;
    delete state.secret.discordServer;
    delete state.secret.discordJoin;
    await save('Discord-koppeling gewist');
    return show();
  }
  requireThat(linked(),'Koppel eerst je Discord-server.');
  if (body.action==='pause' || body.action==='resume') {
    const on=body.action==='resume';
    // Na een pauze komen alleen nieuwe gegevens in de kanalen.
    if (on && !c.enabled) for (const r of Object.values(c.routes)) r.since=now;
    c.enabled=on;
    await save(on?'Discord aangezet':'Discord gepauzeerd');
    return show();
  }
  const inv=row.inventory || {};
  if (['approve','reject'].includes(body.action)) {
    const people=Object.entries(state.docs.members || {}).filter(([,d])=>d.data?.approved).map(([id,d])=>({...d.data,id}));
    const {request,memberId}=review(c,body,people,now);
    const codes=state.secret.discordCodes || {};
    if (memberId) for (const [k,r] of Object.entries(codes)) if (r.memberId===memberId) delete codes[k];
    await save(body.action==='approve'?'Discord-koppeling goedgekeurd':'Discord-aanvraag geweigerd',request.player);
    return show();
  }
  const lang=c.lang || 'nl';
  if (body.action==='lang') {
    saveLang(c,body.lang);
    queue({action:'names'});
    await save('Taal van de Discord-bot gewijzigd',BOT_LANGUAGES[c.lang]);
    return show();
  }
  if (body.action==='routes') {
    saveRoutes(c,body,inv,now);
    queue({action:'retry'});
    if (c.lang!==lang) queue({action:'names'});
    await save('Discord-kanalen bijgewerkt');
    return show();
  }
  if (body.action==='channels') {
    requireThat(c.enabled,'Discord is gepauzeerd.');
    requireThat(!making(c),'Er loopt nog een Discord-actie. Probeer zo opnieuw.',409);
    // Controleer nu; de bot controleert opnieuw vlak voor het aanmaken.
    const {everyone,roleId,leadRole,lang,rooms,moves,ranks}=planRooms(c,body,inv);
    requireThat(rooms.length || moves.length || ranks.length,'Alle gekozen kanalen bestaan al.',409);
    queue({action:'channels',topics:rooms.map(r=>r.topic),everyone,roleId,leadRole,lang,arrange:moves.length>0,
      ...(ranks.length?{ranks:ranks.map(({key,name,rights})=>({key,name,rights}))}:{}),by:me.name});
    await save();
    return show();
  }
  if (body.action==='retry') {
    queue({action:'retry'});
    await save();
    return show();
  }
  if (body.action==='test' || body.action==='share') {
    const test=body.action==='test';
    // Controleer nu; de bot controleert opnieuw vlak voor het versturen.
    outgoing(viewOf(state,null,now,team.world,c.lang || 'nl'),c,inv,body);
    queue(test?{action:'test',channel:body.channel}:{action:'share',topic:body.topic,id:body.id});
    await save(test?'Discord-test verstuurd':'gedeeld via Discord',test?'Testbericht':TOPICS[body.topic][0]);
    return show();
  }
  requireThat(false,'Onbekende Discord-actie.');
}
