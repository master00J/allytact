// Een sitter aanvragen: de regels van de server, de knoppen en vensters in Discord en de privéberichten.
// Zonder Discord, database of netwerk.
import assert from 'node:assert/strict';
import { applyOps,housekeep } from '../domain.mjs';
import { visible } from '../public/policy.js';
import { sitterLive,sitterSpan } from '../public/sitters.js';
import { toLocalInput } from '../public/calc.js';
import { viewOf } from '../discord/cards.mjs';
import { deliveries } from '../discord/plan.mjs';
import { fresh,respond } from '../discord/respond.mjs';
import { BOT_LANGS } from '../discord/text.mjs';
import { SITTER_TEXT } from '../discord/text-sitters.mjs';

let passed=0;
const test=(name,fn)=>{ fn();console.log('  ok  '+name);passed++; };
const HOUR=3600000,DAY=24*HOUR,now=Date.now();
const person=(name,more={})=>({v:1,data:{name,role:'lid',approved:true,status:'actief',at:now-DAY,...more}});
function make() {
  const db={docs:{settings:{alliance:{v:1,data:{name:'Test',tag:'LEG',tzOffset:0,worldSpeed:1}}},
    members:{lead:person('Bram',{role:'leider'}),selma:person('Selma'),tarik:person('Tarik'),vera:person('Vera'),nieuw:person('Nieuw',{approved:false})}},rev:0,activity:[],auth:{},secret:{}};
  const c={...fresh(),enabled:true,lang:'nl',links:Object.fromEntries(['lead','selma','tarik','vera'].map((memberId,i)=>[i+1,{memberId,name:memberId,at:1,dm:1}]))};
  let seq=0,t=now;
  const view=(lang='nl')=>viewOf(db,null,t,'','nl').as(lang);
  const as=(id,...ops)=>applyOps(db,{id,...db.docs.members[id].data},ops);
  return {db,c,view,as,at:ms=>{t=ms;},
    ask:(id='selma',more={})=>as(id,{op:'set',col:'sitters',id:'vraag',data:{start:now+DAY,end:now+3*DAY,duties:['watch','build'],note:'Eerst Thebe',status:'open',...more}}),
    set:(id,data,row='vraag')=>as(id,{op:'merge',col:'sitters',id:row,data}),
    row:(id='vraag')=>db.docs.sitters?.[id]?.data,member:id=>db.docs.members[id].data,
    say:(uid,e,lang)=>respond({id:String(++seq),userId:String(uid),name:'speler',...e},
      {db,c,v:view(lang),now:t,codes:new Map(),limited:new Map(),once:()=>true,save(){},changed(){},wrote(){}}),
    news:()=>[...deliveries(viewOf(db,null,t,'','nl'),{...c,reach:new Set(Object.values(c.routes).map(r=>r.channel))})].filter(j=>/sit/.test(j.key))};
}
const no=(status,fn,why)=>assert.throws(fn,e=>e.status===status && (!why || why.test(e.message)),String(why));
const text=r=>r.embeds[0].description,title=r=>r.embeds[0].title,keys=r=>r.components.flatMap(row=>row.components.map(b=>b.custom_id));

test('een lid vraagt een sitter, een ander neemt het over en het lid bevestigt dat de sitter in Travian staat',()=>{
  const w=make();w.ask();
  assert.deepEqual([w.row().memberId,w.row().status,w.row().duties],['selma','open',['watch','build']]);
  w.set('tarik',{sitter:'tarik'});
  assert.ok(w.row().takenAt>=now);assert.equal(w.row().placed,false);assert.equal(w.member('selma').sitter,undefined,'pas na het instellen');
  w.set('selma',{placed:true});
  assert.ok(w.row().placedAt>=now);assert.equal(w.member('selma').sitter,'Tarik');
  assert.match(w.db.activity[0].label,/Selma/);
});
test('niemand geeft een ander op, en het eigen account kan niet',()=>{
  const w=make();w.ask();
  no(403,()=>w.set('selma',{sitter:'selma'}),/alleen jezelf/);
  no(403,()=>w.set('selma',{sitter:'tarik'}),/alleen jezelf/);
  no(403,()=>w.set('lead',{sitter:'tarik'}),/alleen jezelf/);
  no(403,()=>w.set('tarik',{sitter:'vera'}));
  no(403,()=>w.set('tarik',{sitter:'tarik',note:'Anders'}));
  no(403,()=>w.set('tarik',{placed:true}));no(403,()=>w.set('tarik',{status:'gesloten'}));
  no(403,()=>w.as('tarik',{op:'delete',col:'sitters',id:'vraag'}));
  no(403,()=>w.as('tarik',{op:'set',col:'sitters',data:{memberId:'vera',start:now,end:now+DAY}}));
  no(409,()=>w.set('selma',{placed:true}),/nog geen sitter/);
  w.set('tarik',{sitter:'tarik'});
  no(409,()=>w.set('vera',{sitter:'vera'}),/Iemand anders/);
  no(403,()=>w.set('vera',{sitter:null}));
  assert.equal(w.row().sitter,'tarik');
  assert.equal(visible({id:'nieuw',approved:false},'sitters','vraag',w.row()),false,'een aanmelding ziet niet wie weg is');
});
test('een periode moet kloppen, en een lid heeft één open aanvraag',()=>{
  const w=make();
  no(400,()=>w.ask('selma',{end:now+DAY}),/begin en een einde/);
  no(400,()=>w.ask('selma',{end:now+62*DAY}),/60 dagen/);
  no(400,()=>w.ask('selma',{start:now-3*DAY,end:now-DAY}),/al voorbij/);
  no(400,()=>w.ask('selma',{duties:['watch','watch']}));no(400,()=>w.ask('selma',{duties:['stelen']}));no(400,()=>w.ask('selma',{note:'x'.repeat(301)}));
  no(400,()=>w.ask('selma',{password:'geheim'}),/Onbekend veld/);
  w.ask();
  const again=()=>w.as('selma',{op:'set',col:'sitters',id:'twee',data:{start:now,end:now+DAY}});
  no(409,again,/al een sitteraanvraag/);
  w.set('selma',{status:'gesloten'});again();
  no(409,()=>w.set('tarik',{sitter:'tarik'}),/gesloten/);
  no(409,()=>w.set('selma',{status:'open'}),/al een sitteraanvraag/);
});
test('wie afhaakt verdwijnt uit het profiel, en een tweede sitter blijft staan',()=>{
  const w=make();w.db.docs.members.selma.data.sitter='Oud, Vriend';w.ask();
  w.set('tarik',{sitter:'tarik'});w.set('selma',{placed:true});
  assert.equal(w.member('selma').sitter,'Vriend, Tarik','Travian kent er hoogstens twee');
  w.set('tarik',{sitter:null});
  assert.deepEqual([w.member('selma').sitter,w.row().placed,w.row().sitter,w.row().takenAt,w.row().placedAt],['Vriend',false,undefined,undefined,undefined]);
  assert.ok(w.row().leftAt>=now);
  w.set('vera',{sitter:'vera'});assert.equal(w.row().leftAt,undefined);
  w.set('selma',{sitter:null});assert.equal(w.row().leftAt,undefined,'het lid zocht zelf een ander');
});
test('een vertrokken lid laat geen aanvraag of sitter achter, en oude aanvragen verdwijnen',()=>{
  const w=make();w.ask();w.set('tarik',{sitter:'tarik'});w.set('selma',{placed:true});
  w.as('lead',{op:'delete',col:'members',id:'tarik'});
  assert.deepEqual([w.row().sitter,w.row().placed],[undefined,false]);
  w.as('lead',{op:'delete',col:'members',id:'selma'});assert.equal(w.row(),undefined);
  const x=make();x.ask();housekeep(x.db,now+16*DAY);assert.ok(x.row(),'dertien dagen na het einde');
  x.db.housekeptAt=0;housekeep(x.db,now+18*DAY);assert.equal(x.row(),undefined);
});
test('hoe lang iemand weg is, staat er in de juiste vorm',()=>{
  assert.deepEqual([sitterSpan(12*HOUR,'nl'),sitterSpan(DAY,'nl'),sitterSpan(36*HOUR,'nl'),sitterSpan(3*DAY,'nl'),sitterSpan(3*DAY,'de')],['12 uur','1 dag','36 uur','3 dagen','3 Tage']);
  assert.deepEqual([sitterLive({status:'open',end:now+1},now),sitterLive({status:'open',end:now},now),sitterLive({status:'gesloten',end:now+1},now)],[true,false,false]);
});

test('elke tekst bestaat in zeven talen, met dezelfde invulplekken',()=>{
  const slots=s=>(s.match(/\{\w+\}/g) || []).sort().join();
  for (const [k,row] of Object.entries(SITTER_TEXT)) {
    assert.equal(row.length,BOT_LANGS.length,k);
    for (const s of row) { assert.ok(s.trim(),k);assert.equal(slots(s),slots(row[0]),k+': '+s); }
  }
});
const FORM='ah:invul:sitter:new';
test('het venster past in Discord, in elke taal',()=>{
  const w=make();
  for (const lang of BOT_LANGS) {
    const {modal}=w.say(2,{key:FORM,instant:true},lang),len=(s,max)=>assert.ok(s.length>0 && s.length<=max,lang+' ('+s.length+'): '+s);
    len(modal.title,45);assert.equal(modal.components.length,4);
    for (const f of modal.components) {
      // field() kapt af, dus de volledige zin moet passen.
      len(f.label,45);if (f.description) len(f.description,100);
      if (f.component.type===3) for (const o of f.component.options) len(o.label,100);
    }
    for (const [k,max] of [['si.btn',45],['si.from',45],['si.long',45],['si.what',45],['si.note',45],['si.fromP',100],['si.longP',100],['si.noteP',100]]) len(SITTER_TEXT[k][BOT_LANGS.indexOf(lang)],max);
    for (const k of ['si.btn','si.take','si.set','si.drop','si.other','si.close','si.show']) len(SITTER_TEXT[k][BOT_LANGS.indexOf(lang)],80);
  }
  assert.equal(w.say(2,{key:FORM,instant:true}).modal.components[0].component.value,toLocalInput(now,0).slice(0,16).replace('T',' '));
});
const fill=(w,uid,more={})=>w.say(uid,{key:FORM,fields:{start:toLocalInput(now+DAY,0).slice(0,16).replace('T',' '),hours:'72',duties:['watch','crop'],note:' Eerst @everyone Thebe ',...more}});
const mineOf=w=>Object.entries(w.db.docs.sitters).filter(([,r])=>r.data).map(([id,r])=>({id,...r.data}));
test('aanvragen, overnemen, instellen en afhaken met de knoppen in Discord',()=>{
  const w=make(),r=fill(w,2),[d]=mineOf(w),key=a=>'ah:sitters:'+d.id+':0:'+a;
  assert.equal(title(r),'Je sitteraanvraag staat klaar');assert.match(text(r),/op de website[\s\S]*Deel nooit je wachtwoord/);
  assert.deepEqual([d.memberId,d.end-d.start,d.duties,d.note],['selma',3*DAY,['watch','crop'],'Eerst @everyone Thebe']);
  const card=w.view().card('sitters',d);
  assert.equal(title(card),'Selma zoekt een sitter');assert.match(text(card),/3 dagen\nTe doen: Aanvallen in de gaten houden, Graan op peil houden\n> Eerst ＠everyone Thebe/);
  assert.deepEqual(keys(card),[key('take')]);
  assert.equal(title(w.say(2,{key:key('take')})),'Je zoekt nog een sitter','je eigen aanvraag neem je niet over');
  const took=w.say(3,{key:key('take')});
  assert.equal(title(took),'Je neemt het over voor Selma');assert.match(text(took),/geen wachtwoord nodig/);
  assert.equal(title(w.say(3,{key:key('take')})),'Je neemt het over voor Selma','nog een klik verandert niets');
  assert.throws(()=>w.say(4,{key:key('take')}),/Iemand anders/);assert.throws(()=>w.say(4,{key:key('drop')}),/Dit kan alleen/);
  assert.throws(()=>w.say(3,{key:key('set')}),/Dit kan alleen/);assert.throws(()=>w.say(3,{key:key('close')}),/Dit kan alleen/);
  assert.deepEqual(keys(w.view().card('sitters',mineOf(w)[0])),[key('set'),key('drop')]);
  // Wie opnieuw op aanvragen klikt, ziet de lopende aanvraag met de volgende stap.
  const own=w.say(2,{key:FORM,instant:true});
  assert.equal(title(own),'Tarik neemt het over');assert.match(text(own),/Voorkeuren → Sitter/);assert.deepEqual(keys(own),[key('set'),key('drop'),key('close')]);
  assert.match(text(w.say(2,{key:key('set')})),/Tarik staat nu als sitter/);assert.equal(w.member('selma').sitter,'Tarik');
  assert.deepEqual(keys(w.view().card('sitters',mineOf(w)[0])),[key('drop')]);
  assert.match(text(w.say(3,{key:key('drop')})),/weer open/);assert.equal(mineOf(w)[0].sitter,undefined);
  assert.match(text(w.say(2,{key:key('close')})),/afgesloten/);
  assert.throws(()=>w.say(3,{key:key('take')}),/Gesloten of gewijzigd/);
  assert.match(title(w.view().card('sitters',mineOf(w)[0])),/^Afgesloten/);
});
test('de tijd uit het venster: nu telt als nu, onzin en een onbekende lengte worden geweigerd',()=>{
  const w=make();fill(w,2,{start:toLocalInput(now-60000,0).slice(0,16).replace('T',' '),duties:'build'});
  const [d]=mineOf(w);assert.equal(d.start,now);assert.deepEqual(d.duties,['build']);
  fill(w,3,{duties:undefined,note:undefined});assert.deepEqual(mineOf(w)[1].duties,[]);
  assert.throws(()=>fill(w,4,{start:'morgen'}),/servertijd/);assert.throws(()=>fill(w,4,{hours:'9000'}),/60 dagen/);
  assert.throws(()=>fill(w,2),/al een sitteraanvraag/);
});
test('de privéberichten: elke stap één keer, en kort voor vertrek een waarschuwing',()=>{
  const w=make();w.ask();const list=()=>w.news().map(j=>j.uid+' '+title(j.payload));
  assert.deepEqual(list(),[]);
  w.set('tarik',{sitter:'tarik'});assert.deepEqual(list(),['2 Tarik neemt het over']);
  const [job]=w.news();w.c.receipts[job.key]={at:now};assert.deepEqual(list(),[],'niet nog een keer');
  w.set('selma',{placed:true});assert.deepEqual(list(),['3 Je bent nu sitter van Selma']);
  w.c.receipts[w.news()[0].key]={at:now};
  w.set('selma',{end:now+4*DAY});assert.deepEqual(list(),['3 Je bent nu sitter van Selma'],'een andere periode krijgt de sitter opnieuw');
  w.c.receipts[w.news()[0].key]={at:now};
  w.set('tarik',{sitter:null});assert.deepEqual(list(),['2 Je sitter kan toch niet']);
  w.c.receipts[w.news()[0].key]={at:now};
  w.at(now+17*HOUR);assert.deepEqual(list(),[]);
  w.at(now+19*HOUR);assert.deepEqual(list(),['2 Je hebt nog geen sitter']);
  w.set('vera',{sitter:'vera'});w.c.receipts={};assert.deepEqual(list().sort(),['2 Vera neemt het over','2 Vera staat nog niet in Travian']);
  w.at(now);w.set('selma',{status:'gesloten'});assert.deepEqual(list(),['4 Selma zoekt geen sitter meer']);
  for (const l of Object.values(w.c.links)) l.dm=0;
  assert.deepEqual(list(),[]);
});
test('het sitterkanaal toont de uitleg en elke aanvraag, en werkt die bij',()=>{
  const w=make(),id='700000000000000001';w.c.routes={sitters:{channel:id,since:1}};
  w.ask();const jobs=()=>w.news().filter(j=>j.channel);
  assert.deepEqual(jobs().map(j=>j.key),['start:sitters','sitters:vraag']);
  assert.deepEqual(keys(jobs()[0].payload),[FORM,'ah:doe:meldingen']);assert.match(text(fill(w,3)),new RegExp('<#'+id+'>'));
  const [,card]=jobs();w.c.receipts['sitters:vraag']={channel:id,messageId:'5',hash:card.hash};
  assert.ok(!jobs().some(j=>j.key==='sitters:vraag'));
  w.set('vera',{sitter:'vera'});
  const next=jobs().find(j=>j.key==='sitters:vraag');assert.equal(next.id,'5');assert.equal(title(next.payload),'Sitter voor Selma');
  for (const lang of BOT_LANGS) { w.c.lang=lang;for (const {payload} of jobs()) assert.ok(text(payload).length<4000 && !/\bsi\.[a-z]|\bsit\.do|\{\w+\}/.test(text(payload)+title(payload)),lang+text(payload)); }
});
test('wie zich afwezig meldt krijgt de knop, en het overzicht telt wie nog iemand zoekt',()=>{
  const w=make();
  assert.deepEqual(keys(w.say(2,{cmd:'status',args:{keuze:'vakantie'}})),[FORM]);assert.deepEqual(keys(w.say(2,{cmd:'status',args:{keuze:'actief'}})),[]);
  w.ask();assert.deepEqual(keys(w.say(2,{cmd:'status',args:{keuze:'weg'}})),[]);
  assert.match(text(w.say(3,{cmd:'overzicht',args:{}})),/een sitter zoeken: 1/);assert.doesNotMatch(text(w.say(2,{cmd:'overzicht',args:{}})),/een sitter zoeken/);
  assert.equal(title(w.say(3,{key:'ah:pagina:sitters:0'})),'Selma zoekt een sitter');
  w.set('selma',{status:'gesloten'});assert.deepEqual(keys(w.say(3,{key:'ah:pagina:sitters:0'})),[FORM]);
});
test('zonder koppeling geen aanvraag en niets overnemen',()=>{
  const w=make();w.ask();
  assert.equal(w.say(99,{key:FORM,instant:true}),null);
  for (const key of [FORM,'ah:sitters:vraag:0:take']) assert.match(text(w.say(99,{key})),/persoonlijke Discord-code/);
  assert.equal(w.row().sitter,undefined);
});
console.log('\n'+passed+' tests van sitters geslaagd');
