import { createHash } from 'node:crypto';
import { dist, estimateTrip, fmtXY, fmtNum, toLocalInput, defenseValue, helpPoints, VS, sendLink, plannedUnits } from '../public/calc.js';
import { TOPICS } from '../public/discord-options.js';

export const stamp = ms => '<t:'+Math.floor(ms/1000)+':f> · <t:'+Math.floor(ms/1000)+':R>';
export const clean = (v,limit=250) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ')
  .replace(/@/g,'＠').replace(/https?:\/\//gi,'https∶//').replace(/[<>\x60*_~|\\[\]]/g,'').slice(0,limit).trim();
export const signature = v => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,24);
export const noPing = {parse:[],replied_user:false};
export const resourceNames = { wood:'hout', clay:'klei', iron:'ijzer', crop:'graan' };
const button = (label,id,style=2) => ({type:2,style,label:label.slice(0,80),custom_id:id});
const rows = buttons => [buttons.slice(0,5),buttons.slice(5,10)].filter(r=>r.length).map(components=>({type:1,components}));
const colors = {defense:0xc95145,ops:0xbb732b,events:0x277f78,polls:0x725ec0,goals:0xb97826};
const sum = (rs,k) => rs.reduce((n,r)=>n+(r[k] || 0),0);
export const message = (title,description,buttons=[],color=0x4863bd) => ({
  content:'', allowed_mentions:noPing, embeds:[{title:title.slice(0,245),description:description.slice(0,3900) || '–',color}], components:rows(buttons)
});
// Linkknop naar de verzamelplaats in Travian. Discord wil een nette URL, dus de haken worden gecodeerd.
export const gameButton = url => url ? [{type:2,style:5,label:'Openen in Travian',url:url.replace(/\[/g,'%5B').replace(/\]/g,'%5D')}] : [];
export const viewOf = (db,world,now=Date.now(),host='') => {
  const cache={};
  const get=(col,id)=>db.docs[col]?.[id]?.data;
  const list=col=>cache[col] ||= Object.entries(db.docs[col] || {}).flatMap(([id,r])=>r.data?[{...r.data,id}]:[]);
  const people=list('members').filter(m=>m.approved);
  const name=id=>clean(get('members',id)?.name || 'Oud lid',40);
  const s=get('settings','alliance') || {};
  const villages=m=>{
    const mine=(m.uid && world?.villages || []).filter(v=>v[5]===m.uid).map(v=>({x:v[0],y:v[1],name:v[4],pop:v[9]}));
    return [...mine,...(m.villages || []).filter(v=>!mine.some(k=>k.x===v.x && k.y===v.y))];
  };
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
    goals:()=>d.metric==='donation' && donated(d)<d.target,
    announcements:()=>true
  })[col]?.();
  const open=col=>list(col).filter(r=>current(col,r));
  const report=()=>{
    const all=people.flatMap(villages);
    const growth=people.map(m=>world?.growth?.[m.uid]?.d1).filter(Number.isFinite);
    const lines=[
      people.length+' leden · '+all.length+' dorpen · '+fmtNum(sum(all,'pop'))+' inwoners',
      world?.day?'Dagkaart '+world.day+(growth.length?' · groei '+fmtNum(growth.reduce((a,b)=>a+b,0)):''):'Geen dagkaart beschikbaar',
      '', '**Vandaag en daarna**',
      open('defense').length+' verdedigingsoproepen · '+open('ops').length+' operaties',
      open('resreq').length+' verzoeken om grondstoffen · '+open('polls').length+' stemmingen',
      open('events').filter(e=>e.start<now+86400000).length+' afspraken binnen 24 uur',
      open('tasks').filter(t=>t.assignee==='iedereen' && responses('tasks',t).length<people.length).length+' openstaande groepstaken',
      '', 'Gebruik **/alliantie taken** of **/alliantie agenda** voor je persoonlijke planning.'
    ];
    return message(clean(s.name || 'Alliantie',50)+' · '+day,lines.join('\n'));
  };
  function card(col,d,personal=false) {
    if (!d || d.removed) return message('Ingetrokken','Dit onderdeel is verwijderd uit het dashboard.',[],0x747b83);
    const live=current(col,d), votes=responses(col,d);
    let title=clean(d.title || TOPICS[col]?.[0]), text=[], buttons=[];
    const key='ah:'+col+':'+d.id+':'+(d.round || 1)+':';
    if (col==='announcements') {
      text=[clean(d.body,2800),name(d.by)+' · '+votes.length+' gelezen'];
      buttons=[button('Gelezen',key+'read',3)];
    } else if (col==='events') {
      text=[stamp(d.start),clean(d.location),...['yes','maybe','no'].map((v,i)=>['Aanwezig','Misschien','Afwezig'][i]+' · '+votes.filter(r=>r.choice===v).length)];
      buttons=['yes','maybe','no'].map((v,i)=>button(['Aanwezig','Misschien','Afwezig'][i],key+v,[3,2,4][i]));
    } else if (col==='polls') {
      text=[d.deadline?'Sluit '+stamp(d.deadline):'',...d.options.map((o,i)=>(i+1)+'. '+clean(o,100)+' · '+votes.filter(r=>r.choice===o).length)];
      buttons=d.options.map((o,i)=>button((i+1)+'. '+(clean(o,68)||'Optie'),key+i,1));
    } else if (col==='tasks') {
      text=[d.due?'Uiterlijk '+d.due:'Geen deadline',d.assignee==='iedereen'?votes.length+' / '+people.length+' klaar':'Taak voor jou',personal?clean(d.note):''];
      buttons=[button('Afgewerkt',key+'done',3)];
    } else if (col==='defense') {
      const promises=list('defense_resp').filter(r=>r.callId===d.id && r.eta<=d.arrival && (r.sent || r.sendAt>=now));
      title='Verdediging · '+name(d.memberId);
      text=[clean(d.vName)+' '+fmtXY(d),'Aankomst '+stamp(d.arrival),
        d.needDef?'Nog '+fmtNum(Math.max(0,d.needDef-promises.reduce((n,r)=>n+defenseValue(helpPoints(r,0),d.vs || 'mix'),0)))+' verdediging'+(d.vs && d.vs!=='mix'?' '+VS[d.vs]:'')
          :d.needUnits?'Nog '+fmtNum(Math.max(0,d.needUnits-sum(promises,'units')))+' verdedigers':fmtNum(sum(promises,'units'))+' toegezegde verdedigers',
        d.needCrop?'Nog '+fmtNum(Math.max(0,d.needCrop-sum(promises,'crop')))+' graan':'',live?'**/alliantie hulp** · code '+d.id:''];
    } else if (col==='ops') {
      title='Operatie · '+clean(d.name);
      const parts=list('ops_part').filter(r=>r.opId===d.id);
      text=[clean(d.target)+' '+fmtXY({x:d.tx,y:d.ty}),'Landing '+stamp(d.landing),parts.filter(p=>p.sent).length+' / '+parts.length+' golven gemarkeerd als verstuurd','**/alliantie operaties** · code '+d.id];
    } else if (col==='resreq') {
      title='Grondstoffen voor '+name(d.memberId || d.by);
      const gifts=list('respledge').filter(r=>r.reqId===d.id);
      text=[d.x!=null?clean(d.vName)+' '+fmtXY(d):'',d.deadline?'Voor '+stamp(d.deadline):'',
        ...Object.entries(resourceNames).filter(([k])=>d[k]).map(([k,label])=>'Nog '+fmtNum(Math.max(0,d[k]-sum(gifts,k)))+' '+label),
        live?'**/alliantie toezeggen** · code '+d.id:''];
    } else if (col==='goals') {
      text=[fmtNum(donated(d))+' / '+fmtNum(d.target)+' grondstoffen','Nog '+fmtNum(Math.max(0,d.target-donated(d))),live?'**/alliantie bijdrage** · code '+d.id:'Doel bereikt'];
    }
    return message((live?'':'Afgesloten · ')+title,text.filter(Boolean).join('\n'),live?buttons:[],live?colors[col]:0x747b83);
  }
  // Vertrekdorp in het spel (newdid), alleen als het dorp volgens de kaart van dit lid is.
  const did=(id,p)=>{
    const uid=get('members',id)?.uid;
    const v=uid && (world?.villages || []).find(v=>v[0]===p.fx && v[1]===p.fy && v[5]===uid);
    return v ? v[3] : 0;
  };
  const link=(id,p,x,y,move)=>sendLink(host,{x,y,move,units:plannedUnits(p) || [],hero:p.hero,did:did(id,p)});
  const departures=id=>{
    const items=[];
    for (const p of list('ops_part').filter(p=>p.memberId===id && !p.sent)) {
      const op=get('ops',p.opId);
      if (!current('ops',op)) continue;
      const sec=estimateTrip(dist({x:p.fx,y:p.fy},{x:op.tx,y:op.ty}),p,s.worldSpeed || 1);
      const departure=op.landing+((p.offset || 0)-sec)*1000;
      items.push({key:'ops_part',id:p.id,time:departure,title:clean(op.name)+' · '+fmtXY({x:p.fx,y:p.fy}),rev:db.docs.ops_part[p.id].v,link:link(id,p,op.tx,op.ty,'attack')});
    }
    for (const p of list('defense_resp').filter(p=>p.memberId===id && !p.sent)) {
      const call=get('defense',p.callId);
      if (current('defense',call)) items.push({key:'defense_resp',id:p.id,time:p.sendAt,title:'Verdediging '+fmtXY(call)+' vanuit '+fmtXY({x:p.fx,y:p.fy}),rev:db.docs.defense_resp[p.id].v,link:link(id,p,call.x,call.y,'reinforce')});
    }
    return items.sort((a,b)=>a.time-b.time);
  };
  return {list,get,people,name,s,villages,tasks,current,open,card,report,has,departures,day,time,now};
};
