// Een aanval melden in Discord. Een lid plakt zijn verzamelplaats; de bot leest de aankomende aanvallen en maakt de
// oproepen, met dezelfde regels als het plakvenster op de website. De geplakte tekst wordt niet bewaard.
import { requireThat } from '../domain.mjs';
import { editable } from '../public/policy.js';
import { fmtXY } from '../public/calc.js';
import { planCalls,readScreen } from '../public/paste.js';
import { button,clean,message,stamp } from './cards.mjs';
import { callees } from './callout.mjs';
import { ATTACK,field,input,modal,select } from './window.mjs';

const MANAGERS=['leider','verdedigingsleider'],SHOWN=20,UNDO=8;
const manages=me=>MANAGERS.includes(me.role);
const place=p=>(clean(p.name,40)+' '+fmtXY(p)).trim();

// Het venster, of niets als de bot nog geen dorp van dit lid kent.
export function openAttack(v,me) {
  const own=v.villages(me),L=v.L;
  if (!own.length && !manages(me)) return null;
  return modal(ATTACK,L('at.btn'),[
    field(L('at.text'),input('text',{style:2,max_length:4000,placeholder:L('at.ph')}),L('at.textP')),
    // Met één dorp is er niets te kiezen, behalve voor wie ook voor anderen meldt.
    ...(own.length>1 || own.length && manages(me)?[field(L('at.village'),
      select('village',own.map(p=>({label:place(p),value:p.x+'|'+p.y})),{required:false}),L('at.villageP'))]:[])
  ]);
}

export function submitAttack(v,me,fields,write,c) {
  const L=v.L,again=button(L('f.again'),ATTACK,1);
  const owned=m=>v.villages(m).map(p=>({...p,name:p.name || '',memberId:m.id,owner:m.name}));
  const mine=owned(me),friends=[...mine,...v.people.filter(m=>m.id!==me.id).flatMap(owned)],targets=manages(me)?friends:mine;
  const parts=readScreen(String(fields.text || ''),{now:v.now,offset:v.s.tzOffset || 0,index:v.index(),mine,friends,targets});
  const part=parts.find(p=>p.kind==='attacks');
  if (!part) return message(L('at.nothing'),L(parts.some(p=>p.kind==='past')?'at.past':'at.none'),[again],0xb13c31);
  const plan=planCalls(part.rows,{targets,calls:v.list('defense'),now:v.now,raid:L('at.raid'),
    picked:fields.village || (mine.length===1 && !manages(me)?mine[0].x+'|'+mine[0].y:''),
    canEdit:d=>editable('defense',me.role,me.id,d) || d.memberId===me.id});
  const todo=plan.filter(p=>p.op).slice(0,50),saved=todo.length?write(todo.map(p=>p.op)).all:[];
  const fresh=[];
  todo.forEach((p,i)=>{ if (p.op.op==='set') { p.id=saved[i].id;fresh.push({...saved[i].data,id:p.id}); } });
  const undo=[];
  const lines=plan.slice(0,SHOWN).map(({r,to,error,known,more,id},i)=>{
    const from=r.from?[clean(r.from.player,40),r.from.x!=null?place(r.from):''].filter(Boolean).join(' · '):clean(r.fromName,40);
    if (id && undo.length<UNDO) undo.push({id,n:i+1});
    const state=error?L('at.no.'+error):known?L('at.known'):more?L('at.more',{a:more,b:r.waves}):'';
    return '**'+(i+1)+'.** '+[to?'**'+place(to)+'**':'',r.arrival?stamp(r.arrival):''].filter(Boolean).join(' · ')+'\n'
      +[from,r.waves>1 && !more?L('at.waves',{n:r.waves}):'',r.raid?L('at.raid'):'',state?'_'+state+'_':''].filter(Boolean).join(' · ');
  });
  if (plan.length>SHOWN) lines.push(L('at.rest',{n:plan.length-SHOWN}));
  const told=new Set(fresh.flatMap(d=>callees(v,c,d).map(h=>h.uid))).size;
  return message(L(saved.length?'at.saved':'at.nothing'),[lines.join('\n'),
    part.rows.some(r=>r.arrival && !r.sure)?L('at.zone'):'',told?L('at.told',{n:told}):''].filter(Boolean).join('\n\n'),
    [...undo.map(({id,n})=>button(undo.length>1?L('at.undo',{n}):L('f.undo'),'ah:defense:'+id+':0:undo')),
      ...(plan.some(p=>p.error)?[again]:[])],saved.length?0x277f78:0x747b83);
}
// Een net gemelde aanval terugnemen, zolang niemand hulp toezegde.
export function undoAttack(v,id,write) {
  requireThat(v.get('defense',id),'Gesloten of gewijzigd. Bekijk het nieuwe bericht.');
  if (v.list('defense_resp').some(r=>r.callId===id)) return message(v.L('hq'),v.L('at.helped'));
  write([{op:'delete',col:'defense',id}]);
  return message(v.L('hq'),v.L('at.undone'),[],0x277f78);
}
