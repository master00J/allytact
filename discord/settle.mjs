// Nieuwe dorpen in Discord: een lege vallei claimen, doorgeven dat de kolonisten weg zijn en zien wie waarheen gaat.
// De regels staan in domain.mjs, de toestand van een plek in public/settle.js.
import { requireThat } from '../domain.mjs';
import { CLAIM_DAYS,CLAIM_TYPES } from '../public/policy.js';
import { dist,fmtDuration,fmtXY,parseXY } from '../public/calc.js';
import { claimId,claimTakes,settlerSec } from '../public/settle.js';
import { button,claimButtons,claimLines,message,span,stamp } from './cards.mjs';
import { CLAIM,FORM,field,input,modal,moment,select } from './window.mjs';

const DAY=86400000,LENGTHS=[3,7,14,30],GREEN=0x277f78,GREY=0x747b83,RED=0xb13c31;
const SOON='Gesloten of gewijzigd. Bekijk het nieuwe bericht.',TAKEN='Deze plek is al gereserveerd.';
const all=v=>button(v.L('cl.all'),'ah:pagina:claims:0');
const again=v=>button(v.L('cl.again'),CLAIM,1);
// Wat een lid ziet over de eigen plek, met de stap die nog ontbreekt.
function ownView(v,d,title='cl.mineT') {
  const state=v.claim(d);
  return message(v.L(state==='sent'?'cl.gone':title,{xy:fmtXY(d)}),[claimLines(v,d,state),state==='claimed'?v.L('cl.mineP',{btn:v.L('cl.go')}):''].filter(Boolean).join('\n\n'),
    [...claimButtons(v,d,state),all(v)],GREEN);
}
// Waarom een plek niet te claimen is, of niets.
function blocked(v,p,d) {
  const there=v.villageAt(p);
  if (there) return v.L('cl.built',{name:there.name});
  return d && !claimTakes(v.claim(d))?v.L('cl.already',{name:v.name(d.for)}):'';
}

export function openClaim(v) {
  const L=v.L;
  return modal(CLAIM,L('cl.btn'),[
    field(L('cl.where'),input('xy',{placeholder:'12|-34',max_length:40})),
    field(L('cl.type'),select('type',CLAIM_TYPES.map((k,i)=>({label:L('claim.'+k),value:k,default:!i})))),
    field(L('cl.who'),select('who',['me','tip'].map((k,i)=>({label:L('cl.'+k),value:k,default:!i})))),
    field(L('cl.days'),select('days',LENGTHS.map(n=>({label:span(v,n*DAY),value:String(n),default:n===CLAIM_DAYS}))),L('cl.daysP')),
    field(L('cl.note'),input('note',{required:false,max_length:200}),L('cl.noteP'))
  ]);
}
export function submitClaim(v,me,fields,write,c) {
  const L=v.L,p=parseXY(fields.xy),one=k=>String([].concat(fields[k] ?? [])[0] ?? '');
  requireThat(p && Math.max(Math.abs(p.x),Math.abs(p.y))<=200,'Vul geldige coördinaten in.');
  const type=one('type'),days=Number(one('days')),mine=one('who')!=='tip';
  requireThat(CLAIM_TYPES.includes(type) && LENGTHS.includes(days),'Ongeldige invoer.');
  const old=v.list('claims').find(d=>d.x===p.x && d.y===p.y);
  if (old && old.for===me.id && !claimTakes(v.claim(old)) && !v.villageAt(p)) return ownView(v,old);
  const why=blocked(v,p,old);
  if (why) return message(L('cl.t.taken',{xy:fmtXY(p)}),why,[again(v),all(v)],RED);
  requireThat(mine || !old,'Deze plek staat al op de kaart.',409);
  const until=v.now+days*DAY,note=String(fields.note || '').trim();
  // Op een vrije of verlopen plek neemt het lid de bestaande melding over.
  const row=write([old?{op:'merge',col:'claims',id:old.id,data:{for:me.id,until}}
    :{op:'set',col:'claims',id:claimId(p),data:{x:p.x,y:p.y,type,note,for:mine?me.id:'',...(mine?{until}:{})}}]);
  const d={...row.data,id:row.id};
  if (mine) return ownView(v,d);
  const room=c.routes?.claims?.channel;
  return message(L('cl.tipT',{xy:fmtXY(p)}),[claimLines(v,d,'free'),room?L('cl.inRoom',{room:'<#'+room+'>'}):L('cl.inTool')].join('\n\n'),[again(v),all(v)],GREEN);
}

const origins=(v,me,d)=>v.villages(me).map(p=>({...p,far:dist(p,d)})).filter(p=>p.far>0).sort((a,b)=>a.far-b.far);
const trip=(v,me,p,d)=>settlerSec(p,d,v.tribe(me),v.list('troops').find(r=>r.memberId===me.id && r.x===p.x && r.y===p.y)?.ts ?? me.ts ?? 0,v.s.worldSpeed || 1);
function own(v,me,id) {
  const d=v.get('claims',id);
  requireThat(d && ['claimed','sent'].includes(v.claim(d)),SOON,409);
  requireThat(d.for===me.id,TAKEN,403);
  return {...d,id};
}
export function openGo(v,me,id) {
  const L=v.L,d=own(v,me,id),list=origins(v,me,d),known=list.length && trip(v,me,list[0],d)>0;
  return modal(FORM+'settle:'+id,L('cl.goT',{xy:fmtXY(d)}),[
    ...(list.length?[field(L('f.from'),select('from',list.map((p,i)=>({label:((p.name || '')+' '+fmtXY(p)).trim().slice(0,100),value:p.x+'|'+p.y,default:!i,description:L('f.far',{n:v.N(p.far)})}))))]:[]),
    field(L('f.arrive'),input('at',{required:!known,max_length:19,placeholder:'14:35:20'}),L(known?'f.arriveP':'f.arriveNeed'))
  ]);
}
export function submitGo(v,me,id,fields,write) {
  const L=v.L,d=own(v,me,id),pos=parseXY([].concat(fields.from ?? [])[0]),from=pos && origins(v,me,d).find(p=>p.x===pos.x && p.y===pos.y);
  const sec=from?trip(v,me,from,d):0,text=String(fields.at || '').trim();
  requireThat(text || sec,'Vul de aankomsttijd in, want de looptijd is niet te schatten.');
  let eta=v.now+sec*1000;
  if (text) {
    const {ms,clock}=moment(text,v);
    eta=clock && ms<=v.now?ms+DAY:ms;
  }
  write([{op:'merge',col:'claims',id,data:{sent:true,eta,...(from?{fromName:from.name || '',fx:from.x,fy:from.y}:{})}}]);
  const row={...v.get('claims',id),id};
  return message(L('cl.gone',{xy:fmtXY(d)}),[L('cl.eta',{when:stamp(eta)}),text?'':L('f.guess',{dur:fmtDuration(sec)})].filter(Boolean).join('\n'),[...claimButtons(v,row,'sent'),all(v)],GREEN);
}

export function pressClaim(v,me,id,answer,write) {
  const L=v.L,found=v.get('claims',id);
  requireThat(found,SOON);
  const d={...found,id},state=v.claim(d),xy=fmtXY(d),until=v.now+CLAIM_DAYS*DAY;
  const change=data=>{write([{op:'merge',col:'claims',id,data}]);return {...v.get('claims',id),id};};
  if (answer==='take') {
    if (d.for===me.id && !['over','settled','taken'].includes(state)) return ownView(v,d);
    const why=blocked(v,d,d);
    if (why) return message(L('cl.t.taken',{xy}),why,[again(v),all(v)],RED);
    return ownView(v,change({for:me.id,until}));
  }
  requireThat(d.for===me.id || answer==='drop' && d.for && me.role==='leider',TAKEN,403);
  if (answer==='extend') {
    requireThat(['claimed','over'].includes(state),SOON,409);
    return ownView(v,change({until}));
  }
  requireThat(answer==='drop','Onbekende actie.');
  // Een tip van een ander lid blijft staan. Een eigen claim verdwijnt.
  if (d.by!==d.for) change({for:''}); else write([{op:'delete',col:'claims',id}]);
  return message(L('hq'),L('cl.freed',{xy}),[again(v)],GREEN);
}

// Privéberichten voor wie een plek claimde: [sleutel, bericht, houdbaar tot].
export function* claimNews(v,id,since) {
  const L=v.L,now=v.now;
  for (const d of v.list('claims')) {
    if (d.for!==id) continue;
    const state=v.claim(d),xy=fmtXY(d),keep=(d.sent?d.eta:d.until || now)+15*DAY;
    if (state==='taken') yield ['claimlost:'+d.id+':'+(d.takenAt || d.at),message(L('cl.lostT',{xy}),L('cl.built',{name:v.villageAt(d).name}),[again(v),all(v)],RED),keep];
    if (state!=='claimed') continue;
    if (d.givenBy && d.takenAt>=since) yield ['claimfor:'+d.id+':'+d.takenAt,ownView(v,d,'cl.forT'),keep];
    if (d.until && d.until-DAY<=now && d.takenAt<now-3600000) yield ['claimsoon:'+d.id+':'+d.until,message(L('cl.soonT',{xy}),[claimLines(v,d,state),L('cl.soonP')].join('\n\n'),claimButtons(v,d,state),GREY),keep];
  }
}
