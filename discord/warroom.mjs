// /oorlog: de situatie, de eigen planning, vrije verdediging, de nachtwacht, vijandprofielen, tekorten en noodoproepen.
// Alles komt uit wat de alliantie zelf invoerde. Antwoorden ziet alleen wie het commando typt.
import { requireThat } from '../domain.mjs';
import { COMMAND as CHIEFS,LEADS } from '../public/policy.js';
import { availableAt } from '../public/coordination.js';
import { fmtClock,fmtXY } from '../public/calc.js';
import { foeList,foeProfile } from '../public/foe.js';
import { onDuty,watchRows } from '../public/nightwatch.js';
import { cropStates } from '../public/provision.js';
import { foeId,strikeKey } from '../public/season.js';
import { defenceSources } from '../public/war.js';
import { missedDeparture } from '../public/threats.js';
import { button,clean,message,resourceNames,stamp } from './cards.mjs';
import { openOrders } from './orders.mjs';
import { duties,pressWave,waveCard } from './strikes.mjs';
import { resWord } from './text.mjs';

const MIN=60000,HOUR=60*MIN,DAY=24*HOUR,GREEN=0x277f78,RED=0xc95145,BLUE=0x4863bd,GOLD=0xb97826;
const at=(ms,style)=>'<t:'+Math.floor(ms/1000)+':'+style+'>',when=ms=>at(ms,'t')+' ('+at(ms,'R')+')';
const place=(name,p)=>(clean(name,40)+' '+fmtXY(p)).trim();
const shifts=v=>watchRows(v.list('shifts'),v.list('shift_in'),v.now);
const names=(v,r)=>r.who.map(w=>v.name(w.memberId)).join(', ');
const block=(v,r)=>at(r.start,'D')+' '+at(r.start,'t')+'–'+at(r.end,'t');
const clocks=(v,r)=>fmtClock(r.start,v.s.tzOffset || 0).slice(0,5)+'–'+fmtClock(r.end,v.s.tzOffset || 0).slice(0,5);
// Een lijst die in één bericht past, met wat er niet meer bij kon.
const capped=(v,lines,max)=>lines.length>max?[...lines.slice(0,max),v.L('wr.more',{n:lines.length-max})]:lines;

function gaps(v,d) {
  const {def,defenders,crop}=v.missing(d),L=v.L,vs=['inf','cav'].includes(d.vs)?d.vs:'mix';
  const open=[def>0?L('needDef.'+vs,{n:v.N(def)}):'',defenders>0?L('needUnits',{n:v.N(defenders)}):'',crop>0?L('needCrop',{n:v.N(crop)}):''].filter(Boolean);
  return {open,known:[def,defenders,crop].some(n=>n!=null)};
}
const callLine=(v,d)=>{
  const {open,known}=gaps(v,d);
  return '**'+place(d.vName,d)+'** · '+v.name(d.memberId || d.by)+' · '+when(d.arrival)+'\n'+(open.join(' · ') || v.L(known?'wr.covered':'wr.unknown'));
};
const hungry=(v,span)=>[...cropStates([...v.list('supply'),...v.list('resreq')],v.now).values()].filter(c=>c.net<0 && c.emptyAt!=null && c.emptyAt<v.now+span).sort((a,b)=>a.emptyAt-b.emptyAt);
const cropLine=(v,c)=>v.L('wr.crop',{place:place(c.r.vName || c.r.name,c),when:when(c.emptyAt)});
const alarmsOf=v=>v.list('alarms').filter(a=>a.status!=='gesloten' && a.at>v.now-12*HOUR).sort((a,b)=>b.at-a.at);
const alarmLine=(v,a)=>'**'+v.L('wr.alarm',{name:v.name(a.by)})+'** · '+at(a.at,'R')+'\n> '+clean(a.text,300)+(a.takenBy?'\n'+v.L('wr.picked',{name:v.name(a.takenBy)}):'');

function situation(v,me) {
  const L=v.L,calls=v.open('defense').sort((a,b)=>a.arrival-b.arrival),ops=v.list('ops').filter(o=>v.current('ops',o) && (!o.secret || CHIEFS.includes(me.role))).sort((a,b)=>a.landing-b.landing);
  const late=v.list('defense_resp').filter(r=>v.current('defense',v.get('defense',r.callId)) && missedDeparture(r,v.now)).length,now=shifts(v).filter(r=>r.state==='now' && r.who.length),alarms=alarmsOf(v);
  const text=[...alarms.slice(0,3).map(a=>alarmLine(v,a)+'\n'),calls.length?L('wr.sum',{a:calls.length,b:v.N(calls.reduce((n,d)=>n+(d.waves || 1),0))})+'\n':L('wr.calm'),...capped(v,calls.map(d=>callLine(v,d)),8),'',
    ...capped(v,hungry(v,DAY).map(c=>cropLine(v,c)),5),late?L('wr.late',{n:late}):'',ops.length?L('wr.ops',{n:new Set(ops.map(strikeKey)).size,when:when(ops[0].landing)}):'',
    now.length?L('wr.guard',{names:now.map(r=>names(v,r)).join(', ')}):L('wr.noGuard')];
  return message(L('wr.now'),text.filter((s,i)=>s || text[i-1]).join('\n'),[button(L('dc.topic.defense'),'ah:pagina:verdediging:0',1),...(ops.length?[button(L('dc.topic.ops'),'ah:pagina:operaties:0')]:[])],calls.length || alarms.length?RED:GREEN);
}

function planning(v,me) {
  const L=v.L,id=me.id,rows=[],later=[],add=(t,text)=>rows.push([t,text]),clock=ms=>at(ms,'t');
  const going=v.departures(id),orders=openOrders(v,id);
  for (const p of going) add(p.time,p.title);
  for (const o of orders) { const d=v.get('defense',o.callId);add(o.sendAt,L('wr.order',{name:v.name(o.by),from:place(o.fromName,{x:o.fx,y:o.fy}),to:place(d.vName,d)})); }
  for (const r of shifts(v)) if (r.state!=='past' && r.who.some(w=>w.memberId===id)) add(r.start,L('wr.shift',{to:clock(r.end)}));
  for (const d of v.open('sitters')) if (d.sitter===id) add(d.start,L('wr.sit',{name:v.name(d.memberId)}));
  for (const g of v.list('garrison')) if (g.memberId===id && g.status==='gepland') { const s=v.get('supply',g.supplyId);if (s) (g.from?(t=>add(g.from,t)):t=>later.push(t))(L('wr.garrison',{n:v.N(g.units),place:place(s.vName || s.name,s)})); }
  for (const h of v.list('handovers')) if (h.memberId===id && ['gepland','klaar'].includes(h.status)) add(h.landing,L('wr.handover',{name:clean(v.get('artefacts',h.artefactId)?.name,60),place:fmtXY(h)}));
  for (const e of v.open('events')) if (v.list('responses').some(r=>r.by===id && r.topic==='events' && r.targetId===e.id && r.round===(e.round || 1) && r.choice==='yes')) add(e.start,clean(e.title,90));
  for (const p of v.list('respledge')) if (p.memberId===id && !p.sent && !p.received && v.current('resreq',v.get('resreq',p.reqId))) later.push(L('myPledge',{name:v.name(v.get('resreq',p.reqId).memberId)}));
  for (const t of v.tasks(id)) later.push(clean(t.title,90)+(t.due?' · '+L('due',{date:t.due}):''));
  rows.sort((a,b)=>a[0]-b[0]);
  if (!rows.length && !later.length) return message(L('wr.plan'),L('wr.planNone'),[],GREEN);
  const has=k=>going.some(p=>p.key===k);
  return message(L('wr.plan'),[...capped(v,rows.map(([t,text])=>at(t,'D')+' **'+at(t,'t')+'** '+at(t,'R')+'\n'+text),14),...(later.length?['',...capped(v,later.map(t=>'• '+t),8)]:[])].join('\n'),[
    ...(has('defense_resp') || orders.length?[button(L('dc.topic.defense'),'ah:pagina:verdediging:0',1)]:[]),...(has('ops_part')?[button(L('dc.topic.ops'),'ah:pagina:operaties:0',1)]:[]),...(v.tasks(id).length?[button(L('dc.topic.tasks'),'ah:pagina:taken:0')]:[])]);
}

// Werelden met regio's gebruiken hun eigen namen, elke andere wereld de vier windstreken.
const regionOf=(v,p)=>clean(v.regionAt(p),40) || v.L('wr.q.'+(p.y>=0?'n':'s')+(p.x>=0?'e':'w'));
function reinforcements(v,me) {
  const L=v.L,chief=CHIEFS.includes(me.role),calls=v.list('defense').filter(d=>v.current('defense',d));
  const bookings=v.bookings();
  const sources=defenceSources(v.list('troops').filter(r=>chief || r.memberId===me.id),{people:v.people.map(m=>({...m,tribe:v.tribe(m)})),bookings,calls,sitters:v.list('sitters'),now:v.now}),free=sources.filter(s=>!s.reason);
  const regions=new Map();
  for (const s of free) {
    const key=regionOf(v,s.r),g=regions.get(key) || {name:key,n:0,u:0,inf:0,cav:0,who:new Map()};
    g.n++;g.u+=s.amount;g.inf+=s.points?.defInf || 0;g.cav+=s.points?.defCav || 0;g.who.set(s.m.id,(g.who.get(s.m.id) || 0)+s.amount);
    regions.set(key,g);
  }
  const rows=[...regions.values()].sort((a,b)=>b.u-a.u).map(g=>L('wr.region',{name:g.name,n:g.n,u:v.N(g.u),inf:v.N(g.inf),cav:v.N(g.cav)})+(chief?'\n'+[...g.who].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([id,n])=>v.name(id)+' '+v.N(n)).join(' · '):''));
  return message(L('wr.def'),[...(chief?[]:[L('wr.defOwn'),'']),...(rows.length?capped(v,rows,10):[L('wr.defNone',{cmd:v.run('opgave')})]),...(sources.length>free.length?['',L('wr.skip',{n:sources.length-free.length})]:[])].join('\n'),[],GREEN);
}

const shiftKey=(r,answer)=>'ah:shift:'+r.id+':0:'+answer;
function guard(v,me) {
  const L=v.L,rows=shifts(v).filter(r=>r.state!=='past').slice(0,12),mine=r=>r.who.some(w=>w.memberId===me.id);
  if (!rows.length) return message(L('wr.watch'),L('wr.watchNone'));
  return message(L('wr.watch'),rows.map(r=>(r.state==='now'?'👁️ ':'')+'**'+block(v,r)+'** · '+(r.free?L('wr.free',{n:r.free}):L('wr.full'))+(r.who.length?'\n'+names(v,r):'')+(r.note?'\n> '+clean(r.note,120):'')).join('\n'),
    [...rows.filter(r=>r.free && !mine(r)).slice(0,5).map(r=>button(L('wr.take',{time:clocks(v,r)}),shiftKey(r,'take'),3)),...rows.filter(mine).slice(0,5).map(r=>button(L('wr.drop',{time:clocks(v,r)}),shiftKey(r,'drop')))],rows.some(r=>r.free)?GOLD:GREEN);
}
export function pressShift(v,me,id,answer,write) {
  const row=shifts(v).find(r=>r.id===id),own=row?.who.find(w=>w.memberId===me.id);
  requireThat(row && row.state!=='past','Deze periode is al voorbij.');
  requireThat(['take','drop'].includes(answer),'Onbekende actie.');
  if (answer==='drop') {
    if (own) write([{op:'delete',col:'shift_in',id:own.id}]);
    return message(v.L('wr.watch'),v.L('wr.dropped'),[],GREEN);
  }
  if (!own) write([{op:'set',col:'shift_in',data:{shiftId:id}}]);
  return message(v.L('wr.watch'),v.L('wr.took',{when:block(v,row)}),[button(v.L('wr.drop',{time:clocks(v,row)}),shiftKey(row,'drop'))],GREEN);
}

const sources=v=>({intel:v.list('intel'),heroes:v.list('heroes'),calls:v.list('defense'),foes:v.list('foes')});
const own=(v,w)=>!!w.uid && v.people.some(m=>Number(m.uid)===w.uid);
export const knownFoes=v=>foeList({...sources(v),watch:v.list('watch')},v.known,w=>own(v,w));
function enemy(v,text) {
  const L=v.L,input=String(text || '').trim(),hit=v.player(input),known=hit?v.known({uid:hit.uid}):null;
  requireThat(input,'Vul een speler of coördinaten in.');
  const who=known || knownFoes(v).find(f=>f.id===foeId({player:input}));
  if (!who) return message(clean(input,40),L('wr.foeLost'),[],BLUE);
  const p=foeProfile(who,{...sources(v),known,growth:v.growth,hist:v.hist,now:v.now,offset:v.s.tzOffset || 0}),sign=n=>(n>0?'+':'')+v.N(n),roles=p.villages.filter(r=>r.role);
  const info=[p.tribe?L('tribe.'+p.tribe):'',p.pop!=null?L('wr.pop',{n:v.N(p.pop)}):'',p.growth.d7!=null?L('wr.week',{n:sign(p.growth.d7)}):p.growth.d1!=null?sign(p.growth.d1):''].filter(Boolean).join(' · ');
  if (!p.reports.length && !p.hits.length && !p.hero) return message(clean(p.player,40)+(p.tag?' · '+clean(p.tag,20):''),[info,L('wr.foeNone')].filter(Boolean).join('\n\n'),[],BLUE);
  const lines=roles.map(r=>'**'+place(r.name,r)+'** · '+L('wr.r.'+r.role)+' · '+L(r.sure?'wr.sure':'wr.guess')+(r.seen?' · '+at(r.seen,'R'):'')+(r.wall || r.extra?'\n'+[r.wall?L('wr.wall',{n:r.wall.n}):'',r.extra?L('wr.extra',{n:v.N(r.extra.n)}):''].filter(Boolean).join(' · '):''));
  const pat=p.pattern,two=h=>String(h).padStart(2,'0');
  return message(clean(p.player,40)+(p.tag?' · '+clean(p.tag,20):''),[info,L('wr.score',{n:p.score,level:L('wr.'+p.level)}),p.reports[0]?L('wr.last',{when:at(p.reports[0].seen,'R')}):'','',...(lines.length?capped(v,lines,8):[L('wr.none')]),'',
    pat.enough?L('wr.pattern',{n:pat.total,from:two(pat.peak.from),to:two(pat.peak.to),share:pat.peak.share}):L('wr.few',{n:pat.total})].join('\n'),[],p.level==='high'?RED:p.level==='mid'?GOLD:BLUE);
}

function ready(v,me,code,write) {
  const L=v.L,open=duties(v,me.id).filter(g=>g.some(p=>!p.ready) && (!code || strikeKey({...g[0].o,id:g[0].opId})===code));
  if (!open.length) return message(L('hq'),L('wr.nothing'),[],GREEN);
  if (!code) return open.length===1?waveCard(v,open[0]):message(L('wr.confirm'),open.slice(0,10).map((g,i)=>(i+1)+'. **'+clean(g[0].o.name,60)+'** · '+place(g[0].o.target,{x:g[0].o.tx,y:g[0].o.ty})+'\n'+stamp(g[0].send)).join('\n'),
    open.slice(0,10).map((g,i)=>button(L('sk.ready')+' · '+(i+1),'ah:waves:'+g[0].id+':0:yes',3)),RED);
  let reply;
  for (const g of open) reply=pressWave(v,me,g[0].id,'yes',write);
  return open.length===1?reply:message(L('sk.readyT'),open.map(g=>'**'+place(g[0].o.target,{x:g[0].o.tx,y:g[0].o.ty})+'** · '+stamp(g[0].send)).join('\n'),[button(L('dc.topic.ops'),'ah:pagina:operaties:0',1)],GREEN);
}

function shortages(v) {
  const L=v.L,out=[];
  for (const d of v.open('defense').sort((a,b)=>a.arrival-b.arrival)) { const {open}=gaps(v,d);if (open.length) out.push('🛡️ **'+place(d.vName,d)+'** · '+v.name(d.memberId || d.by)+' · '+when(d.arrival)+'\n'+open.join(' · ')); }
  for (const c of hungry(v,DAY)) out.push(cropLine(v,c));
  for (const r of v.open('resreq')) {
    const gifts=v.list('respledge').filter(g=>g.reqId===r.id),left=Object.keys(resourceNames).map(k=>[k,Math.max(0,(r[k] || 0)-gifts.reduce((n,g)=>n+(g[k] || 0),0))]).filter(([,n])=>n);
    if (left.length) out.push('📦 **'+(r.x!=null?place(r.vName,r):v.name(r.memberId || r.by))+'** · '+left.map(([k,n])=>v.N(n)+' '+resWord(v.lang,k)).join(' · '));
  }
  for (const r of shifts(v)) if (r.free && r.state!=='past' && r.start<v.now+DAY) out.push(L('wr.seats',{when:block(v,r),n:r.free}));
  return message(L('wr.short'),out.length?capped(v,out,14).join('\n'):L('wr.shortNone'),[...(v.open('defense').length?[button(L('dc.topic.defense'),'ah:pagina:verdediging:0',1)]:[]),...(v.open('resreq').length?[button(L('dc.topic.resreq'),'ah:pagina:grondstoffen:0')]:[])],out.length?RED:GREEN);
}

// Wie een noodoproep krijgt: wie nu waakt en de aanvoerders die er volgens hun uren zijn. Kan niemand daarvan een bericht
// krijgen, of pakt niemand het binnen vijf minuten op, dan de hele leiding.
export function responders(v,by,reach,wide=false) {
  const awake=m=>m.status==='actief' && availableAt(m.activeHours,v.now,v.s.tzOffset || 0)!==false,rows=shifts(v);
  const can=test=>v.people.filter(m=>m.id!==by && reach.has(m.id) && test(m)).map(m=>m.id),first=can(m=>onDuty(rows,m.id) || CHIEFS.includes(m.role) && awake(m));
  return wide || !first.length?[...new Set([...first,...can(m=>LEADS.includes(m.role))])]:first;
}
const reachOf=links=>new Set(Object.values(links || {}).filter(l=>l.dm).map(l=>l.memberId));
export function alarmCard(v,a) {
  const done=a.status==='gesloten',live=!done && a.at>v.now-12*HOUR,press=(k,answer,style)=>button(v.L(k),'ah:alarm:'+a.id+':0:'+answer,style);
  return message((done?v.L('closed'):'')+v.L('wr.alarm',{name:v.name(a.by)}),['> '+clean(a.text,300),at(a.at,'R'),a.takenBy?'**'+v.L('wr.picked',{name:v.name(a.takenBy)})+'**':''].filter(Boolean).join('\n'),
    !live?[]:a.status==='open'?[press('wr.pick','take',4)]:[press('wr.done','close',3)],live?a.takenBy?GOLD:RED:0x747b83);
}
function emergency(v,me,text,write,links) {
  const row=write([{op:'set',col:'alarms',data:{text:String(text || '').trim()}}]),to=responders(v,me.id,reachOf(links)),L=v.L;
  return message(L('wr.alarmSent'),['> '+clean(row.data.text,300),to.length?L('wr.alarmTo',{names:to.map(v.name).join(', ')}):L('wr.alarmNone'),L('wr.alarmSeen')].join('\n\n'),[button(L('wr.done'),'ah:alarm:'+row.id+':0:close')],RED);
}
export function pressAlarm(v,me,id,answer,write) {
  const a=v.get('alarms',id);
  requireThat(a,'Dit onderdeel bestaat niet meer.');
  requireThat(['take','close'].includes(answer),'Onbekende actie.');
  if (a.status==='gesloten') return message(v.L('hq'),v.L('wr.closed'));
  if (answer==='take' && a.takenBy===me.id || answer==='take' && a.status!=='open') return alarmCard(v,{...a,id});
  write([{op:'merge',col:'alarms',id,data:{status:answer==='take'?'opgepakt':'gesloten'}}]);
  return answer==='take'?alarmCard(v,{...v.get('alarms',id),id}):message(v.L('hq'),v.L('wr.closed'),[],GREEN);
}

const RUN={
  nu:x=>situation(x.v,x.me),planning:x=>planning(x.v,x.me),versterkingen:x=>reinforcements(x.v,x.me),nachtwacht:x=>guard(x.v,x.me),vijand:x=>enemy(x.v,x.args.speler),
  gereed:x=>ready(x.v,x.me,x.args.code,x.write),tekorten:x=>shortages(x.v),nood:x=>emergency(x.v,x.me,x.args.tekst,x.write,x.links)
};
export const isWar=cmd=>Object.hasOwn(RUN,cmd || '');
export const warCommand=x=>RUN[x.cmd](x);
// Aanvullen: spelers over wie iets bekend is, en de operaties waarin dit lid zelf een golf heeft.
export function warChoices(v,me,cmd,field) {
  if (cmd==='vijand' && field==='speler') return knownFoes(v).map(f=>[clean(f.player,60)+(f.known?.tag?' · '+clean(f.known.tag,20):''),f.player.slice(0,40)]);
  if (cmd==='gereed' && field==='code') return [...new Map(duties(v,me.id).filter(g=>g.some(p=>!p.ready)).map(g=>[strikeKey({...g[0].o,id:g[0].opId}),g[0].o.name]))].map(([key,name])=>[clean(name,60),key]);
  return [];
}

// Privéberichten: [sleutel, bericht, houdbaar tot].
export function* warNews(v,id,since,links) {
  const L=v.L,now=v.now;
  for (const a of alarmsOf(v)) {
    if (a.by===id) { if (a.takenBy && a.takenBy!==id) yield ['alarmok:'+a.id,message(L('wr.picked',{name:v.name(a.takenBy)}),'> '+clean(a.text,300),[],GREEN),a.at+DAY]; }
    else if (a.status==='open' && a.at>now-HOUR && responders(v,a.by,reachOf(links),now-a.at>5*MIN).includes(id)) yield ['alarm:'+a.id,alarmCard(v,a),a.at+DAY];
  }
  for (const r of shifts(v)) if (r.state==='next' && r.start<=now+30*MIN && r.who.some(w=>w.memberId===id)) yield ['shift:'+r.id+':'+r.start,message(L('wr.shiftSoon'),L('wr.shiftP',{when:block(v,r),names:names(v,r),cmd:v.run('oproep')}),[],BLUE),r.end];
  for (const h of v.list('handovers')) if (h.memberId===id && h.by!==id && h.at>=since && h.status==='gepland' && h.landing>now) yield ['handover:'+h.id+':'+h.landing,
    message(L('wr.gives'),L('wr.givesP',{name:clean(v.get('artefacts',h.artefactId)?.name,60),from:clean(h.fromWho,60) || '–',place:fmtXY(h),when:stamp(h.landing)}),[],GOLD),h.landing+HOUR];
}
