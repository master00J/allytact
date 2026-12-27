import { createHash } from 'node:crypto';
import { troopBookings } from '../public/war.js';
import { villageIndex } from '../public/paste.js';
import { dist, estimateTrip, fmtXY, parseXY, toLocalInput, helpWorth, sendLink, plannedUnits, PLAYABLE } from '../public/calc.js';
import { coverage } from '../public/threats.js';
import { ATTACK } from './window.mjs';
import { sitterSpan } from '../public/sitters.js';
import { claimOpen,claimState,claimTakes } from '../public/settle.js';
import { say, sayNum, resWord, cmd, botLang, NUMBERS } from './text.mjs';

export const stamp = ms => '<t:'+Math.floor(ms/1000)+':f> · <t:'+Math.floor(ms/1000)+':R>';
export const clean = (v,limit=250) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ')
  .replace(/@/g,'＠').replace(/https?:\/\//gi,'https∶//').replace(/[<>\x60*_~|\\[\]]/g,'').slice(0,limit).trim();
export const signature = v => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,24);
export const noPing = {parse:[],replied_user:false};
// Namen van de slash-opties; de vertaling staat in discord-options.js.
export const resourceNames = { wood:'hout', clay:'klei', iron:'ijzer', crop:'graan' };
export const button = (label,id,style=2) => ({type:2,style,label:label.slice(0,80),custom_id:id});
const rows = buttons => [buttons.slice(0,5),buttons.slice(5,10)].filter(r=>r.length).map(components=>({type:1,components}));
const colors = {defense:0xc95145,ops:0xbb732b,events:0x277f78,polls:0x725ec0,goals:0xb97826};
const sum = (rs,k) => rs.reduce((n,r)=>n+(r[k] || 0),0);
export const message = (title,description,buttons=[],color=0x4863bd) => ({
  content:'', allowed_mentions:noPing, embeds:[{title:title.slice(0,245),description:description.slice(0,3900) || '–',color}], components:rows(buttons)
});
// Linkknop naar de verzamelplaats in Travian. Discord wil een nette URL, dus de haken worden gecodeerd.
export const gameButton = (url,lang='nl') => url ? [{type:2,style:5,label:say(lang,'openGame'),url:url.replace(/\[/g,'%5B').replace(/\]/g,'%5D')}] : [];
// Een sitteraanvraag: van wanneer tot wanneer, wat er moet gebeuren en de uitleg van het lid.
export const span = (v,ms) => sitterSpan(ms,NUMBERS[v.lang]);
const exact = ms => '<t:'+Math.floor(ms/1000)+':f>';
export const sitterPeriod = (v,d) => v.L('si.when',{from:exact(d.start),to:exact(d.end)})+' · '+span(v,d.end-d.start);
export const sitterBrief = (v,d) => [sitterPeriod(v,d),d.duties?.length?v.L('si.do',{list:d.duties.map(k=>v.L('sit.do.'+k)).join(', ')}):'',d.note?'> '+clean(d.note,300):''].filter(Boolean).join('\n');
export const sitterButton = (v,d,label,answer,style=2) => button(v.L(label),'ah:sitters:'+d.id+':0:'+answer,style);
// Iedereen kan het overnemen. Daarna bevestigt het lid dat de sitter in Travian staat.
function sitterCard(v,d,live) {
  const L=v.L,who=d.sitter?v.name(d.sitter):'',press=(...a)=>sitterButton(v,d,...a);
  return message((live?'':L('closed'))+L(who?'si.for':'si.title',{name:v.name(d.memberId)}),
    [sitterBrief(v,d),who?'**'+L(d.placed?'si.placed':'si.taken',{name:who})+'**':live?L('si.call',{btn:L('si.take')}):''].filter(Boolean).join('\n\n'),
    !live?[]:!who?[press('si.take','take',3)]:[...(d.placed?[]:[press('si.set','set',3)]),press('si.drop','drop')],
    !live?0x747b83:who?0x277f78:0x725ec0);
}
// Een plek voor een nieuw dorp (zie settle.mjs): wat er nu geldt en de knoppen die daarbij horen.
export const claimLines = (v,d,state) => [d.type?v.L('claim.'+d.type):'',
  ['claimed','over'].includes(state) && d.until?v.L('cl.until',{when:stamp(d.until)}):['sent','landed'].includes(state)?v.L('cl.eta',{when:stamp(d.eta)}):'',
  state==='landed'?v.L('cl.landed'):state==='taken'?v.L('cl.built',{name:v.villageAt(d).name}):'',d.note?'> '+clean(d.note,200):''].filter(Boolean).join('\n');
export const claimButtons = (v,d,state) => {
  const press=(label,answer,style=2)=>button(v.L(label),'ah:claims:'+d.id+':0:'+answer,style),go=(label,style)=>button(v.L(label),'ah:invul:settle:'+d.id,style);
  return claimTakes(state)?[press('cl.take','take',3)]:state==='claimed'?[go('cl.go',3),press('cl.extend','extend'),press('cl.drop','drop')]:state==='sent'?[go('cl.fix',2)]:[];
};
function claimCard(v,d) {
  const state=v.claim(d),who=d.for?v.name(d.for):'';
  return message(v.L('cl.t.'+state,{name:who,xy:fmtXY(d)}),[claimLines(v,d,state),claimTakes(state)?v.L('cl.call',{btn:v.L('cl.take')}):''].filter(Boolean).join('\n\n'),
    claimButtons(v,d,state),{free:0x4863bd,over:0xb97826,claimed:0xb97826,taken:0x747b83}[state] ?? 0x277f78);
}
// Dorpen op speler, dorpen op plaats en spelers op naam. Eén keer per dagkaart, want een wereld telt tienduizenden dorpen.
const books=new WeakMap();
function bookOf(world) {
  const rows=world?.villages || [];
  if (books.get(rows)?.size===rows.length) return books.get(rows);
  const byUid=new Map(),byXY=new Map(),byName=new Map();
  let index;
  for (const r of rows) {
    if (!byUid.has(r[5])) byUid.set(r[5],[]);
    byUid.get(r[5]).push(r);
    byXY.set(r[0]+'|'+r[1],r);
    const name=String(r[6] || '').toLowerCase();
    if (name && !byName.has(name)) byName.set(name,r);
  }
  const book={size:rows.length,of:uid=>byUid.get(uid) || [],at:p=>byXY.get(p.x+'|'+p.y),named:name=>byName.get(String(name || '').trim().toLowerCase()),
    index:()=>index ||= villageIndex(rows.map(r=>({x:r[0],y:r[1],name:r[4] || '',player:r[6] || '',uid:r[5]})))};
  books.set(rows,book);
  return book;
}
// Eén weergave per taal. as(taal) geeft dezelfde gegevens in een andere taal.
// allied: hulp van coalitiepartners op de eigen oproepen, per oproep (partnerHelp in cloud/coalition.mjs).
export const viewOf = (db,world,now=Date.now(),host='',lang='nl',views=new Map(),allied={},pledges=[]) => {
  lang=botLang(lang) || 'nl';
  if (views.has(lang)) return views.get(lang);
  const L=(k,vars)=>say(lang,k,vars), N=n=>sayNum(lang,n);
  // Een commando zoals het op de server van de alliantie heet, ook in een antwoord in een andere taal.
  const run=sub=>cmd(db.discord?db.discord.lang:lang,sub);
  const cache={},book=bookOf(world);
  const get=(col,id)=>db.docs[col]?.[id]?.data;
  const list=col=>cache[col] ||= Object.entries(db.docs[col] || {}).flatMap(([id,r])=>r.data?[{...r.data,id}]:[]);
  const people=list('members').filter(m=>m.approved);
  const name=id=>clean(get('members',id)?.name || L('oldMember'),40);
  const s=get('settings','alliance') || {};
  const villages=m=>{
    const mine=(m.uid?book.of(m.uid):[]).map(v=>({x:v[0],y:v[1],name:v[4],pop:v[9]}));
    return [...mine,...(m.villages || []).filter(v=>!mine.some(k=>k.x===v.x && k.y===v.y))];
  };
  // Het volk van een lid: eigen keuze, anders dat van zijn dorpen op de dagkaart. 0 als het onbekend is.
  const tribe=m=>{
    const k=Number(m.tribe) || (m.uid && book.of(m.uid)[0]?.[2]) || 0;
    return PLAYABLE.includes(k)?k:0;
  };
  // Een speler op de dagkaart, op naam of op de coördinaten van een dorp. undefined: niet gevonden, null: geen speler.
  const player=text=>{
    const at=parseXY(text),hit=at?book.at(at):book.named(text);
    if (!hit) return undefined;
    return hit[5] && hit[2]!==5?{uid:hit[5],name:hit[6],villages:book.of(hit[5]).length}:null;
  };
  // Het dorp op een plek, van de dagkaart of door een lid zelf ingevuld, en hoe een claim er daardoor voor staat.
  const villageAt=p=>{
    const hit=book.at(p),m=hit?null:people.find(m=>(m.villages || []).some(r=>r.x===p.x && r.y===p.y));
    return hit?{uid:hit[5],player:hit[6],name:clean(hit[6],40)}:m?{uid:Number(m.uid) || -1,member:m.id,player:m.name,name:clean(m.name,40)}:undefined;
  };
  const claim=d=>claimState(d,villageAt(d),get('members',d.for),now);
  const time=toLocalInput(now,s.tzOffset || 0), day=time.slice(0,10);
  const replies=new Map();
  for (const r of list('responses')) {
    if (!get('members',r.by)?.approved) continue;
    const k=[r.topic,r.targetId,r.round].join(':');
    if (!replies.has(k)) replies.set(k,[]);
    replies.get(k).push(r);
  }
  const responses=(col,d)=>replies.get([col,d.id,d.round || 1].join(':')) || [];
  const has=(col,d,id)=>responses(col,d).some(r=>r.by===id);
  const tasks=id=>list('tasks').filter(t=>[id,'iedereen'].includes(t.assignee) && !t.done && !has('tasks',t,id));
  const donated=g=>(g.current || 0)+sum(list('donations').filter(r=>r.goalId===g.id),'amount');
  const current=(col,d)=>d && ({
    defense:()=>d.status!=='gesloten' && d.arrival>now,
    events:()=>!d.closed && (d.end || d.start)>now,
    polls:()=>!d.closed && (!d.deadline || d.deadline>now),
    ops:()=>d.status!=='afgerond' && d.landing+3600000>now,
    tasks:()=>!d.done, resreq:()=>d.status!=='klaar',
    sitters:()=>d.status!=='gesloten' && d.end>now,
    claims:()=>claimOpen(claim(d)),
    goals:()=>d.metric==='donation' && donated(d)<d.target,
    announcements:()=>true,
    // Wie nog nooit is toegelaten. Een gepauzeerd of vertrokken lid is geen nieuwe aanmelding.
    members:()=>!d.approved && !d.managed && !d.admitted && !d.left
  })[col]?.();
  // Een geheime operatie komt in geen enkele lijst of telling. Wie een golf heeft, krijgt een privébericht.
  const open=col=>list(col).filter(r=>current(col,r) && !r.secret);
  const report=()=>{
    const all=people.flatMap(villages);
    const growth=people.map(m=>world?.growth?.[m.uid]?.d1).filter(Number.isFinite);
    const lines=[
      L('rep.totals',{members:N(people.length),villages:N(all.length),pop:N(sum(all,'pop'))}),
      world?.day?L('rep.map',{day:world.day})+(growth.length?L('rep.growth',{n:N(growth.reduce((a,b)=>a+b,0))}):''):L('rep.noMap'),
      '', '**'+L('rep.ahead')+'**',
      L('rep.fight',{d:open('defense').length,o:open('ops').length}),
      L('rep.res',{r:open('resreq').length,p:open('polls').length}),
      ...(list('supply').some(x=>x.status!=='gestopt')?[L('rep.supply',{n:list('supply').filter(x=>x.status!=='gestopt').length})]:[]),
      L('rep.events',{n:open('events').filter(e=>e.start<now+86400000).length}),
      L('rep.tasks',{n:open('tasks').filter(t=>t.assignee==='iedereen' && responses('tasks',t).length<people.length).length}),
      '', L('rep.use',{tasks:run('taken'),agenda:run('agenda')})
    ];
    return message(clean(s.name || L('alliance'),50)+' · '+day,lines.join('\n'));
  };
  // Wat er nog ontbreekt aan een oproep, na de hulp die op tijd komt. null: daar is niet om gevraagd.
  // Dezelfde telling als op de website, met de hulp van coalitiepartners erbij.
  const worth=(r,vs)=>helpWorth(r,vs,id=>tribe(get('members',id) || {}));
  const gapOf=(d,replies)=>{
    const {targets,timely}=coverage(d,replies,now,worth),left=k=>targets.find(g=>g.key===k)?.missing ?? null;
    return {promised:sum(timely,'units'),helpers:timely.length,defenders:left('units'),crop:left('crop'),def:left('points')};
  };
  const missing=d=>gapOf(d,[...list('defense_resp').filter(r=>r.callId===d.id),...(allied[d.id] || [])]);
  // Wie er aanvalt en met hoeveel golven, voor zover bekend.
  const foe=d=>[d.attacker || d.ax!=null?L('at.attacker',{name:[clean(d.attacker,40),d.ax!=null?fmtXY({x:d.ax,y:d.ay}):''].filter(Boolean).join(' ')}):'',
    d.waves>1?L('at.waves',{n:N(d.waves)}):''].filter(Boolean);
  // Een aanmelding. Iedereen kan elke naam invullen, dus de kaart toont wat de dagkaart over die naam weet.
  function joinCard(d) {
    if (!d || d.managed) return message(L('dc.topic.members'),L('join.gone'),[],0x747b83);
    const who=clean(d.name,40),key='ah:members:'+d.id+':0:';
    if (!current('members',d)) return message(L('join.ok',{name:who}),L('join.okP'),[],0x277f78);
    const hit=d.uid?book.of(d.uid)[0]:book.named(d.name),all=hit?book.of(hit[5]):[];
    const kept=people.find(m=>m.managed && m.name.toLowerCase()===d.name.toLowerCase());
    return message(L('join.title',{name:who}),[
      ...(world?.villages?[hit?L('join.map',{n:N(all.length),pop:N(all.reduce((n,r)=>n+(r[9] || 0),0)),tag:clean(hit[8],20) || '–'}):L('join.notMap')]:[]),
      ...(kept?[L('join.takes',{name:clean(kept.name,40),role:L('rank.'+kept.role)})]:[]),'',L('join.check')
    ].join('\n').trim(),[button(L('join.yes'),key+'admit',3),button(L('join.no'),key+'refuse',4)]);
  }
  function card(col,d,personal=false) {
    if (col==='members') return joinCard(d);
    if (!d || d.removed) return message(L('gone'),L('goneP'),[],0x747b83);
    const live=current(col,d), votes=responses(col,d);
    if (col==='sitters') return sitterCard(view,d,live);
    if (col==='claims') return claimCard(view,d);
    // Een knop die meteen een invulvenster opent (zie forms.mjs).
    const fill=(label,kind,style)=>button(L(label),'ah:invul:'+kind+':'+d.id,style);
    let title=clean(d.title || L('dc.topic.'+col)), text=[], buttons=[];
    const key='ah:'+col+':'+d.id+':'+(d.round || 1)+':';
    if (col==='announcements') {
      text=[clean(d.body,2800),L('readN',{name:name(d.by),n:votes.length})];
      buttons=[button(L('read'),key+'read',3)];
    } else if (col==='events') {
      text=[stamp(d.start),clean(d.location),...['yes','maybe','no'].map(v=>L('ballot.'+v)+' · '+votes.filter(r=>r.choice===v).length)];
      buttons=['yes','maybe','no'].map((v,i)=>button(L('ballot.'+v),key+v,[3,2,4][i]));
    } else if (col==='polls') {
      text=[d.deadline?L('closes',{when:stamp(d.deadline)}):'',...d.options.map((o,i)=>(i+1)+'. '+clean(o,100)+' · '+votes.filter(r=>r.choice===o).length)];
      buttons=d.options.map((o,i)=>button((i+1)+'. '+(clean(o,68)||L('option')),key+i,1));
    } else if (col==='tasks') {
      text=[d.due?L('due',{date:d.due}):L('noDue'),d.assignee==='iedereen'?L('doneOf',{n:votes.length,m:people.length}):L('forYou'),personal?clean(d.note):''];
      buttons=[button(L('done'),key+'done',3)];
    } else if (col==='defense') {
      const gap=missing(d);
      title=L('defTitle',{name:name(d.memberId)});
      text=[clean(d.vName)+' '+fmtXY(d),L('arrival',{when:stamp(d.arrival)}),...foe(d),
        gap.def!=null?L('needDef.'+(['inf','cav'].includes(d.vs)?d.vs:'mix'),{n:N(gap.def)})
          :gap.defenders!=null?L('needUnits',{n:N(gap.defenders)}):L('promised',{n:N(gap.promised)}),
        gap.crop!=null?L('needCrop',{n:N(gap.crop)}):'',live?L('useCode',{cmd:run('hulp'),id:d.id}):''];
      buttons=[fill('f.sent','sent',3),fill('f.plan','plan',1),...(d.needCrop?[fill('f.cropSent','crop',2)]:[]),button(L('at.btn'),ATTACK)];
    } else if (col==='ops') {
      title=L('opTitle',{name:clean(d.name)});
      const parts=list('ops_part').filter(r=>r.opId===d.id);
      text=[clean(d.target)+' '+fmtXY({x:d.tx,y:d.ty}),L('landing',{when:stamp(d.landing)}),L('waves',{a:parts.filter(p=>p.sent).length,b:parts.length}),L('useCode',{cmd:run('operaties'),id:d.id})];
    } else if (col==='resreq') {
      title=L('resTitle',{name:name(d.memberId || d.by)});
      const gifts=list('respledge').filter(r=>r.reqId===d.id);
      text=[d.x!=null?clean(d.vName)+' '+fmtXY(d):'',d.deadline?L('before',{when:stamp(d.deadline)}):'',
        ...Object.keys(resourceNames).filter(k=>d[k]).map(k=>L('needRes',{n:N(Math.max(0,d[k]-sum(gifts,k))),res:resWord(lang,k)})),
        live?L('useCode',{cmd:run('toezeggen'),id:d.id}):''];
      buttons=[fill('f.sent','res',3),fill('f.plan','later',1)];
    } else if (col==='goals') {
      text=[L('goalProgress',{a:N(donated(d)),b:N(d.target)}),L('goalLeft',{n:N(Math.max(0,d.target-donated(d)))}),live?L('useCode',{cmd:run('bijdrage'),id:d.id}):L('goalDone')];
      buttons=[fill('f.gave','gift',3)];
    }
    return message((live?'':L('closed'))+title,text.filter(Boolean).join('\n'),live?buttons:[],live?colors[col]:0x747b83);
  }
  // Hulpvraag van een coalitiepartner. Wat de eigen leden toezeggen staat in de coalitie, niet hier.
  function partnerCard(p,live) {
    if (!p) return message(L('gone'),L('goneP'),[],0x747b83);
    const a=p.alert,vs=['inf','cav'].includes(a.vs)?a.vs:'mix',gap=gapOf(a,p.pledges.map(r=>({...r,_a:true})));
    const text=[clean(a.vName)+' '+fmtXY(a),L('arrival',{when:stamp(a.arrival)}),
      gap.def!=null?L('needDef.'+vs,{n:N(gap.def)}):gap.defenders!=null?L('needUnits',{n:N(gap.defenders)}):'',
      gap.crop!=null?L('needCrop',{n:N(gap.crop)}):'',
      L('coalPledged',{n:N(gap.helpers)}),L('coalVia',{name:clean(p.coalition,60)}),live?L('coalHelp'):''];
    const url=sendLink(host,{x:a.x,y:a.y,move:'reinforce',units:[]});
    return message((live?'':L('closed'))+L('coalTitle',{tag:clean(a.tag,12),name:clean(a.owner || a.who,40)}),text.filter(Boolean).join('\n'),live?gameButton(url,lang):[],live?0x277f78:0x747b83);
  }
  // Vertrekdorp in het spel (newdid), alleen als het dorp volgens de kaart van dit lid is.
  const did=(id,p)=>{
    const uid=get('members',id)?.uid,v=uid && book.at({x:p.fx,y:p.fy});
    return v && v[5]===uid ? v[3] : 0;
  };
  const travianLink=(id,p,x,y,move)=>sendLink(host,{x,y,move,units:plannedUnits(p) || [],hero:p.hero,did:did(id,p)});
  const helpLink=(id,p)=>{ const call=get('defense',p.callId);return travianLink(id,p,call.x,call.y,'reinforce'); };
  const departures=id=>{
    const items=[];
    for (const p of list('ops_part').filter(p=>p.memberId===id && !p.sent)) {
      const op=get('ops',p.opId);
      if (!current('ops',op)) continue;
      const sec=estimateTrip(dist({x:p.fx,y:p.fy},{x:op.tx,y:op.ty}),p,s.worldSpeed || 1);
      const departure=op.landing+((p.offset || 0)-sec)*1000;
      items.push({key:'ops_part',id:p.id,time:departure,title:clean(op.name)+' · '+fmtXY({x:p.fx,y:p.fy}),rev:db.docs.ops_part[p.id].v,link:travianLink(id,p,op.tx,op.ty,'attack')});
    }
    // Hulp uit een aanvaarde opdracht voor een ander account verstuurt de sitter (via).
    for (const p of list('defense_resp').filter(p=>(p.via || p.memberId)===id && !p.sent)) {
      const call=get('defense',p.callId);
      if (current('defense',call)) items.push({key:'defense_resp',id:p.id,time:p.sendAt,title:L('depDef',{to:fmtXY(call),from:fmtXY({x:p.fx,y:p.fy})}),rev:db.docs.defense_resp[p.id].v,link:helpLink(p.memberId,p)});
    }
    return items.sort((a,b)=>a.time-b.time);
  };
  // Alles wat de dagkaart over een speler weet, voor een vijandprofiel. Een regio bestaat alleen op speciale werelden.
  const known=({uid,player})=>{
    const rows=book.of(uid || book.named(player)?.[5]),[r]=rows;
    return r && r[2]!==5?{uid:r[5],player:r[6],tid:r[2],aid:r[7],tag:r[8] || '',villages:rows.map(x=>({x:x[0],y:x[1],name:x[4],pop:x[9]}))}:null;
  };
  const regionAt=p=>book.at(p)?.[11] || '';
  let reserved;
  const bookings=()=>reserved ??= troopBookings(list,{now,worldSpeed:s.worldSpeed || 1,pledges});
  const view={lang,L,N,run,known,regionAt,growth:world?.growth || {},hist:world?.hist || {},list,get,people,name,s,villages,tribe,player,villageAt,claim,index:book.index,missing,foe,helpLink,tasks,current,open,card,partnerCard,report,has,departures,day,time,now,bookings,
    as:l=>viewOf(db,world,now,host,l,views,allied,pledges)};
  views.set(lang,view);
  return view;
};
