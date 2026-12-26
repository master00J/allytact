import { requireThat,validId } from '../domain.mjs';
import { BALLOT,LEADS } from '../public/policy.js';
import { COMMANDS,WAR_COMMANDS,discordName } from '../public/discord-options.js';
import { fmtXY,parseXY,parseDuration,toLocalInput } from '../public/calc.js';
import { clean,stamp,message,button,resourceNames,gameButton } from './cards.mjs';
import { undoAttack } from './attack.mjs';
import { admit } from './join.mjs';
import { pressSitter,wantsSitter } from './sitter.mjs';
import { openOrders,orderCard,pressOrder } from './orders.mjs';
import { pressDrill,pressWave } from './strikes.mjs';
import { pressClaim } from './settle.mjs';
import { isWar,pressAlarm,pressShift,warChoices,warCommand } from './warroom.mjs';
import { claimTakes } from '../public/settle.js';
import { ATTACK,CLAIM,SITTER,moment } from './window.mjs';
import { say,resWord,botLang,cmd as slash } from './text.mjs';

// Alle talen waarin iemand Discord kan zetten.
export const LOCALES=['id','en-US','en-GB','bg','zh-CN','zh-TW','hr','cs','da','nl','fi','fr','de','el','hi','hu','it','ja','ko','lt','no','pl',
  'pt-BR','ro','ru','es-ES','es-419','sv-SE','th','tr','uk','vi'];
// De commando's zoals een server ze ziet. Met een taal ziet iedereen die taal, wat hij ook in Discord heeft gekozen.
// Zonder taal, op een server die nog niet gekoppeld is, ziet elk lid zijn eigen taal of anders Engels.
// De bot krijgt altijd de Nederlandse naam terug. Een andere taal is voor Discord dus hetzelfde commando met een
// nieuwe tekst: rechten die een beheerder per commando instelde, blijven staan.
function build(lang) {
  const each=f=>Object.fromEntries(LOCALES.map(code=>[code,f(lang || botLang(code) || 'en')]));
  // Een uitleg is geen sleutel en staat dus gewoon in de taal zelf. Zonder taal is Engels de basis.
  const shown=f=>[f(lang || 'en'),lang?null:Object.fromEntries(LOCALES.filter(c=>botLang(c) && botLang(c)!=='en').map(c=>[c,f(botLang(c))]))];
  const names=key=>({name:key,name_localizations:each(l=>discordName(l,key))});
  const text=(key,vars,suffix)=>{
    const [description,description_localizations]=shown(l=>(say(l,key,typeof vars==='function'?vars(l):vars)+(suffix?say(l,suffix):'')).slice(0,100));
    return {description,description_localizations};
  };
  const str=(name,desc,max_length=100,required=true,autocomplete=false)=>({type:3,...names(name),...desc,max_length,required,autocomplete});
  const num=(name,desc,required=false,min_value=0,max_value=1000000000)=>({type:4,...names(name),...desc,required,min_value,max_value});
  const choice=(name,desc,values)=>({...str(name,desc),choices:Object.entries(values).map(([value,key])=>{
    const [name,name_localizations]=shown(l=>say(l,key));
    return {name,name_localizations,value};
  })});
  const title=str('titel',text('o.title'),120);
  const village=str('dorp',text('o.village'),40,true,true);
  const reference=str('code',text('o.code'),40,true,true);
  const resources=Object.entries(resourceNames).map(([k,v])=>num(v,text('o.amount',l=>({res:resWord(l,k)}))));
  const options={
    // Ruim genoeg voor een servercode uit het online dashboard (alliantie-ID, punt, sleutel: 61 tekens).
    koppel:[str('code',text('o.linkCode'),80,false),str('spelernaam',text('o.player'),40,false)],
    operaties:[{...reference,required:false},{...village,required:false},str('looptijd',text('o.duration'),12,false),num('vertraging',text('o.delay'),false,0,3600),
      {...choice('golf',text('o.wave'),{opruimen:'wave.opruimen',kata:'wave.kata',verovering:'wave.verovering',nep:'wave.nep'}),required:false}],
    oproep:[{...village,required:false},str('aankomst',text('o.arrival',null,'o.time'),19,false),num('verdedigers',text('o.want')),num('graan',text('o.cropNeed'))],
    hulp:[reference,village,str('looptijd',text('o.duration'),12),num('verdedigers',text('o.units'),true,1),str('vertrek',text('o.depart',null,'o.time'),19,false)],
    toezeggen:[reference,...resources,{...village,required:false},str('reistijd',text('o.market'),12,false)],
    verzoek:[village,...resources,str('reden',text('o.reason'),100,false)],
    bijdrage:[reference,num('aantal',text('o.credited'),true,1)],
    opgave:[village,...['voet','paard','aanval','verkenners','graan'].map((k,i)=>num(k,text(['o.inf','o.cav','o.att','o.scouts','o.cropHave'][i]),true))],
    status:[choice('keuze',text('o.status'),{actief:'status.actief',weg:'status.weg',vakantie:'status.vakantie'})],
    meldingen:[choice('keuze',text('o.dm'),{aan:'o.on',uit:'o.off'})],
    overleg:[str('tekst',text('o.chat'),1600,false)],
    bericht:[title,str('tekst',text('o.board'),1600)],
    taak:[title,str('lid',text('o.member'),40,false,true),str('deadline',text('o.date'),10,false)],
    afspraak:[title,str('start',text('o.start',null,'o.time'),19),str('locatie',text('o.place'),100,false)],
    stemming:[title,str('opties',text('o.options'),800),num('uren',text('o.hours'),false,1,744)],
    vijand:[str('speler',text('o.foe'),40,true,true)],
    gereed:[{...reference,required:false}],
    nood:[str('tekst',text('o.alarm'),300)]
  };
  const root=(name,desc,list)=>({...names(name),...text(desc),type:1,options:list.map(([sub])=>({type:1,...names(sub),...text('dc.cmd.'+sub),options:options[sub] || []}))});
  return [root(COMMAND,'cmdDesc',COMMANDS),root(WAR,'warDesc',WAR_COMMANDS),
    // In het menu van een bericht: Apps → Vertalen.
    {type:3,name:TRANSLATE,name_localizations:each(l=>say(l,'tr.name'))}];
}
// De namen die de bot van Discord terugkrijgt.
export const COMMAND='alliantie',WAR='oorlog',TRANSLATE='Translate';
const built=new Map();
export function commandsFor(lang='',translate=false) {
  lang=botLang(lang);
  if (!built.has(lang)) built.set(lang,build(lang));
  return built.get(lang).slice(0,translate?3:2);
}

export function autocomplete(v,me,cmd,field,input) {
  let matches=isWar(cmd)?warChoices(v,me,cmd,field):[];
  if (field==='dorp') matches=v.villages(me).map(p=>[clean(p.name,50)+' '+fmtXY(p),p.x+'|'+p.y]);
  if (field==='lid' && LEADS.includes(me.role)) matches=v.people.map(m=>[clean(m.name),m.id]);
  if (field==='code') {
    const topic={hulp:'defense',toezeggen:'resreq',bijdrage:'goals',operaties:'ops'}[cmd];
    if (topic) matches=v.open(topic).filter(r=>topic!=='resreq'||r.memberId!==me.id).map(d=>[
      topic==='ops'?clean(d.name,60)+' '+fmtXY({x:d.tx,y:d.ty}):topic==='goals'?clean(d.title,75):v.name(d.memberId || d.by)+' '+(d.x!=null?fmtXY(d):'')+(d.arrival?' · '+toLocalInput(d.arrival,v.s.tzOffset).replace('T',' '):''),d.id]);
  }
  return matches.filter(r=>r.join(' ').toLowerCase().includes(String(input || '').toLowerCase())).slice(0,25).map(([name,value])=>({name:(name.trim() || value).slice(0,99),value}));
}
// own is de taal waarin de commando's op deze server staan; lang is de taal van het antwoord.
export const howToTranslate=(lang,own=lang)=>say(lang,'tr.how',{name:say(own,'tr.name')});
export const help=(lang='nl',translate=false,own=lang)=>message(say(lang,'hq'),[
  say(lang,'help.link',{cmd:slash(own,'koppel')}),
  '',say(lang,'help.then',{cmd:slash(own)}),...COMMANDS.map(([n])=>'**'+discordName(own,n)+'** · '+say(lang,'dc.cmd.'+n)),
  '',say(lang,'help.war',{cmd:slash(own,'oorlog')}),...WAR_COMMANDS.map(([n])=>'**'+discordName(own,n)+'** · '+say(lang,'dc.cmd.'+n)),
  ...(translate?['',howToTranslate(lang,own)]:[]),'',say(lang,'help.foot')
].join('\n'));

export function future(str,v) {
  const {ms,clock}=moment(str,v);
  if (clock && ms<=v.now) return ms+86400000;
  requireThat(ms>v.now,'Deze tijd is al voorbij.');
  return ms;
}

const topics={prikbord:'announcements',taken:'tasks',agenda:'events',stemmen:'polls',verdediging:'defense',operaties:'ops',grondstoffen:'resreq',bonussen:'goals',sitters:'sitters',claims:'claims'};
const SIGNUPS='aanmeldingen';
function overview(v,me,cmd,page=0) {
  const col=cmd===SIGNUPS && me.role==='leider'?'members':topics[cmd];
  requireThat(col && Number.isInteger(page) && page>=0,'Deze lijst bestaat niet.');
  const dates={events:'start',defense:'arrival',ops:'landing',polls:'deadline',resreq:'deadline',sitters:'start',claims:'until'};
  const data=cmd==='taken'?v.tasks(me.id):v.open(col);
  data.sort((a,b)=>dates[col]?(a[dates[col]] || Infinity)-(b[dates[col]] || Infinity):b.at-a.at);
  const items=data.map(d=>()=>v.card(col,d,true));
  if (cmd==='operaties'||cmd==='verdediging') {
    const section=cmd==='operaties'?'ops_part':'defense_resp';
    const own=v.departures(me.id).filter(p=>p.key===section),asked=cmd==='verdediging'?openOrders(v,me.id):[];
    items.unshift(...own.map(p=>()=>message(p.title,v.L('depAt',{when:stamp(p.time)})+'\n'+v.L('markAfterOwn'),[
      ...gameButton(p.link,v.lang),{type:2,style:3,label:v.L('markSent'),custom_id:'ah:'+p.key+':'+p.id+':'+p.rev+':sent'}])));
    items.unshift(...asked.map(o=>()=>orderCard(v,o)));
  }
  if (cmd==='grondstoffen') {
    const mine=v.list('respledge').filter(p=>p.memberId===me.id && !p.sent && !p.received && v.current('resreq',v.get('resreq',p.reqId)));
    items.unshift(...mine.map(p=>()=>message(v.L('myPledge',{name:v.name(v.get('resreq',p.reqId).memberId)}),
      Object.keys(resourceNames).filter(k=>p[k]).map(k=>v.N(p[k])+' '+resWord(v.lang,k)).join(' · ')+'\n'+v.L('markAfter'),[
        {type:2,style:3,label:v.L('markSent'),custom_id:'ah:respledge:'+p.id+':'+p.at+':sent'}])));
  }
  if (!items.length) return cmd===SIGNUPS?message(v.L('dc.topic.members'),v.L('join.wait',{n:0}))
    :cmd==='sitters'?message(v.L('dc.topic.sitters'),v.L('si.empty'),[button(v.L('si.btn'),SITTER,1)])
    :cmd==='claims'?message(v.L('dc.topic.claims'),v.L('cl.empty'),[button(v.L('cl.btn'),CLAIM,1)])
    :message(v.L('hq'),v.L('allClear',{cmd:v.run(cmd)}),cmd==='verdediging'?[button(v.L('at.btn'),ATTACK,1)]:[]);
  const i=Math.min(page,items.length-1),result=items[i]();
  result.embeds[0].footer={text:v.L('page',{hq:v.L('hq'),i:i+1,n:items.length})};
  const nav=(label,to)=>({type:2,style:2,label,custom_id:'ah:pagina:'+cmd+':'+to});
  if (items.length>1) result.components.push({type:1,components:[...(i>0?[nav(v.L('prev'),i-1)]:[]),...(i+1<items.length?[nav(v.L('next'),i+1)]:[])]});
  return result;
}

export function execute({v,me,cmd,args={},key,write,chat=false,links={}}) {
  const ok=desc=>message(v.L('hq'),desc,[],0x277f78);
  const add=(col,data)=>write([{op:'set',col,data}]);
  const change=(col,id,data)=>write([{op:'merge',col,id,data}]);
  const ownVillage=()=>{
    const pos=parseXY(args.dorp);
    const p=pos && v.villages(me).find(q=>q.x===pos.x && q.y===pos.y);
    requireThat(p,'Gebruik de coördinaten van een dorp dat aan je profiel gekoppeld is.');
    return p;
  };
  if (key) {
    const [prefix,col,id,version,answer]=key.split(':');
    requireThat(prefix==='ah' && validId(id),'Onbekende actie.');
    if (col==='pagina') return overview(v,me,id,Number(version));
    if (col==='members') return admit(v,me,id,answer,write);
    if (col==='sitters') return pressSitter(v,me,id,answer,write);
    if (col==='claims') return pressClaim(v,me,id,answer,write);
    if (col==='orders') return pressOrder(v,me,id,answer,write);
    if (col==='waves') return pressWave(v,me,id,answer,write);
    if (col==='drill') return pressDrill(v,me,id,write);
    if (col==='shift') return pressShift(v,me,id,answer,write);
    if (col==='alarm') return pressAlarm(v,me,id,answer,write);
    if (col==='defense' && answer==='undo') return undoAttack(v,id,write);
    if (['defense_resp','ops_part','respledge'].includes(col) && answer==='sent') {
      const row=v.get(col,id);
      requireThat(row && [row.memberId,row.via].includes(me.id) && !row.sent,'Deze toezegging is vervallen of is van iemand anders.');
      if (col==='respledge') requireThat(!row.received && row.at===Number(version),'Bekijk de actuele toezegging.');
      else requireThat(v.departures(me.id).some(p=>p.id===id && p.key===col && p.rev===Number(version)),'Je planning is gewijzigd. Open een nieuw overzicht.');
      change(col,id,{sent:true});
      // De server telt de reistijd vanaf nu, net als op de website. Laat zien wat dat voor de aankomst betekent.
      const now=col==='defense_resp' && v.get(col,id);
      return ok(now?[v.L('f.left',{eta:stamp(now.eta)}),now.eta>v.get('defense',now.callId).arrival?v.L('f.late'):''].filter(Boolean).join('\n'):v.L('marked'));
    }
    // Iets terugnemen dat iemand net via een invulvenster noteerde.
    if (['defense_resp','respledge','donations'].includes(col) && answer==='undo') {
      const row=v.get(col,id);
      requireThat(row && row.memberId===me.id && !row.received,'Deze toezegging is vervallen of is van iemand anders.');
      write([{op:'delete',col,id}]);
      return ok(v.L('f.undone'));
    }
    requireThat(['announcements','events','polls','tasks'].includes(col),'Onbekende reactie.');
    const d=v.get(col,id);
    requireThat(v.current(col,d) && (d.round || 1)===Number(version),'Gesloten of gewijzigd. Bekijk het nieuwe bericht.');
    const choice=col==='polls'?d.options[Number(answer)]:answer;
    const prev=v.list('responses').find(r=>r.topic===col && r.targetId===id && r.by===me.id);
    const data={topic:col,targetId:id,round:Number(version),choice};
    if (prev) change('responses',prev.id,data); else add('responses',data);
    const label=col==='polls'?clean(choice):Object.hasOwn(BALLOT,choice)?v.L('ballot.'+choice):v.L(choice==='read'?'read':'done');
    return ok(clean(d.title)+' · '+label);
  }
  if (isWar(cmd)) return warCommand({v,me,cmd,args,write,links});
  if (cmd==='operaties' && Object.keys(args).length) {
    requireThat(validId(args.code) && args.looptijd && args.dorp,'Vul code, dorp en looptijd samen in. Zonder opties zie je de planning.');
    const d=v.get('ops',args.code);
    requireThat(v.current('ops',d) && !d.secret,'Deze operatie is niet meer beschikbaar.');
    const p=ownVillage(),sec=parseDuration(args.looptijd),offset=args.vertraging || 0;
    requireThat(/^\d{1,4}:\d\d:\d\d$/.test(args.looptijd) && sec>0 && sec<=8640000,'Vul de werkelijke looptijd in als UU:MM:SS.');
    const time=d.landing+(offset-sec)*1000;
    requireThat(time>v.now,'Deze vertrektijd is al voorbij.');
    requireThat(!v.list('ops_part').some(r=>r.memberId===me.id && r.opId===args.code && r.fx===p.x && r.fy===p.y && (r.offset || 0)===offset),'Er is al een golf met dit dorp en deze vertraging.');
    add('ops_part',{opId:args.code,memberId:me.id,fromName:p.name,fx:p.x,fy:p.y,speed:6,unit:'Exacte looptijd',exact:sec,wave:args.golf || 'opruimen',offset,sent:false});
    return ok(v.L('waveOk',{when:stamp(time)}));
  }
  if (Object.hasOwn(topics,cmd)) return overview(v,me,cmd);
  if (cmd==='overzicht') {
    const report=v.report();
    report.embeds[0].description+='\n\n'+v.L('openTasks',{name:'**'+clean(me.name)+'**',n:v.tasks(me.id).length});
    const next=v.departures(me.id).find(p=>p.time>v.now);
    if (next) report.embeds[0].description+='\n'+v.L('nextDep',{title:next.title,when:stamp(next.time)});
    const waiting=me.role==='leider'?v.open('members').length:0,show=[];
    if (waiting) {
      report.embeds[0].description+='\n'+v.L('join.wait',{n:waiting});
      show.push(button(v.L('join.show'),'ah:pagina:'+SIGNUPS+':0',1));
    }
    const sit=v.open('sitters').filter(d=>!d.sitter && d.memberId!==me.id).length;
    if (sit) {
      report.embeds[0].description+='\n'+v.L('si.wait',{n:sit});
      show.push(button(v.L('si.show'),'ah:pagina:sitters:0',1));
    }
    const spots=v.open('claims'),spare=spots.filter(d=>claimTakes(v.claim(d))).length;
    if (spots.length) {
      report.embeds[0].description+='\n'+v.L('cl.wait',{a:v.N(spots.length-spare),b:v.N(spare)});
      show.push(button(v.L('dc.topic.claims'),'ah:pagina:claims:0',1));
    }
    if (show.length) report.components=message('','',show).components;
    return report;
  }
  if (cmd==='overleg') {
    requireThat(chat,'De leider heeft de alliantiechat via Discord niet aangezet.',403);
    if (args.tekst?.trim()) {
      add('messages',{channel:'alliantie',body:args.tekst.trim()});
      return ok(v.L('chatPosted'));
    }
    const latest=v.list('messages').filter(m=>m.channel==='alliantie').sort((a,b)=>a.at-b.at).slice(-8);
    const lines=latest.map(m=>'**'+v.name(m.by)+'** · <t:'+Math.floor(m.at/1000)+':t>\n'+clean(m.body,370)+(m.body.length>370?'…':''));
    return message(v.L('chatTitle'),lines.join('\n\n') || v.L('chatEmpty',{cmd:v.run('overleg')}));
  }
  if (cmd==='status') {
    requireThat(['actief','weg','vakantie'].includes(args.keuze),'Onbekende status.');
    change('members',me.id,{status:args.keuze});
    // Wie weg is, zoekt vaak ook iemand voor het account.
    if (args.keuze!=='actief' && wantsSitter(v,me)) return message(v.L('hq'),v.L('statusOk')+'\n\n'+v.L('si.away'),[button(v.L('si.btn'),SITTER,1)],0x277f78);
    return ok(v.L('statusOk'));
  }
  if (cmd==='oproep') {
    requireThat(args.dorp && args.aankomst,'Vul dorp en aankomst samen in. Zonder opties plak je je verzamelplaats.');
    const {x,y,name}=ownVillage(),arrival=future(args.aankomst,v);
    requireThat(!v.open('defense').some(d=>d.x===x && d.y===y && d.arrival===arrival),'Deze oproep bestaat al.');
    add('defense',{memberId:me.id,x,y,vName:name,arrival,status:'open',kind:'onbekend',waves:1,need:args.graan?'beide':'def',needUnits:args.verdedigers || 0,needCrop:args.graan || 0});
    return ok(v.L('callOk',{xy:fmtXY({x,y}),when:stamp(arrival)}));
  }
  if (cmd==='hulp') {
    const d=v.get('defense',args.code);
    requireThat(v.current('defense',d),'Geen open oproep gevonden met die code.');
    const p=ownVillage(),sec=parseDuration(args.looptijd);
    requireThat(/^\d{1,4}:\d\d:\d\d$/.test(args.looptijd) && sec>0 && sec<=8640000,'Vul de werkelijke looptijd in als UU:MM:SS.');
    const sendAt=args.vertrek?future(args.vertrek,v):d.arrival-sec*1000-30000;
    const eta=sendAt+sec*1000;
    requireThat(sendAt>v.now && eta<=d.arrival,'De hulp komt te laat of de vertrektijd is voorbij. Standaard rekent de tool met 30 seconden marge.');
    add('defense_resp',{memberId:me.id,callId:args.code,fromName:p.name,fx:p.x,fy:p.y,speed:6,unit:'Exacte looptijd',exact:sec,units:args.verdedigers,sendAt,eta,sent:false});
    return ok(v.L('helpOk',{send:stamp(sendAt),eta:stamp(eta)}));
  }
  if (cmd==='opgave') {
    const {x,y,name}=ownVillage();
    const d=v.list('troops').find(t=>t.x===x && t.y===y);
    requireThat(!d || d.memberId===me.id,'Laat de leiding deze dorpskoppeling controleren.');
    const data={x,y,vName:name,memberId:me.id,infantry:args.voet,cavalry:args.paard,attack:args.aanval,scouts:args.verkenners,crop:args.graan,detail:false,hero:0};
    for (let i=1;i<=10;i++) data['u'+i]=0;
    if (d) change('troops',d.id,data); else add('troops',{...data,available:true});
    return ok(v.L('troopsOk',{xy:fmtXY({x,y})}));
  }
  if (cmd==='toezeggen' || cmd==='verzoek') {
    const data=Object.fromEntries(Object.entries(resourceNames).map(([k,n])=>[k,args[n] || 0]));
    if (cmd==='verzoek') {
      const p=ownVillage();
      add('resreq',{...data,memberId:me.id,x:p.x,y:p.y,vName:p.name,reason:args.reden || '',status:'open'});
      return ok(v.L('reqOk',{xy:fmtXY(p)}));
    }
    requireThat(v.current('resreq',v.get('resreq',args.code)),'Geen open verzoek gevonden.');
    if (args.dorp) {
      const from=ownVillage();
      Object.assign(data,{fx:from.x,fy:from.y,fromName:from.name});
    }
    if (args.reistijd) {
      const sec=parseDuration(args.reistijd);
      requireThat(sec>0 && sec<=8640000,'Controleer je reistijd.');
      data.exact=sec;
    }
    add('respledge',{...data,memberId:me.id,reqId:args.code,sent:false,received:false});
    return ok(v.L('pledgeOk'));
  }
  if (cmd==='bijdrage') {
    requireThat(v.current('goals',v.get('goals',args.code)),'Geen actief donatiedoel gevonden.');
    add('donations',{goalId:args.code,amount:args.aantal,memberId:me.id});
    return ok(v.L('donateOk'));
  }
  requireThat(LEADS.includes(me.role),'Alleen de alliantieleiding kan dit plaatsen.',403);
  const title=args.titel;
  if (cmd==='bericht') add('announcements',{title,body:args.tekst,pinned:false});
  else if (cmd==='taak') add('tasks',{title,assignee:args.lid || 'iedereen',due:args.deadline || ''});
  else if (cmd==='afspraak') add('events',{title,start:future(args.start,v),location:args.locatie || ''});
  else if (cmd==='stemming') add('polls',{title,options:args.opties.split(';').map(s=>s.trim()),deadline:args.uren?v.now+args.uren*3600000:null});
  else requireThat(false,'Onbekend commando.');
  return ok(v.L('leadOk',{title:clean(title)}));
}
