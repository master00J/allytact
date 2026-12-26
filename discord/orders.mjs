// Persoonlijke opdrachten uit de verdedigingsverdeler. Ze gaan alleen als privébericht naar wie ze moet uitvoeren,
// nooit naar een kanaal. Een opdracht telt pas als hulp nadat het lid ja zegt.
import { fmtXY,plannedUnits } from '../public/calc.js';
import { button,clean,gameButton,message,stamp } from './cards.mjs';
import { say } from './text.mjs';
import { requireThat } from '../domain.mjs';

const HOUR=3600000,GREEN=0x277f78,RED=0xc95145;
const place=(name,p)=>(clean(name,40)+' '+fmtXY(p)).trim();
const troops=(v,o)=>{
  const tribe=v.tribe(v.get('members',o.memberId) || {}),counts=plannedUnits(o) || [];
  return counts.flatMap((n,i)=>n && tribe?[v.N(n)+' '+say(v.lang,'unit.'+tribe+'.'+i)]:[]).join(' · ') || v.N(o.units)+' '+v.L('f.troops');
};
const lastCall=(v,o)=>v.get('defense',o.callId).arrival-(o.eta-o.sendAt);
const live=(v,o)=>o.status==='open' && v.current('defense',v.get('defense',o.callId)) && lastCall(v,o)>=v.now;
export const openOrders=(v,id)=>v.list('orders').filter(o=>o.to===id && live(v,o)).sort((a,b)=>a.sendAt-b.sendAt);

export function orderCard(v,o) {
  const L=v.L,d=v.get('defense',o.callId),press=(k,answer,style)=>button(L(k),'ah:orders:'+o.id+':0:'+answer,style);
  return message(L('or.title',{name:v.name(d.memberId || d.by)}),[
    L('or.send',{troops:troops(v,o)}),L('or.way',{from:place(o.fromName,{x:o.fx,y:o.fy}),to:place(d.vName,d)}),
    L('call.leave',{when:stamp(o.sendAt)}),L('or.lands',{when:stamp(d.arrival)}),...v.foe(d),
    ...(o.memberId!==o.to?['',L('or.sit',{name:v.name(o.memberId)})]:[]),...(o.note?['','> '+clean(o.note,300)]:[]),
    '',L('or.by',{name:v.name(o.by)}),L('call.stop',{cmd:v.run('meldingen')})
  ].join('\n'),[press('or.yes','yes',3),press('or.no','no',2)],RED);
}
export function pressOrder(v,me,id,answer,write) {
  const L=v.L,o=v.get('orders',id);
  requireThat(o && o.to===me.id,'Alleen wie de opdracht kreeg, kan antwoorden.',403);
  requireThat(o.status==='open','Deze opdracht is al beantwoord.',409);
  requireThat(['yes','no'].includes(answer),'Onbekende actie.');
  write([{op:'merge',col:'orders',id,data:{status:answer==='yes'?'accepted':'declined'}}]);
  if (answer==='no') return message(L('hq'),L('or.noP'),[],GREEN);
  const {resp}=v.get('orders',id),p=v.departures(me.id).find(r=>r.id===resp),mark=L('markSent');
  return message(L('or.yesT'),[L('call.leave',{when:stamp(p.time)}),'',L('or.yesP',{btn:mark})].join('\n'),
    [...gameButton(p.link,v.lang),button(mark,'ah:defense_resp:'+resp+':'+p.rev+':sent',3)],GREEN);
}
// Privéberichten: [sleutel, bericht, houdbaar tot]. De opdracht zelf voor het lid, en voor de leider wie niet kan of niet antwoordde.
export function* orderNews(v,id,since) {
  const L=v.L;
  for (const o of v.list('orders')) {
    const d=v.get('defense',o.callId);
    if (!d || !v.current('defense',d)) continue;
    if (o.to===id && o.at>=since && live(v,o)) yield ['order:'+o.id,orderCard(v,o),d.arrival+2*HOUR];
    if (o.by!==id || o.to===id || !(o.at>=since)) continue;
    const silent=o.status==='open' && !live(v,o);
    if (silent || o.status==='declined') yield ['orderno:'+o.id,message(L(silent?'or.silent':'or.refused',{name:v.name(o.to)}),
      [troops(v,o)+' → '+place(d.vName,d),L('or.lands',{when:stamp(d.arrival)}),...(o.reason?['> '+clean(o.reason,200)]:[]),'',L('or.again')].join('\n'),[],RED),d.arrival+2*HOUR];
  }
}
