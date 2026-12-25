import { shipment } from '../public/calc.js';
import { TOPICS } from '../public/discord-options.js';
import { message,signature,stamp,clean,gameButton } from './cards.mjs';

// Het onderwerp van een bewijs: hulpvragen van partners volgen het verdedigingskanaal.
export const topicOf=key=>key.startsWith('day:')?'report':key.startsWith('coal:')?'defense':key.split(':')[key.startsWith('remind:')?1:0];

export const shareable=(topic,d)=>!!d && topic!=='report' && Object.hasOwn(TOPICS,topic)
  && (topic!=='tasks' || d.assignee==='iedereen') && (topic!=='goals' || d.metric==='donation');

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
      const payload=v.card(topic,ok?d:null);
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
  for (const [uid,link] of Object.entries(links)) {
    if (!link.dm || !v.get('members',link.memberId)?.approved) continue;
    const dest={uid,memberId:link.memberId},base='dm:'+uid+':';
    const me=v.as(link.speaks || v.lang),L=me.L;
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
