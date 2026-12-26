// Invulvensters van Discord onder oproepen, verzoeken en donatiedoelen. Een knop opent het venster (open), het
// ingevulde venster komt terug via submit. Beide dragen dezelfde sleutel: ah:invul:soort:id.
//   sent, plan  troepen naar een oproep: al vertrokken of nog te sturen
//   crop        graan naar een oproep
//   res, later  grondstoffen naar een verzoek: al vertrokken of nog te sturen
//   gift        bijdrage aan een donatiedoel
//   who         welke speler een lid in Travian is, met daarachter het venster dat iemand wilde openen
//   ask         een koppeling aanvragen zonder account op Allytact
//   sitter      een sitter aanvragen (zie sitter.mjs)
//   claim       een plek voor een nieuw dorp claimen (zie settle.mjs)
//   settle      doorgeven dat de kolonisten naar een geclaimde plek weg zijn
//   attack      een aanval melden door de verzamelplaats te plakken (zie attack.mjs)
import { requireThat } from '../domain.mjs';
import { PLAYABLE,UNIT_CLASS,defensePoints,dist,fmtDuration,fmtXY,merchants,parseXY,shipment,travelSec,units } from '../public/calc.js';
import { button,clean,gameButton,message,resourceNames,stamp } from './cards.mjs';
import { openAttack,submitAttack } from './attack.mjs';
import { openSitter,submitSitter } from './sitter.mjs';
import { openClaim,openGo,submitClaim,submitGo } from './settle.mjs';
import { future } from './commands.mjs';
import { FORM,field,input,modal,select } from './window.mjs';
import { resWord,say } from './text.mjs';

const LABEL={sent:'f.sent',plan:'f.plan',crop:'f.cropSent',res:'f.sent',later:'f.plan',gift:'f.gave',attack:'at.btn',sitter:'si.btn',claim:'cl.btn',settle:'cl.go'};
// De knop die een venster (opnieuw) opent. rest is soort:id.
const opener=(v,rest,label=LABEL[rest.split(':')[0]] || 'f.again')=>button(v.L(label),FORM+rest,1);
const nextStep=(v,rest)=>v.L(rest.startsWith('attack:')?'at.next':rest.startsWith('sitter:')?'si.next':rest.startsWith('claim:')?'cl.next':'f.whoNext');
const RES=Object.keys(resourceNames);
const CLOSED='Gesloten of gewijzigd. Bekijk het nieuwe bericht.';
// Een venster kan alleen het eerste antwoord zijn. Kon dat niet, dan komt deze knop.
export const reopen=(v,key)=>message(v.L('hq'),nextStep(v,key.slice(FORM.length)),[opener(v,key.slice(FORM.length))],0x277f78);
const amount=text=>{
  const s=String(text ?? '').replace(/[\s.,'’]/g,'');
  requireThat(!s || /^\d{1,9}$/.test(s),'Vul hele aantallen in vanaf nul.');
  return Number(s) || 0;
};

export function askForm(v) {
  return modal(FORM+'ask',v.L('f.ask'),[field(v.L('f.name'),input('name',{min_length:2,max_length:40}))]);
}
function whoForm(v,rest) {
  const L=v.L;
  return modal(FORM+'who:'+rest,L('f.whoTitle'),[
    field(L('f.who'),input('who',{max_length:60}),L('f.whoP')),
    field(L('f.tribe'),select('tribe',PLAYABLE.map(k=>({label:say(v.lang,'tribe.'+k),value:String(k)})),{required:false}),L('f.tribeP'))
  ]);
}

// Waar de knop bij hoort, met wat er nog ontbreekt.
function target(v,me,kind,id) {
  const col=kind==='gift'?'goals':['res','later'].includes(kind)?'resreq':['sent','plan','crop'].includes(kind)?'defense':'';
  const d=col && v.get(col,id);
  requireThat(d && v.current(col,{...d,id}),CLOSED);
  const place=d.x!=null?[clean(d.vName,24),fmtXY(d)].filter(Boolean).join(' '):clean(d.title,40) || v.name(d.memberId || d.by);
  const left=col==='resreq'?Object.fromEntries(RES.map(k=>[k,Math.max(0,(d[k] || 0)-v.list('respledge').filter(r=>r.reqId===id).reduce((n,r)=>n+(r[k] || 0),0))]).filter(([,n])=>n>0)):{};
  return {col,d,place,left};
}
// Eigen dorpen, het dichtstbijzijnde eerst. Het dorp dat hulp vraagt valt af.
function origins(v,me,d) {
  const seen=new Set(),known=d.x!=null;
  return v.villages(me).filter(p=>{
    const key=p.x+'|'+p.y;
    return !seen.has(key) && seen.add(key) && !(known && p.x===d.x && p.y===d.y);
  }).map(p=>({...p,far:known?dist(p,d):0})).sort((a,b)=>a.far-b.far);
}

export function open(v,me,key) {
  const [,,kind,id,next]=key.split(':'),L=v.L;
  if (kind==='who') return whoForm(v,[id,next].join(':'));
  if (kind==='sitter') return openSitter(v,me);
  if (kind==='claim') return openClaim(v);
  if (kind==='settle') return openGo(v,me,id);
  if (kind==='attack') return openAttack(v,me) || whoForm(v,'attack:new');
  const {col,d,place,left}=target(v,me,kind,id),title=L('f.toTitle',{to:place});
  if (col==='goals') return modal(key,place,[field(L('f.gift'),input('n',{placeholder:'5000'}))]);
  const own=(d.memberId || d.by)===me.id;
  if (col==='resreq' && own) return message(L('hq'),L('f.own'));
  if (col==='resreq' && !Object.keys(left).length) return message(L('hq'),L('f.enough'));
  const list=origins(v,me,d);
  if (!list.length) return own?message(L('hq'),L('f.own')):whoForm(v,kind+':'+id);
  const from=field(L('f.from'),select('from',list.map((p,i)=>({label:(clean(p.name,60)+' '+fmtXY(p)).trim(),value:p.x+'|'+p.y,default:!i,
    ...(d.x!=null?{description:L('f.far',{n:v.N(p.far)})}:{})}))));
  if (col==='resreq') return modal(key,title,[from,...Object.keys(left).map(k=>
    field(say(v.lang,'res.'+k),input(k,{required:false,placeholder:L('f.left',{n:v.N(left[k])}).slice(0,100)})))]);
  const tribe=v.tribe(me),speed=kind==='crop'?merchants(tribe,1):units(tribe).length;
  const arrive=field(L('f.arrive'),input('at',{required:!speed,max_length:19,placeholder:'14:35:20'}),L(speed?'f.arriveP':'f.arriveNeed'));
  if (kind==='crop') return modal(key,title,[from,field(say(v.lang,'res.crop'),input('n',{placeholder:'6000'})),arrive]);
  // Verdedigers bovenaan; belegeringstuig, leiders en kolonisten gaan nooit mee als hulp.
  const cls=UNIT_CLASS[tribe] || [],rank={inf:0,cav:0,atk:1,scout:2};
  const troops=cls.map((c,i)=>({c,i})).filter(u=>u.c in rank).sort((a,b)=>rank[a.c]-rank[b.c] || a.i-b.i);
  return modal(key,title,[from,
    ...(troops.length?[field(L('f.unit'),select('unit',troops.map(({i},n)=>({label:say(v.lang,'unit.'+tribe+'.'+i),value:String(i),default:!n}))),L('f.unitP'))]:[]),
    field(L('f.count'),input('n',{placeholder:'200'})),arrive]);
}

// write voert wijzigingen uit en geeft het eerste resultaat terug: {id, v, data}, met alle resultaten in all.
export function submit(v,me,key,fields,write,c) {
  const [,,kind,id,next]=key.split(':'),L=v.L;
  if (kind==='who') return who(v,me,[id,next].join(':'),fields,write);
  if (kind==='sitter') return submitSitter(v,me,fields,write,c);
  if (kind==='claim') return submitClaim(v,me,fields,write,c);
  if (kind==='settle') return submitGo(v,me,id,fields,write);
  if (kind==='attack') return submitAttack(v,me,fields,write,c);
  const {col,d,left}=target(v,me,kind,id),add=(col,data)=>write([{op:'set',col,data}]);
  const undo=(col,id)=>button(L('f.undo'),'ah:'+col+':'+id+':0:undo'),more=button(L('f.more'),key,1);
  const ok=(lines,buttons)=>message(L('f.saved'),lines.filter(Boolean).join('\n'),buttons,0x277f78);
  if (col==='goals') {
    const n=amount(fields.n);
    requireThat(n>0,'Gebruik een positief, heel aantal.');
    const row=add('donations',{goalId:id,amount:n,memberId:me.id});
    return ok([L('donateOk')],[undo('donations',row.id)]);
  }
  const pos=parseXY(fields.from),from=pos && origins(v,me,d).find(p=>p.x===pos.x && p.y===pos.y);
  requireThat(from,'Gebruik de coördinaten van een dorp dat aan je profiel gekoppeld is.');
  const start={fromName:from.name || '',fx:from.x,fy:from.y},place=(clean(from.name,40)+' '+fmtXY(from)).trim();
  const tribe=v.tribe(me),world=v.s.worldSpeed || 1;
  if (col==='resreq') {
    const asked=Object.fromEntries(RES.map(k=>[k,amount(fields[k])]));
    requireThat(RES.some(k=>asked[k]>0),'Vul positieve aantallen grondstoffen in.');
    // Handelaren reizen vol, dus iets te veel sturen is gewoon. Het verzoek telt alleen wat er nog ontbrak.
    const data=Object.fromEntries(RES.map(k=>[k,Math.min(asked[k],left[k] || 0)]));
    if (!RES.some(k=>data[k]>0)) return message(L('hq'),L('f.enough'));
    const row=add('respledge',{...data,...start,memberId:me.id,reqId:id,sent:kind==='res',received:false});
    const trip=shipment(d,{...start},tribe,world);
    return ok([RES.filter(k=>data[k]).map(k=>v.N(data[k])+' '+resWord(v.lang,k)).join(' · ')+' · '+place,
      trip?L('f.guess',{dur:fmtDuration(trip.sec)}):'',RES.some(k=>asked[k]>data[k])?L('f.capped'):'',kind==='later'?L('pledgeOk'):''],
      [...(kind==='later'?[button(L('markSent'),'ah:respledge:'+row.id+':'+row.data.at+':sent',3)]:[]),undo('respledge',row.id)]);
  }
  const n=amount(fields.n);
  requireThat(n>0,'Gebruik een positief, heel aantal.');
  const i=Number(fields.unit),unit=kind!=='crop' && fields.unit!=null && UNIT_CLASS[tribe]?.[i]?units(tribe)[i]:null;
  const counts=Array.from({length:10},(_,k)=>unit && k===i?n:0);
  const report=v.list('troops').find(r=>r.memberId===me.id && r.x===from.x && r.y===from.y);
  const ts=unit?report?.ts ?? me.ts ?? 0:0,speed=unit?unit[1]:kind==='crop'?merchants(tribe,1)?.speed:0;
  const guess=speed?travelSec(from.far,speed,ts,world):NaN;
  let arrival=String(fields.at || '').trim()?future(fields.at,v):0;
  // Alleen een tijd die net voorbij is: de troepen zijn al aangekomen, niet pas morgen.
  if (kind!=='plan' && arrival>d.arrival && arrival-86400000>v.now-43200000 && /^\d\d:\d\d(:\d\d)?$/.test(fields.at.trim())) arrival-=86400000;
  requireThat(arrival || guess>0,'Vul de aankomsttijd in, want de looptijd is niet te schatten.');
  const sent=kind!=='plan',sec=guess>0?guess:0;
  const eta=arrival || (sent?v.now+sec*1000:d.arrival-30000);
  const sendAt=sent?Math.min(v.now,eta):eta-sec*1000;
  // Een plan moet nog kunnen. Wat al onderweg is, noteren we altijd, met een waarschuwing als het te laat komt.
  requireThat(sent || sec && sendAt>v.now && eta<=d.arrival,'De hulp komt te laat of de vertrektijd is voorbij. Standaard rekent de tool met 30 seconden marge.');
  const row=add('defense_resp',{memberId:me.id,callId:id,...start,...(kind==='crop'?{units:0,crop:n}:{units:n,crop:0,
    ...(unit?{...Object.fromEntries(counts.map((c,k)=>['u'+(k+1),c])),...defensePoints(tribe,counts)}:{})}),
    unit:unit?unit[0]:kind==='crop'?'Handelaren':'Exacte looptijd',speed:speed || 6,ts,...(!speed?{exact:Math.max(1,Math.round((eta-sendAt)/1000))}:{}),sendAt,eta,sent});
  const what=v.N(n)+' '+(kind==='crop'?resWord(v.lang,'crop'):unit?say(v.lang,'unit.'+tribe+'.'+i):L('f.troops'));
  return ok([L(sent?'f.savedHelp':'f.savedPlan',{what:'**'+what+'**',from:place,send:stamp(sendAt),eta:stamp(eta)}),
    arrival?'':L('f.guess',{dur:fmtDuration(sec)}),eta>d.arrival?L('f.late'):''],
    [...(sent?[]:[...gameButton(v.helpLink(me.id,row.data),v.lang),button(L('markSent'),'ah:defense_resp:'+row.id+':'+row.v+':sent',3)]),more,undo('defense_resp',row.id)]);
}

function who(v,me,rest,fields,write) {
  const L=v.L,text=String(fields.who || '').trim(),at=parseXY(text),p=v.player(text);
  const save=data=>write([{op:'merge',col:'members',id:me.id,data}]);
  const go=opener(v,rest);
  if (p) {
    save({uid:p.uid,tribe:null});
    return message(L('f.whoOk',{name:clean(p.name,40),n:v.N(p.villages)}),nextStep(v,rest),[go],0x277f78);
  }
  if (!at || p===null) return message(L('hq'),L('f.whoNo'),[opener(v,'who:'+rest)],0xb13c31);
  save({villages:[...(me.villages || []).filter(q=>q.x!==at.x || q.y!==at.y),{x:at.x,y:at.y,name:''}],...(fields.tribe?{tribe:Number(fields.tribe)}:{})});
  return message(L('f.saved'),L('f.whoAdded',{xy:fmtXY(at)})+'\n'+nextStep(v,rest),[go],0x277f78);
}
