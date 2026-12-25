// Verdediging en aanmeldingen in Discord: een geplakte aanval, wie een gericht privébericht krijgt, leden toelaten en de
// vaste kaarten. Zonder Discord, database of netwerk.
import assert from 'node:assert/strict';
import { applyOps } from '../domain.mjs';
import { UNIT_CLASS,dist,toLocalInput,travelSec,units } from '../public/calc.js';
import { viewOf } from '../discord/cards.mjs';
import { callCard,callees,callouts } from '../discord/callout.mjs';
import { deliveries } from '../discord/plan.mjs';
import { fresh,respond } from '../discord/respond.mjs';
import { BOT_LANGS } from '../discord/text.mjs';

let passed=0;
const test=(name,fn)=>{ fn();console.log('  ok  '+name);passed++; };
const now=Date.now(),MIN=60000,HOUR=60*MIN,DAY=24*HOUR;
const clock=(ms,zone=0)=>toLocalInput(ms,zone).slice(11,19);
const person=(name,more={})=>({v:1,data:{name,role:'lid',approved:true,status:'actief',at:now-DAY,...more}});
// [x, y, volk, dorp-id, dorp, speler-id, speler, alliantie-id, tag, inwoners]
const world={day:'2026-01-01',growth:{},villages:[
  [0,0,1,1,'Kapitool',502,'Bram',7,'LEG',900],[1,0,1,2,'Haven',502,'Bram',7,'LEG',300],
  [3,0,3,3,'Dichtbij',501,'Selma',7,'LEG',300],[60,0,3,4,'Ver weg',501,'Selma',7,'LEG',500],
  [40,8,2,5,'Hol',507,'Grim',9,'RAV',400],[9,9,2,6,'Rots',503,'Tarik',9,'RAV',400],[9,10,2,7,'Rots 2',503,'Tarik',9,'RAV',150]]};
function make() {
  const db={docs:{settings:{alliance:{v:1,data:{name:'Test',tag:'LEG',tzOffset:0,worldSpeed:1}}},
    members:{lead:person('Bram',{role:'leider',uid:502}),selma:person('Selma',{uid:501}),hand:person('Hand',{tribe:2,villages:[{x:2,y:2,name:'Zelf'}]}),
      def:person('Vera',{role:'verdedigingsleider'}),kaal:person('Kaal')}},rev:0,activity:[],auth:{},secret:{}};
  const c={...fresh(),enabled:true,lang:'nl',links:Object.fromEntries(['lead','selma','hand','def','kaal'].map((memberId,i)=>[i+1,{memberId,name:memberId,at:1,dm:1}]))};
  let seq=0,t=now;
  const view=(lang='nl')=>viewOf(db,world,t,'ts1.x1.europe.travian.com','nl').as(lang);
  const say=(uid,e,lang)=>respond({id:String(++seq),userId:String(uid),name:'speler',...e},
    {db,c,v:view(lang),now:t,codes:new Map(),limited:new Map(),once:()=>true,save(){},changed(){},wrote(){}});
  return {db,c,view,say,at:ms=>{t=ms;},
    write:(...ops)=>applyOps(db,{id:'lead',...db.docs.members.lead.data},ops),
    paste:(uid,text,more={},lang)=>say(uid,{key:'ah:invul:attack:new',fields:{text,...more}},lang),
    rows:col=>Object.entries(db.docs[col] || {}).flatMap(([id,r])=>r.data?[{id,...r.data}]:[])};
}
const text=r=>r.embeds[0].description,title=r=>r.embeds[0].title,keys=r=>r.components.flatMap(row=>row.components.map(b=>b.custom_id || b.url));
const call=(w,more={},id='call')=>{ w.write({op:'set',col:'defense',id,data:{memberId:'lead',x:0,y:0,vName:'Kapitool',arrival:now+3*HOUR,status:'open',...more}});return {...w.view().get('defense',id),id}; };
const who=(w,d)=>callees(w.view(),w.c,d).map(h=>h.memberId).sort();
// De opbouw van een Nederlandse verzamelplaats, met twee golven op Kapitool en een overval op Haven.
const wave=(what,at,from='Hol\t',xy='(40|8)')=>`${from}${what}\n${xy}\tKnuppelaar\tSpeervechter\nEenheden\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\nAankomst\tover ${clock(at-now)} uurom ${clock(at)}\n`;
const rally=waves=>`Servertijd: ${clock(now)} (UTC)\nVerzamelplaats Niveau 1\nBinnenkomende troepen (${waves.length})\n${waves.join('')}Troepen in dit dorp en bijbehorende oases. (1)\nKapitool\tEigen troepen\n`;

test('een geplakte verzamelplaats wordt per aanval een oproep, met golven en aanvaller, en nooit dubbel',()=>{
  const w=make(),at=now+2*HOUR,one=[wave('Aanval op Kapitool',at)],two=[...one,wave('Aanval op Kapitool',at+2000)];
  const r=w.paste(1,rally([...one,wave('Overval op Haven',at+20*MIN)]));
  assert.equal(title(r),'Aanval gemeld');
  const rows=w.rows('defense').sort((a,b)=>a.arrival-b.arrival);
  assert.deepEqual(rows.map(d=>[d.x,d.y,d.vName,d.memberId,d.attacker,d.ax,d.waves]),[[0,0,'Kapitool','lead','Grim',40,1],[1,0,'Haven','lead','Grim',40,1]]);
  assert.ok(Math.abs(rows[0].arrival-at)<1000);
  assert.match(text(r),/\*\*1\.\*\* \*\*Kapitool \(0\|0\)\*\* · <t:\d+:f>/);
  assert.match(text(w.view().card('defense',{...rows[0]})),/Aanvaller: Grim \(40\|8\)/);
  assert.deepEqual(keys(r).map(k=>k.replace(/defense:.*:0/,'defense:ID:0')),['ah:defense:ID:0:undo','ah:defense:ID:0:undo']);
  const twice=w.paste(1,rally(one));
  assert.equal(title(twice),'Niets nieuws');assert.match(text(twice),/stond er al/);
  const more=w.paste(1,rally(two));
  assert.match(text(more),/golven 1 → 2/);assert.equal(w.rows('defense').length,2);
  assert.equal(w.rows('defense').find(d=>d.x===0).waves,2);
  assert.ok(!JSON.stringify(w.db).includes('Knuppelaar'),'de geplakte tekst zelf wordt niet bewaard');
});
test('een lid meldt alleen eigen dorpen; een verdedigingsleider ook die van anderen',()=>{
  const w=make(),line='(3|0) '+clock(now+HOUR)+'; Raven';
  const no=w.paste(3,line);
  assert.match(text(no),/hoort niet bij je profiel/);assert.deepEqual([w.rows('defense').length,keys(no)],[0,['ah:invul:attack:new']]);
  assert.equal(title(w.paste(4,line)),'Aanval gemeld');
  assert.deepEqual(w.rows('defense').map(d=>[d.memberId,d.attacker,d.vName]),[['selma','Raven','Dichtbij']]);
});
test('zonder dorp in de tekst telt de keuze in het venster; bij één dorp hoeft dat niet',()=>{
  const w=make(),bare=rally([wave('Aanval',now+HOUR)]).replace(/Kapitool\tEigen troepen\n/,'').replace(/Troepen in dit dorp.*\n/,'');
  const open=uid=>w.say(uid,{key:'ah:invul:attack:new',instant:true}).modal;
  const list=m=>m.components[1]?.component.options.map(o=>o.value);
  assert.deepEqual([list(open(2)),list(open(3)),list(open(1)),open(4).components.length],[['3|0','60|0'],undefined,['0|0','1|0'],1]);
  assert.deepEqual([open(3).components[0].component.max_length,open(3).components[0].component.style],[4000,2]);
  assert.match(text(w.paste(2,bare)),/kies in het venster/);
  w.paste(2,bare,{village:'3|0'});w.paste(3,bare);
  assert.deepEqual(w.rows('defense').map(d=>[d.memberId,d.x]).sort(),[['hand',2],['selma',3]]);
  // Wie nog geen dorpen heeft, zegt eerst wie hij is.
  assert.equal(open(5).custom_id,'ah:invul:who:attack:new');
  const next=w.say(5,{key:'ah:invul:who:attack:new',fields:{who:'Tarik'}});
  assert.match(text(next),/Plak nu je verzamelplaats/);assert.deepEqual(keys(next),['ah:invul:attack:new']);
});
test('geen aanval, een oude kopie en een afwijkende klok geven een duidelijk antwoord',()=>{
  const w=make();
  for (const s of ['','hallo','Verzamelplaats Niveau 1']) assert.match(text(w.paste(1,s)),/Geen aankomende aanval/);
  assert.match(text(w.paste(1,rally([wave('Aanval op Kapitool',now-5*MIN)]).replace(/over \S+ uur/,'over 0:00:00 uur'))),/voorbij|al aangekomen/);
  assert.equal(w.rows('defense').length,0);
  // Het spel staat in een andere tijdzone: de klok en de aankomst lopen allebei drie uur voor.
  const off=rally([wave('Aanval op Kapitool',now+HOUR)]).replace(/Servertijd: \S+/,'Servertijd: '+clock(now+3*HOUR)).replace(/uurom \S+/,'uurom '+clock(now+4*HOUR));
  assert.match(text(w.paste(1,off)),/klok in je kopie/);
});
test('een melding is terug te nemen door wie hem deed, zolang niemand hulp toezegde',()=>{
  const w=make(),line='(3|0) '+clock(now+2*HOUR)+'; Raven',undo=r=>keys(r).find(k=>k.endsWith(':undo'));
  const mine=undo(w.paste(2,line));
  assert.throws(()=>w.say(3,{key:mine}));
  assert.equal(w.rows('defense').length,1);
  assert.match(text(w.say(2,{key:mine})),/verwijderd/);assert.equal(w.rows('defense').length,0);
  assert.throws(()=>w.say(2,{key:mine}),/Gesloten of gewijzigd/);
  const again=undo(w.paste(2,line)),[d]=w.rows('defense');
  w.say(1,{key:'ah:invul:sent:'+d.id,fields:{from:'0|0',unit:'0',n:'50'}});
  assert.match(text(w.say(2,{key:again})),/al hulp toegezegd/);assert.equal(w.rows('defense').length,1);
});
test('een gericht bericht gaat alleen naar wie het wil, kan helpen en nog niets deed',()=>{
  const w=make();
  let d=call(w);
  assert.deepEqual(who(w,d),['hand','selma'],'niet de eigenaar en niet wie geen dorp heeft');
  w.c.links[2].dm=0;assert.deepEqual(who(w,d),['hand'],'zonder toestemming geen bericht');w.c.links[2].dm=1;
  w.c.links[2].dm=Date.now()+HOUR;assert.deepEqual(who(w,d),['hand'],'geen oude oproepen voor wie het net aanzet');w.c.links[2].dm=1;
  w.db.docs.members.selma.data.status='vakantie';assert.deepEqual(who(w,d),['hand']);w.db.docs.members.selma.data.status='actief';
  w.c.callouts=false;assert.deepEqual(who(w,d),[]);delete w.c.callouts;
  w.c.receipts={'dm:2:call:call':{at:now}};assert.deepEqual(who(w,d),['hand'],'nooit twee keer');w.c.receipts={};
  w.say(3,{key:'ah:invul:sent:call',fields:{from:'2|2',unit:'1',n:'40'}});
  assert.deepEqual(who(w,d),['selma'],'wie al hulp stuurt, hoeft geen bericht');
  // Alleen graan nodig, genoeg hulp of al gesloten: niemand krijgt iets.
  assert.deepEqual(who(w,call(w,{need:'graan',needCrop:5000},'crop')),[]);
  d=call(w,{needUnits:40},'full');
  assert.deepEqual(who(w,d),['hand','selma']);
  w.say(3,{key:'ah:invul:sent:full',fields:{from:'2|2',unit:'1',n:'40'}});
  assert.deepEqual(who(w,d),[]);
  assert.deepEqual(who(w,{...call(w,{},'shut'),status:'gesloten'}),[]);
});
test('de vertrektijd laat ruimte om te reageren en komt een halve minuut voor de aanval aan',()=>{
  const w=make(),tribe=3,slow=units(tribe).filter((_,i)=>UNIT_CLASS[tribe][i]==='inf').sort((a,b)=>a[1]-b[1])[0],trip=travelSec(3,slow[1],0,1)*1000;
  const d=call(w),hit=callees(w.view(),w.c,d).find(h=>h.memberId==='selma');
  assert.deepEqual([hit.from.x,hit.far,hit.units],[3,3,undefined],'het dichtstbijzijnde dorp');
  assert.equal(hit.latest,d.arrival-trip-30000);
  // Minder dan drie minuten over met de traagste soldaat: dan telt de ruiter, en anders niemand.
  const quick=callees(w.view(),w.c,call(w,{arrival:now+trip+30000+2*MIN},'soon')).find(h=>h.memberId==='selma');
  assert.equal(UNIT_CLASS[tribe][quick.unit],'cav');
  assert.ok(quick.latest>=now+3*MIN);
  assert.deepEqual(who(w,call(w,{arrival:now+4*MIN},'late')),[]);
});
test('een recente troepenopgave gaat voor de schatting, en wie niets heeft wordt niet gevraagd',()=>{
  const w=make(),d=call(w);
  const own=(id,data)=>applyOps(w.db,{id,...w.db.docs.members[id].data},[{op:'set',col:'troops',data:{memberId:id,attack:0,scouts:0,crop:0,available:true,...data}}]);
  own('selma',{x:3,y:0,vName:'Dichtbij',infantry:700,cavalry:0});
  const [first]=callees(w.view(),w.c,d);
  assert.deepEqual([first.memberId,first.units,first.from.name],['selma',700,'Dichtbij'],'wie troepen heeft, staat vooraan');
  assert.match(text(callCard(w.view(),d,first)),/daar 700 verdedigers/);
  own('hand',{x:2,y:2,vName:'Zelf',infantry:0,cavalry:0});
  assert.deepEqual(who(w,d),['selma']);
  // Na twee dagen telt de opgave niet meer en volgt weer een schatting.
  for (const r of Object.values(w.db.docs.troops)) r.data.at=r.data.upd=now-3*DAY;
  assert.deepEqual(callees(w.view(),w.c,d).map(h=>h.units),[undefined,undefined]);
});
test('hoogstens twaalf leden per oproep en vijf oproepen per uur voor één lid',()=>{
  const w=make();
  for (let i=0;i<20;i++) {
    w.db.docs.members['m'+i]=person('Lid '+i,{tribe:1,villages:[{x:4+i,y:1,name:'Dorp'}]});
    w.c.links[100+i]={memberId:'m'+i,name:'x',at:1,dm:1};
  }
  const d=call(w),first=callees(w.view(),w.c,d);
  assert.equal(first.length,12);
  assert.deepEqual(first.slice(0,2).map(h=>h.memberId),['hand','selma'],'de dichtstbijzijnde eerst');
  w.c.receipts=Object.fromEntries(first.slice(0,10).map(h=>['dm:'+h.uid+':call:call',{at:now}]));
  assert.equal(callees(w.view(),w.c,d).length,2,'wie al een bericht kreeg, telt mee');
  const x=make();
  for (let i=0;i<8;i++) call(x,{arrival:now+(3+i/10)*HOUR},'c'+i);
  const plan=callouts(x.view(),x.c);
  assert.deepEqual([plan.get('2').length,plan.get('2').map(p=>p.d.id)],[5,['c0','c1','c2','c3','c4']],'de vroegste aankomst eerst');
  x.c.receipts=Object.fromEntries([0,1,2].map(i=>['dm:2:call:oud'+i,{at:now-30*MIN}]));
  assert.equal(callouts(x.view(),x.c).get('2').length,2);
  x.c.receipts=Object.fromEntries([0,1,2].map(i=>['dm:2:call:oud'+i,{at:now-61*MIN}]));
  assert.equal(callouts(x.view(),x.c).get('2').length,5);
});
test('het privébericht past in Discord, in elke taal, met de verzamelplaats en de knoppen om te antwoorden',()=>{
  const w=make(),d=call(w,{attacker:'Raven',waves:3,vName:'D'.repeat(40)});
  for (const lang of BOT_LANGS) for (const hit of callees(w.view(lang),w.c,d)) {
    const card=callCard(w.view(lang),d,hit),row=card.components[0].components;
    assert.ok(card.embeds[0].title.length<=256 && text(card).length<=4096 && row.length===3,lang);
    assert.ok(row.every(b=>b.label.length<=80));
    assert.match(row[0].url,/^https:\/\/ts1\.x1\.europe\.travian\.com\//);
    assert.deepEqual(row.slice(1).map(b=>b.custom_id),['ah:invul:sent:call','ah:invul:plan:call']);
    assert.ok(text(card).includes('<t:'+Math.floor(hit.latest/1000)) && text(card).includes('Raven'),lang);
  }
});
test('de bot stuurt oproepen één keer per lid, in de eigen taal, en stopt na het bewijs',()=>{
  const w=make();call(w);
  w.c.links[2].speaks='de';
  const jobs=()=>[...deliveries(w.view(),{...w.c,reach:new Set()})].filter(j=>j.key.includes(':call:'));
  assert.deepEqual(jobs().map(j=>[j.key,j.uid]).sort(),[['dm:2:call:call','2'],['dm:3:call:call','3']]);
  assert.match(title(jobs().find(j=>j.uid==='2').payload),/Verteidigung/);
  w.c.receipts['dm:2:call:call']={at:now};
  assert.deepEqual(jobs().map(j=>j.uid),['3']);
});

const signUp=(w,id,name,more={})=>{ w.db.docs.members[id]={v:1,data:{name,role:'lid',approved:false,at:now,...more}}; };
test('een aanmelding toont wat de dagkaart weet en welk beheerprofiel iemand overneemt',()=>{
  const w=make(),card=id=>w.view().card('members',{...w.view().get('members',id),id});
  signUp(w,'anna','Tarik');signUp(w,'bert','Onbekend');signUp(w,'cora','oude rot');
  w.db.docs.members.rot=person('Oude Rot',{managed:true,role:'diplomaat'});
  assert.match(text(card('anna')),/2 dorpen, 550 inwoners, alliantie RAV/);
  assert.match(text(card('bert')),/Geen speler met deze naam/);
  assert.match(text(card('cora')),/beheerprofiel \*\*Oude Rot\*\*, met de rol Diplomaat/);
  assert.ok(['anna','bert','cora'].every(id=>/Vraag het na in Travian/.test(text(card(id)))));
  assert.deepEqual(keys(card('anna')),['ah:members:anna:0:admit','ah:members:anna:0:refuse']);
  // Met een heel lange naam blijft de kaart binnen de grenzen.
  signUp(w,'dirk','x'.repeat(40));
  for (const lang of BOT_LANGS) { const r=w.view(lang).card('members',{...w.view().get('members','dirk'),id:'dirk'});assert.ok(title(r).length<=256 && keys(r).every(k=>k.length<=100)); }
});
test('alleen de leider laat toe of weigert, en weigeren vraagt om een bevestiging',()=>{
  const w=make(),press=(uid,id,what)=>w.say(uid,{key:'ah:members:'+id+':0:'+what});
  signUp(w,'anna','Tarik');signUp(w,'bert','Onbekend');
  for (const uid of [2,4]) for (const what of ['admit','refuse','refuseok']) assert.throws(()=>press(uid,'anna',what),/Alleen de leider/);
  assert.equal(title(press(1,'anna','refuse')),'Tarik weigeren?');assert.ok(w.db.docs.members.anna.data);
  assert.equal(title(press(1,'anna','back')),'Tarik wil lid worden');
  assert.equal(title(press(1,'anna','admit')),'Tarik is toegelaten');
  const a=w.db.docs.members.anna.data;
  assert.ok(a.approved && a.admitted>0);
  assert.equal(title(press(1,'anna','refuseok')),'Tarik is toegelaten');assert.ok(w.db.docs.members.anna.data,'een toegelaten lid verdwijnt niet door een oude knop');
  assert.equal(title(press(1,'bert','refuseok')),'Onbekend is geweigerd');
  assert.ok(!w.db.docs.members.bert?.data);
  assert.match(text(press(1,'bert','admit')),/al behandeld/);
  assert.throws(()=>{ signUp(w,'emma','Nog een');press(1,'emma','raar'); },/Onbekende reactie/);
  // Een gepauzeerd lid is geen nieuwe aanmelding.
  w.write({op:'merge',col:'members',id:'anna',data:{approved:false}});
  press(1,'anna','refuseok');assert.ok(w.db.docs.members.anna.data);
  assert.deepEqual(w.view().open('members').map(m=>m.id),['emma']);
});
test('de leider ziet in het overzicht hoeveel aanmeldingen wachten; andere leden niet',()=>{
  const w=make();signUp(w,'anna','Tarik');
  const mine=w.say(1,{cmd:'overzicht',args:{}});
  assert.match(text(mine),/Wachten op toelating: 1/);assert.ok(keys(mine).includes('ah:pagina:aanmeldingen:0'));
  assert.equal(title(w.say(1,{key:'ah:pagina:aanmeldingen:0'})),'Tarik wil lid worden');
  assert.doesNotMatch(text(w.say(2,{cmd:'overzicht',args:{}})),/toelating/);
  let shown='';
  try { shown=JSON.stringify(w.say(2,{key:'ah:pagina:aanmeldingen:0'})); } catch {}
  assert.ok(!shown.includes('Tarik'),'een lid ziet niet wie zich aanmeldt');
});
test('een aanmelding komt één keer bij elke gekoppelde leider, en in het kanaal als dat er is',()=>{
  const w=make();w.c.routes={members:{channel:'9',since:1}};signUp(w,'anna','Tarik');
  const jobs=()=>[...deliveries(w.view(),{...w.c,reach:new Set(['9'])})].map(j=>j.key).filter(k=>/members|join/.test(k)).sort();
  assert.deepEqual(jobs(),['dm:1:join:anna','members:anna']);
  w.c.receipts['dm:1:join:anna']={at:now};assert.deepEqual(jobs(),['members:anna']);
  w.db.docs.members.anna.data.at=now-8*DAY;w.c.receipts={};assert.deepEqual(jobs(),['members:anna'],'na een week geen privébericht meer');
});

test('de vaste kaarten passen in Discord, in elke taal, en noemen alleen kanalen die er zijn',()=>{
  const w=make(),id=n=>String(700000000000000000n+BigInt(n));
  Object.assign(w.c,{rooms:{start:id(1),chat:id(2),questions:id(3),battles:id(4),voice:id(5),warchat:id(6),warvoice:id(7),leaders:id(8),diplomacy:id(9)},
    routes:Object.fromEntries(['announcements','tasks','events','polls','defense','ops','resreq','goals','report','members'].map((k,i)=>[k,{channel:id(20+i),since:now}]))});
  const all=new Set([...Object.values(w.c.rooms),...Object.values(w.c.routes).map(r=>r.channel)]);
  const cards=(reach,lang='nl')=>[...deliveries(w.view(),{...w.c,lang,reach})].filter(j=>j.key.startsWith('start:'));
  for (const lang of BOT_LANGS) for (const {payload} of cards(all,lang)) {
    assert.ok(text(payload).length<=4096 && payload.components[0].components.length<=5,lang);
    assert.ok(payload.components[0].components.every(b=>b.label.length<=80));
  }
  const [start,defense]=cards(all);
  assert.deepEqual([start.channel,defense.channel],[id(1),w.c.routes.defense.channel]);
  for (const n of [2,3,4,5,6,7,20,24,26]) assert.ok(text(start.payload).includes('<#'+id(n)+'>'),String(n));
  for (const n of [1,8,9,29]) assert.ok(!text(start.payload).includes('<#'+id(n)+'>'),'niet zichzelf en niets van de leiding');
  all.delete(id(2));
  assert.ok(!text(cards(all)[0].payload).includes('<#'+id(2)+'>'),'een verwijderd kanaal verdwijnt uit de uitleg');
  assert.deepEqual(cards(new Set([id(1)])).map(j=>j.key),['start:start']);
  assert.deepEqual(cards(new Set()),[]);
  w.c.receipts['start:start']={messageId:'5',channel:id(1),hash:start.hash};all.add(id(2));
  assert.deepEqual(cards(all).map(j=>j.key),['start:defense'],'niets gewijzigd: geen nieuw bericht');
});
test('de knoppen op de vaste kaarten werken met en zonder koppeling',()=>{
  const w=make();
  w.c.links[2].dm=0;
  assert.match(text(w.say(2,{key:'ah:doe:meldingen'})),/privébericht als jouw hulp/);
  assert.equal(w.c.links[2].dm,now);
  w.at(now+HOUR);w.say(2,{key:'ah:doe:meldingen'});
  assert.equal(w.c.links[2].dm,now,'wie ze al aan had, mist geen oproep van net daarvoor');
  assert.equal(title(w.say(2,{key:'ah:doe:koppel'})),'Gekoppeld aan Selma');
  assert.match(text(w.say(2,{key:'ah:doe:help'})),/oproep/);
  for (const key of ['ah:doe:koppel','ah:doe:meldingen','ah:invul:attack:new']) assert.match(text(w.say(99,{key})),/persoonlijke Discord-code/,key);
  assert.equal(w.say(99,{key:'ah:invul:attack:new',instant:true}),null);
});
console.log('\n'+passed+' tests van oproepen en aanmeldingen geslaagd');
