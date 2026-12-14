import { requireThat,validId } from '../domain.mjs';
import { BALLOT,LEADS } from '../public/policy.js';
import { COMMANDS } from '../public/discord-options.js';
import { fmtXY,parseXY,parseDuration,fromLocalInput,toLocalInput } from '../public/calc.js';
import { clean,stamp,message,resourceNames,gameButton } from './cards.mjs';

const str=(name,description,max_length=100,required=true,autocomplete=false)=>({type:3,name,description,max_length,required,autocomplete});
const num=(name,description,required=false,min_value=0,max_value=1000000000)=>({type:4,name,description,required,min_value,max_value});
const choice=(name,description,values)=>({...str(name,description),choices:Object.entries(values).map(([value,name])=>({name,value}))});
const title=str('titel','Korte titel',120);
const village=str('dorp','Kies een eigen dorp of vul x|y in',40,true,true);
const reference=str('code','Kies uit de lijst of gebruik de code uit het bericht',40,true,true);
const resources=Object.values(resourceNames).map(v=>num(v,'Hoeveelheid '+v));
const time=' in servertijd, JJJJ-MM-DD UU:MM of UU:MM:SS';
const options={
  koppel:[str('code','Eenmalige Discord-code uit het dashboard',32,false),str('spelernaam','Alleen voor een aanvraag zonder code, na verificatie door de leider',40,false)],
  operaties:[{...reference,required:false},{...village,required:false},str('looptijd','Exacte duur uit Travian in UU:MM:SS',12,false),num('vertraging','Extra seconden na de geplande landing',false,0,3600),
    {...choice('golf','Soort golf',{opruimen:'Opruimen',kata:'Katapulten',verovering:'Verovering',nep:'Nep'}),required:false}],
  oproep:[village,str('aankomst','Aankomst'+time,19),num('verdedigers','Hoeveel verdedigers wil je ontvangen?'),num('graan','Benodigd graan')],
  hulp:[reference,village,str('looptijd','Exacte duur uit Travian in UU:MM:SS',12),num('verdedigers','Aantal verdedigers',true,1),str('vertrek','Gepland vertrek'+time,19,false)],
  toezeggen:[reference,...resources,{...village,required:false},str('reistijd','Duur uit de marktplaats in UU:MM:SS',12,false)],
  verzoek:[village,...resources,str('reden','Waarvoor zijn de grondstoffen nodig?',100,false)],
  bijdrage:[reference,num('aantal','Bijgeschreven bedrag inclusief eventuele bonus',true,1)],
  opgave:[village,...['voet','paard','aanval','verkenners','graan'].map((k,i)=>num(k,['Verdedigers te voet','Verdedigers te paard','Aanvallers','Verkenners','Beschikbaar graan'][i],true))],
  status:[choice('keuze','Je beschikbaarheid',{actief:'Actief',weg:'Even weg',vakantie:'Vakantie'})],
  meldingen:[choice('keuze','Privéberichten voor jouw planning',{aan:'Aan',uit:'Uit'})],
  overleg:[str('tekst','Bericht aan de algemene alliantiechat. Leeg laten om de laatste berichten te lezen.',1600,false)],
  bericht:[title,str('tekst','Tekst voor het prikbord',1600)],
  taak:[title,str('lid','Kies een lid, of laat leeg voor iedereen',40,false,true),str('deadline','Datum als JJJJ-MM-DD',10,false)],
  afspraak:[title,str('start','Begin'+time,19),str('locatie','Waar spreken we af?',100,false)],
  stemming:[title,str('opties','Twee tot acht keuzes gescheiden door een puntkomma',800),num('uren','Sluiten na dit aantal uur',false,1,744)]
};
export const command={name:'alliantie',description:'Werk je planning bij in Alliantie HQ',type:1,
  options:COMMANDS.map(([name,description])=>({type:1,name,description,options:options[name] || []}))};

export function autocomplete(v,me,cmd,field,input) {
  let matches=[];
  if (field==='dorp') matches=v.villages(me).map(p=>[clean(p.name,50)+' '+fmtXY(p),p.x+'|'+p.y]);
  if (field==='lid' && LEADS.includes(me.role)) matches=v.people.map(m=>[clean(m.name),m.id]);
  if (field==='code') {
    const topic={hulp:'defense',toezeggen:'resreq',bijdrage:'goals',operaties:'ops'}[cmd];
    if (topic) matches=v.open(topic).filter(r=>topic!=='resreq'||r.memberId!==me.id).map(d=>[
      topic==='ops'?clean(d.name,60)+' '+fmtXY({x:d.tx,y:d.ty}):topic==='goals'?clean(d.title,75):v.name(d.memberId || d.by)+' '+(d.x!=null?fmtXY(d):'')+(d.arrival?' · '+toLocalInput(d.arrival,v.s.tzOffset).replace('T',' '):''),d.id]);
  }
  return matches.filter(r=>r.join(' ').toLowerCase().includes(String(input || '').toLowerCase())).slice(0,25).map(([name,value])=>({name:(name.trim() || value).slice(0,99),value}));
}
export const help=()=>message('Alliantie HQ',[
  'Gebruik **/alliantie koppel** met een Discord-code uit het dashboard. Als de leider aanvragen toestaat kun je ook alleen je spelernaam opgeven.',
  '','**/alliantie** gevolgd door',...COMMANDS.map(([n,d])=>'**'+n+'** · '+d),
  '','Antwoorden op opdrachten zie je privé. Wijzigingen zijn volgens je rol zichtbaar in het dashboard en ingestelde kanalen. Spelacties doe je zelf in Travian.'
].join('\n'));

function future(str,v) {
  let value=String(str || '').trim().replace(' ','T');
  const clock=/^\d\d:\d\d(:\d\d)?$/.test(value);
  if (clock) value=v.day+'T'+value;
  if (value.length===16) value+=':00';
  const ms=fromLocalInput(value,v.s.tzOffset);
  requireThat(Number.isFinite(ms) && toLocalInput(ms,v.s.tzOffset)===value,'Geef de servertijd op als UU:MM:SS of JJJJ-MM-DD UU:MM.');
  if (clock && ms<=v.now) return ms+86400000;
  requireThat(ms>v.now,'Deze tijd is al voorbij.');
  return ms;
}

const topics={prikbord:'announcements',taken:'tasks',agenda:'events',stemmen:'polls',verdediging:'defense',operaties:'ops',grondstoffen:'resreq',bonussen:'goals'};
function overview(v,me,cmd,page=0) {
  const col=topics[cmd];
  requireThat(col && Number.isInteger(page) && page>=0,'Deze lijst bestaat niet.');
  const dates={events:'start',defense:'arrival',ops:'landing',polls:'deadline',resreq:'deadline'};
  const data=cmd==='taken'?v.tasks(me.id):v.open(col);
  data.sort((a,b)=>dates[col]?(a[dates[col]] || Infinity)-(b[dates[col]] || Infinity):b.at-a.at);
  const items=data.map(d=>()=>v.card(col,d,true));
  if (cmd==='operaties'||cmd==='verdediging') {
    const section=cmd==='operaties'?'ops_part':'defense_resp';
    const own=v.departures(me.id).filter(p=>p.key===section);
    items.unshift(...own.map(p=>()=>message(p.title,'Vertrek '+stamp(p.time)+'\nMarkeer pas na je eigen verzending in Travian.',[
      ...gameButton(p.link),{type:2,style:3,label:'Als verstuurd markeren',custom_id:'ah:'+p.key+':'+p.id+':'+p.rev+':sent'}])));
  }
  if (cmd==='grondstoffen') {
    const mine=v.list('respledge').filter(p=>p.memberId===me.id && !p.sent && !p.received && v.current('resreq',v.get('resreq',p.reqId)));
    items.unshift(...mine.map(p=>()=>message('Jouw toezegging aan '+v.name(v.get('resreq',p.reqId).memberId),
      Object.entries(resourceNames).filter(([k])=>p[k]).map(([k,label])=>p[k]+' '+label).join(' · ')+'\nMarkeer pas na verzending in Travian.',[
        {type:2,style:3,label:'Als verstuurd markeren',custom_id:'ah:respledge:'+p.id+':'+p.at+':sent'}])));
  }
  if (!items.length) return message('Alliantie HQ','Je bent bij. Geen openstaande items voor '+cmd+'.');
  const i=Math.min(page,items.length-1),result=items[i]();
  result.embeds[0].footer={text:'Alliantie HQ · '+(i+1)+' van '+items.length};
  const nav=(label,to)=>({type:2,style:2,label,custom_id:'ah:pagina:'+cmd+':'+to});
  if (items.length>1) result.components.push({type:1,components:[...(i>0?[nav('Vorige',i-1)]:[]),...(i+1<items.length?[nav('Volgende',i+1)]:[])]});
  return result;
}

export function execute({v,me,cmd,args={},key,write,chat=false}) {
  const ok=desc=>message('Alliantie HQ',desc,[],0x277f78);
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
    if (['defense_resp','ops_part','respledge'].includes(col) && answer==='sent') {
      const row=v.get(col,id);
      requireThat(row && row.memberId===me.id && !row.sent,'Deze toezegging is vervallen of is van iemand anders.');
      if (col==='respledge') requireThat(!row.received && row.at===Number(version),'Bekijk de actuele toezegging.');
      else requireThat(v.departures(me.id).some(p=>p.id===id && p.key===col && p.rev===Number(version)),'Je planning is gewijzigd. Open een nieuw overzicht.');
      change(col,id,{sent:true});
      return ok('Gemarkeerd als verstuurd in het dashboard.');
    }
    requireThat(['announcements','events','polls','tasks'].includes(col),'Onbekende reactie.');
    const d=v.get(col,id);
    requireThat(v.current(col,d) && (d.round || 1)===Number(version),'Gesloten of gewijzigd. Bekijk het nieuwe bericht.');
    const choice=col==='polls'?d.options[Number(answer)]:answer;
    const prev=v.list('responses').find(r=>r.topic===col && r.targetId===id && r.by===me.id);
    const data={topic:col,targetId:id,round:Number(version),choice};
    if (prev) change('responses',prev.id,data); else add('responses',data);
    const label=col==='polls'?clean(choice):({read:'Gelezen',done:'Afgewerkt',...BALLOT})[choice];
    return ok(clean(d.title)+' · '+label);
  }
  if (cmd==='operaties' && Object.keys(args).length) {
    requireThat(validId(args.code) && args.looptijd && args.dorp,'Vul code, dorp en looptijd samen in. Zonder opties zie je de planning.');
    const d=v.get('ops',args.code);
    requireThat(v.current('ops',d),'Deze operatie is niet meer beschikbaar.');
    const p=ownVillage(),sec=parseDuration(args.looptijd),offset=args.vertraging || 0;
    requireThat(/^\d{1,4}:\d\d:\d\d$/.test(args.looptijd) && sec>0 && sec<=8640000,'Vul de werkelijke looptijd in als UU:MM:SS.');
    const time=d.landing+(offset-sec)*1000;
    requireThat(time>v.now,'Deze vertrektijd is al voorbij.');
    requireThat(!v.list('ops_part').some(r=>r.memberId===me.id && r.opId===args.code && r.fx===p.x && r.fy===p.y && (r.offset || 0)===offset),'Er is al een golf met dit dorp en deze vertraging.');
    add('ops_part',{opId:args.code,memberId:me.id,fromName:p.name,fx:p.x,fy:p.y,speed:6,unit:'Exacte looptijd',exact:sec,wave:args.golf || 'opruimen',offset,sent:false});
    return ok('Golf ingepland · vertrek '+stamp(time)+'. Verstuur zelf in Travian.');
  }
  if (Object.hasOwn(topics,cmd)) return overview(v,me,cmd);
  if (cmd==='overzicht') {
    const report=v.report();
    report.embeds[0].description+='\n\n**'+clean(me.name)+'** · '+v.tasks(me.id).length+' openstaande taken';
    const next=v.departures(me.id).find(p=>p.time>v.now);
    if (next) report.embeds[0].description+='\nVolgende vertrek · '+next.title+' '+stamp(next.time);
    return report;
  }
  if (cmd==='overleg') {
    requireThat(chat,'De leider heeft de alliantiechat via Discord niet aangezet.',403);
    if (args.tekst?.trim()) {
      add('messages',{channel:'alliantie',body:args.tekst.trim()});
      return ok('Geplaatst in de algemene alliantiechat.');
    }
    const latest=v.list('messages').filter(m=>m.channel==='alliantie').sort((a,b)=>a.at-b.at).slice(-8);
    const lines=latest.map(m=>'**'+v.name(m.by)+'** · <t:'+Math.floor(m.at/1000)+':t>\n'+clean(m.body,370)+(m.body.length>370?'…':''));
    return message('Algemene alliantiechat',lines.join('\n\n') || 'Nog geen berichten. Voeg tekst toe aan /alliantie overleg om een bericht te plaatsen.');
  }
  if (cmd==='status') {
    requireThat(['actief','weg','vakantie'].includes(args.keuze),'Onbekende status.');
    change('members',me.id,{status:args.keuze});
    return ok('Je beschikbaarheid is bijgewerkt.');
  }
  if (cmd==='oproep') {
    const {x,y,name}=ownVillage(),arrival=future(args.aankomst,v);
    requireThat(!v.open('defense').some(d=>d.x===x && d.y===y && d.arrival===arrival),'Deze oproep bestaat al.');
    add('defense',{memberId:me.id,x,y,vName:name,arrival,status:'open',kind:'onbekend',waves:1,need:args.graan?'beide':'def',needUnits:args.verdedigers || 0,needCrop:args.graan || 0});
    return ok('Oproep geplaatst voor '+fmtXY({x,y})+' · '+stamp(arrival));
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
    return ok('Hulp ingepland. Vertrek '+stamp(sendAt)+' · aankomst '+stamp(eta)+'. Verstuur zelf in Travian.');
  }
  if (cmd==='opgave') {
    const {x,y,name}=ownVillage();
    const d=v.list('troops').find(t=>t.x===x && t.y===y);
    requireThat(!d || d.memberId===me.id,'Laat de leiding deze dorpskoppeling controleren.');
    const data={x,y,vName:name,memberId:me.id,infantry:args.voet,cavalry:args.paard,attack:args.aanval,scouts:args.verkenners,crop:args.graan,detail:false,hero:0};
    for (let i=1;i<=10;i++) data['u'+i]=0;
    if (d) change('troops',d.id,data); else add('troops',{...data,available:true});
    return ok('Opgave voor '+fmtXY({x,y})+' opgeslagen. Alleen jij en de militaire leiding zien de aantallen in het dashboard.');
  }
  if (cmd==='toezeggen' || cmd==='verzoek') {
    const data=Object.fromEntries(Object.entries(resourceNames).map(([k,n])=>[k,args[n] || 0]));
    if (cmd==='verzoek') {
      const p=ownVillage();
      add('resreq',{...data,memberId:me.id,x:p.x,y:p.y,vName:p.name,reason:args.reden || '',status:'open'});
      return ok('Verzoek geplaatst voor '+fmtXY(p)+'.');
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
    return ok('Toezegging opgeslagen. Verstuur de grondstoffen zelf in Travian.');
  }
  if (cmd==='bijdrage') {
    requireThat(v.current('goals',v.get('goals',args.code)),'Geen actief donatiedoel gevonden.');
    add('donations',{goalId:args.code,amount:args.aantal,memberId:me.id});
    return ok('Bijdrage geregistreerd. De stand van de bonus is bijgewerkt.');
  }
  requireThat(LEADS.includes(me.role),'Alleen de alliantieleiding kan dit plaatsen.',403);
  const title=args.titel;
  if (cmd==='bericht') add('announcements',{title,body:args.tekst,pinned:false});
  else if (cmd==='taak') add('tasks',{title,assignee:args.lid || 'iedereen',due:args.deadline || ''});
  else if (cmd==='afspraak') add('events',{title,start:future(args.start,v),location:args.locatie || ''});
  else if (cmd==='stemming') add('polls',{title,options:args.opties.split(';').map(s=>s.trim()),deadline:args.uren?v.now+args.uren*3600000:null});
  else requireThat(false,'Onbekend commando.');
  return ok(clean(title)+' staat in het dashboard.');
}
