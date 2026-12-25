// De invulvensters onder oproepen in Discord: vorm volgens de grenzen van Discord, in elke taal en voor elk volk,
// en wat er na het invullen in de alliantie staat. Zonder Discord, database of netwerk.
import assert from 'node:assert/strict';
import { applyOps } from '../domain.mjs';
import { PLAYABLE,dist,toLocalInput,travelSec,units } from '../public/calc.js';
import { viewOf } from '../discord/cards.mjs';
import { fresh,respond } from '../discord/respond.mjs';
import { BOT_LANGS } from '../discord/text.mjs';
import { FORM_TEXT } from '../discord/text-forms.mjs';
import { CARD_TEXT } from '../discord/text-cards.mjs';

let passed=0;
const test=(name,fn)=>{ fn();console.log('  ok  '+name);passed++; };
const now=Date.now(),day=86400000;
const clock=ms=>toLocalInput(ms,0).slice(11,19);
const person=(name,more={})=>({v:1,data:{name,role:'lid',approved:true,...more}});
// [x, y, volk, dorp-id, dorp, speler-id, speler, alliantie-id, tag, inwoners]
const world={day:'2026-01-01',growth:{},villages:[
  [10,10,3,1,'Ver weg',501,'Selma',7,'LEG',500],[1,1,3,2,'Dichtbij',501,'Selma',7,'LEG',300],
  [0,0,1,3,'Kapitool',502,'Bram',7,'LEG',900],[5,5,2,4,'Rots',503,'Tarik',9,'RAV',400],[7,7,5,5,'Natar',1,'Natars',0,'',900]]};
const make=()=>{
  const db={docs:{settings:{alliance:{v:1,data:{name:'Test',tag:'LEG',tzOffset:0,worldSpeed:1}}},
    members:{lead:person('Bram',{role:'leider',uid:502}),selma:person('Selma',{uid:501}),kaal:person('Kaal'),hand:person('Hand',{tribe:2,villages:[{x:2,y:2,name:'Zelf'}]})}},
    rev:0,activity:[],auth:{},secret:{}};
  const lead={id:'lead',...db.docs.members.lead.data};
  applyOps(db,lead,[
    {op:'set',col:'defense',id:'call',data:{memberId:'lead',x:0,y:0,vName:'Kapitool',arrival:now+8*3600000,status:'open',needUnits:5000,needCrop:20000}},
    {op:'set',col:'resreq',id:'need',data:{memberId:'lead',x:0,y:0,vName:'Kapitool',wood:1000,crop:500,status:'open'}},
    {op:'set',col:'goals',id:'goal',data:{metric:'donation',title:'Handel',target:100000}}]);
  const c={...fresh(),enabled:true,lang:'nl',links:{1:{memberId:'selma'},2:{memberId:'kaal'},3:{memberId:'hand'},4:{memberId:'lead'}}};
  let seq=0,t=now;
  const view=(lang='nl')=>viewOf(db,world,t,'ts1.x1.europe.travian.com','nl').as(lang);
  const say=(uid,e,lang)=>respond({id:String(++seq),userId:String(uid),name:'speler',...e},
    {db,c,v:view(lang),now:t,codes:new Map(),limited:new Map(),once:()=>true,save(){},changed(){},wrote(){}});
  return {db,c,view,at:ms=>{t=ms;},
    open:(uid,key,lang)=>say(uid,{key,instant:true},lang),late:(uid,key)=>say(uid,{key}),
    fill:(uid,key,fields,lang)=>say(uid,{key,fields},lang),press:(uid,key)=>say(uid,{key}),
    rows:col=>Object.entries(db.docs[col] || {}).flatMap(([id,r])=>r.data?[{id,...r.data}]:[])};
};
const text=r=>r.embeds[0].description,keys=r=>r.components.flatMap(row=>row.components.map(b=>b.custom_id || b.url));
const part=(r,id)=>r.modal.components.find(f=>f.component.custom_id===id)?.component;

function legal(modal,where) {
  const len=(s,max,what)=>assert.ok([...s].length>0 && s.length<=max,where+' · '+what+' ('+s.length+'): '+s);
  len(modal.title,45,'titel');len(modal.custom_id,100,'sleutel');
  assert.ok(modal.components.length>=1 && modal.components.length<=5,where+' heeft '+modal.components.length+' velden');
  for (const f of modal.components) {
    assert.equal(f.type,18);len(f.label,45,'label');
    if (f.description!==undefined) len(f.description,100,'uitleg');
    const c=f.component;
    if (c.type===4) { if (c.placeholder) len(c.placeholder,100,'voorbeeld'); }
    else {
      assert.equal(c.type,3);
      assert.ok(c.options.length>=1 && c.options.length<=25 && c.options.filter(o=>o.default).length<=1,where);
      assert.equal(new Set(c.options.map(o=>o.value)).size,c.options.length,where+' dubbele keuze');
      for (const o of c.options) { len(o.label,100,'keuze');if (o.description) len(o.description,100,'keuze-uitleg'); }
    }
  }
}

test('elke tekst bestaat in zeven talen, met dezelfde invulplekken en binnen de grenzen van Discord',()=>{
  const slots=s=>(s.match(/\{\w+\}/g) || []).sort().join();
  for (const [k,row] of Object.entries({...FORM_TEXT,...CARD_TEXT})) {
    assert.equal(row.length,BOT_LANGS.length,k);
    for (const s of row) { assert.ok(s.trim(),k);assert.equal(slots(s),slots(row[0]),k+': '+s); }
  }
});
test('de vensters kloppen voor elk volk, elke taal en veel dorpen met lange namen',()=>{
  const w=make();
  const many=Array.from({length:40},(_,i)=>({x:i+1,y:-3,name:'Dorp met een heel erg lange naam nummer '+i}));
  for (const tribe of [undefined,...PLAYABLE]) {
    Object.assign(w.db.docs.members.hand.data,{tribe,villages:many});
    for (const lang of BOT_LANGS) for (const key of ['sent:call','plan:call','crop:call','res:need','later:need','gift:goal','who:sent:call','attack:new','who:attack:new'])
      legal(w.open(3,'ah:invul:'+key,lang).modal,[tribe,lang,key].join(' '));
  }
  for (const lang of BOT_LANGS) legal(w.open(99,'ah:invul:ask',lang).modal,lang+' aanvraag');
});
test('onder een oproep staan de knoppen, met graan alleen als dat gevraagd is, en niets na het sluiten',()=>{
  const w=make(),v=w.view();
  assert.deepEqual(keys(v.card('defense',{...v.get('defense','call'),id:'call'})),['ah:invul:sent:call','ah:invul:plan:call','ah:invul:crop:call','ah:invul:attack:new']);
  assert.deepEqual(keys(v.card('defense',{...v.get('defense','call'),id:'call',needCrop:0})),['ah:invul:sent:call','ah:invul:plan:call','ah:invul:attack:new']);
  assert.deepEqual(keys(v.card('resreq',{...v.get('resreq','need'),id:'need'})),['ah:invul:res:need','ah:invul:later:need']);
  assert.deepEqual(keys(v.card('goals',{...v.get('goals','goal'),id:'goal'})),['ah:invul:gift:goal']);
  assert.deepEqual(keys(v.card('defense',{...v.get('defense','call'),id:'call',status:'gesloten'})),[]);
});
test('verstuurde troepen: dichtstbijzijnde dorp vooraan, looptijd geschat, daarna terug te draaien',()=>{
  const w=make(),form=w.open(1,'ah:invul:sent:call');
  assert.match(form.modal.title,/Kapitool/);
  assert.deepEqual(part(form,'from').options.map(o=>[o.value,!!o.default]),[['1|1',true],['10|10',false]]);
  assert.equal(part(form,'unit').options[0].label,'Phalanx');
  assert.ok(!part(form,'unit').options.some(o=>/Ram|Kolonist/.test(o.label)));
  const r=w.fill(1,'ah:invul:sent:call',{from:'1|1',unit:'0',n:'1.200',at:''});
  const [row]=w.rows('defense_resp'),sec=travelSec(dist({x:1,y:1},{x:0,y:0}),units(3)[0][1],0,1);
  assert.deepEqual([row.memberId,row.callId,row.u1,row.units,row.sent,row.fx,row.fromName],['selma','call',1200,1200,true,1,'Dichtbij']);
  assert.ok(row.defInf>0 && Math.abs(row.eta-now-sec*1000)<1000);
  assert.match(text(r),/1\.200 Phalanx.*Dichtbij/s);assert.match(text(r),/geschat/);
  assert.match(text(w.view().card('defense',{...w.view().get('defense','call'),id:'call'})),/3\.800/,'de kaart telt meteen mee');
  const undo=keys(r).find(k=>k.endsWith(':undo'));
  assert.throws(()=>w.press(2,undo),/van iemand anders/);
  assert.match(text(w.press(1,undo)),/Verwijderd/);
  assert.equal(w.rows('defense_resp').length,0);
});
test('een aankomsttijd uit het spel gaat voor de schatting, ook als die net voorbij is, en te laat wordt gezegd',()=>{
  const w=make(),fields={from:'1|1',unit:'0',n:'50'};
  w.fill(1,'ah:invul:sent:call',{...fields,at:clock(now+1800000)});
  assert.equal(w.rows('defense_resp')[0].eta,Math.floor((now+1800000)/1000)*1000);
  w.fill(1,'ah:invul:sent:call',{...fields,at:clock(now-600000)});
  const past=w.rows('defense_resp')[1];
  assert.equal(past.eta,Math.floor((now-600000)/1000)*1000,'al aangekomen, niet pas morgen');
  assert.ok(past.sendAt<=past.eta);
  assert.match(text(w.fill(1,'ah:invul:sent:call',{...fields,at:clock(now+9*3600000)})),/na de aanval/);
  assert.throws(()=>w.fill(1,'ah:invul:sent:call',{...fields,at:'straks'}),/servertijd/);
  assert.throws(()=>w.fill(1,'ah:invul:sent:call',{...fields,n:'veel'}),/hele aantallen/);
  assert.throws(()=>w.fill(1,'ah:invul:sent:call',{...fields,n:'0'}),/positief/);
  assert.throws(()=>w.fill(1,'ah:invul:sent:call',{...fields,from:'5|5'}),/aan je profiel/,'andermans dorp telt niet');
});
test('nog te sturen: het laatste vertrek staat klaar en kan later op verstuurd',()=>{
  const w=make(),call=w.view().get('defense','call');
  const r=w.fill(1,'ah:invul:plan:call',{from:'10|10',unit:'1',n:'300'});
  const [row]=w.rows('defense_resp');
  assert.deepEqual([row.sent,row.eta,row.u2],[false,call.arrival-30000,300]);
  assert.ok(row.sendAt>now && row.sendAt<row.eta);
  assert.match(keys(r)[0],/^https:\/\/ts1\.x1\.europe\.travian\.com\/.*10?/,'eerst de verzamelplaats in Travian');
  w.press(1,keys(r).find(k=>k.endsWith(':sent')));
  assert.equal(w.rows('defense_resp')[0].sent,true);
  w.at(call.arrival-60000);
  assert.throws(()=>w.fill(1,'ah:invul:plan:call',{from:'10|10',unit:'1',n:'300'}),/te laat/);
});
test('graan en grondstoffen: wat er nog ontbrak telt, meer sturen mag',()=>{
  const w=make();
  w.fill(1,'ah:invul:crop:call',{from:'1|1',n:'6000'});
  assert.deepEqual([w.rows('defense_resp')[0].crop,w.rows('defense_resp')[0].units],[6000,0]);
  assert.deepEqual(w.open(1,'ah:invul:res:need').modal.components.map(f=>f.component.custom_id),['from','wood','crop'],'alleen wat gevraagd is');
  const r=w.fill(1,'ah:invul:res:need',{from:'1|1',wood:'750',crop:'900'});
  const [row]=w.rows('respledge');
  assert.deepEqual([row.wood,row.crop,row.sent,row.fx],[750,500,true,1]);
  assert.match(text(r),/wat nog ontbrak/);
  assert.deepEqual(w.open(3,'ah:invul:res:need').modal.components.map(f=>f.component.custom_id),['from','wood']);
  const later=w.fill(3,'ah:invul:later:need',{from:'2|2',wood:'250'});
  assert.equal(w.rows('respledge')[1].sent,false);
  w.press(3,keys(later).find(k=>k.endsWith(':sent')));
  assert.equal(w.rows('respledge')[1].sent,true);
  assert.match(text(w.open(1,'ah:invul:res:need')),/al toegezegd/);
  assert.match(text(w.open(4,'ah:invul:res:need')),/je eigen dorp/);
  assert.match(text(w.open(4,'ah:invul:sent:call')),/je eigen dorp/,'één dorp kan zichzelf niet helpen');
});
test('gedoneerd aan een bonus',()=>{
  const w=make(),r=w.fill(1,'ah:invul:gift:goal',{n:'5 000'});
  assert.deepEqual(w.rows('donations').map(d=>[d.amount,d.memberId]),[[5000,'selma']]);
  w.press(1,keys(r)[0]);
  assert.equal(w.rows('donations').length,0);
});
test('wie nog geen dorpen heeft, zegt eerst wie hij in Travian is en gaat dan verder',()=>{
  const w=make(),ask=w.open(2,'ah:invul:sent:call');
  assert.equal(ask.modal.custom_id,'ah:invul:who:sent:call');
  assert.match(text(w.fill(2,ask.modal.custom_id,{who:'Niemand'})),/niet op de dagkaart/);
  assert.match(text(w.fill(2,ask.modal.custom_id,{who:'(7|7)'})),/niet op de dagkaart/,'een Natarendorp is van niemand');
  assert.throws(()=>w.fill(2,ask.modal.custom_id,{who:'Selma'}),/ander lid/);
  const r=w.fill(2,ask.modal.custom_id,{who:'5|5'});
  assert.equal(w.db.docs.members.kaal.data.uid,503);
  assert.match(r.embeds[0].title,/Tarik.*1/);
  assert.deepEqual(keys(r),['ah:invul:sent:call']);
  assert.deepEqual(part(w.open(2,'ah:invul:sent:call'),'from').options.map(o=>o.value),['5|5']);
  assert.match(part(w.open(2,'ah:invul:sent:call'),'unit').options[0].label,/Speerman/,'het volk komt van de kaart');
});
test('een dorp dat nog niet op de kaart staat, komt met volk in het profiel',()=>{
  const w=make();
  w.fill(2,'ah:invul:who:plan:call',{who:'-40|12',tribe:'3'});
  const m=w.db.docs.members.kaal.data;
  assert.deepEqual([m.villages,m.tribe,m.uid],[[{x:-40,y:12,name:''}],3,undefined]);
  assert.equal(part(w.open(2,'ah:invul:plan:call'),'unit').options[0].label,'Phalanx');
});
test('zonder volk is de aankomsttijd nodig, want de looptijd is dan niet te schatten',()=>{
  const w=make();
  delete w.db.docs.members.hand.data.tribe;
  const form=w.open(3,'ah:invul:sent:call');
  assert.equal(part(form,'unit'),undefined);assert.equal(part(form,'at').required,true);
  assert.throws(()=>w.fill(3,'ah:invul:sent:call',{from:'2|2',n:'80',at:''}),/aankomsttijd/);
  w.fill(3,'ah:invul:sent:call',{from:'2|2',n:'80',at:clock(now+3600000)});
  assert.equal(w.rows('defense_resp')[0].units,80);
});
test('een gesloten oproep, een vreemde knop of een te laat venster loopt niet vast',()=>{
  const w=make(),reopen=w.late(1,'ah:invul:sent:call');
  assert.ok(!reopen.modal && keys(reopen)[0]==='ah:invul:sent:call','na uitstel een knop in plaats van een venster');
  assert.throws(()=>w.open(1,'ah:invul:sent:weg'),/Gesloten of gewijzigd/);
  assert.throws(()=>w.open(1,'ah:invul:raar:call'),/Gesloten of gewijzigd/);
  assert.throws(()=>w.fill(1,'ah:invul:raar:call',{}),/Gesloten of gewijzigd/);
  w.at(now+2*day);
  assert.throws(()=>w.fill(1,'ah:invul:sent:call',{from:'1|1',unit:'0',n:'5'}),/Gesloten of gewijzigd/);
});
test('zonder koppeling geen venster; een aanvraag kan alleen als de leider dat toestaat',()=>{
  const w=make();
  assert.equal(w.open(99,'ah:invul:sent:call'),null);
  assert.match(text(w.late(99,'ah:invul:sent:call')),/persoonlijke Discord-code/);
  assert.deepEqual(keys(w.late(99,'ah:invul:sent:call')),[]);
  assert.throws(()=>w.fill(99,'ah:invul:ask',{name:'Selma'}),/Vraag de leider/);
  w.c.allowRequests=true;
  assert.deepEqual(keys(w.late(99,'ah:invul:sent:call')),['ah:invul:ask']);
  w.fill(99,'ah:invul:ask',{name:'Nieuwe Speler'});
  assert.equal(w.c.pending[99].player,'Nieuwe Speler');
  assert.ok(!w.c.links[99],'een aanvraag geeft nog geen toegang');
  assert.match(text(w.open(1,'ah:invul:ask')),/al gekoppeld aan Selma/);
});
console.log('\n'+passed+' tests van de invulvensters geslaagd');
