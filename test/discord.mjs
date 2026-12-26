// Test zonder echt Discord-account, spelverkeer of externe berichten.
import assert from 'node:assert/strict';
import { mkdtemp,rm,readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createDiscord } from '../discord/service.mjs';
import { viewOf, gameButton } from '../discord/cards.mjs';
import { deliveries } from '../discord/plan.mjs';
import { secretStore } from '../discord/secret.mjs';
import { commandsFor,LOCALES } from '../discord/commands.mjs';
import { say,BOT_LANGS } from '../discord/text.mjs';
import { discordName,TRANSLATE_NAMES } from '../public/discord-options.js';
import { applyOps } from '../domain.mjs';
import { toLocalInput } from '../public/calc.js';

const dir=await mkdtemp(join(tmpdir(),'alliantie-discord-'));
let passed=0;
async function test(name,fn){ await fn();console.log('  ok  '+name);passed++; }
const guildId='111111111111111111',channel='222222222222222222',uid='333333333333333333',other='444444444444444444',role='555555555555555555';
const publicRoom='666666666666666666',token='dummy-only-'.repeat(6);
const sent=[],direct=[];
const L={id:'leader',role:'leider',name:'Leider',approved:true,villages:[{x:3,y:-5,name:'West'}]};
const M={id:'member',role:'lid',name:'Lid',approved:true,villages:[{x:-1,y:0,name:'Oost'}]};
const db={docs:{members:{leader:{v:1,data:L},member:{v:1,data:M}},settings:{alliance:{data:{name:'Test',tzOffset:60,worldSpeed:1}}}},rev:0,activity:[],auth:{},secret:{}};
const op=(col,id,data)=>({op:'set',col,id,data}),patch=(col,id,data)=>({op:'merge',col,id,data});
const write=(...ops)=>applyOps(db,L,ops);
let handler,connected=false,forbidden=false,blocked=false,roomPublic=false,canCreate=true,roomError=null;
const created=[],renamed=[],named=[];
const fake=async({onStatus,onInteraction,token:t,guildId:g,lang})=>{
  named.push(lang);
  assert.equal(t,token);
  assert.equal(g,guildId);
  connected=true;
  handler=onInteraction;
  onStatus({state:'online',appId:'777777777777777777',botName:'HQ',detail:'Verbonden'});
  return {
    async rooms(plan){
      const made={},title=k=>plan.groups.find(g=>g.group===k).name;
      for (const m of plan.moves) created.find(c=>c.id===m.id).category=title(m.group);
      for (const r of plan.rooms.slice(0,roomError?1:99)) {
        const id=String(880000000000000000n+BigInt(created.length));
        created.push({id,name:r.name,category:title(r.group),public:plan.everyone && !r.lead});made[r.topic]=id;
      }
      return {made,groups:Object.fromEntries(plan.groups.map((g,i)=>[g.group,g.id || '77000000000000000'+i])),error:roomError};
    },
    async rename(rooms){renamed.push(rooms);if (roomError) throw roomError;},
    async names(lang){named.push(lang);},
    inventory:()=>({guildName:'Test',canCreate,channels:[{id:channel,name:'intern',public:roomPublic},{id:publicRoom,name:'openbaar',public:true},...created],roles:[{id:role,name:'Team',mentionable:true}]}),
    async send(dest,payload,opts){
      if (forbidden) throw Object.assign(new Error('geheim '+token),{status:403});
      const id=opts.id || String(300000000000000000n+BigInt(sent.length));
      sent.push({dest,payload,id,edit:!!opts.id});
      return {id};
    },
    async dm(user,payload,opts) {
      if (blocked) throw Object.assign(new Error('Geblokkeerd'),{code:50007});
      assert.ok(opts.active());
      direct.push({user,payload,opts});return {id:String(direct.length)};
    },
    async close(){connected=false;}
  };
};
let now=Date.now()-2000,secretValue='',sequence=100000000000000000n;
const secret={env:false,save(t){secretValue=t;},read(){return secretValue;},forget(){secretValue='';}};
const create=()=>createDiscord({read:()=>db,world:()=>null,save:()=>{},dir,adapter:fake,secret,now:()=>now});
let service=create();
const request=(me,action,params={},local=true)=>service.request(me,action?{action,...params}:null,local);
const event=(cmd,args={},extras={})=>handler({id:String(sequence++),guildId,userId:uid,name:'speler',roles:[role],cmd,args,...extras});
const click=(key,extras)=>event(null,{}, {key,...extras});
const text=r=>r.embeds[0].description;
const firstButton=r=>r.components[0].components[0].custom_id;
const rows=col=>Object.values(db.docs[col] || {}).flatMap(r=>r.data?[r.data]:[]);
const route={channelsByTopic:{announcements:channel,tasks:channel,events:channel,polls:channel,defense:channel,ops:channel,resreq:channel,goals:channel,report:channel},minutes:10,digest:'08:00',roleId:role,pingRole:role,reminders:true};
const future=seconds=>toLocalInput(now+seconds*1000,60);
let server;
try {
  await test('een lokaal Discord-geheim kan veilig worden opgeslagen, geopend en gewist',async()=>{
    const store=secretStore(dir,'');
    assert.equal(store.read(),'');store.save(token);assert.equal(store.read(),token);
    if(process.platform==='win32') assert.ok(!(await readFile(join(dir,'discord.token'),'utf8')).includes(token));
    store.forget();assert.equal(store.read(),'');
  });
  await test('slashcommando’s voldoen aan de grenzen van Discord, in elke taal van de bot',()=>{
   for (const lang of ['',...BOT_LANGS]) {
    const [command,war,menu]=commandsFor(lang,true);
    assert.equal(commandsFor(lang).length,2,'Vertalen alleen als het aanstaat');
    assert.ok(command.options.length<=25);
    assert.ok(!command.options.some(o=>war.options.some(w=>w.name===o.name)),'een onderdeel hoort bij één commando');
    for(const list of [command.options,...command.options.map(c=>c.options),war.options,...war.options.map(c=>c.options)]) {
      assert.equal(list.length,new Set(list.map(c=>c.name)).size);
      let optional=false;
      for(const field of list) {
        assert.match(field.name,/^[a-z]{1,32}$/);
        assert.ok(field.description.length<=100,field.name);
        if (!field.required) optional=true;
        else assert.equal(optional,false);
      }
      // Ook in elke vertaling zijn namen uniek, kort en zonder hoofdletters of spaties.
      for(const locale of LOCALES) {
        const names=list.map(c=>c.name_localizations[locale]);
        assert.equal(names.length,new Set(names).size,locale);
        for(const field of list) {
          assert.match(field.name_localizations[locale],/^[-_\p{Ll}\p{N}]{1,32}$/u);
          const about=field.description_localizations?.[locale] ?? field.description;
          assert.ok(about.length>=1 && about.length<=100,locale+' '+field.name);
          for(const c of field.choices || []) assert.ok((c.name_localizations?.[locale] ?? c.name).length<=100);
        }
      }
    }
    // Discord telt per veld de langste vertaling mee tot een maximum van 8000 tekens.
    const longest=(base,all)=>Math.max(...[base || '',...Object.values(all || {})].map(s=>s.length));
    const size=o=>longest(o.name,o.name_localizations)+longest(o.description,o.description_localizations)
      +(o.choices || []).reduce((n,c)=>n+longest(c.name,c.name_localizations)+c.value.length,0)+(o.options || []).reduce((n,x)=>n+size(x),0);
    for (const c of [command,war]) assert.ok(size(c)<8000,String(size(c)));
    assert.equal(war.name,'oorlog');
    assert.ok(war.description.length<=100);
    // Met een taal ziet iedereen dezelfde woorden, wat hij ook in Discord heeft gekozen. Zonder taal ieder zijn eigen.
    const seen=o=>new Set(Object.values(o.name_localizations)),help=command.options.find(o=>o.name==='hulp');
    assert.deepEqual([command.name,menu.name,Object.keys(menu.name_localizations).length],['alliantie','Translate',32],'de sleutels blijven gelijk');
    if (lang) {
      assert.deepEqual([...seen(command)],[discordName(lang,'alliantie')]);
      assert.deepEqual([...seen(help)],[discordName(lang,'hulp')]);
      assert.deepEqual([...seen(menu)],[TRANSLATE_NAMES[lang]]);
      assert.equal(help.description,say(lang,'dc.cmd.hulp').slice(0,100));
      assert.equal(help.description_localizations,null);
    } else {
      assert.deepEqual(['nl','de','en-GB','fr','es-419'].map(l=>command.name_localizations[l]),['alliantie','allianz','alliance','alliance','alianza']);
      assert.equal(help.name_localizations.fr,'reinforce');
      assert.deepEqual([help.description,help.description_localizations.nl],[say('en','dc.cmd.hulp'),say('nl','dc.cmd.hulp')]);
    }
   }
  });
  await test('configuratie alleen lokaal door leider, geheim buiten database en antwoorden',async()=>{
    await assert.rejects(request(M,'connect',{guildId,token}),{status:403});
    await assert.rejects(request(L,'connect',{guildId,token},false),{status:403});
    await assert.rejects(request(L,'connect',{guildId:'discord.gg',token}));
    assert.ok(!connected);
    await request(L,'connect',{guildId,token});
    assert.ok(connected && (await request(L)).online);
    assert.ok(!JSON.stringify([db,await request(M),await request(L)]).includes(token));
    assert.ok(!(await request(M)).guildId);
    await assert.rejects(request(L,'routes',{...route,channelsByTopic:{defense:publicRoom}}));
    await assert.rejects(request(M,'routes',route));
    await request(L,'routes',route);
  });
  await test('tijdelijk koppelen, server en rol controleren, één Discord-account per lid',async()=>{
    const old=(await request(M,'code')).code;
    now+=900001;
    assert.match(text(event('koppel',{code:old})),/verlopen/);
    const pin=(await request(M,'code')).code;
    assert.match(text(event('koppel',{code:pin},{guildId:other})),/vereiste/);
    assert.match(text(event('koppel',{code:pin},{roles:[]})),/vereiste/);
    assert.match(text(event('koppel',{code:pin})),/planning/);
    assert.match(text(event('koppel',{code:pin},{userId:other})),/ongeldig/);
    assert.match(text(event('koppel',{code:(await request(L,'code')).code},{userId:other})),/planning/);
    assert.ok(!JSON.stringify(db).includes(pin));
    assert.equal((await request(L)).links.length,2);
    assert.ok(!(await request(M)).links);
    assert.deepEqual(event('opgave',{}, {autocomplete:{field:'dorp',input:''}}),[{name:'Oost (-1|0)',value:'-1|0'}]);
    now=Date.now();
    for(const r of Object.values(db.discord.routes)) r.since=now-300;
  });
  await test('privé-opdrachten, afgeschermde chat en opgaven komen nooit in een kanaal',async()=>{
    event('opgave',{dorp:'-1|0',voet:300,paard:200,aanval:150,verkenners:5,graan:900});
    assert.equal(rows('troops')[0].infantry,300);
    assert.match(text(event('opgave',{dorp:'3|-5'})),/gekoppeld/);
    write(op('tasks','mine',{title:'Specifiek lid',assignee:M.id}),op('messages','lead',{body:'privé',channel:'leiding'}));
    assert.match(text(event('bericht',{titel:'Geen rechten',tekst:'...'})),/leiding/);
    await service.pump();
    // Alleen de vaste kaart om een aanval te melden staat er.
    assert.deepEqual(sent.map(s=>s.payload.embeds[0].title),['Word je aangevallen?']);assert.equal(direct.length,0);
    event('meldingen',{keuze:'aan'});
    event('taak',{titel:'Eigen taak',lid:M.id},{userId:other});
    await service.pump();
    assert.equal(sent.length,1);
    assert.equal(direct.at(-1).user,uid);
    click(firstButton(direct.at(-1).payload));
    assert.equal(rows('responses').length,1);
  });
  await test('kanaalkaarten worden bijgewerkt, vermeldingen onderdrukt en oude knoppen geweigerd',async()=>{
    write(op('announcements','post',{title:'Welkom @everyone',body:'<@1234> @here https://example.test'}));
    await service.pump();
    const original=sent.at(-1);
    assert.equal(original.edit,false);
    assert.deepEqual(original.payload.allowed_mentions.parse,[]);
    assert.doesNotMatch(JSON.stringify(original.payload),/@everyone|@here|<@1234>/);
    const key=firstButton(original.payload);
    assert.match(text(click(key)),/Gelezen/);
    await service.pump();assert.equal(sent.at(-1).id,original.id);assert.ok(sent.at(-1).edit);
    write(patch('announcements','post',{title:'Aangepast'}));
    assert.match(text(click(key)),/gewijzigd/);
    await service.pump();
    write({col:'announcements',id:'post',op:'delete'});
    await service.pump();assert.equal(sent.at(-1).payload.embeds[0].title,'Ingetrokken');
    const before=sent.length;await service.pump();assert.equal(sent.length,before);
  });
  await test('stemmen, inschrijvingen en persoonlijke taakstatus zijn tweerichtingsverkeer',async()=>{
    event('stemming',{titel:'Kies',opties:'Maandag;Woensdag'},{userId:other});
    const result=event('stemmen');
    click(firstButton(result));
    assert.equal(rows('responses').at(-1).choice,'Maandag');
    click(result.components[0].components[1].custom_id);
    assert.equal(rows('responses').at(-1).choice,'Woensdag');
    event('afspraak',{titel:'Samen',start:future(300)},{userId:other});
    click(firstButton(event('agenda')));
    assert.equal(rows('responses').at(-1).choice,'yes');
    write(op('tasks','group',{title:'Allemaal',assignee:'iedereen'}));
    await service.pump();
    const r=sent.findLast(s=>s.payload.embeds[0].title==='Allemaal');
    click(firstButton(r.payload));
    assert.equal(rows('responses').at(-1).by,M.id);
    assert.ok(direct.some(d=>d.payload.embeds[0].title.includes('Samen')));
  });
  await test('verdediging met eigen dorp, tijd, hulp, aparte rolmelding en vertrekherinnering',async()=>{
    assert.match(text(event('oproep',{dorp:'3|-5',aankomst:future(500)})),/gekoppeld/);
    event('oproep',{dorp:'-1|0',aankomst:future(500),verdedigers:500});
    const id=Object.keys(db.docs.defense)[0];
    await service.pump();
    const card=sent.findLast(s=>s.payload.embeds[0].title.startsWith('Verdediging'));
    assert.equal(card.payload.content,'<@&'+role+'>');
    assert.deepEqual(card.payload.allowed_mentions.roles,[role]);
    event('meldingen',{keuze:'aan'},{userId:other});
    event('hulp',{code:id,dorp:'3|-5',looptijd:'00:02:00',verdedigers:300},{userId:other});
    assert.equal(rows('defense_resp')[0].units,300);
    await service.pump();
    const changed=sent.findLast(s=>s.id===card.id);
    assert.ok(changed.edit);
    assert.match(text(changed.payload),/Nog 200/);
    assert.ok(!changed.payload.content);
    assert.ok(direct.some(d=>d.user===other && d.payload.embeds[0].title.includes('vertrektijd')));
    const key=firstButton(event('verdediging',{}, {userId:other}));
    click(key);assert.equal(rows('defense_resp')[0].sent,false);
    click(key,{userId:other});assert.equal(rows('defense_resp')[0].sent,true);
  });
  await test('grondstoffen, dubbele acties, status en bijdragen volgen dezelfde invoerregels',()=>{
    event('verzoek',{dorp:'-1|0',hout:1000,graan:50});
    const code=Object.keys(db.docs.resreq)[0];
    event('toezeggen',{code,hout:1001},{userId:other});assert.equal(rows('respledge').length,0);
    event('toezeggen',{code,hout:900},{userId:other});assert.equal(rows('respledge').length,1);
    write(op('goals','handel',{metric:'donation',title:'Handel',target:100000}));
    event('bijdrage',{code:'handel',aantal:2500},{id:other});
    event('bijdrage',{code:'handel',aantal:2500},{id:other});
    assert.equal(rows('donations').length,1);
    event('status',{keuze:'weg'});assert.equal(db.docs.members.member.data.status,'weg');
    assert.throws(()=>applyOps(db,M,[op('donations','fake',{memberId:L.id,goalId:'handel',amount:2})]));
    assert.throws(()=>write(patch('goals','handel',{metric:'custom'})));
    write({col:'goals',id:'handel',op:'delete'});assert.equal(rows('donations').length,0);
  });
  await test('nieuwe aflevering na fout, geblokkeerde privéberichten en veilig herstarten',async()=>{
    await service.pump();
    forbidden=true;
    write(op('tasks','retry',{assignee:'iedereen',title:'Opnieuw'}));
    await service.pump();assert.equal((await request(L)).unsent,1);
    assert.ok(!JSON.stringify(await request(L)).includes(token));
    forbidden=false;
    await request(L,'retry');await service.pump();
    assert.equal((await request(L)).unsent,0);
    blocked=true;
    event('taak',{titel:'Geen DM',lid:M.id},{userId:other});
    await service.pump();
    assert.ok((await request(M)).self.warning);assert.ok(!(await request(M)).self.dm);
    const n=sent.length;
    await service.close();service=create();await service.activate();await service.pump();
    assert.equal(sent.length,n);assert.equal((await request(L)).links.length,2);
  });
  await test('de optionele algemene chat deelt geen leidingberichten en leest nooit een Discord-kanaal',async()=>{
    assert.match(text(event('overleg',{tekst:'Hoi'})),/niet aangezet/);
    await request(L,'routes',{...route,chat:true});
    event('overleg',{tekst:'Bedankt voor de hulp'});
    const result=event('overleg');
    assert.match(text(result),/Bedankt/);
    assert.doesNotMatch(text(result),/privé/);
    assert.equal(rows('messages').at(-1).by,M.id);
    await request(L,'routes',route);
    assert.match(text(event('overleg')),/niet aangezet/);
  });
  await test('een kanaal dat later openbaar wordt, ontvangt niets zonder nieuwe toestemming',async()=>{
    roomPublic=true;
    const before=sent.length;
    write(op('announcements','info',{title:'Naar een besloten kanaal',body:'Bericht'}));
    await service.pump();
    assert.equal(sent.length,before);
    assert.ok((await request(L)).unsent);
    await assert.rejects(request(L,'share',{topic:'announcements',id:'info'}));
    roomPublic=false;
    await request(L,'routes',route);
    await service.pump();
    assert.equal(sent.length,before+1);
  });
  await test('de bot maakt zelf kanalen voor onderwerpen zonder kanaal en laat eigen keuzes staan',async()=>{
    const {defense,ops,...rest}=route.channelsByTopic;
    await request(L,'routes',{...route,pingRole:'',channelsByTopic:rest});
    const all={topics:Object.keys(route.channelsByTopic),roleId:role};
    await assert.rejects(request(M,'channels',all),{status:403});
    await assert.rejects(request(L,'channels',{topics:all.topics}),/wie de nieuwe kanalen/);
    canCreate=false;
    await assert.rejects(request(L,'channels',all),/Kanalen beheren/);
    canCreate=true;roomError=Object.assign(new Error('geheim '+token),{code:50013,status:403});
    await assert.rejects(request(L,'channels',all),e=>/Kanalen beheren/.test(e.message) && !e.message.includes(token));
    assert.equal((await request(L)).channelsByTopic.defense,created[0].id,'het eerste kanaal blijft gekoppeld');
    roomError=null;
    const s=await request(L,'channels',all);
    assert.deepEqual(created.map(c=>c.name),['verdediging','operaties']);
    assert.equal(s.channelsByTopic.ops,created[1].id);assert.equal(s.channelsByTopic.tasks,channel);
    await assert.rejects(request(L,'channels',all),{status:409});
    // De chat is geen onderwerp met meldingen. Hij staat apart, en de leiding krijgt eigen kanalen.
    const extra=await request(L,'channels',{topics:['chat','leaders','members'],roleId:role});
    assert.deepEqual(created.slice(2).map(c=>[c.name,c.category]),[['algemene-chat','Algemeen'],['leidingoverleg','Leiding'],['aanmeldingen','Leiding']]);
    assert.deepEqual([extra.rooms,extra.channelsByTopic.members,extra.audience],[{chat:created[2].id,leaders:created[3].id},created[4].id,{everyone:false,roleId:role,leadRole:''}]);
    assert.equal((await request(M)).rooms,undefined);
    await assert.rejects(request(L,'channels',{topics:['chat'],roleId:role}),/bestaan al/);
    created[0].category='Allytact';
    assert.equal((await request(L)).arrange,true);
    assert.equal((await request(L,'channels',{topics:[],arrange:true,roleId:role})).arrange,false);
    assert.equal(created[0].category,'Oorlog');
    // Een andere taal hernoemt de kanalen. Lukt dat niet, dan ziet de leider waarom.
    assert.equal(renamed.length,0);
    await assert.rejects(request(M,'lang',{lang:'tr'}),{status:403});
    await assert.rejects(request(L,'lang',{lang:'xx'}),/Kies een taal/);
    assert.equal((await request(L,'lang',{lang:'tr'})).lang,'tr');
    assert.equal(renamed[0].find(r=>r.id===created[0].id).name,'savunma');
    // De commando's en de antwoorden gaan mee, welke taal iemand ook in Discord heeft gekozen.
    assert.deepEqual([named[0],named.at(-1)],['nl','tr']);
    assert.match(text(event('help',{},{locale:'nl'})),/^Paneldeki Discord kodunla \*\*\/birlik bağla\*\*/);
    // Kiest een lid zelf een taal, dan noemt het antwoord de commando's zoals ze op deze server heten.
    if (db.discord.links[uid]) {
      const own=event(undefined,{},{key:'ah:taal:help',values:['nl']});
      assert.match(text(own),/^Gebruik \*\*\/birlik bağla\*\*[^]*\*\*destek\*\* · Plan verdediging/);
      event(undefined,{},{key:'ah:taal:help',values:['tr']});assert.equal(db.discord.links[uid].speaks,undefined);
    }
    assert.match(text(event('overzicht',{},{locale:'de',userId:'999999999999999999'})),/\*\*\/birlik bağla\*\*/);
    roomError=Object.assign(new Error('geheim'),{code:50013,status:403});
    await request(L,'lang',{lang:'el'});
    await new Promise(r=>setImmediate(r));
    assert.match((await request(L)).error,/Kanalen beheren/);
    roomError=null;
    await request(L,'lang',{lang:'nl'});
    assert.ok(!(await request(L)).error);
    assert.equal(renamed.length,3);
    await request(L,'routes',route);
    assert.equal(renamed.length,3,'dezelfde taal hernoemt niets');
    assert.deepEqual(named.slice(-3),['tr','el','nl']);
  });
  await test('aanvragen bieden geen toegang zonder identiteitscontrole en een passend beheerprofiel',async()=>{
    const user={userId:'998877665544332211'};
    assert.match(text(event('koppel',{spelernaam:'Leider'},user)),/Discord-code/);
    await request(L,'routes',{...route,allowRequests:true});
    event('koppel',{spelernaam:'Leider'},user);
    const id=(await request(L)).pending[0].id;
    assert.equal((await request(M)).pending,undefined);
    assert.match(text(event('taken',{},user)),/Discord-code/);
    await assert.rejects(request(L,'approve',{id,memberId:L.id,checked:true}));
    await request(L,'reject',{id});
    const result=write({op:'set',col:'members',data:{name:'Nieuw'}}),memberId=result.results[0].id;
    event('koppel',{spelernaam:'Nieuw'},user);
    const info={id:(await request(L)).pending[0].id,memberId};
    await assert.rejects(request(M,'approve',{...info,checked:true}),{status:403});
    await assert.rejects(request(L,'approve',info));
    await request(L,'approve',{...info,checked:true});
    assert.match(text(event('overzicht',{},user)),/Nieuw/);
    assert.equal(db.docs.members[memberId].data.role,'lid');
    await assert.rejects(request(L,'approve',{...info,checked:true}));
    event('ontkoppel',{},user);
    await request(L,'routes',route);
  });
  await test('eigen golf plannen, dubbele inschrijving voorkomen en pas zelf als verstuurd markeren',async()=>{
    now=Date.now();
    write(op('ops','planA',{tx:7,ty:13,name:'Voorbeeld',landing:now+3600000,status:'open'}));
    const args={code:'planA',dorp:'-1|0',looptijd:'00:12:34',vertraging:3};
    assert.match(text(event('operaties',args)),/ingepland/);
    assert.match(text(event('operaties',args)),/al een golf/);
    assert.equal(rows('ops_part').length,1);
    assert.equal(rows('ops_part')[0].sent,false);
    const departure=event('operaties');
    assert.match(text(departure),/Vertrek/);
    click(firstButton(departure));
    assert.equal(rows('ops_part')[0].sent,true);
    await service.pump();
  });
  await test('vertrekherinnering opent de verzamelplaats in Travian met troepen en vertrekdorp',()=>{
    const at=Date.UTC(2030,0,1,12);
    const db={rev:1,docs:{
      settings:{alliance:{v:1,data:{worldSpeed:1,tzOffset:0}}},
      members:{m1:{v:1,data:{name:'Ada',uid:501,approved:true,role:'lid',tribe:1}}},
      ops:{o1:{v:1,data:{name:'Dawn',tx:20,ty:20,landing:at+6*3600000,status:'gepland'}}},
      ops_part:{p1:{v:2,data:{opId:'o1',memberId:'m1',fx:14,fy:9,speed:3,u8:40,hero:1,sent:false}}}
    }};
    const world={villages:[[14,9,1,777,'Thuis',501,'Ada',0,'',300,1],[15,9,1,778,'Ander',999,'Bob',0,'',300,1]]};
    const host='ts1.x1.europe.travian.com';
    const [p]=viewOf(db,world,at,host).departures('m1');
    assert.equal(p.link,'https://'+host+'/build.php?newdid=777&gid=16&tt=2&x=20&y=20&troop[t8]=40&troop[t11]=1&c=3&eventType=3');
    assert.equal(gameButton(p.link)[0].style,5);
    assert.match(gameButton(p.link)[0].url,/troop%5Bt8%5D=40/);
    assert.equal(viewOf(db,world,at,'').departures('m1')[0].link,'');
    db.docs.ops_part.p1.data.fx=15;
    assert.doesNotMatch(viewOf(db,world,at,host).departures('m1')[0].link,/newdid/,'nooit het dorp van een ander');
    db.docs.ops_part.p1.data.fx=14;
    const sec=Math.round(Math.hypot(6,11)/3*3600);
    const v=viewOf(db,world,at+6*3600000-sec*1000-60000,host);
    const dm=[...deliveries(v,{links:{u1:{memberId:'m1',dm:1}},minutes:10,receipts:{}})].find(d=>d.uid==='u1');
    assert.equal(dm.payload.components[0].components[0].label,'Openen in Travian');
  });
  await test('kanalen in de taal van de alliantie, privéberichten in de taal van het lid',()=>{
    const at=Date.UTC(2030,0,1,12);
    const db={rev:1,docs:{
      settings:{alliance:{v:1,data:{name:'Wolves',worldSpeed:1,tzOffset:0}}},
      members:{m1:{v:1,data:{name:'Ada',uid:501,approved:true,role:'lid',tribe:1}}},
      defense:{d1:{v:1,data:{memberId:'m1',x:1,y:2,vName:'Thuis',arrival:at+7200000,status:'open',needDef:5000,vs:'cav',needCrop:2000,at:at-1000}}},
      resreq:{r1:{v:1,data:{memberId:'m1',x:1,y:2,vName:'Thuis',wood:1500,status:'open',at:at-1000}}},
      ops:{o1:{v:1,data:{name:'Dawn',tx:20,ty:20,landing:at+6*3600000,status:'gepland'}}},
      ops_part:{p1:{v:1,data:{opId:'o1',memberId:'m1',fx:14,fy:9,speed:3,u8:40,sent:false}}}
    }};
    const world={villages:[[14,9,1,777,'Thuis',501,'Ada',0,'',300,1]]};
    const v=viewOf(db,world,at,'ts1.x1.europe.travian.com');
    const card=(view,col,id)=>view.card(col,view.list(col).find(d=>d.id===id));
    assert.equal(card(v,'defense','d1').embeds[0].title,'Verdediging · Ada');
    assert.match(text(card(v,'defense','d1')),/Nog 5\.000 verdediging tegen cavalerie\n/);
    const en=card(v.as('en'),'defense','d1');
    assert.equal(en.embeds[0].title,'Defense · Ada');
    assert.match(text(en),/5,000 defense against cavalry still needed/);
    assert.match(text(en),/\*\*\/alliance reinforce\*\* · code d1/);
    assert.match(text(card(v.as('de'),'resreq','r1')),/Noch 1\.500 Holz nötig/);
    assert.match(text(card(v.as('it'),'resreq','r1')),/Servono ancora 1\.?500 di legno/);
    assert.match(v.as('es').report().embeds[0].description,/1 miembros · 1 aldeas · 300 habitantes/);
    assert.doesNotMatch(v.report().embeds[0].description,/Vaste bevoorrading/);
    db.docs.supply={s1:{v:1,data:{name:'WW',x:0,y:0,kind:'ww',status:'actief'}}};
    assert.match(viewOf(db,world,at,'').as('en').report().embeds[0].description,/Standing supply: 1/);
    delete db.docs.supply;
    assert.equal(v.as('en'),v.as('en'),'één weergave per taal');
    const soon=at+6*3600000-Math.round(Math.hypot(6,11)/3*3600)*1000-60000;
    const later=viewOf(db,world,soon,'ts1.x1.europe.travian.com');
    const jobs=[...deliveries(later,{lang:'en',routes:{defense:{channel:'c1',since:0}},links:{u1:{memberId:'m1',dm:1,speaks:'it'}},minutes:10,receipts:{}})];
    assert.equal(jobs.find(j=>j.channel==='c1').payload.embeds[0].title,'Defense · Ada');
    const dm=jobs.find(j=>j.uid==='u1');
    assert.equal(dm.payload.embeds[0].title,'Il tuo orario di partenza si avvicina');
    assert.equal(dm.payload.components[0].components[0].label,'Apri in Travian');
    const plain=[...deliveries(later,{lang:'en',routes:{},links:{u1:{memberId:'m1',dm:1,lang:'it'}},minutes:10,receipts:{}})];
    assert.equal(plain[0].payload.embeds[0].title,'Your departure time is near','zonder eigen keuze de taal van de server');
    const dutch=[...deliveries(later,{routes:{defense:{channel:'c1',since:0}},links:{},minutes:10,receipts:{}})];
    assert.equal(dutch[0].payload.embeds[0].title,'Verdediging · Ada','zonder keuze blijft het Nederlands');
  });
  await test('dagbericht in servertijd, herstart zonder dubbele melding en intrekken van toegang',async()=>{
    now+=86400000;
    db.discord.digest='00:00';
    await service.pump();
    const n=sent.filter(s=>s.payload.embeds[0].title.startsWith('Test ·')).length;
    assert.ok(n>0);
    await service.pump();
    assert.equal(sent.filter(s=>s.payload.embeds[0].title.startsWith('Test ·')).length,n);
    event(undefined,{},{key:'ah:taal:help',values:['it']});
    const it=event('oproep',{dorp:'99|99',aankomst:future(3600)},{locale:'nl'});
    assert.equal(text(it),'Usa le coordinate di un villaggio collegato al tuo profilo.');
    assert.equal(it.embeds[0].title,'QG dell’alleanza');
    assert.equal(db.discord.links[uid].speaks,'it');
    event(undefined,{},{key:'ah:taal:help',values:['en']});
    const help=event('help');
    assert.match(text(help),/^Use \*\*\/alliantie koppel\*\* with a Discord code/,'Engels antwoord, commando in de taal van de server');
    assert.match(text(help),/\*\*hulp\*\* · Plan/);
    event(undefined,{},{key:'ah:taal:help',values:['nl']});assert.equal(db.discord.links[uid].speaks,undefined);
    assert.match(text(event('help',{},{locale:'fr'})),/^Gebruik \*\*\/alliantie koppel\*\*/);
    write(patch('members','member',{approved:false}));service.afterWrite();
    assert.equal((await request(L)).links.length,1);
    assert.match(text(event('overzicht')),/Discord-code/);
    assert.match(text(event('overzicht',{},{locale:'de'})),/^Gebruik je persoonlijke Discord-code via \*\*\/alliantie koppel\*\*/);
    await request(L,'pause');assert.ok(!connected);
    await request(L,'forget');assert.equal(secretValue,'');assert.equal((await request(L)).links.length,0);
  });
  await test('HTTP-grenzen, echte sessies, demo-isolatie en geen tokens in synchronisatie of back-up',async()=>{
    Object.assign(process.env,{HOST:'127.0.0.1',PORT:'0',OFFLINE:'1',DATA_DIR:dir});
    const {start}=await import('../server.mjs');
    server=await start({discordAdapter:fake,discordSecret:secret});
    const url='http://127.0.0.1:'+server.address().port;
    async function call(path,body,key,expected=200) {
      const r=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(key || '')},body:body?JSON.stringify(body):undefined});
      const data=await r.json();assert.equal(r.status,expected,data.error || path);return data;
    }
    const a=await call('/api/setup',{playerName:'Leider',name:'Ploeg',joinCode:'testtest'});
    await call('/api/discord',null,'',401);
    const b=await call('/api/join',{playerName:'Ander',joinCode:'testtest'});
    await call('/api/discord',null,b.token,403);
    const d=await call('/demo/api/demo',{as:'lea'});
    await call('/demo/api/discord',{action:'connect',token,guildId},d.token,403);
    await call('/api/discord',{action:'connect',token,guildId},a.token);
    await call('/api/discord',{action:'routes',...route},a.token);
    await call('/api/discord',{action:'test',channel},a.token);
    assert.match(text(sent.at(-1).payload),/test zonder alliantiegegevens/);
    const data=await call('/api/sync',null,a.token);
    assert.ok(!JSON.stringify(data).includes(token));
    const backup=await call('/api/backup',{},a.token);
    assert.ok(!(await readFile(join(dir,backup.file),'utf8')).includes(token));
  });
  console.log('\n'+passed+' Discord-tests geslaagd');
} finally {
  await service.close();
  if(server) await new Promise(resolve=>server.close(resolve));
  await rm(dir,{recursive:true,force:true});
}
