// Persoonlijke aanvalsopdrachten en de repetitie. Alles gaat als privébericht, nooit naar een kanaal: een geheime
// operatie blijft zo geheim. Wie een golf heeft, meldt zich gereed of geeft ze terug; de aanvalsleider hoort dat.
import { createHash } from 'node:crypto';
import { fmtXY,plannedUnits } from '../public/calc.js';
import { waveTimes } from '../public/strike.js';
import { button,clean,gameButton,message,stamp } from './cards.mjs';
import { say } from './text.mjs';
import { requireThat } from '../domain.mjs';

const MIN=60000,HOUR=60*MIN,DAY=24*HOUR,GREEN=0x277f78,RED=0xc95145,BLUE=0x4863bd;
const SETTLED=90000;   // na een aanpassing even wachten, zodat schuiven op de tijdlijn niet telkens een bericht geeft
const place=(name,p)=>(clean(name,40)+' '+fmtXY(p)).trim();
const target=(v,o)=>place(o.target,{x:o.tx,y:o.ty});
const wave=(v,p)=>v.L('wave.'+(p.wave || 'opruimen'));
const mark=list=>createHash('sha256').update(JSON.stringify(list)).digest('hex').slice(0,12);
const exactly=ms=>'<t:'+Math.floor(ms/1000)+':T>';
const times=(v,o,p)=>waveTimes(o,p,v.s.worldSpeed || 1);
function troops(v,p) {
  const tribe=v.tribe(v.get('members',p.memberId) || {}),counts=plannedUnits(p) || [];
  return counts.flatMap((n,i)=>n && tribe?[v.N(n)+' '+say(v.lang,'unit.'+tribe+'.'+i)]:[]).join(' · ') || clean(p.unit,40);
}
// Alle golven van dit lid die nog weg moeten, per doel en vertrekdorp bij elkaar.
export function duties(v,id) {
  const groups=new Map();
  for (const p of v.list('ops_part')) {
    const o=p.memberId===id && !p.sent && v.get('ops',p.opId);
    if (!o || !v.current('ops',o)) continue;
    const key=p.opId+' '+p.fx+'|'+p.fy,t=times(v,o,p);
    groups.set(key,[...(groups.get(key) || []),{...p,o,...t}]);
  }
  return [...groups.values()].map(g=>g.sort((a,b)=>a.send-b.send));
}
const lines=(v,g)=>g.slice(0,12).map(p=>'**'+wave(v,p)+'** · '+troops(v,p)+'\n'+v.L('sk.go',{when:stamp(p.send),exact:exactly(p.send)}));

export function waveCard(v,g) {
  const L=v.L,[p]=g,o=p.o,press=(k,answer,style)=>button(L(k),'ah:waves:'+p.id+':0:'+answer,style);
  return message(L('sk.dm',{name:clean(o.name,60)}),[
    L('or.way',{from:place(p.fromName,{x:p.fx,y:p.fy}),to:target(v,o)}),'',...lines(v,g),
    ...(o.note?['','> '+clean(o.note,300)]:[]),'',...(o.secret?[L('sk.hush')]:[]),L('or.by',{name:v.name(p.by)}),L('call.stop',{cmd:v.run('meldingen')})
  ].join('\n'),[press('sk.ready','yes',3),press('or.no','no',2)],RED);
}
export function pressWave(v,me,id,answer,write) {
  const L=v.L,p=v.get('ops_part',id),g=p && p.memberId===me.id && duties(v,me.id).find(list=>list.some(r=>r.id===id));
  requireThat(g,'Deze toezegging is vervallen of is van iemand anders.');
  requireThat(['yes','no'].includes(answer),'Onbekende actie.');
  if (answer==='no') {
    write(g.map(r=>({op:'delete',col:'ops_part',id:r.id})));
    return message(L('hq'),L('sk.noP'),[],GREEN);
  }
  write(g.map(r=>({op:'merge',col:'ops_part',id:r.id,data:{ready:true}})));
  const open=v.departures(me.id).filter(r=>r.key==='ops_part' && g.some(w=>w.id===r.id)).slice(0,5),sent=L('markSent');
  return message(L('sk.readyT'),[...lines(v,g),'',L('sk.readyP',{btn:sent})].join('\n'),
    [...gameButton(open[0]?.link,v.lang),...open.map((r,i)=>button(open.length>1?sent+' · '+(i+1):sent,'ah:ops_part:'+r.id+':'+r.rev+':sent',3))],GREEN);
}
export function pressDrill(v,me,id,write) {
  const p=v.get('ops_part',id);
  requireThat(p && p.memberId===me.id && p.drillSend,'Er is geen repetitie gepland.');
  if (!p.drill) write([{op:'merge',col:'ops_part',id,data:{drill:1}}]);
  const off=Math.round((v.get('ops_part',id).drill-p.drillSend)/1000);
  return message(v.L('sk.drill'),v.L(off?off>0?'sk.late':'sk.early':'sk.onTime',{n:Math.abs(off)})+'\n'+v.L('sk.drillNot'),[],Math.abs(off)<=2?GREEN:BLUE);
}
// Privéberichten: [sleutel, bericht, houdbaar tot].
export function* waveNews(v,id,since) {
  const L=v.L,now=v.now;
  for (const g of duties(v,id)) {
    const [p]=g,open=g.filter(r=>!r.ready && r.by!==id && r.at>=since && r.send>now);
    const quiet=Math.max(...g.map(r=>r.upd || r.at),p.o.upd || 0)<=now-SETTLED || p.send<now+10*MIN;
    if (open.length && quiet) yield ['wave:'+mark([p.o.landing,p.o.tx,p.o.ty,g.map(r=>[r.id,r.offset || 0,r.send])]),waveCard(v,g),p.send+HOUR];
  }
  const drill=duties(v,id).flat().filter(p=>p.drillSend && !p.drill && p.drillSend>now-MIN).sort((a,b)=>a.drillSend-b.drillSend).slice(0,5);
  if (drill.length) yield ['drill:'+mark(drill.map(p=>[p.id,p.drillSend])),message(L('sk.drill'),[L('sk.drillP',{btn:L('sk.drillGo')}),'',
    ...drill.map((p,i)=>(drill.length>1?(i+1)+'. ':'')+wave(v,p)+' → '+target(v,p.o)+' · **'+exactly(p.drillSend)+'** <t:'+Math.floor(p.drillSend/1000)+':R>'),'',L('sk.drillNot')].join('\n'),
    drill.map((p,i)=>button(drill.length>1?L('sk.drillGo')+' · '+(i+1):L('sk.drillGo'),'ah:drill:'+p.id+':0:go',1)),BLUE),drill.at(-1).drillSend+HOUR];
  // Voor wie de operatie maakte: teruggegeven golven en vertrekken die niemand bevestigde.
  for (const o of v.list('ops')) {
    if (o.by!==id || !v.current('ops',o)) continue;
    for (const r of o.out || []) if (r.at>=since && r.at>now-DAY) yield ['waveno:'+o.id+':'+r.at,message(L('or.refused',{name:v.name(r.who)}),
      [clean(o.name,60)+' · '+wave(v,r),L('or.way',{from:place(r.fromName,{x:r.fx,y:r.fy}),to:target(v,o)}),'',L('sk.again')].join('\n'),[],RED),o.landing+HOUR];
    for (const p of v.list('ops_part').filter(p=>p.opId===o.id && !p.sent && p.memberId!==id)) {
      const {send}=times(v,o,p);
      if (send<now-2*MIN && send>now-HOUR && p.at>=since && p.at<send) yield ['wavemiss:'+p.id+':'+send,message(L('sk.missed',{name:v.name(p.memberId)}),
        [clean(o.name,60)+' · '+wave(v,p)+' → '+target(v,o),L('sk.was',{when:stamp(send)}),'',L('sk.missedP')].join('\n'),[],RED),o.landing+HOUR];
    }
  }
}
