// Een losse, vluchtige oefenwereld. Geen kaartdownload, geen database of accounts van de echte alliantie.
import { troopFields, UNIT_CLASS } from './public/calc.js';
function sampleUnits(tribe, i) {
  const u = Array(10).fill(0), cls = UNIT_CLASS[tribe] || [];
  const find = role => cls.findIndex(c => c === role);
  const inf = find('inf'), cav = find('cav'), atk = find('atk'), scout = find('scout');
  if (inf >= 0) u[inf] = 280 + 25 * i;
  if (cav >= 0) u[cav] = 70 + 15 * i;
  else if (atk >= 0) u[atk] += 70 + 15 * i;
  if (atk >= 0) u[atk] += 460 - 12 * i;
  if (scout >= 0) u[scout] = 15 + i;
  if (i % 3 === 1) { u[6] = 40 + 10 * i; u[7] = 25 + 5 * i; }
  if (i === 1) u[8] = 3;
  if (i === 5) u[8] = 1;
  return u;
}
export function seedDemo(put) {
  const now = Date.now(), min = 60000, hour = 60*min, day = 24*hour;
  const date = delta => new Date(now + day*delta).toISOString().slice(0,10);
  const add = (col,id,data,by='lea',age=hour) => put(col,id,{by,at:now-age,...data});
  const villages = [], growth = {};
  const roster = [
    ['lea','Aurelia','leider',1,12,-7,'Castrum'],
    ['max','Maximus','aanvalsleider',2,14,-4,'Vindobona'],
    ['ida','Iduna','verdedigingsleider',3,10,-10,'Lugdunum'],
    ['finn','Fenna','diplomaat',6,18,-5,'Thebe'],
    ['luna','Luna','lid',3,8,-2,'Veldzicht'],
    ['cor','Corvus','lid',1,11,0,'Ardea'],
    ['rik','Ragnar','lid',2,21,-11,'Noordwal'],
    ['mira','Mira','lid',6,4,-9,'Memphis'],
    ['tor','Torin','lid',7,6,-14,'Het Fort'],
    ['zev','Zephyr','lid',1,15,-9,'Aquila'],
    ['mar','Marit','lid',3,15,-13,'Vallei'],
    ['ser','Seren','lid',8,9,-6,'Mistra']
  ];
  add('settings','alliance',{name:'Legio Aurea',tag:'LEG',aid:7,embassy:6,founded:true,worldSpeed:1,tzOffset:0,checklist:{emb3:true,name:true,found:true,code:true,rights:true,rules:true}});
  for (const [i,[id,name,role,tribe,x,y,vName]] of roster.entries()) {
    const uid = 200 + i, pop = 876-23*i;
    add('members',id,{name,uid,role,tribe,approved:true,status:i===6?'vakantie':'actief',activeHours:i%2?'07–10, 18–23':'17–22',lastSeen:now-(i<4?i*min:i*hour),joined:now-(30-i)*day},id,30*day);
    villages.push([x,y,tribe,100+i,vName,uid,name,7,'LEG',pop,1]);
    if (i<8) villages.push([x+1,y+1,tribe,150+i,vName+' II',uid,name,7,'LEG',420-i*35,0]);
    growth[uid] = {d1:i===6?0:45-i,still:i===6?3:0};
    if (i<9) add('troops','tr'+id,{memberId:id,x,y,vName,available:i!==6,...troopFields(tribe,sampleUnits(tribe,i),{crop:4400+i*100})},id,i*7*hour);
  }
  add('members','nieuw',{name:'Octavia',role:'lid',approved:false,joined:now,lastSeen:now,status:'actief'},'nieuw');
  let n = 235;
  const random = () => (n = (n*16807)%2147483647)/2147483647;
  for (let i=0;i<550;i++) {
    const x = Math.floor(random()*95)-35, y = Math.floor(random()*95)-54;
    if (villages.some(v => v[0]===x && v[1]===y) || (x===18 && y===-6)) continue;
    const tag = ['RAV','NOVA','SOL','','',''][i%6];
    villages.push([x,y,1+i%3,300+i,'Dorp '+i,1000+i,'Speler '+i,tag?11+i%6:0,tag,Math.floor(random()*790),1]);
  }
  villages.push([18,-6,2,900,'Zwarte Toren',900,'Raven',11,'RAV',850,1]);
  for (const [i,tag] of ['RAV','NOVA','SOL'].entries()) add('diplo','dip'+i,{tag,aid:11+i,status:['vijand','bondgenoot','nap'][i],contact:['Raven','Felix','Helios'][i],since:date(-5),review:date(3+i)},'finn');
  add('defense','alarm',{memberId:'luna',x:8,y:-2,vName:'Veldzicht',attacker:'Raven',ax:18,ay:-6,arrival:now+84*min,kind:'echt',waves:3,need:'beide',needDef:120000,vs:'inf',needCrop:6500,status:'open',note:'Graag hulp tot na de derde golf.'},'luna',8*min);
  add('defense_resp','hulp',{callId:'alarm',memberId:'ida',fx:10,fy:-10,fromName:'Lugdunum',unit:'Druideruiter',speed:16,troops:'450 Druideruiters',units:450,defInf:51750,defCav:24750,crop:0,sent:true,sendAt:now-3*min,eta:now+28*min},'ida',3*min);
  add('ops','zon',{name:'Operatie Dageraad',tx:18,ty:-6,target:'Zwarte Toren',landing:now+4*hour,kind:'mix',status:'gepland'},'max');
  add('ops_part','golf',{opId:'zon',memberId:'lea',fromName:'Castrum',fx:12,fy:-7,unit:'Vuurkatapult',speed:3,wave:'kata',offset:2,sent:false});
  add('resreq','graan',{vName:'Thebe',x:18,y:-5,wood:3000,clay:2000,iron:0,crop:1000,reason:'Uitbouw ambassade',deadline:now+8*hour,status:'open'},'finn');
  add('respledge','belofte',{reqId:'graan',wood:2000,memberId:'max',sent:true},'max');
  add('announcements','nieuws',{title:'Nachtwacht in het westen',body:'Geef vóór vanavond door wie de wacht kan overnemen. Zet ook je sitter in je profiel.',pinned:true},'ida',28*min);
  add('tasks','taak',{title:'Werk je troepenaantallen bij',assignee:'iedereen',due:date(1),note:'Eén opgave per dorp.'});
  add('goals','doel',{title:'Samen naar 25 dorpen',metric:'villages',target:25,deadline:date(5)});
  add('goals','bonus',{title:'Handel · niveau 1',metric:'donation',target:1200000,current:516000,deadline:date(8)});
  add('donations','gift',{memberId:'finn',goalId:'bonus',amount:42000},'finn');
  add('events','raad',{title:'Alliantieraad',start:now+6*hour,end:now+7*hour,location:'Alliantiechat',note:'Bespreking van het westfront en nieuwe dorpen.'});
  add('polls','keuze',{title:'Waar stichten we de volgende dorpen?',options:['Noordwest','Zuidwest','Rond de hoofdstad'],deadline:now+day},'finn');
  for (const id of ['ida','max','luna','finn']) {
    for (const [topic,targetId,choice] of [['events','raad','yes'],['polls','keuze',id==='ida'?'Zuidwest':'Noordwest'],['tasks','taak','done'],['announcements','nieuws','read']]) {
      add('responses',topic+id,{topic,targetId,memberId:id,round:1,choice},id,15*min);
    }
  }
  add('messages','vraag',{body:'Wie kan er vanavond bij de raad zijn?',channel:'alliantie'},'finn',23*min);
  add('messages','antwoord',{body:'Ik ben erbij. Ik zet de laatste aantallen klaar.',channel:'alliantie'},'max',12*min);
  add('messages','leiding',{body:'Laten we de verdeling van de nachtwacht afstemmen.',channel:'leiding'},'ida',7*min);
  return {fetchedAt:now,source:'Lokale oefenwereld',villages,growth,historyDays:4};
}
