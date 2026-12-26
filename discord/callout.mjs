// Gerichte oproepen: wie nog op tijd verdediging kan sturen, krijgt een privébericht met de uiterste vertrektijd.
// Alleen leden die privéberichten aanzetten. Discord beperkt hoeveel een bot stuurt, dus hoogstens PEOPLE per oproep.
import { UNIT_CLASS,dist,fmtXY,helpOptions,travelSec,units } from '../public/calc.js';
import { button,clean,gameButton,message,stamp } from './cards.mjs';
import { FORM } from './window.mjs';
import { say } from './text.mjs';

const PEOPLE=12,HOURLY=5,HOUR=3600000;
// Zoveel tijd heeft een lid minstens om te reageren, en zoveel eerder dan de aanval landt de hulp.
const REACT=180000,MARGIN=30000;
export const callKey=(uid,id)=>'dm:'+uid+':call:'+id;

// Zonder recente troepenopgave: het dichtstbijzijnde dorp, gerekend met de traagste verdediger van het volk.
function guess(v,d,m,ok) {
  const near=v.villages(m).map(p=>({...p,far:dist(p,d)})).filter(p=>p.far>0).sort((a,b)=>a.far-b.far)[0];
  if (!near) return null;
  const tribe=v.tribe(m),slowest=kind=>units(tribe).map(([,speed],i)=>({speed,unit:i})).filter(u=>UNIT_CLASS[tribe]?.[u.unit]===kind).sort((a,b)=>a.speed-b.speed)[0];
  for (const u of tribe?[slowest('inf'),slowest('cav')]:[{speed:6}]) {
    const latest=u?d.arrival-travelSec(near.far,u.speed,m.ts || 0,v.s.worldSpeed || 1)*1000-MARGIN:0;
    if (ok(latest)) return {from:near,far:near.far,tribe,unit:u.unit,latest};
  }
  return null;
}
// c: de Discord-instellingen met receipts, de bewijzen van wat al verstuurd is. busy: hoeveel oproepen een lid dit uur al krijgt.
export function callees(v,c,d,busy=new Map()) {
  if (c.callouts===false || !v.current('defense',d) || d.need==='graan' || !(d.at>v.now-24*HOUR)) return [];
  const gap=v.missing(d),receipts=c.receipts || {},told=Object.keys(receipts).filter(k=>k.startsWith('dm:') && k.endsWith(':call:'+d.id)).length;
  if ((gap.def ?? gap.defenders)===0 || told>=PEOPLE) return [];
  const ok=latest=>latest>=v.now+REACT,owner=d.memberId || d.by;
  const recent=v.list('troops').filter(r=>v.now-(r.upd || r.at)<=48*HOUR),replies=v.list('defense_resp');
  // Wie al een persoonlijke opdracht voor deze aanval kreeg, hoeft geen algemene oproep meer.
  const asked=new Set(v.list('orders').filter(o=>o.callId===d.id).flatMap(o=>[o.memberId,o.to]));
  const options=helpOptions(d,recent,v.bookings(),v.people,v.now,v.s.worldSpeed || 1).map(o=>({...o,latest:o.latest-MARGIN})).filter(o=>ok(o.latest));
  const hits=[];
  for (const [uid,link] of Object.entries(c.links || {})) {
    if (!link.dm || !(d.at>=link.dm) || link.memberId===owner || receipts[callKey(uid,d.id)]) continue;
    const m=v.people.find(p=>p.id===link.memberId);
    if (!m || m.status!=='actief' || asked.has(m.id) || replies.some(r=>r.callId===d.id && (r.memberId || r.by)===m.id)) continue;
    const lately=Object.entries(receipts).filter(([k,r])=>k.startsWith(callKey(uid,'')) && r.at>v.now-HOUR).length;
    if (lately+(busy.get(uid) || 0)>=HOURLY) continue;
    // Wie net zijn troepen doorgaf, weet wat hij heeft. Voor de anderen is het een schatting.
    const best=options.filter(o=>o.m.id===m.id).sort((a,b)=>b.units-a.units)[0];
    const hit=best?{from:{x:best.r.x,y:best.r.y,name:best.r.vName},far:dist(best.r,d),units:best.units,latest:best.latest}
      :recent.some(r=>r.memberId===m.id)?null:guess(v,d,m,ok);
    if (hit) hits.push({uid,memberId:m.id,...hit});
  }
  return hits.sort((a,b)=>(b.units || 0)-(a.units || 0) || a.far-b.far).slice(0,PEOPLE-told);
}
// Alle berichten die nu verstuurd mogen worden: Discord-account → [{d, hit}], de vroegste aankomst eerst.
export function callouts(v,c) {
  const plan=new Map(),busy=new Map();
  for (const d of v.open('defense').sort((a,b)=>a.arrival-b.arrival)) for (const hit of callees(v,c,d,busy)) {
    busy.set(hit.uid,(busy.get(hit.uid) || 0)+1);
    plan.set(hit.uid,[...(plan.get(hit.uid) || []),{d,hit}]);
  }
  return plan;
}
export function callCard(v,d,hit) {
  const L=v.L,place=p=>(clean(p.name ?? p.vName,40)+' '+fmtXY(p)).trim();
  return message(L('call.title',{name:v.name(d.memberId || d.by)}),[
    '**'+place(d)+'**',L('arrival',{when:stamp(d.arrival)}),...v.foe(d),'',
    L('call.leave',{when:stamp(hit.latest)}),L('call.from',{from:place(hit.from),n:v.N(hit.far)}),
    hit.units?L('call.have',{n:v.N(hit.units)}):hit.unit==null?L('call.any'):L('call.guess',{unit:say(v.lang,'unit.'+hit.tribe+'.'+hit.unit)}),
    '',L('call.stop',{cmd:v.run('meldingen')})
  ].join('\n'),[...gameButton(v.helpLink(hit.memberId,{callId:d.id,fx:hit.from.x,fy:hit.from.y}),v.lang),
    button(L('f.sent'),FORM+'sent:'+d.id,3),button(L('f.plan'),FORM+'plan:'+d.id,1)],0xc95145);
}
