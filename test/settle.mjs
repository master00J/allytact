// Nieuwe dorpen: een plek claimen, kolonisten melden, overnemen en de berichten in Discord. Zonder Discord, database of netwerk.
import assert from 'node:assert/strict';
import { applyOps,housekeep } from '../domain.mjs';
import { visible } from '../public/policy.js';
import { claimState,settlerSec } from '../public/settle.js';
import { toLocalInput } from '../public/calc.js';
import { viewOf } from '../discord/cards.mjs';
import { deliveries } from '../discord/plan.mjs';
import { fresh,respond } from '../discord/respond.mjs';
import { BOT_LANGS,say } from '../discord/text.mjs';
import { SETTLE_TEXT } from '../discord/text-settle.mjs';

let passed=0;
const test=(name,fn)=>{ fn();console.log('  ok  '+name);passed++; };
const HOUR=3600000,DAY=24*HOUR,now=Date.now();
const person=(name,more={})=>({v:1,data:{name,role:'lid',approved:true,status:'actief',at:now-DAY,...more}});
function make(villages=[]) {
  const db={docs:{settings:{alliance:{v:1,data:{name:'Test',tag:'LEG',tzOffset:0,worldSpeed:1}}},
    members:{lead:person('Bram',{role:'leider'}),selma:person('Selma',{uid:7,tribe:1}),tarik:person('Tarik',{tribe:2,villages:[{x:10,y:10,name:'Noord'},{x:0,y:3,name:'Zuid'}]}),nieuw:person('Nieuw',{approved:false})}},rev:0,activity:[],auth:{},secret:{}};
  const c={...fresh(),enabled:true,lang:'nl',links:Object.fromEntries(['lead','selma','tarik'].map((memberId,i)=>[i+1,{memberId,name:memberId,at:1,dm:1}]))};
  const world={villages};
  let seq=0,t=now;
  const view=(lang='nl')=>viewOf(db,world,t,'','nl').as(lang);
  const as=(id,...ops)=>applyOps(db,{id,...db.docs.members[id].data},ops);
  return {db,c,view,as,world,at:ms=>{t=ms;},
    claim:(id='tarik',more={})=>as(id,{op:'set',col:'claims',id:'plek',data:{x:4,y:-3,type:'15c',for:id,...more}}),
    set:(id,data)=>as(id,{op:'merge',col:'claims',id:'plek',data}),
    row:(id='plek')=>db.docs.claims?.[id]?.data,
    say:(uid,e,lang)=>respond({id:String(++seq),userId:String(uid),name:'speler',...e},
      {db,c,v:view(lang),now:t,codes:new Map(),limited:new Map(),once:()=>true,save(){},changed(){},wrote(){}}),
    jobs:()=>[...deliveries(viewOf(db,world,t,'','nl'),{...c,reach:new Set(Object.values(c.routes).map(r=>r.channel))})].filter(j=>/claim/.test(j.key))};
}
const no=(status,fn,why)=>assert.throws(fn,e=>e.status===status && (!why || why.test(e.message)),String(why));
const text=r=>r.embeds[0].description,title=r=>r.embeds[0].title,keys=r=>r.components.flatMap(row=>row.components.map(b=>b.custom_id));
const village=(x,y,uid,name)=>[x,y,1,99,'Dorp',uid,name,0,'',100,0];

test('een claim geldt standaard zeven dagen en hoogstens dertig',()=>{
  const w=make();w.claim();
  assert.ok(Math.abs(w.row().until-now-7*DAY)<5000);assert.ok(w.row().takenAt>=now);assert.equal(w.row().givenBy,undefined);
  no(400,()=>w.set('tarik',{until:now+40*DAY}),/hoogstens 30/);no(400,()=>w.set('tarik',{until:now-DAY}),/hoogstens 30/);
  no(400,()=>w.set('tarik',{type:'16c'}));no(400,()=>w.set('tarik',{note:'x'.repeat(201)}));
  assert.match(w.db.activity[0].label,/4\|-3/);
  assert.equal(visible({id:'nieuw',approved:false},'claims','plek',w.row()),false,'een aanmelding ziet geen plannen');
});
test('niemand neemt een lopende claim over, wel een vrije tip of een verlopen claim',()=>{
  const w=make();w.claim();
  no(403,()=>w.set('selma',{for:'selma'}),/al gereserveerd/);no(403,()=>w.set('selma',{for:''}),/al gereserveerd/);
  no(403,()=>w.as('selma',{op:'delete',col:'claims',id:'plek'}));no(403,()=>w.set('tarik',{for:'selma'}));
  no(409,()=>w.as('selma',{op:'set',col:'claims',id:'ander',data:{x:4,y:-3,for:'selma'}}),/al op de kaart/);
  w.set('tarik',{sent:true,eta:now+HOUR,fx:0,fy:3,fromName:'Zuid'});
  w.row().until=now-1;no(403,()=>w.set('selma',{for:'selma'}),/al gereserveerd/);
  w.row().eta=now-3*DAY;w.set('selma',{for:'selma',until:now+DAY});
  assert.deepEqual([w.row().for,w.row().sent,w.row().eta,w.row().fx,w.row().fromName],['selma',undefined,undefined,undefined,undefined],'de kolonisten van de vorige tellen niet meer');
  w.set('selma',{for:''});assert.equal(w.row().until,undefined);
  no(403,()=>w.set('selma',{for:'selma',note:'anders'}));
  w.set('selma',{for:'selma'});assert.ok(w.row().until>now);
});
test('kolonisten melden vraagt een aankomst, en de leider claimt voor een ander',()=>{
  const w=make();w.claim();
  no(400,()=>w.set('tarik',{sent:true}),/aankomst van je kolonisten/);no(400,()=>w.set('tarik',{sent:true,eta:now+31*DAY}),/aankomst/);
  no(403,()=>w.set('selma',{sent:true,eta:now+HOUR}));
  w.set('tarik',{sent:true,eta:now+HOUR});w.set('tarik',{sent:false});assert.equal(w.row().eta,undefined);
  w.set('lead',{for:'selma'});assert.deepEqual([w.row().for,w.row().givenBy],['selma','lead']);
});
test('de dagkaart bepaalt of het dorp er staat',()=>{
  const c={x:1,y:1,for:'a',until:now+DAY},me={uid:7,name:'Selma'};
  const s=(d,v,who=me)=>claimState({...c,...d},v,who,now);
  assert.deepEqual([s({for:''}),s({}),s({until:now}),s({until:undefined}),s({sent:true,eta:now+1}),s({sent:true,eta:now}),s({sent:true,eta:now-2*DAY})],['free','claimed','over','claimed','sent','landed','over']);
  assert.deepEqual([s({},{uid:7}),s({},{uid:8,player:'Selma'}),s({for:''},{uid:8}),s({},{uid:8,player:'selma'},{name:'Selma'}),s({},{uid:-1,member:'a'},{name:'X'}),s({sent:true,eta:now},{uid:8,player:'Raven'})],['settled','taken','taken','settled','settled','taken']);
  assert.ok(settlerSec({x:0,y:0},{x:0,y:5},1,0,1)===3600,'vijf velden per uur');assert.equal(settlerSec({x:0,y:0},{x:0,y:5},0),0);
});
test('oude claims verdwijnen, vrije tips blijven, en een vertrokken lid laat niets achter',()=>{
  const w=make();w.claim();w.as('selma',{op:'set',col:'claims',id:'tip',data:{x:9,y:9,type:'9c',for:''}});
  housekeep(w.db,now+20*DAY);assert.ok(w.row());
  w.db.housekeptAt=0;housekeep(w.db,now+22*DAY);assert.equal(w.row(),undefined);assert.ok(w.row('tip'));
  const x=make();x.claim();x.as('lead',{op:'delete',col:'members',id:'tarik'});assert.equal(x.row(),undefined);
});
test('elke tekst bestaat in zeven talen, met dezelfde invulplekken',()=>{
  const slots=s=>(s.match(/\{\w+\}/g) || []).sort().join();
  for (const [k,row] of Object.entries(SETTLE_TEXT)) {
    assert.equal(row.length,BOT_LANGS.length,k);
    for (const s of row) { assert.ok(s.trim(),k);assert.equal(slots(s),slots(row[0]),k+': '+s); }
  }
  for (const lang of BOT_LANGS) for (const k of ['claim.15c','claim.9c','claim.7c','claim.normaal','claim.anders','dc.topic.claims','dc.topic.claims.p']) {
    assert.notEqual(say(lang,k),k);if (['tr','el'].includes(lang)) assert.notEqual(say(lang,k),say('en',k),lang+' '+k);
  }
});
const NEW='ah:invul:claim:new';
test('de vensters passen in Discord, in elke taal',()=>{
  const w=make();w.claim();
  for (const lang of BOT_LANGS) {
    const len=(s,max)=>assert.ok(s.length>0 && s.length<=max,lang+' ('+s.length+'): '+s);
    for (const key of [NEW,'ah:invul:settle:plek']) {
      const {modal}=w.say(3,{key,instant:true},lang);
      len(modal.title,45);assert.ok(modal.components.length<=5);
      for (const f of modal.components) { len(f.label,45);if (f.description) len(f.description,100);if (f.component.type===3) for (const o of f.component.options) { len(o.label,100);if (o.description) len(o.description,100); } }
    }
    for (const [k,row] of Object.entries(SETTLE_TEXT)) if (/^cl\.(btn|where|type|who|days|note|goT)$/.test(k)) len(row[BOT_LANGS.indexOf(lang)],45);
    for (const k of ['cl.daysP','cl.noteP']) len(SETTLE_TEXT[k][BOT_LANGS.indexOf(lang)],100);
  }
});
const fill=(w,uid,more={})=>w.say(uid,{key:NEW,fields:{xy:'(4|-3)',type:['9c'],who:['me'],days:['3'],note:'Oase @everyone',...more}});
test('claimen, melden, overnemen en vrijgeven met de knoppen in Discord',()=>{
  const w=make([village(0,0,7,'Selma'),village(5,5,900,'Raven')]),r=fill(w,3),id='c_4_m3',key=a=>'ah:claims:'+id+':0:'+a,go='ah:invul:settle:'+id;
  assert.equal(title(r),'(4|-3) is nu jouw plek');assert.match(text(r),/9-graan[^]*Geclaimd tot[^]*Oase ＠everyone[^]*Kijk in Travian/);
  assert.deepEqual(keys(r),[go,key('extend'),key('drop'),'ah:pagina:claims:0']);
  const d=()=>({...w.row(id),id});
  assert.ok(Math.abs(d().until-now-3*DAY)<5000);
  assert.equal(title(w.view().card('claims',d())),'Tarik claimt (4|-3)');
  // Een ander lid krijgt te horen van wie de plek is.
  assert.match(text(fill(w,2)),/Tarik heeft deze plek al geclaimd/);assert.match(text(w.say(2,{key:key('take')})),/Tarik heeft/);
  no(403,()=>w.say(2,{key:key('drop')}));no(403,()=>w.say(2,{key:key('extend')}));no(403,()=>w.say(2,{key:go,instant:true}));
  assert.equal(title(fill(w,3)),'(4|-3) is nu jouw plek','nog eens claimen verandert niets');
  assert.match(text(fill(w,3,{xy:'5|5'})),/dorp van Raven/);no(400,()=>fill(w,3,{xy:'zomaar'}),/coördinaten/);no(400,()=>fill(w,3,{xy:'1|1',days:['99']}));
  // Het dichtstbijzijnde dorp staat voorop; zonder tijd schat de bot de looptijd.
  const {modal}=w.say(3,{key:go,instant:true});
  assert.deepEqual(modal.components[0].component.options.map(o=>o.value),['0|3','10|10']);assert.equal(modal.components[1].component.required,false);
  const sent=w.say(3,{key:go,fields:{from:['0|3'],at:''}});
  assert.equal(title(sent),'Je kolonisten zijn onderweg naar (4|-3)');assert.match(text(sent),/Aankomst[^]*geschat/);
  assert.deepEqual([d().sent,d().fromName,d().fx,d().fy],[true,'Zuid',0,3]);assert.ok(d().eta>now+HOUR);
  w.say(3,{key:go,fields:{from:['0|3'],at:toLocalInput(now+5*HOUR,0).slice(0,16).replace('T',' ')}});
  assert.ok(Math.abs(d().eta-now-5*HOUR)<60000);
  assert.equal(title(w.view().card('claims',d())),'Tarik stuurt kolonisten naar (4|-3)');
  // Vrijgeven van een eigen claim haalt de plek weg.
  assert.match(text(w.say(3,{key:key('drop')})),/vrijgegeven/);assert.equal(w.row(id),undefined);
});
test('een tip blijft staan als wie hem nam weer afhaakt',()=>{
  const w=make();assert.equal(title(fill(w,2,{who:['tip']})),'Tip gedeeld: (4|-3)');
  const key=a=>'ah:claims:c_4_m3:0:'+a,row=()=>w.row('c_4_m3');
  assert.equal(row().for,'');assert.equal(title(w.view().card('claims',{...row(),id:'c_4_m3'})),'Vrije plek: (4|-3)');
  assert.deepEqual(keys(w.view().card('claims',{...row(),id:'c_4_m3'})),[key('take')]);
  no(409,()=>fill(w,3,{who:['tip']}),/al op de kaart/);
  w.say(3,{key:key('take')});assert.equal(row().for,'tarik');
  w.say(3,{key:key('drop')});assert.deepEqual([row().for,row().by],['','selma']);
  fill(w,3);assert.deepEqual([row().for,row().type],['tarik','9c'],'claimen neemt de tip over');
});
test('de lijst en het dagoverzicht wijzen naar de plekken',()=>{
  const w=make();
  assert.match(text(w.say(3,{key:'ah:pagina:claims:0'})),/nog geen plek/);
  assert.ok(!keys(w.say(3,{cmd:'overzicht'})).includes('ah:pagina:claims:0'));
  fill(w,3);fill(w,2,{xy:'8|8',who:['tip']});
  const day=w.say(3,{cmd:'overzicht'});assert.match(text(day),/Nieuwe dorpen: 1 geclaimd, 1 vrij/);assert.ok(keys(day).includes('ah:pagina:claims:0'));
  assert.equal(title(w.say(3,{key:'ah:pagina:claims:0'})),'Tarik claimt (4|-3)');
});
test('het kanaal krijgt een vaste kaart en een kaart per plek die meeverandert',()=>{
  const w=make();w.c.routes={claims:{channel:'50',since:now-HOUR}};w.claim();
  const first=w.jobs().filter(j=>j.channel),card=first.find(j=>j.key==='claims:plek');
  assert.deepEqual(first.map(j=>j.key),['start:claims','claims:plek']);assert.deepEqual(keys(first[0].payload),[NEW]);
  w.c.receipts={'start:claims':{channel:'50',messageId:'1',hash:first[0].hash},'claims:plek':{channel:'50',messageId:'2',hash:card.hash}};
  assert.equal(w.jobs().filter(j=>j.channel).length,0,'niets gewijzigd');
  w.world.villages=[village(4,-3,900,'Raven')];
  const [gone]=w.jobs().filter(j=>j.channel);assert.equal(gone.id,'2');assert.equal(title(gone.payload),'Bezet: (4|-3)');assert.match(text(gone.payload),/dorp van Raven/);assert.deepEqual(keys(gone.payload),[]);
  w.world.villages=[];w.row().until=now-1;
  assert.equal(title(w.jobs().find(j=>j.channel).payload),'Claim verlopen: (4|-3)');
});
test('privéberichten: voor je geclaimd, bijna verlopen en bezet, elk één keer',()=>{
  const w=make(),dm=()=>w.jobs().filter(j=>j.uid);
  w.claim();assert.equal(dm().length,0,'je eigen claim is geen nieuws');
  w.set('lead',{for:'selma'});
  assert.deepEqual(dm().map(j=>[j.uid,title(j.payload)]),[['2','Er is een plek voor je geclaimd: (4|-3)']]);
  w.c.receipts[dm()[0].key]={at:now};assert.equal(dm().length,0);
  w.at(w.row().until-DAY+1);
  const [soon]=dm();assert.equal(title(soon.payload),'Je claim op (4|-3) verloopt bijna');assert.deepEqual(keys(soon.payload).map(k=>k.replace(/@.*/,'')),['ah:invul:settle:plek','ah:claims:plek:0:extend','ah:claims:plek:0:drop']);
  w.world.villages=[village(4,-3,900,'Raven')];w.at(now+1);
  assert.deepEqual(dm().map(j=>title(j.payload)),['Je plek (4|-3) is bezet']);
  w.world.villages=[village(4,-3,7,'Selma')];w.at(now+2);assert.equal(dm().length,0,'het eigen dorp staat er');
});
console.log(passed+' tests voor nieuwe dorpen geslaagd.');
