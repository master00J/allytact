// Een sitter aanvragen en overnemen in Discord. De afspraak staat in Allytact; het instellen doet het lid zelf in Travian.
// Er wordt nooit om een wachtwoord gevraagd: een sitter logt daar in met het eigen account.
import { requireThat } from '../domain.mjs';
import { SITTER_DUTIES } from '../public/policy.js';
import { toLocalInput } from '../public/calc.js';
import { button,message,sitterBrief,sitterButton as press,sitterPeriod,span } from './cards.mjs';
import { DO,SITTER,field,input,modal,moment,select } from './window.mjs';

const HOUR=3600000,LENGTHS=[12,24,48,72,96,120,168,240,336],GREEN=0x277f78,GREY=0x747b83;
const mine=(v,me)=>v.open('sitters').find(d=>d.memberId===me.id);
export const wantsSitter=(v,me)=>!mine(v,me);
// Wat het lid zelf ziet over de eigen aanvraag, met de stap die nog ontbreekt.
const stepText=(v,d)=>v.L('si.step',{name:v.name(d.sitter),set:v.L('si.set')});
function ownView(v,d) {
  const L=v.L,who=d.sitter?v.name(d.sitter):'';
  return message(who?L(d.placed?'si.placed':'si.taken',{name:who}):L('si.open'),[sitterBrief(v,d),who && !d.placed?stepText(v,d):''].filter(Boolean).join('\n\n'),
    [...(who && !d.placed?[press(v,d,'si.set','set',3)]:[]),...(who?[press(v,d,'si.other','drop')]:[]),press(v,d,'si.close','close')],GREEN);
}

export function openSitter(v,me) {
  const L=v.L,has=mine(v,me);
  if (has) return ownView(v,has);
  return modal(SITTER,L('si.btn'),[
    field(L('si.from'),input('start',{max_length:16,value:toLocalInput(v.now,v.s.tzOffset || 0).slice(0,16).replace('T',' ')}),L('si.fromP')),
    field(L('si.long'),select('hours',LENGTHS.map(h=>({label:span(v,h*HOUR),value:String(h),default:h===48}))),L('si.longP')),
    field(L('si.what'),select('duties',SITTER_DUTIES.map((k,i)=>({label:L('sit.do.'+k),value:k,default:i<2})),{required:false,min_values:0,max_values:SITTER_DUTIES.length})),
    field(L('si.note'),input('note',{style:2,required:false,max_length:300}),L('si.noteP'))
  ]);
}
export function submitSitter(v,me,fields,write,c) {
  const L=v.L,hours=Number([].concat(fields.hours)[0]);
  // Zonder privéberichten hoort het lid niet wanneer iemand het overneemt.
  const quiet=!Object.values(c.links || {}).some(l=>l.memberId===me.id && l.dm);
  requireThat(LENGTHS.includes(hours),'Kies een begin en een einde, met hoogstens 60 dagen ertussen.');
  // Het venster vult de huidige minuut in. Bij het versturen is die net voorbij.
  const start=Math.max(v.now,moment(fields.start,v).ms);
  const row=write([{op:'set',col:'sitters',data:{start,end:start+hours*HOUR,duties:SITTER_DUTIES.filter(k=>[].concat(fields.duties ?? []).includes(k)),note:String(fields.note || '').trim(),status:'open'}}]);
  const room=c.routes?.sitters?.channel;
  return message(L('si.asked'),[sitterBrief(v,row.data),[room?L('si.inRoom',{room:'<#'+room+'>'}):L('si.inTool'),quiet?L('si.tell',{warn:L('start.warn')}):''].filter(Boolean).join(' '),L('si.rule')].join('\n\n'),
    [...(quiet?[button(L('start.warn'),DO.warn,1)]:[]),press(v,{id:row.id},'si.close','close')],GREEN);
}

export function pressSitter(v,me,id,answer,write) {
  const L=v.L,d=v.get('sitters',id),change=data=>write([{op:'merge',col:'sitters',id,data}]);
  requireThat(d && v.current('sitters',d),'Gesloten of gewijzigd. Bekijk het nieuwe bericht.');
  const row={...d,id},owner=d.memberId===me.id,sits=d.sitter===me.id;
  if (answer==='take') {
    if (owner) return ownView(v,row);
    requireThat(!d.sitter || sits,'Iemand anders past al op dit account.',409);
    if (!sits) change({sitter:me.id});
    return message(L('si.tookT',{name:v.name(d.memberId)}),[sitterBrief(v,d),L('si.tookP',{name:v.name(d.memberId)})].join('\n\n'),[press(v,row,'si.drop','drop')],GREEN);
  }
  requireThat(owner || sits && answer==='drop','Dit kan alleen wie de sitter vroeg of de sitter zelf.',403);
  if (answer==='set') {
    requireThat(d.sitter,'Er is nog geen sitter.',409);
    if (!d.placed) change({placed:true});
    return message(L('hq'),L('si.setOk',{name:v.name(d.sitter)}),[],GREEN);
  }
  if (answer==='drop') {
    if (d.sitter) change({sitter:null});
    return message(L('hq'),L('si.dropped')+(owner && d.placed?' '+L('si.remove'):''),[],GREEN);
  }
  requireThat(answer==='close','Onbekende actie.');
  change({status:'gesloten'});
  return message(L('hq'),L('si.closed')+(d.placed?' '+L('si.remove'):''),[],GREEN);
}

// Privéberichten voor wie weg is en voor de sitter: [sleutel, bericht, houdbaar tot].
export function* sitterNews(v,id,since) {
  const L=v.L,now=v.now,DAY=24*HOUR;
  for (const d of v.list('sitters')) {
    if (![d.memberId,d.sitter].includes(id) || d.end<=now) continue;
    const owner=d.memberId===id,until=d.end+DAY,name=v.name(d.memberId);
    if (!v.current('sitters',d)) {
      if (!owner && d.upd>=since && d.upd>now-DAY) yield ['sitdone:'+d.id,message(L('si.doneT',{name}),L('si.doneP'),[],GREY),until];
      continue;
    }
    if (!owner) {
      if (d.placed && d.placedAt>=since) yield ['sitting:'+d.id+':'+d.placedAt+':'+d.start+':'+d.end,message(L('si.sitT',{name}),[sitterBrief(v,d),L('si.login')].join('\n\n'),[press(v,d,'si.drop','drop')],GREEN),until];
      continue;
    }
    if (d.placed) continue;
    const buttons=d.sitter?[press(v,d,'si.set','set',3),press(v,d,'si.other','drop')]:[press(v,d,'si.close','close')];
    if (d.sitter && d.takenAt>=since) yield ['sitter:'+d.id+':'+d.takenAt,message(L('si.taken',{name:v.name(d.sitter)}),[stepText(v,d),sitterPeriod(v,d)].join('\n\n'),buttons,GREEN),until];
    if (!d.sitter && d.leftAt>=since) yield ['sitleft:'+d.id+':'+d.leftAt,message(L('si.leftT'),L('si.leftP')+' '+L('si.remove'),buttons,0xb13c31),until];
    // Kort voor vertrek nog niet geregeld.
    if (d.start>now && d.start-6*HOUR<=now && Math.max(d.at,d.takenAt || 0)<now-HOUR) yield ['sitlate:'+d.id+':'+d.start,
      message(d.sitter?L('si.notSet',{name:v.name(d.sitter)}):L('si.lateT'),d.sitter?stepText(v,d):L('si.lateP',{when:'<t:'+Math.floor(d.start/1000)+':R>'}),buttons,0xb13c31),d.start+DAY];
  }
}
