import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mapChanges, gameDay, rosterPlan } from '../public/insights.js';
import { renewTasks, housekeep } from '../domain.mjs';
import { syncState } from '../cloud/workspace.mjs';
import { gameLink, helpOptions, parseIncoming, estimateTrip, movementFactor } from '../public/calc.js';

let passed = 0;
async function test(label,fn) {
  await fn();
  passed++;
  console.log('  ok  '+label);
}
const before = [[1,2,1,100,'Old',1,'MijnNaam',10,'TEN',321,1],[9,9,2,200,'Nog',5,'Bye',10,'TEN',45,1]];
const villages = [[1,2,1,100,'Castrum',2,'Mika',11,'Next',418,1],[1,1,2,300,'Nieuw',1,'Ik',11,'Next',500,1]];
await test('kaartwijzigingen onderscheiden nieuw dorp, speler, eigendom, vertrek en andere alliantie',()=>{
  assert.equal(mapChanges(null,villages).length,0);
  assert.deepEqual(mapChanges(before,villages).map(c=>c.type).sort(),['alliance','gone','name','new','owner']);
  assert.equal(gameDay(Date.UTC(2026,1,1,23,0,20),60),'2026-02-01');
  assert.equal(gameDay(Date.UTC(2026,1,1,23,1,0),60),'2026-02-02');
});
await test('overname slaat wachtenden over en koppelt exact één keer per speler',()=>{
  const plan=rosterPlan([...villages,...villages],11,[{name:'mIka',id:'ok',approved:true,_v:1},{name:'ik',approved:false}]);
  assert.equal(plan.length,1);
  assert.equal(plan[0].op.op,'merge');
  assert.equal(plan[0].op.data.uid,2);
});
await test('spelknoppen navigeren alleen naar de geconfigureerde wereld en vullen alleen coördinaten in',()=>{
  const world='ts8.x1.international.travian.com';
  for (const [k,v] of [['tile','position_details.php?'],['market','build.php?gid=17&t=5&'],['rally','build.php?gid=16&tt=2&']]) {
    assert.equal(gameLink(world,k,42,-5),'https://'+world+'/'+v+'x=42&y=-5');
  }
  assert.equal(gameLink('travian.com.example','tile',0,0),'');
  assert.equal(gameLink(world,'tile',201,5),'');
  assert.equal(gameLink(world,'send',1,1),'');
  assert.equal(gameLink('', 'market',0,0),'');
});
await test('geplakte tijden met tijdzone, dagovergang, duur en onduidelijke invoer',()=>{
  const now=Date.UTC(2026,1,4,22,55);
  const rows=parseIncoming('Dorp (−10|4) 00:04:00; Anna\n(0|0) over 01:10:02\n(2|3) 2026-02-06 17:00:00\n(8|1) (9|2) 12:00:00\n(1|2) 2026-02-30 20:00:00',now,60);
  assert.equal(rows[0].arrival,now+9*60000);
  assert.equal(rows[0].x,-10);
  assert.equal(rows[0].attacker,'Anna');
  assert.equal(rows[1].arrival,now+4202000);
  assert.equal(rows[2].arrival,Date.UTC(2026,1,6,16));
  assert.ok(rows[3].error && rows[4].error);
});
await test('hulpvoorstel houdt rekening met eerdere toezeggingen, tijd en verouderde gegevens',()=>{
  const now=Date.now();
  const r={memberId:'abc',x:0,y:0,infantry:800,cavalry:200,available:true,speed:5,at:now-10000};
  const ms=[{id:'abc',status:'actief'}];
  const advice=helpOptions({x:1,y:0,arrival:now+3600000},[r,{...r,x:18},{...r,at:now-49*3600000},{...r,available:false}],
    [{memberId:'abc',fx:0,fy:0,units:260,at:now,callId:'42'}],ms,now,1);
  assert.equal(advice.length,2);
  assert.equal(advice[0].units,740);
  assert.equal(advice[0].seconds,720);
  assert.equal(advice[0].onTime,true);
  assert.equal(advice[1].onTime,false);
});
await test('opruimen verwijdert afgelopen acties en oude chat, maar bewaart blijvende onderdelen',()=>{
  const now=Date.UTC(2026,5,1,12), day=86400000;
  const row=(data,rev=1)=>({v:1,rev,data});
  const db={rev:20,activity:[],docs:{
    members:{lea:row({name:'Lea',role:'leider',approved:true})},
    defense:{oud:row({arrival:now-8*day}),nieuw:row({arrival:now-day})},
    defense_resp:{h1:row({callId:'oud'}),h2:row({callId:'nieuw'})},
    ops:{op:row({landing:now-15*day}),later:row({landing:now+day})},ops_part:{g:row({opId:'op'})},
    resreq:{klaar:row({status:'klaar',at:now-20*day}),open:row({status:'open',at:now-20*day})},respledge:{p:row({reqId:'klaar'})},
    tasks:{eenmalig:row({title:'Klaar',due:'2026-04-01'}),herhaal:row({title:'Elke dag',due:'2026-04-01',repeat:'daily'})},
    responses:{r:row({topic:'tasks',targetId:'eenmalig'}),s:row({topic:'tasks',targetId:'herhaal'})},
    messages:Object.fromEntries(Array.from({length:503},(_,i)=>['m'+i,row({channel:'alliantie',at:now-i*1000})])),
    announcements:{a:row({title:'Blijft',at:now-200*day})},
    intel:{oud:row({seen:now-46*day}),vers:row({seen:now-10*day})},
    supply:{stop:row({status:'gestopt',upd:now-15*day}),loopt:row({status:'actief',at:now-90*day})},supply_route:{r1:row({supplyId:'stop'}),r2:row({supplyId:'loopt'})},
    marks:{weg:{v:2,rev:3,del:true,gone:now-31*day},recent:{v:2,rev:15,del:true,gone:now-day}}
  }};
  assert.equal(housekeep(db,now),true);
  const gone=(c,id)=>db.docs[c][id]?.del===true;
  for (const [c,id] of [['defense','oud'],['defense_resp','h1'],['ops','op'],['ops_part','g'],['resreq','klaar'],['respledge','p'],['tasks','eenmalig'],['responses','r'],['messages','m500'],['messages','m502'],['intel','oud'],['supply','stop'],['supply_route','r1']]) assert.ok(gone(c,id),c+'/'+id);
  for (const [c,id] of [['defense','nieuw'],['defense_resp','h2'],['ops','later'],['resreq','open'],['tasks','herhaal'],['responses','s'],['messages','m499'],['announcements','a'],['intel','vers'],['supply','loopt'],['supply_route','r2']]) assert.ok(!gone(c,id),c+'/'+id);
  assert.equal(db.docs.marks.weg,undefined);
  assert.ok(db.docs.marks.recent.del);
  assert.equal(db.purged,3);
  assert.match(db.activity[0].label,/^14 afgelopen onderdelen$/);
  assert.equal(housekeep(db,now+60000),false);
  const me={id:'lea',name:'Lea',role:'leider',approved:true};
  assert.equal(syncState(db,me,new URLSearchParams({since:'2',scope:'lea.true.leider'})).reset,true);
  assert.equal(syncState(db,me,new URLSearchParams({since:String(db.rev-1),scope:'lea.true.leider'})).reset,false);
});
await test('herhaaltaak opent één keer opnieuw na middernacht en haalt een gemiste week in',()=>{
  const db={rev:4,docs:{settings:{alliance:{data:{tzOffset:60}}},tasks:{week:{v:1,data:{title:'Check',repeat:'weekly',due:'2026-01-03'}},day:{v:1,data:{title:'Nu',due:'2026-01-03',repeat:'daily'}}}}};
  assert.equal(renewTasks(db,Date.UTC(2026,0,3,22,59)),0);
  assert.equal(renewTasks(db,Date.UTC(2026,0,3,23)),2);
  assert.equal(renewTasks(db,Date.UTC(2026,0,3,23)),0);
  assert.equal(db.docs.tasks.week.data.due,'2026-01-10');
  assert.equal(db.docs.tasks.day.data.due,'2026-01-04');
  assert.equal(renewTasks(db,Date.UTC(2026,0,17,12)),2);
  assert.equal(db.docs.tasks.week.data.due,'2026-01-17');
  assert.equal(db.docs.tasks.day.data.round,15);
});
await test('wereldsnelheden, extra bonussen na 20 velden en een exacte looptijd',()=>{
  assert.deepEqual([1,2,3,5,10].map(movementFactor),[1,2,2,2,4]);
  assert.equal(estimateTrip(30,{speed:5,boots:50,ts:5},3),8640);
  assert.equal(estimateTrip(10,{speed:5,boots:50,ts:5,artefact:2,standard:25},1),2880);
  assert.equal(estimateTrip(300,{speed:1,exact:725},10),725);
});
const dir = await mkdtemp(join(tmpdir(),'alliantie-auto-'));
const realFetch=globalThis.fetch, actualNow=Date.now;
let clock=Date.UTC(2026,11,13,12);
const requests=[];
const map = (i,x,name,uid,tag,pop) => "INSERT INTO x_world VALUES ("+i+","+x+",5,1,"+i+",'Dorp',"+uid+",'"+name+"',"+(tag==='TEN'?10:20)+",'"+tag+"',"+pop+",NULL,TRUE,NULL,NULL,NULL);";
const startDay=map(10,1,'Leader',501,'TEN',123)+'\n'+map(11,2,'Mika',502,'TEN',70);
let snapshot=startDay;
globalThis.fetch = async (url,opt) => {
  if (String(url).startsWith('http://127.0.0.1:')) return realFetch(url,opt);
  requests.push(String(url));
  return new Response(snapshot,{status:200});
};
Date.now=()=>clock;
Object.assign(process.env,{HOST:'127.0.0.1',PORT:'0',OFFLINE:'0',WORLD_URL:'https://ts8.x1.international.travian.com',DATA_DIR:dir});
let server,base,token;
async function boot() {
  const {start}=await import('../server.mjs?clock='+clock);
  server=await start();
  base='http://127.0.0.1:'+server.address().port;
}
async function request(path,data,status=200) {
  const response=await fetch(base+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined});
  const result=await response.json();
  assert.equal(response.status,status,result.error);
  return result;
}
const entries=async c=>(await request('/api/sync')).changes.filter(r=>r.col===c);
try {
  await boot();
  await test('dagkaart geeft alleen beheerprofielen, zonder aanmelding of toegang',async()=>{
    token=(await request('/api/setup',{playerName:'Leader',uid:501,name:'Team',tag:'TEN',joinCode:'voorbeeld'})).token;
    await request('/api/world');
    await request('/api/write',{ops:[{col:'settings',op:'merge',id:'alliance',data:{aid:10,autoRoster:true}}]});
    const members=await entries('members');
    assert.equal(members.length,2);
    const m=members.find(r=>r.data.name==='Mika');
    assert.ok(m.data.managed && m.data.role==='lid' && !m.data.lastSeen);
    await request('/api/write',{ops:[{op:'merge',col:'members',id:m.id,data:{role:'leider'}}]},403);
    const code=(await request('/api/linkcode',{memberId:m.id})).code;
    const person=await request('/api/link',{code});
    assert.equal(person.memberId,m.id);
    assert.equal((await entries('members')).find(r=>r.id===m.id).data.managed,false);
  });
  await test('een nieuwe dag wordt bijgewerkt, vertrekkers houden hun profiel en dubbele synchronisatie blijft uit',async()=>{
    await request('/api/world'); await request('/api/world');
    assert.equal(requests.length,1);
    clock+=86400000;
    snapshot=map(10,1,'Leader',501,'TEN',144)+'\n'+map(11,2,'Mika',502,'AND',75)+'\n'+map(12,9,'Nina',503,'TEN',40);
    const world=await request('/api/world?refresh=1');
    assert.equal(world.growth[501].d1,21);
    assert.equal(world.changes.length,2);
    assert.ok(world.changes.some(c=>c.type==='alliance' && c.uid===502));
    assert.equal((await entries('members')).length,3);
    await new Promise(resolve=>server.close(resolve));
    await boot();
    await request('/api/world');
    assert.equal((await entries('members')).length,3);
    assert.deepEqual(requests,Array(2).fill(process.env.WORLD_URL+'/map.sql'));
    assert.equal(JSON.parse(await readFile(join(dir,'world.json'),'utf8')).day,gameDay(clock));
  });
  await test('een bewust verwijderd kaartprofiel keert niet automatisch terug',async()=>{
    const n=(await entries('members')).find(m=>m.data.name==='Nina');
    await request('/api/write',{ops:[{op:'delete',col:'members',id:n.id}]});
    await request('/api/write',{ops:[{op:'merge',col:'settings',id:'alliance',data:{embassy:5}}]});
    assert.equal((await entries('members')).length,2);
    await request('/api/write',{ops:[{op:'set',col:'members',data:{uid:503,name:'Nina'}}]});
    assert.equal((await entries('members')).length,3);
  });
  await test('veilige wereldkeuze vóór oprichting, blijvend na een herstart',async()=>{
    await new Promise(resolve=>server.close(resolve));
    clock+=3000;
    process.env.DATA_DIR=join(dir,'andere-server');
    delete process.env.WORLD_URL;
    token=null;
    await boot();
    assert.equal((await request('/api/state')).canChoose,true);
    for(const host of ['127.0.0.1','ander.nl','www.travian.com@voorbeeld.org','ts1.x1.regio.travian.com/map.sql','ts.x1.travian.com.niet','http://ts1.x1.test.travian.com']) {
      await request('/api/world-choice',{host},400);
    }
    const host='ts1.x3.europe.travian.com';
    const current=await request('/api/world-choice',{host:'https://'+host+'/'});
    assert.equal(current.source,host);
    assert.equal(requests.at(-1),'https://'+host+'/map.sql');
    await new Promise(resolve=>server.close(resolve));
    clock+=1000;await boot();
    assert.equal((await request('/api/state')).world,host);
    token=(await request('/api/setup',{playerName:'Leider',name:'Team',worldHost:host,joinCode:'test-123'})).token;
    assert.equal((await entries('settings'))[0].data.worldSpeed,3);
    await request('/api/world-choice',{host},403);
  });
} finally {
  Date.now=actualNow;
  globalThis.fetch=realFetch;
  server?.close();
  await rm(dir,{recursive:true,force:true});
}
console.log('\n'+passed+' automatiseringstests geslaagd');
