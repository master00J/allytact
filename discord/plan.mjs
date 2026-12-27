import { shipment } from '../public/calc.js';
import { TOPICS,LAYOUT } from '../public/discord-options.js';
import { message,signature,stamp,clean,gameButton,button } from './cards.mjs';
import { callouts,callCard,callKey } from './callout.mjs';
import { sitterNews } from './sitter.mjs';
import { orderNews } from './orders.mjs';
import { waveNews } from './strikes.mjs';
import { claimNews } from './settle.mjs';
import { alarmCard,warNews } from './warroom.mjs';
import { ATTACK,CLAIM,DO,SITTER } from './window.mjs';

// Het onderwerp van een bewijs: hulpvragen van partners volgen het verdedigingskanaal.
export const topicOf=key=>key.startsWith('day:')?'report':key.startsWith('coal:')?'defense':key.split(':')[/^(remind|start):/.test(key)?1:0];
// Het kanaal van een onderwerp, of van een ander kanaal dat de bot aanmaakte.
export const channelOf=(c,topic)=>c.routes?.[topic]?.channel || c.rooms?.[topic];
// Meldingen in een openbaar kanaal mogen alleen als de leider dat bevestigde. De uitleg voor nieuwe leden is geen melding.
export const mayPost=(c,key,room)=>!!room && (!room.public || topicOf(key)==='start' || !!c.routes[topicOf(key)]?.publicOK);
// Een kaart in een kanaal dat niet meer bij dit onderwerp hoort. Een dagbericht blijft staan.
export const strayed=(c,key,receipt)=>{
  const topic=topicOf(key);
  return !key.startsWith('day:') && (topic==='start' || Object.hasOwn(TOPICS,topic)) && channelOf(c,topic)!==receipt.channel;
};
// Rollen die een lid zelf kiest om vermeld te worden (zie chooseRank in bot.mjs).
export const RANK='ah:rol:',CHOICE=['defense','offense'];

export const shareable=(topic,d)=>!!d && topic!=='report' && Object.hasOwn(TOPICS,topic)
  && (topic!=='tasks' || d.assignee==='iedereen') && (topic!=='goals' || d.metric==='donation')
  && (topic!=='ops' || !d.secret)
  && (topic!=='members' || !d.approved && !d.managed && !d.admitted && !d.left);

// Vaste kaarten: de uitleg in Start hier en de knop om een aanval te melden bij Verdediging.
function fixedCards(v,c) {
  const L=v.L,at=topic=>{const id=channelOf(c,topic);return c.reach?.has(id)?id:'';},cards=[];
  const warn=button(L('start.warn'),DO.warn),attack=button(L('at.btn'),ATTACK,4),sitter=button(L('si.btn'),SITTER),spot=button(L('cl.btn'),CLAIM);
  const picks=CHOICE.filter(k=>c.ranks?.[k]),pick=k=>button(L('dc.rank.'+k),RANK+k);
  if (at('start')) {
    const list=Object.entries(LAYOUT).filter(([g])=>g!=='lead').map(([,keys])=>keys.filter(k=>k!=='start' && at(k)).map(k=>'<#'+at(k)+'> · '+L('dc.topic.'+k+'.p')).join('\n')).filter(Boolean);
    cards.push({topic:'start',channel:at('start'),payload:message(L('start.title',{name:clean(v.s.name || L('alliance'),50)}),
      [L('start.p',{link:L('start.link'),warn:L('start.warn'),attack:L('at.btn')}),...(picks.length?[L('start.ranks',{list:picks.map(k=>'**'+L('dc.rank.'+k)+'**').join(' · ')})]:[]),...(list.length?['**'+L('start.where')+'**\n'+list.join('\n\n')]:[])].join('\n\n'),
      [button(L('start.link'),DO.link,3),{...warn,style:1},attack,sitter,spot,button(L('start.help'),DO.help),...picks.map(pick)])});
  }
  if (at('sitters')) cards.push({topic:'sitters',channel:at('sitters'),
    payload:message(L('si.askT'),L('si.askP',{btn:L('si.btn'),warn:L('start.warn')})+'\n\n'+L('si.rule'),[{...sitter,style:1},warn],0x725ec0)});
  if (at('claims')) cards.push({topic:'claims',channel:at('claims'),
    payload:message(L('dc.topic.claims'),L('cl.askP',{btn:L('cl.btn')})+'\n\n'+L('cl.rule'),[{...spot,style:1}],0x4863bd)});
  if (at('defense')) cards.push({topic:'defense',channel:at('defense'),
    payload:message(L('start.defTitle'),L('start.defP',{attack:L('at.btn'),warn:L('start.warn')})+(picks.includes('defense')?'\n\n'+L('start.defRank',{role:L('dc.rank.defense')}):''),
      [attack,warn,...picks.filter(k=>k==='defense').map(pick)],0xc95145)});
  return cards;
}

// Herbereken de gewenste berichten uit de lokale staat. Een kaart krijgt een
// vaste sleutel en wordt bij gewijzigde aantallen op Discord bijgewerkt.
export function* deliveries(base,c) {
  const {routes={},receipts={},links={}}=c;
  // Kanalen in de taal van de alliantie, privéberichten in de Discord-taal van het lid.
  const v=base.as(c.lang || base.lang);
  const now=v.now;
  const before=Number(c.minutes || 10)*60000;
  const soon=t=>t>now && t<=now+before;
  const sendOnce=(key,target,payload,expires)=>({key,...target,payload,expires});
  for (const {topic,channel,payload} of fixedCards(v,c)) {
    const key='start:'+topic,old=receipts[key],hash=signature(payload),id=old?.channel===channel && old.messageId || undefined;
    if (!id || old.hash!==hash) yield {key,channel,payload,hash,id,expires:null};
  }
  for (const [topic,route] of Object.entries(routes)) {
    const channel=route.channel;
    if (topic==='report') {
      const hour=c.digest || '08:00';
      const key='day:'+v.day;
      const at=Date.parse(v.day+'T'+hour+':00Z')-(v.s.tzOffset || 0)*60000;
      if (!receipts[key] && now>=at && at>=route.since) yield sendOnce(key,{channel},v.report(),at+3*86400000);
      continue;
    }
    const ids=new Map(v.list(topic).map(d=>[d.id,d]));
    const prefix=topic+':';
    for (const [key,r] of Object.entries(receipts)) {
      if (key.startsWith(prefix) && r.channel===channel && !ids.has(key.slice(prefix.length))) ids.set(key.slice(prefix.length),null);
    }
    for (const [id,d] of ids) {
      const key=topic+':'+id, old=receipts[key];
      const shared=old?.channel===channel && old?.messageId;
      const ok=shareable(topic,d);
      const active=ok && v.current(topic,d);
      // Bij een nieuw verbonden kanaal blijven eerdere gegevens privé.
      const created=topic==='tasks' && d?.repeat && d.round>1?d.upd:d?.at;
      if (!shared && (!active || !(created>=route.since))) continue;
      // De kaart van een aanmelding vertelt ook dat iemand is toegelaten.
      const payload=v.card(topic,ok || topic==='members'?d:null);
      const hash=signature(payload);
      if (!shared || old.hash!==hash) {
        if (!shared && topic==='defense' && c.pingRole) {
          payload.content='<@&'+c.pingRole+'>';
          payload.allowed_mentions={parse:[],roles:[c.pingRole]};
        }
        yield {key,channel,payload,hash,id:shared || undefined,expires:ok?null:now+7*86400000};
      }
      if (!active || !c.reminders) continue;
      const time=topic==='events'?d.start:topic==='defense'?d.arrival:topic==='ops'?d.landing:topic==='polls'||topic==='resreq'?d.deadline:0;
      const alarm='remind:'+key+':'+time;
      if (soon(time) && created+60000<now && !receipts[alarm] && shared) {
        yield sendOnce(alarm,{channel},message(v.L('remind',{title:payload.embeds[0].title}),stamp(time)),time+86400000);
      }
    }
  }
  // Hulpvragen van coalitiepartners (alleen online). Ze verschijnen in het verdedigingskanaal
  // en worden bijgewerkt als er hulp bijkomt; na de aankomst of bij intrekken sluit de kaart.
  const defense=routes.defense;
  if (defense?.channel && c.partners) {
    const calls=new Map(c.partners.map(p=>[p.id,p]));
    for (const [key,r] of Object.entries(receipts)) {
      if (key.startsWith('coal:') && r.channel===defense.channel && !calls.has(key.slice(5))) calls.set(key.slice(5),null);
    }
    for (const [id,p] of calls) {
      const key='coal:'+id,old=receipts[key];
      const shared=old?.channel===defense.channel && old?.messageId;
      const live=!!p && p.alert.status!=='gesloten' && p.alert.arrival>now;
      if (!shared && (!live || !(p.alert.at>=defense.since))) continue;
      const payload=v.partnerCard(p,live);
      const hash=signature(payload);
      if (!shared || old.hash!==hash) yield {key,channel:defense.channel,payload,hash,id:shared || undefined,expires:live?null:now+7*86400000};
    }
  }
  // Een noodoproep komt ook in het kanaal van de leiding, als de bot dat maakte. De kaart volgt wie hem oppakt.
  const leaders=channelOf(c,'leaders');
  if (leaders && c.reach?.has(leaders)) for (const a of v.list('alarms')) {
    const key='alarm:'+a.id,old=receipts[key],shared=old?.channel===leaders && old.messageId;
    if (!shared && (a.status==='gesloten' || a.at<now-3600000)) continue;
    const payload=alarmCard(v,a),hash=signature(payload);
    if (!shared || old.hash!==hash) yield {key,channel:leaders,payload,hash,id:shared || undefined,expires:a.at+7*86400000};
  }
  // Wie de alliantie verliet, hoort de leiding één keer: bij de aanmeldingen, of anders in het kanaal van de leiding.
  const desk=routes.members?.channel || leaders;
  if (desk && c.reach?.has(desk)) {
    const gone=new Map();
    for (const m of v.list('members')) if (m.left?.at>now-2*86400000) gone.set(m.left.at,[...(gone.get(m.left.at) || []),m]);
    for (const [at,list] of gone) {
      const key='left:'+at,first=list[0],name=m=>clean(m.name,40),tag=m=>clean(m.left.tag,20),off=list.filter(m=>Object.values(c.kicks || {}).some(k=>k.memberId===m.id));
      if (!receipts[key]) yield sendOnce(key,{channel:desk},message(list.length>1?v.L('left.many',{n:list.length}):v.L('left.title',{name:name(first)}),[
        ...(list.length>1?[list.slice(0,30).map(m=>'**'+name(m)+'** → '+(tag(m) || v.L('left.alone'))).join('\n')]:[v.L(tag(first)?'left.to':'left.none',{tag:tag(first)})]),
        v.L(list.some(m=>m.approved)?'left.open':'left.shut'),
        ...(off.length?[v.L(c.canKick?'left.kick':'left.right',{names:off.slice(0,30).map(name).join(', ')})]:[])
      ].join('\n\n'),[],0x747b83),at+3*86400000);
    }
  }
  const calls=callouts(v,c);
  for (const [uid,link] of Object.entries(links)) {
    const self=v.get('members',link.memberId);
    if (!link.dm || !self?.approved) continue;
    const dest={uid,memberId:link.memberId},base='dm:'+uid+':';
    const me=v.as(link.speaks || v.lang),L=me.L;
    // Een opdracht of oproep gaat voor: daar telt elke minuut.
    for (const [key,payload,expires] of [...warNews(me,link.memberId,link.dm,links),...orderNews(me,link.memberId,link.dm),...waveNews(me,link.memberId,link.dm)]) if (!receipts[base+key]) yield sendOnce(base+key,dest,payload,expires);
    for (const {d,hit} of calls.get(uid) || []) yield sendOnce(callKey(uid,d.id),dest,callCard(me,d,hit),d.arrival+7200000);
    if (self.role==='leider') for (const m of v.open('members')) {
      const key=base+'join:'+m.id;
      if (m.at>=link.dm && m.at>now-7*86400000 && !receipts[key]) yield sendOnce(key,dest,me.card('members',m),m.at+8*86400000);
    }
    for (const t of v.tasks(link.memberId)) {
      const key=base+'task:'+t.id+':'+(t.round || 1);
      const created=t.upd || t.at;
      if (t.assignee===link.memberId && created>=link.dm && created>now-86400000 && !receipts[key]) {
        yield sendOnce(key,dest,me.card('tasks',t,true),now+2*86400000);
      }
    }
    for (const p of me.departures(link.memberId)) {
      const key=base+p.key+':'+p.id+':'+p.time;
      if (soon(p.time) && !receipts[key]) yield sendOnce(key,dest,message(L('depSoon'),p.title+'\n'+stamp(p.time)+'\n'+L('checkSend'),gameButton(p.link,me.lang)),p.time+86400000);
    }
    for (const [key,payload,expires] of [...sitterNews(me,link.memberId,link.dm),...claimNews(me,link.memberId,link.dm)]) if (!receipts[base+key]) yield sendOnce(base+key,dest,payload,expires);
    for (const p of v.list('respledge').filter(p=>!p.received)) {
      const r=v.get('resreq',p.reqId),sender=p.memberId || p.by;
      if (!v.current('resreq',r) || ![sender,r.memberId || r.by].includes(link.memberId)) continue;
      const trip=shipment(r,p,v.get('members',sender)?.tribe,v.s.worldSpeed);
      const time=p.sent?trip?.eta:sender===link.memberId && trip?.latest;
      const key=base+'trade:'+p.id+':'+time;
      if (time && soon(time) && !receipts[key]) yield sendOnce(key,dest,message(L(p.sent?'resExpected':'sendMerchants'),me.name(sender)+' → '+me.name(r.memberId || r.by)+' · '+stamp(time)),time+86400000);
    }
    for (const e of v.open('events')) {
      const key=base+'event:'+e.id+':'+e.start;
      if (soon(e.start) && !receipts[key] && v.list('responses').some(r=>r.by===link.memberId && r.topic==='events' && r.targetId===e.id && r.round===(e.round || 1) && r.choice==='yes')) {
        yield sendOnce(key,dest,message(L('soonEvent',{title:clean(e.title)}),stamp(e.start)),e.start+86400000);
      }
    }
  }
}
