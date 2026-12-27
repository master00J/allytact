// De online Allytact-bot, zonder Discord-account, Supabase of netwerk: een nagebootste Discord
// en een database in het geheugen met hetzelfde revisieslot als Supabase.
import assert from 'node:assert/strict';
import { createBot } from '../discord/bot.mjs';
import { commandsFor } from '../discord/commands.mjs';
import { discordApi } from '../cloud/discord.mjs';
import { emptyState,addPlayer,put,member,writeState } from '../cloud/workspace.mjs';
import { LAYOUT,ROOMS,OPTIONAL,TOPICS,VOICE } from '../public/discord-options.js';

let passed=0;
async function test(name,fn){ await fn();console.log('  ok  '+name);passed++; }
const APP='700000000000000001',GUILD='710000000000000001',OTHER_GUILD='710000000000000002';
const ROOM='720000000000000001',OPEN='720000000000000002',ROLE='730000000000000001',LEAD='730000000000000002';
const UID='740000000000000001',UID2='740000000000000002',ADMIN='740000000000000003';
const env={DISCORD_APP_ID:APP};
const copy=v=>v==null?v:structuredClone(v);
const conflict=()=>Object.assign(new Error('Iemand heeft net iets gewijzigd. Controleer de nieuwe gegevens en probeer opnieuw.'),{status:409});

// De dagkaart; pas gevuld in de test met de invulvensters.
let world=null;
function memoryStore() {
  const teams=new Map(),guilds=new Map(),coalitionRows=[];
  let clash=0;
  return {
    teams,guilds,coalitionRows,clash:n=>{clash=n;},
    coalitionRevs:async id=>coalitionRows.filter(r=>r.alliances.includes(id)).map(r=>({id:r.id,revision:r.revision})),
    coalitions:async id=>copy(coalitionRows.filter(r=>r.alliances.includes(id))),
    links:async()=>[...guilds.values()].map(g=>copy({guild_id:g.guild_id,alliance_id:g.alliance_id,receipts:g.receipts,status:g.status})),
    revisions:async ids=>new Map(ids.filter(id=>teams.has(id)).map(id=>[id,teams.get(id).revision+':'+teams.get(id).billing_rev])),
    load:async id=>copy(teams.get(id) || null),
    async save(team) {
      const current=teams.get(team.id);
      // Een andere schrijver was net eerder: de revisie in de database is al verder.
      if (clash>0) { clash--;current.revision++; }
      if (!current || current.revision!==team.revision) throw conflict();
      teams.set(team.id,{...copy(team),revision:team.revision+1});
    },
    guild:async id=>copy([...guilds.values()].find(g=>g.alliance_id===id) || null),
    async link(guildId,allianceId) {
      if (guilds.has(guildId) || [...guilds.values()].some(g=>g.alliance_id===allianceId)) {
        throw Object.assign(new Error('Deze alliantie of Discord-server is al gekoppeld. Wis eerst de oude koppeling in het dashboard.'),{status:409});
      }
      guilds.set(guildId,{guild_id:guildId,alliance_id:allianceId,receipts:{},status:{},inventory:{},seen_at:null});
    },
    unlink:async id=>{guilds.delete(id);},
    receipts:async(id,r)=>{if (guilds.has(id)) guilds.get(id).receipts=copy(r);},
    status:async(id,patch)=>{if (guilds.has(id)) Object.assign(guilds.get(id),copy(patch));},
    heartbeat:async(ids,at)=>{for (const id of ids) if (guilds.has(id)) guilds.get(id).seen_at=at;},
    map:async()=>copy(world)
  };
}

// Twee allianties met elk een eigenaar en een lid.
function alliance(id,owner,name) {
  const state=emptyState();
  const lead=addPlayer(state,owner,'Leider '+name,true);
  put(state,'settings','alliance',{name,tag:name.slice(0,3),by:lead,at:Date.now(),tzOffset:60,worldSpeed:1});
  const lid=addPlayer(state,owner+'-lid','Lid '+name);
  writeState(state,member(state,lead),[{op:'merge',col:'members',id:lid,data:{approved:true,villages:[{x:-1,y:0,name:'Oost'}]}}],owner);
  return {id,owner_id:owner,world:'ts1.x1.europe.travian.com',name,tag:name.slice(0,3),state,revision:0,
    accounts:[owner,owner+'-lid'],invite_code:'X',trial_until:new Date(Date.now()+864e5).toISOString(),stripe_state:null,paid_until:null,billing_rev:0};
}
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const store=memoryStore();
store.teams.set(A,alliance(A,'owner-a','Wolves'));
store.teams.set(B,alliance(B,'owner-b','Bears'));

let now=Date.now();
const sent=[],direct=[];
const inventories=new Map([[GUILD,{guildName:'Wolves HQ',channels:[{id:ROOM,name:'planning',category:'',public:false},{id:OPEN,name:'algemeen',category:'',public:true}],roles:[{id:ROLE,name:'Leden',mentionable:true}]}],
  [OTHER_GUILD,{guildName:'Bears HQ',canCreate:true,channels:[],roles:[{id:ROLE,name:'Beren',mentionable:true},{id:LEAD,name:'Leiding',mentionable:true}]}]]);
let handler=null,translation=null,renameError=null,blockDm=false,roomSeq=750000000000000000n,roomLimit=Infinity,roomGate=null;
const roomCalls=[],spoken={};
// Bijnamen en volksrollen op de nagebootste server.
const nicks={},worn={},tribeRoles=[],people=[],refuse={},kicked=[];
const adapter=async({onInteraction,onStatus})=>{
  handler=onInteraction;
  onStatus({state:'online',botName:'Allytact',appId:APP});
  return {
    ready:()=>true,botName:()=>'Allytact',appId:()=>APP,
    inventory:id=>copy(inventories.get(id) || null),
    async rooms(guildId,plan) {
      roomCalls.push(plan);
      await roomGate;
      const inv=inventories.get(guildId),made={},homes=Object.fromEntries(plan.groups.map(g=>[g.group,g.id || String(++roomSeq)]));
      const title=k=>plan.groups.find(g=>g.group===k).name,ranks={};
      for (const r of plan.ranks) inv.roles.push({id:ranks[r.key]=String(++roomSeq),name:r.name,mentionable:!!r.mentionable,...(r.rights.length?{extra:true}:{})});
      for (const m of plan.moves) inv.channels.find(c=>c.id===m.id).category=title(m.group);
      for (const r of plan.rooms) {
        if (Object.keys(made).length>=roomLimit) return {made,groups:homes,ranks,error:Object.assign(new Error('Maximum number of guild channels reached (500)'),{code:30013,status:400})};
        const id=String(++roomSeq);
        if (r.voice) (inv.voice ||= []).push({id,name:r.name});
        else inv.channels.push({id,name:r.name,category:title(r.group),public:(r.open ?? plan.everyone) && !r.lead});
        made[r.topic]=id;
      }
      return {made,groups:homes,ranks};
    },
    async rename(guildId,rooms) {
      if (renameError) throw renameError;
      for (const r of rooms) {
        const ch=inventories.get(guildId).channels.find(c=>c.id===r.id);
        if (ch && r.known.some(k=>k.name===ch.name)) ch.name=r.name;
      }
    },
    async nick(guildId,userId,nick) {
      if (refuse.nick?.[userId]) throw Object.assign(new Error('nee'),{code:refuse.nick[userId],status:403});
      nicks[userId]=nick;people.push('naam '+userId);
    },
    async role(guildId,{id,name,known,renameOnly}) {
      if (refuse.role) throw refuse.role;
      const mine=tribeRoles.find(r=>r.id===id) || inventories.get(guildId).roles.find(r=>r.id===id);
      if (renameOnly && !mine) return null;
      if (mine) { if (known.includes(mine.name)) mine.name=name;return {id,own:true}; }
      tribeRoles.push({id:String(760000000000000000n+BigInt(tribeRoles.length)),name});
      return {id:tribeRoles.at(-1).id,own:true};
    },
    async give(guildId,userId,roleId,on=true) {
      if (refuse.give?.[userId]) throw Object.assign(new Error('nee'),{code:refuse.give[userId],status:404});
      const has=worn[userId] ||= new Set();
      has[on?'add':'delete'](roleId);people.push((on?'rol ':'weg ')+userId);
    },
    async kick(guildId,userId,why) {
      if (refuse.kick?.[userId]) throw Object.assign(new Error('nee'),{code:refuse.kick[userId],status:403});
      kicked.push([guildId,userId,why]);
    },
    async names(langOf){for (const id of inventories.keys()) spoken[id]=langOf(id);},
    async send(guildId,channel,payload,opts={}) {
      if (!inventories.get(guildId)?.channels.some(c=>c.id===channel)) throw Object.assign(new Error('weg'),{code:10003});
      const id=opts.id || String(900000000000000000n+BigInt(sent.length));
      sent.push({guildId,channel,payload,id,edit:!!opts.id});
      return {id};
    },
    async dm(guildId,userId,payload,opts) {
      if (blockDm) throw Object.assign(new Error('dicht'),{code:50007});
      if (!opts.active()) throw Object.assign(new Error('weg'),{code:10007});
      direct.push({guildId,userId,payload});
      return {id:String(direct.length)};
    },
    async close(){}
  };
};
const quiet={log(){},warn(){}};
const asked=[];
const translate=async q=>{asked.push(q);if (translation instanceof Error) throw translation;return translation;};
const make=()=>createBot({store,token:'test-zonder-netwerk',translate,adapter,now:()=>now,logger:quiet,every:3600000});
let bot=make();
let seq=100000000000000000n;
const ev=(cmd,args={},extra={})=>handler({id:String(seq++),guildId:GUILD,userId:UID,name:'speler',roles:[],locale:'nl',cmd,args,manage:false,...extra});
const text=r=>r.embeds[0].description;
const title=r=>r.embeds[0].title;
const leaderOf=id=>store.teams.get(id).owner_id;
const memberOf=id=>store.teams.get(id).owner_id+'-lid';
const dash=async(id,user,body)=>discordApi(null,await store.load(id),user,body,env,{store,now});
async function write(id,ops) {
  const team=await store.load(id),s=team.state;
  writeState(s,member(s,s.auth[team.owner_id].memberId),ops,team.owner_id);
  await store.save(team);
}
const routes={channelsByTopic:{announcements:ROOM,tasks:ROOM,defense:ROOM,report:ROOM},minutes:10,digest:'08:00',reminders:true,lang:'nl'};

try {
  await bot.start();
  await test('zonder app-ID is Discord online uit, en alleen de leider maakt een servercode',async()=>{
    await assert.rejects(discordApi(null,await store.load(A),leaderOf(A),null,{},{store,now}),{status:503});
    assert.equal((await dash(A,leaderOf(A))).state,'koppelen');
    assert.match((await dash(A,leaderOf(A))).invite,/client_id=700000000000000001.*permissions=402672658/);
    assert.equal((await dash(A,memberOf(A))).invite,undefined);
    await assert.rejects(dash(A,memberOf(A),{action:'server'}),{status:403});
    await assert.rejects(dash(A,memberOf(A),{action:'code'}),/Koppel eerst/);
  });
  let serverCode;
  await test('een servercode koppelt de server pas met het recht Server beheren, één keer en per alliantie',async()=>{
    serverCode=(await dash(A,leaderOf(A),{action:'server'})).code;
    assert.match(serverCode,/^1{8}-.*\.[A-F0-9]{24}$/);
    const field=commandsFor()[0].options.find(o=>o.name==='koppel').options.find(o=>o.name==='code');
    assert.ok(field.max_length>=serverCode.length,'Discord laat de hele servercode toe');
    assert.ok(!JSON.stringify(store.teams.get(A).state).includes(serverCode.split('.')[1]),'alleen een vingerafdruk in de database');
    assert.match(text(await ev('overzicht')),/nog niet aan een alliantie gekoppeld/);
    assert.match(text(await ev('help',{},{locale:'en-US'})),/\/alliance link/);
    assert.match(text(await ev('koppel',{code:serverCode})),/Server beheren/);
    assert.match(text(await ev('koppel',{code:A+'.'+'0'.repeat(24)},{manage:true})),/ongeldig of verlopen/);
    const linked=await ev('koppel',{code:serverCode},{manage:true,userId:ADMIN,locale:'de'});
    assert.equal(title(linked),'Mit Wolves verknüpft');
    assert.equal(store.guilds.get(GUILD).alliance_id,A);
    const c=store.teams.get(A).state.discord;
    assert.equal(c.guildId,GUILD);assert.equal(c.lang,'de');assert.ok(c.enabled);
    assert.equal(store.teams.get(A).state.secret.discordServer,undefined,'de code werkt één keer');
    // Dezelfde code nog eens, of een tweede alliantie op dezelfde server.
    assert.match(text(await ev('koppel',{code:serverCode},{manage:true,guildId:OTHER_GUILD})),/ongeldig of verlopen/);
    const bears=(await dash(B,leaderOf(B),{action:'server'})).code;
    assert.match(text(await ev('koppel',{code:bears},{manage:true})),/^Dieser Discord-Server ist bereits/,'een foutmelding volgt de taal van de server');
    await assert.rejects(dash(A,leaderOf(A),{action:'server'}),{status:409});
  });
  await test('de bot meldt kanalen en een teken van leven; alleen de leider ziet de kanalen',async()=>{
    await bot.tick();
    const lead=await dash(A,leaderOf(A));
    assert.equal(lead.state,'online');assert.equal(lead.guildName,'Wolves HQ');
    assert.deepEqual(lead.channels.map(c=>c.id),[ROOM,OPEN]);
    assert.match(lead.invite,/guild_id=710000000000000001/);
    const mem=await dash(A,memberOf(A));
    assert.equal(mem.online,true);assert.equal(mem.channels,undefined);
    store.guilds.get(GUILD).seen_at=new Date(now-200000).toISOString();
    assert.equal((await dash(A,leaderOf(A))).state,'fout','zonder teken van leven geldt de bot als onbereikbaar');
    now+=60000;
    await bot.tick();
    assert.equal((await dash(A,leaderOf(A))).state,'online','elke minuut een teken van leven');
    now=Date.now();
  });
  await test('kanalen kiezen, testbericht via de wachtrij en geen openbaar kanaal zonder bevestiging',async()=>{
    await assert.rejects(dash(A,leaderOf(A),{action:'routes',...routes,channelsByTopic:{announcements:OPEN}}),/openbare kanalen/);
    await dash(A,leaderOf(A),{action:'routes',...routes});
    const queued=await dash(A,leaderOf(A),{action:'test',channel:ROOM});
    assert.equal(queued.queued,3,'kanaalkeuze, kanaalnamen in de nieuwe taal en test wachten op de bot');
    await bot.tick();
    assert.equal(sent.filter(s=>/test zonder alliantiegegevens/.test(text(s.payload))).length,1);
    // Het verdedigingskanaal krijgt één vaste kaart, om een aanval te melden of een waarschuwing te vragen.
    const fixed=sent.filter(s=>title(s.payload)==='Word je aangevallen?');
    assert.deepEqual([fixed.length,fixed[0].channel,fixed[0].payload.components[0].components.map(b=>b.custom_id)],[1,ROOM,['ah:invul:attack:new','ah:doe:meldingen']]);
    assert.equal(store.teams.get(A).state.discord.outbox,undefined);
    await assert.rejects(dash(A,leaderOf(A),{action:'test',channel:'799999999999999999'}),/beschikbaar kanaal/);
  });
  await test('een lid koppelt zich met een persoonlijke code, die alleen als vingerafdruk bewaard wordt',async()=>{
    const pin=(await dash(A,memberOf(A),{action:'code'})).code;
    assert.ok(!JSON.stringify(store.teams.get(A).state).includes(pin));
    assert.match(text(await ev('taken')),/Open Allytact met de knop/);
    assert.match(title(await ev('koppel',{code:pin})),/Gekoppeld|Lid Wolves/);
    assert.match(text(await ev('koppel',{code:pin},{userId:UID2})),/al gekoppeld|ongeldig/);
    assert.equal((await dash(A,memberOf(A))).self.name,'speler');
    assert.equal((await dash(A,leaderOf(A))).links.length,1);
  });
  await test('commando’s schrijven met het revisieslot, ook als iemand anders net eerder opslaat',async()=>{
    const before=store.teams.get(A).revision;
    store.clash(2);
    assert.match(text(await ev('status',{keuze:'weg'})),/./);
    const s=store.teams.get(A).state;
    assert.equal(s.docs.members[s.auth[memberOf(A)].memberId].data.status,'weg');
    assert.ok(store.teams.get(A).revision>before+2);
    assert.ok(s.activity[0].who.endsWith('· Discord'));
    const auto=await ev('opgave',{},{autocomplete:{field:'dorp',input:''}});
    assert.deepEqual(auto,[{name:'Oost (-1|0)',value:'-1|0'}]);
  });
  await test('onder een oproep vult een lid meteen in wat hij stuurt, en de kaart telt het mee',async()=>{
    const s=store.teams.get(A).state,lead=s.auth[leaderOf(A)].memberId;
    await write(A,[{op:'set',col:'defense',id:'hulp',data:{memberId:lead,x:3,y:0,vName:'West',arrival:now+7200000,status:'open',needUnits:900}}]);
    await bot.tick();
    const card=sent.findLast(x=>/Nog 900/.test(text(x.payload))),key=card.payload.components[0].components[0].custom_id;
    const {modal}=await ev(null,{},{key,instant:true});
    assert.equal(modal.custom_id,key);
    assert.equal(modal.components[0].component.options[0].value,'-1|0');
    const clock=new Date(now+3600000+(s.docs.settings.alliance.data.tzOffset || 0)*60000).toISOString().slice(11,19);
    store.clash(1);
    assert.match(text(await ev(null,{},{key,fields:{from:'-1|0',n:'400',at:clock}})),/400/);
    const [row]=Object.values(store.teams.get(A).state.docs.defense_resp);
    assert.deepEqual([row.data.units,row.data.sent,row.data.fromName],[400,true,'Oost'],'één keer bewaard, ook na een botsing');
    assert.equal(Object.keys(store.teams.get(A).state.docs.defense_resp).length,1);
    await bot.tick();
    assert.ok(sent.at(-1).edit && sent.at(-1).id===card.id);
    assert.match(text(sent.at(-1).payload),/Nog 500/);
    await write(A,[{op:'delete',col:'defense',id:'hulp'}]);
    await bot.tick();
  });
  await test('de koppelknop in Discord: pas na bevestigen in het dashboard, één keer en een kwartier geldig',async()=>{
    const link=async(extra={})=>{
      const r=await ev(null,{},{key:'ah:invul:sent:x',userId:UID2,name:'Wolf',...extra});
      return r.components[0]?.components.find(b=>b.style===5)?.url;
    };
    const token=url=>url.split('#discord=')[1];
    assert.equal(await ev(null,{},{key:'ah:invul:sent:x',userId:UID2,instant:true}),null,'zonder koppeling geen venster');
    const old=await link(),url=await link();
    assert.equal(url.split('#')[0],'https://www.allytact.com/app/?id='+A);
    assert.ok(!JSON.stringify(store.teams.get(A).state).includes(token(url)),'alleen een vingerafdruk in de database');
    const state=()=>store.teams.get(A).state,lead=leaderOf(A);
    await assert.rejects(dash(A,lead,{action:'join',token:token(old)}),/ongeldig of verlopen/,'een nieuwe knop vervangt de vorige');
    await assert.rejects(dash(A,lead,{action:'join'}),/ongeldig of verlopen/);
    await assert.rejects(dash(B,leaderOf(B),{action:'join',token:token(url)}),/ongeldig of verlopen/,'alleen in deze alliantie');
    await assert.rejects(dash(A,memberOf(A),{action:'join',token:token(url)}),/hoort al bij een Discord-account/);
    assert.deepEqual((await dash(A,lead,{action:'join',token:token(url)})).join,{name:'Wolf',guild:'Wolves HQ',player:'Leider Wolves'});
    assert.ok(!state().discord.links[UID2],'bekijken koppelt nog niets');
    now+=900001;
    await assert.rejects(dash(A,lead,{action:'join',token:token(url),confirm:true}),/ongeldig of verlopen/);
    const again=token(await link());
    assert.equal((await dash(A,lead,{action:'join',token:again,confirm:true})).self.name,'Wolf');
    assert.equal(state().discord.links[UID2].memberId,state().auth[lead].memberId);
    assert.deepEqual(state().secret.discordJoin,{});
    await assert.rejects(dash(A,lead,{action:'join',token:again,confirm:true}),/ongeldig of verlopen/);
    for (let i=0;i<8;i++) await link({userId:'740000000000000009'});
    assert.equal(await link({userId:'740000000000000009'}),undefined,'niet eindeloos nieuwe knoppen');
    await dash(A,lead,{action:'unlink'});
    now-=900001;
  });
  await test('kaarten in het kanaal, bijgewerkt na een reactie en zonder dubbel bericht na een herstart',async()=>{
    await write(A,[{op:'set',col:'announcements',id:'post',data:{title:'Welkom',body:'Samen sterk'}}]);
    await bot.tick();
    const card=sent.findLast(s=>title(s.payload)==='Welkom');
    assert.ok(card && !card.edit);
    assert.equal(store.guilds.get(GUILD).receipts['announcements:post'].messageId,card.id);
    await ev(null,{},{key:card.payload.components[0].components[0].custom_id});
    await bot.tick();
    assert.ok(sent.at(-1).edit && sent.at(-1).id===card.id,'dezelfde kaart bijgewerkt');
    const n=sent.length;
    await bot.stop();bot=make();await bot.start();await bot.tick();
    assert.equal(sent.length,n,'na een herstart niets dubbel');
  });
  await test('privéberichten volgen de opt-in; een geblokkeerd bericht zet ze uit met een melding',async()=>{
    await ev('meldingen',{keuze:'aan'});
    const s=store.teams.get(A).state,me=s.auth[memberOf(A)].memberId;
    await write(A,[{op:'set',col:'tasks',id:'eigen',data:{title:'Alleen voor jou',assignee:me}}]);
    await bot.tick();
    assert.equal(direct.at(-1).userId,UID);
    blockDm=true;
    await write(A,[{op:'set',col:'tasks',id:'eigen2',data:{title:'Nog een',assignee:me}}]);
    await bot.tick();
    blockDm=false;
    const self=(await dash(A,memberOf(A))).self;
    assert.ok(!self.dm && self.warning);
  });
  await test('hulpvragen van coalitiepartners verschijnen in het verdedigingskanaal en volgen de toezeggingen',async()=>{
    const {viewer,createCoalition,joinCoalition,act}=await import('../cloud/coalition.mjs');
    const start=now;
    const as=(id,user)=>{const team=store.teams.get(id);return viewer(team,member(team.state,team.state.auth[user].memberId));};
    const bears=store.teams.get(B),bearLead=member(bears.state,bears.state.auth[leaderOf(B)].memberId);
    const [{id:ref}]=writeState(bears.state,bearLead,[{op:'set',col:'defense',data:{memberId:bearLead.id,vName:'Berenhol',x:4,y:4,arrival:now+7200000,attacker:'Raven',needDef:60000,vs:'inf',status:'open'}}],leaderOf(B)).results;
    const c={id:'33333333-3333-4333-8333-333333333333',revision:0,...createCoalition(as(B,leaderOf(B)),'Noordfront',now)};
    joinCoalition(c,as(A,leaderOf(A)),act(c,as(B,leaderOf(B)),{action:'invite'},now).key,now);
    const alert=act(c,as(B,leaderOf(B)),{action:'share',kind:'defense',ref},now+1000).id;
    store.coalitionRows.push(c);
    now+=21000;
    await bot.tick();
    const card=sent.findLast(s=>s.channel===ROOM && /Bea vraagt hulp/.test(title(s.payload)));
    assert.ok(card && !card.edit,'de hulpvraag van Bears in het kanaal van Wolves');
    assert.match(text(card.payload),/Nog 60\.000 verdediging tegen infanterie/);
    assert.match(text(card.payload),/Noordfront/);
    assert.equal(card.payload.components[0].components[0].style,5,'knop naar de verzamelplaats');
    const n=sent.length;
    await bot.tick();
    assert.equal(sent.length,n,'geen dubbel bericht');
    act(c,as(A,memberOf(A)),{action:'pledge',alert,data:{fx:-1,fy:0,speed:5,units:500,defInf:20000,defCav:10000,sendAt:now,eta:now+3600000,sent:true}},now+2000);
    c.revision++;
    now+=21000;
    await bot.tick();
    assert.ok(sent.at(-1).edit && sent.at(-1).id===card.id,'dezelfde kaart bijgewerkt');
    assert.match(text(sent.at(-1).payload),/Nog 40\.000 verdediging/);
    // Alleen voor de leiding: dan blijven nieuwe hulpvragen uit de kanalen van Wolves.
    c.state.members[A].access='leads';
    act(c,as(B,leaderOf(B)),{action:'unshare',alert},now);
    c.revision++;
    now+=21000;
    await bot.tick();
    assert.match(title(sent.at(-1).payload),/^Ingetrokken$/,'de kaart sluit als Bears de oproep intrekt');
    assert.ok(sent.at(-1).edit && sent.at(-1).id===card.id);
    // Terug naar de echte tijd: de volgende test vergelijkt de proefperiode met de klok.
    now=start;
  });
  await test('gekoppelde leden krijgen hun Travian-naam en een rol voor hun volk, en die volgen vanzelf',async()=>{
    const inv=inventories.get(GUILD),lid=memberOf(A),lead=leaderOf(A),id=u=>store.teams.get(A).state.auth[u].memberId,clock=now;
    const rows=(name,tribe)=>({villages:[[3,4,tribe,900,'Dorp',501,name,1,'WOL',300],[5,6,2,901,'Burcht',502,'Oude Beer',1,'WOL',200]]});
    const round=async()=>{await bot.tick();await bot.settled();await bot.tick();};
    // Nieuwe dagkaart: de bot leest hem hooguit eens per tien minuten.
    const fresh=async(name,tribe)=>{world=rows(name,tribe);now+=600001;await round();};
    const wears=uid=>[...worn[uid] || []].map(r=>tribeRoles.find(x=>x.id===r).name);
    await write(A,[{op:'merge',col:'members',id:id(lid),data:{uid:501}}]);
    await dash(A,lead,{action:'lang',lang:'nl'});
    await fresh('Zilverwolf',3);
    assert.deepEqual(people,[],'zonder de rechten gebeurt er niets');
    let s=await dash(A,lead);
    assert.deepEqual([s.nicks,s.tribes,s.canNick,s.canRoles,s.names,s.stuck],[true,true,false,false,false,[]]);
    Object.assign(inv,{canNick:true,canRoles:true,owner:ADMIN});
    await round();
    assert.deepEqual([nicks[UID],wears(UID)],['Zilverwolf',['Galliërs']]);
    assert.equal((await dash(A,lid)).names,true);
    assert.equal((await dash(A,lid)).stuck,undefined,'alleen de leider ziet bij wie het niet lukte');
    // Niets gewijzigd: geen nieuw verzoek, ook niet na een herstart. Een zelfgekozen bijnaam blijft dus staan.
    nicks[UID]='Eigen keuze';
    let n=people.length;
    await round();await bot.stop();bot=make();await bot.start();await round();
    assert.equal(people.length,n);assert.equal(nicks[UID],'Eigen keuze');
    // Een nieuwe naam en een ander volk in Travian volgen vanzelf; de oude rol gaat weg.
    await fresh('Goudwolf',1);
    assert.deepEqual([nicks[UID],wears(UID)],['Goudwolf',['Romeinen']]);
    // Een andere bottaal hernoemt de rollen in plaats van nieuwe te maken.
    await dash(A,lead,{action:'lang',lang:'de'});await round();
    assert.deepEqual(tribeRoles.map(r=>r.name),['Gallier','Römer']);
    // De eigenaar van de server en iemand boven de bot krijgen een uitleg, en de rest gaat gewoon door.
    await write(A,[{op:'merge',col:'members',id:id(lead),data:{uid:502}}]);
    const join=async uid=>{
      const link=await ev(null,{},{key:'ah:invul:sent:x',userId:uid,name:'Baas'});
      await dash(A,lead,{action:'join',token:link.components[0].components.find(b=>b.style===5).url.split('#discord=')[1],confirm:true});
    };
    await join(ADMIN);await round();
    assert.deepEqual([nicks[ADMIN],wears(ADMIN)],[undefined,['Germanen']]);
    s=await dash(A,lead);assert.deepEqual(s.stuck,[{memberId:id(lead),why:'owner'}]);
    await dash(A,lead,{action:'unlink'});await round();
    assert.deepEqual(wears(ADMIN),[],'na het ontkoppelen gaat de volksrol weg');
    refuse.nick={[UID2]:50013};
    await join(UID2);await round();
    assert.deepEqual([nicks[UID2],wears(UID2)],[undefined,['Germanen']],'de rol lukt ook als de naam niet mag');
    assert.deepEqual((await dash(A,lead)).stuck,[{memberId:id(lead),why:'above'}]);
    n=people.length;await round();assert.equal(people.length,n,'niet elke ronde opnieuw proberen');
    refuse.nick=null;
    await dash(A,lead,{action:'retry'});await round();
    assert.equal(nicks[UID2],'Oude Beer');assert.deepEqual((await dash(A,lead)).stuck,[]);
    // Een onbekende weigering geldt voor één lid; een storing komt een minuut later terug.
    refuse.nick={[UID2]:50035};
    world={villages:rows('Bronswolf',1).villages.map(v=>v[5]===502?Object.assign([...v],{6:'Nieuwe Beer'}):v)};now+=600001;await round();
    assert.deepEqual([nicks[UID],nicks[UID2]],['Bronswolf','Oude Beer']);
    refuse.nick=null;refuse.role=Object.assign(new Error('storing'),{status:500});
    await fresh('Bronswolf',7);assert.deepEqual(wears(UID),['Römer']);
    refuse.role=null;now+=60001;await round();assert.deepEqual(wears(UID),['Hunnen']);
    // Wie de server verliet en terugkwam, krijgt alles opnieuw bij zijn eerste commando.
    worn[UID].clear();delete nicks[UID];
    await ev('taken',{},{joined:now-1e9});await round();assert.equal(nicks[UID],undefined);
    await ev('taken',{},{joined:now+1000});await round();
    assert.deepEqual([nicks[UID],wears(UID)],['Bronswolf',['Hunnen']]);
    // Uitzetten in het dashboard: er verandert niets meer.
    await dash(A,lead,{...routes,action:'routes',nicks:false,tribes:false});
    s=await dash(A,lead);assert.deepEqual([s.nicks,s.tribes,s.names],[false,false,false]);
    n=people.length;await fresh('Stille wolf',2);assert.equal(people.length,n);
    await dash(A,lead,{action:'unlink'});world=null;now=clock;
    Object.assign(inv,{canNick:false,canRoles:false});
  });
  await test('wie de alliantie verlaat, verliest de toegang en gaat van de Discord-server',async()=>{
    const inv=inventories.get(GUILD),lead=leaderOf(A),clock=now,keep=copy(store.teams.get(A));
    const state=()=>store.teams.get(A).state,doc=id=>state().docs.members[id].data;
    const round=async()=>{await bot.tick();await bot.settled();await bot.tick();};
    const names={611:'Baas',612:'Anna',613:'Bert',614:'Cleo',615:'Dora',616:'Emil'};
    const day=async(moved={})=>{
      now+=864e5;
      world={fetchedAt:now,villages:Object.entries(names).map(([uid,name],i)=>[i,0,1,950+i,'Dorp',Number(uid),name,moved[uid] ?? 1,(moved[uid] ?? 1)===1?'WOL':moved[uid]?'FOE':'',300,1])};
      await round();
    };
    const id={611:state().auth[lead].memberId};
    await write(A,[{op:'merge',col:'members',id:id[611],data:{uid:611}},{op:'merge',col:'settings',id:'alliance',data:{aid:1,checklist:{},embassy:0,autoLeave:true,kickLeft:true}},
      ...[612,613,614,615,616].map(uid=>({op:'set',col:'members',data:{name:names[uid],uid,tribe:1}}))]);
    for (const [mid,r] of Object.entries(state().docs.members)) if (r.data?.uid>611) id[r.data.uid]=mid;
    await dash(A,lead,{action:'lang',lang:'nl'});
    const UIDS={612:'740000000000000612',613:'740000000000000613',614:ADMIN,615:'740000000000000615'};
    await store.load(A).then(t=>{for (const [uid,u] of Object.entries(UIDS)) t.state.discord.links[u]={memberId:id[uid],name:names[uid],at:now};return store.save(t);});
    await dash(A,lead,{...routes,action:'routes',channelsByTopic:{...routes.channelsByTopic,members:ROOM}});
    Object.assign(inv,{owner:ADMIN,canKick:false});
    await day();
    assert.deepEqual([kicked,state().inside.uids],[[],[611,612,613,614,615,616]]);
    // Zonder het recht: de toegang stopt, de leiding krijgt één bericht en het dashboard zegt wat er ontbreekt.
    const count=()=>sent.filter(x=>/heeft de alliantie verlaten/.test(title(x.payload))).length;
    await day({612:2});
    assert.deepEqual([doc(id[612]).approved,doc(id[612]).left.tag,kicked],[false,'FOE',[]]);
    assert.equal(count(),1);
    const card=sent.findLast(x=>/heeft de alliantie verlaten/.test(title(x.payload)));
    assert.match(title(card.payload),/^Anna /);
    assert.match(text(card.payload),/nu bij FOE.*De toegang tot Allytact is gestopt.*Nog op deze Discord-server: Anna\. De bot mist het recht Leden verwijderen/s);
    let s=await dash(A,lead);
    assert.deepEqual([s.kickLeft,s.canKick,s.kicks],[true,false,[{name:'Anna',why:'right'}]]);
    // Recht gegeven: de bot verwijdert dit lid, precies één keer.
    inv.canKick=true;
    await round();await round();
    assert.deepEqual(kicked,[[GUILD,UIDS[612],'Allytact: niet meer in de alliantie']]);
    assert.deepEqual([(await dash(A,lead)).kicks,state().discord.kicks,count()],[[],{},1]);
    assert.ok(state().activity.some(r=>r.who==='Discord' && r.action==='van de Discord-server verwijderd' && r.label==='Anna'));
    // De eigenaar van de server kan niemand verwijderen; iemand boven de bot evenmin. De rest gaat door.
    refuse.kick={[UIDS[613]]:50013};
    await day({612:2,613:2,614:0,615:0});
    s=await dash(A,lead);
    assert.deepEqual(kicked.map(k=>k[1]),[UIDS[612],UIDS[615]]);
    assert.deepEqual(s.kicks.sort((a,b)=>a.name.localeCompare(b.name)),[{name:'Bert',why:'above'},{name:'Cleo',why:'owner'}]);
    const many=sent.findLast(x=>/leden hebben de alliantie verlaten/.test(title(x.payload)));
    assert.match(title(many.payload),/^3 leden/);
    assert.match(text(many.payload),/\*\*Cleo\*\* → zonder alliantie/);
    assert.doesNotMatch(text(many.payload),/(verwijder|server)[^\n]*Cleo/,'de eigenaar wordt niet aangekondigd');
    // Weer toegelaten voordat het lukte: dan blijft Bert.
    await write(A,[{op:'merge',col:'members',id:id[613],data:{approved:true}}]);
    refuse.kick=null;now+=600001;await round();
    assert.deepEqual([kicked.length,(await dash(A,lead)).kicks.map(k=>k.name)],[2,['Cleo']]);
    // Zonder de instelling voor Discord blijft iemand op de server; de toegang stopt wel.
    await write(A,[{op:'merge',col:'settings',id:'alliance',data:{kickLeft:false}}]);
    await store.load(A).then(t=>{t.state.discord.links['740000000000000616']={memberId:id[616],name:'Emil',at:now};return store.save(t);});
    await day({612:2,613:2,614:0,615:0,616:2});
    assert.deepEqual([doc(id[616]).approved,kicked.length,(await dash(A,lead)).kickLeft],[false,2,false]);
    // Terug naar hoe het was voor de volgende tests.
    world=null;now=clock;delete inv.canKick;
    store.teams.set(A,{...keep,revision:store.teams.get(A).revision+1});
    await round();
  });
  await test('alles volgt de taal van de server; een lid kan voor zichzelf een andere kiezen',async()=>{
    const lead=leaderOf(A),link=()=>store.teams.get(A).state.discord.links[UID2];
    await dash(A,lead,{action:'lang',lang:'en'});
    // Discord staat bij dit lid in het Nederlands, de bot op deze server in het Engels.
    const r=await ev('koppel',{code:(await dash(A,lead,{action:'code'})).code},{userId:UID2,name:'Robby'});
    assert.deepEqual([title(r),text(r)],['Linked to Leider Wolves','Open **/alliance overview** for your planning. With **/alliance notifications** you choose whether you get direct messages, for example when your help can still be in time.']);
    const menu=x=>x.components.at(-1).components[0];
    assert.deepEqual([menu(r).type,menu(r).custom_id,menu(r).placeholder,menu(r).options.length,menu(r).options.find(o=>o.default).value],[3,'ah:taal:welkom','Language of your replies',7,'en']);
    assert.match(text(await ev('taken',{},{userId:'740000000000000008',locale:'de'})),/Open Allytact/,'ook zonder koppeling de taal van de server');
    assert.match(text(await ev('koppel',{code:'FOUT'},{userId:'740000000000000008'})),/^This Discord code is invalid/,'ook een foutmelding');
    // Een eigen keuze werkt meteen en geldt ook voor privéberichten.
    const pick=(value,where='welkom')=>ev(undefined,{},{key:'ah:taal:'+where,values:[value],userId:UID2});
    const nl=await pick('nl');
    assert.deepEqual([title(nl),menu(nl).options.find(o=>o.default).value,link().speaks],['Gekoppeld aan Leider Wolves','nl','nl']);
    assert.match(text(nl),/^Open \*\*\/alliance overview\*\* voor je planning/,'commando’s heten zoals ze op de server staan');
    const help=await ev('help',{},{userId:UID2,locale:'de'});
    assert.match(text(help),/^Gebruik/);assert.equal(menu(help).custom_id,'ah:taal:help');
    await ev('meldingen',{keuze:'aan'},{userId:UID2});
    await write(A,[{op:'set',col:'tasks',id:'taal',data:{title:'Graan sturen',assignee:link().memberId}}]);
    await bot.tick();
    assert.equal(direct.at(-1).userId,UID2);assert.match(text(direct.at(-1).payload),/Taak voor jou/);
    assert.match(text(await pick('xx','help')),/Kies een taal/);assert.equal(link().speaks,'nl');
    // Terug naar de taal van de server is geen eigen keuze meer en verandert daarna weer mee.
    assert.match(text(await pick('en','help')),/^Use/);assert.equal(link().speaks,undefined);
    await dash(A,lead,{action:'lang',lang:'es'});
    assert.match(text(await ev('help',{},{userId:UID2})),/^Usa/);
    await dash(A,lead,{action:'lang',lang:'nl'});await dash(A,lead,{action:'unlink'});
  });
  await test('pauzeren, een verlopen abonnement en het wissen van de koppeling stoppen de bot voor die alliantie',async()=>{
    await dash(A,leaderOf(A),{action:'pause'});
    await bot.tick();
    assert.match(text(await ev('taken')),/gepauzeerd/);
    await assert.rejects(dash(A,memberOf(A),{action:'pause'}),{status:403});
    await dash(A,leaderOf(A),{action:'resume'});
    await bot.tick();
    assert.doesNotMatch(text(await ev('taken')),/gepauzeerd/);
    // Het abonnement wijzigt buiten de werkruimte om, zoals bij Stripe: alleen billing_rev gaat omhoog.
    const trial=ms=>{const team=store.teams.get(A);team.trial_until=new Date(ms).toISOString();team.billing_rev++;};
    trial(now-1000);
    await bot.tick();
    const n=sent.length;
    await write(A,[{op:'set',col:'announcements',id:'later',data:{title:'Na afloop',body:'...'}}]);
    await bot.tick();
    assert.equal(sent.length,n,'geen meldingen zonder abonnement');
    assert.match(text(await ev('taken')),/abonnement/);
    trial(now+864e5);
    await bot.tick();
    assert.ok(sent.some(s=>title(s.payload)==='Na afloop'),'na verlenging gaat de bot verder zonder wijziging in de werkruimte');
    await dash(A,leaderOf(A),{action:'forget'});
    assert.equal(store.guilds.has(GUILD),false);
    await bot.sync(true);
    assert.match(text(await ev('taken')),/nog niet aan een alliantie gekoppeld/);
    assert.equal((await dash(A,leaderOf(A))).state,'koppelen');
    assert.equal(store.teams.get(A).state.discord.links && Object.keys(store.teams.get(A).state.discord.links).length,0);
  });
  const bears=()=>store.teams.get(B).state.discord;
  const link=async()=>ev('koppel',{code:(await dash(B,leaderOf(B),{action:'server'})).code},{manage:true,userId:ADMIN,guildId:OTHER_GUILD,locale:'de'});
  const pick=(extra={})=>ev(undefined,{},{key:'ah:kanalen:rol',values:[ROLE],manage:true,userId:ADMIN,guildId:OTHER_GUILD,locale:'de',...extra});
  await test('na het koppelen kiest dezelfde persoon een rol en maakt de bot alle kanalen',async()=>{
    // Een bot die nog met de oude rechten op de server zit: uitleg en een knop om het recht te geven.
    inventories.get(OTHER_GUILD).canCreate=false;
    const reply=await link();
    const [langs,lead,menu,buttons]=reply.components.map(r=>r.components);
    assert.deepEqual([langs[0].type,langs[0].options.length,langs[0].options.find(o=>o.default).value],[3,7,'de']);
    assert.match(text(reply),/\*\*Deutsch\*\*, zum Beispiel #pinnwand · #verteidigung/);
    assert.deepEqual([menu[0].type,menu[0].custom_id],[6,'ah:kanalen:rol']);
    assert.deepEqual([lead[0].type,lead[0].custom_id,lead[0].min_values,lead[0].default_values],[6,'ah:kanalen:leiding',0,undefined]);
    assert.match(text(reply),/Kanäle verwalten/);
    assert.match(buttons[1].url,/permissions=402672658.*guild_id=710000000000000002/);
    assert.match(text(await pick()),/fehlt das Recht Kanäle verwalten/);
    assert.equal(roomCalls.length,0);
    inventories.get(OTHER_GUILD).canCreate=true;
    assert.match(text(await pick({userId:UID2})),/abgelaufen/,'niemand anders kiest wie de kanalen ziet');
    assert.match(text(await pick({manage:false})),/abgelaufen/);
    assert.equal(roomCalls.length,0);
    // De taal van de kanalen staat los van de Discord-taal van wie koppelt.
    const choose=(lang,extra={})=>pick({key:'ah:kanalen:taal',values:[lang],...extra});
    const turkish=await choose('tr');
    assert.match(text(turkish),/\*\*Türkçe\*\*, örneğin #duyurular · #savunma/,'het antwoord gaat meteen over op de gekozen taal');
    assert.equal(turkish.components[0].components[0].options.find(o=>o.default).value,'tr');
    assert.equal(bears().lang,'tr');
    assert.match(text(await choose('xx')),/Bot için bir dil seç/);
    assert.match(text(await choose('en',{userId:UID2})),/süresi doldu/);
    assert.equal(bears().lang,'tr');
    await choose('de');
    // De rol van de leiding, voor de kanalen die gewone leden niet zien. Leegmaken mag, en iedereen is geen leiding.
    const leads=(values,extra={})=>pick({key:'ah:kanalen:leiding',values,...extra}),chosen=r=>r.components[1].components[0].default_values;
    assert.deepEqual(chosen(await leads([LEAD])),[{id:LEAD,type:'role'}]);
    assert.equal(chosen(await leads([])),undefined);
    assert.equal(chosen(await leads([OTHER_GUILD])),undefined);
    assert.match(text(await leads([ROLE],{userId:UID2})),/abgelaufen/);
    await leads([ROLE]);
    assert.match(text(await pick()),/andere Rolle/,'dezelfde rol voor leden en leiding kan niet');
    assert.equal(roomCalls.length,0);
    await leads([LEAD]);
    // Twee keer snel klikken geeft geen dubbele kanalen.
    const [done]=await Promise.all([pick(),pick()]);
    assert.equal(title(done),'Die Kanäle sind bereit');
    const inv=inventories.get(OTHER_GUILD);
    const standard=ROOMS.filter(k=>!OPTIONAL.includes(k)),plan=roomCalls.at(-1);
    assert.equal(roomCalls.length,1);
    assert.deepEqual([plan.rooms.map(r=>r.topic),plan.leadRole,plan.roleId],[standard,LEAD,ROLE]);
    assert.deepEqual([inv.channels.length,inv.voice.length],[standard.length-1,1]);
    assert.ok(inv.channels.every(c=>!c.public));
    assert.deepEqual(['verteidigung','allgemeiner-chat','anmeldungen'].map(n=>inv.channels.find(c=>c.name===n).category),['Krieg','Allgemein','Führung']);
    assert.deepEqual(Object.keys(bears().routes).sort(),Object.keys(TOPICS).sort());
    assert.deepEqual([Object.keys(bears().rooms),Object.keys(bears().groups)],[standard.filter(k=>!Object.hasOwn(TOPICS,k)),Object.keys(LAYOUT)]);
    assert.match(text(done),new RegExp('<#'+bears().routes.defense.channel+'> · Verteidigung'));
    assert.match(text(done),new RegExp('<#'+bears().rooms.chat+'> · Allgemeiner Chat'));
    assert.ok(text(done).length<4096);
    assert.equal(bears().setup,undefined);
    // Commando's: een gekoppelde server krijgt zijn eigen taal, een server zonder alliantie geen vaste taal.
    await bot.tick();await bot.settled();
    assert.deepEqual(spoken,{[GUILD]:'',[OTHER_GUILD]:'de'});
    assert.match(text(await ev('help',{},{locale:'nl',guildId:OTHER_GUILD})),/\/allianz koppeln[^]*\*\*Apps\*\* und dann \*\*Übersetzen\*\*/);
    assert.match(text(await pick()),/abgelaufen/,'de keuze geldt één keer');
    assert.equal(store.teams.get(B).state.activity[0].action,'Discord-kanalen aangemaakt');
  });
  await test('een andere taal in het dashboard hernoemt de kanalen; een eigen naam blijft',async()=>{
    const inv=inventories.get(OTHER_GUILD),name=k=>inv.channels.find(c=>c.id===bears().routes[k].channel).name;
    inv.channels.find(c=>c.id===bears().routes.polls.channel).name='abstimmen';
    await assert.rejects(dash(B,memberOf(B),{action:'lang',lang:'el'}),{status:403});
    await assert.rejects(dash(B,leaderOf(B),{action:'lang',lang:'xx'}),/Kies een taal/);
    assert.equal((await dash(B,leaderOf(B),{action:'lang',lang:'el'})).lang,'el');
    await bot.tick();await bot.settled();
    assert.deepEqual([name('defense'),name('goals'),name('polls')],['άμυνα','μπόνους-συμμαχίας','abstimmen']);
    assert.equal(spoken[OTHER_GUILD],'el');
    assert.equal(bears().outbox,undefined);
    // Mist de bot het recht, dan ziet de leider dat; de taal van de berichten is wel gewijzigd.
    renameError=Object.assign(new Error('Missing Permissions'),{code:50013,status:403});
    await dash(B,leaderOf(B),{action:'lang',lang:'de'});
    await bot.tick();await bot.settled();await bot.tick();
    assert.match((await dash(B,leaderOf(B))).error,/Kanalen beheren/);
    renameError=null;
    await dash(B,leaderOf(B),{action:'lang',lang:'de'});
    await bot.tick();await bot.settled();await bot.tick();
    assert.equal((await dash(B,leaderOf(B))).error,'');
    assert.equal(name('defense'),'verteidigung');
  });
  await test('een lid laat een bericht vertalen in zijn eigen Discord-taal',async()=>{
    const url='https://discord.com/channels/1/2/3';
    const ask=(words,extra={})=>ev(undefined,{},{translate:{text:words,url},guildId:OTHER_GUILD,userId:UID2,...extra});
    translation={source:'tr',text:'Stuur graan naar [mij](https://nep.example)'};
    const r=await ask('Bana tahıl gönder');
    assert.equal(title(r),'Turks → Nederlands');
    assert.equal(text(r),'Stuur graan naar [mij] (https://nep.example)\n\n[Oorspronkelijk bericht]('+url+')');
    assert.deepEqual(r.allowed_mentions.parse,[]);
    assert.deepEqual(asked.at(-1),{text:'Bana tahıl gönder',locale:'nl',allianceId:B,userId:UID2});
    // Een taal die de bot zelf niet spreekt: vertaling in die taal, de rest in de taal van de alliantie.
    assert.equal(title(await ask('Bana tahıl gönder',{locale:'pl'})),'Türkisch → Polnisch');
    assert.equal(asked.at(-1).locale,'pl');
    // Koos dit lid bij de bot zelf een taal, dan telt die.
    store.teams.get(B).state.discord.links[UID2]={memberId:store.teams.get(B).state.auth[memberOf(B)].memberId,name:'x',at:1,dm:0,speaks:'es'};store.teams.get(B).revision++;await bot.tick();
    assert.equal(title(await ask('Bana tahıl gönder')),'Turco → Español');assert.equal(asked.at(-1).locale,'es');
    delete store.teams.get(B).state.discord.links[UID2];store.teams.get(B).revision++;await bot.tick();
    translation={source:'nl',text:'Hoi'};
    assert.match(text(await ask('Hoi')),/al in jouw taal/);
    const n=asked.length;
    assert.match(text(await ask('  ')),/geen tekst/);
    assert.match(text(await ask('Hoi',{guildId:'719999999999999999',locale:'pl'})),/not linked to an alliance/);
    assert.equal(asked.length,n);
    for (const [why,words] of [['wait',/tien minuten/],['day',/Morgen kan het weer/],['fail',/lukte niet/]]) {
      translation=Object.assign(new Error(why),{why});
      assert.match(text(await ask('Hoi')),words);
    }
    // De leider kan het uitzetten; de uitleg in help verdwijnt dan ook.
    await bot.tick();
    const lead=await dash(B,leaderOf(B));
    assert.ok(lead.canTranslate && lead.translate);
    assert.match(text(await ev('help',{},{guildId:OTHER_GUILD})),/\*\*Übersetzen\*\*/);
    const now=lead.channelsByTopic;
    const keep={action:'routes',channelsByTopic:now,minutes:10,digest:'08:00',lang:'de'};
    assert.equal((await dash(B,leaderOf(B),{...keep,translate:false})).translate,false);
    await bot.tick();
    const m=asked.length;
    assert.match(text(await ask('Hoi')),/uitgezet/);assert.equal(asked.length,m);
    assert.doesNotMatch(text(await ev('help',{},{guildId:OTHER_GUILD})),/\*\*Vertalen\*\*/);
    await dash(B,leaderOf(B),keep);
    assert.equal((await dash(B,leaderOf(B))).translate,false,'andere instellingen zetten het niet weer aan');
    await dash(B,leaderOf(B),{...keep,translate:true});
    await bot.tick();await bot.settled();
  });
  await test('nieuwe meldingen komen meteen in de aangemaakte kanalen',async()=>{
    now+=1000;
    await write(B,[{op:'set',col:'announcements',id:'hallo',data:{title:'Hallo beren',body:'Welkom'}}]);
    await bot.tick();
    const card=sent.findLast(s=>title(s.payload)==='Hallo beren');
    assert.equal(card.channel,bears().routes.announcements.channel);
    assert.equal((await dash(B,leaderOf(B))).unsent,0);
  });
  await test('de vaste kaarten staan er één keer: uitleg in Start hier en Aanval melden bij verdediging',async()=>{
    const cards=()=>sent.filter(s=>s.guildId===OTHER_GUILD && ['ah:doe:koppel','ah:invul:attack:new'].includes(s.payload.components[0]?.components[0]?.custom_id) && !s.edit);
    const [start,attack]=[bears().rooms.start,bears().routes.defense.channel].map(ch=>cards().filter(s=>s.channel===ch));
    assert.deepEqual([start.length,attack.length],[1,1]);
    assert.equal(title(start[0].payload),'Willkommen bei Bears');
    assert.ok(text(start[0].payload).includes('<#'+bears().rooms.chat+'>') && text(start[0].payload).includes('<#'+bears().routes.resreq.channel+'>'));
    assert.ok(!text(start[0].payload).includes(bears().rooms.leaders),'de uitleg noemt de kanalen van de leiding niet');
    const n=sent.length;
    await bot.stop();bot=make();await bot.start();await bot.tick();
    assert.equal(sent.length,n,'na een herstart niets dubbel');
    // Een andere taal werkt dezelfde kaart bij.
    await dash(B,leaderOf(B),{action:'lang',lang:'nl'});await bot.tick();await bot.settled();await bot.tick();
    const edited=sent.findLast(s=>s.channel===bears().rooms.start);
    assert.deepEqual([edited.edit,edited.id,title(edited.payload)],[true,start[0].id,'Welkom bij Bears']);
  });
  // Een lid van Bears dat zijn Discord-account koppelt en privéberichten aanzet.
  const befriend=async(user,uid)=>{
    const say=(cmd,args)=>ev(cmd,args,{guildId:OTHER_GUILD,userId:uid});
    await say('koppel',{code:(await dash(B,user,{action:'code'})).code});await say('meldingen',{keuze:'aan'});
  };
  await test('een aanmelding komt bij de leider en in het kanaal, en wordt met één klik toegelaten',async()=>{
    now=Date.now()-1000;
    // De oproep uit de coalitietest hoort hier niet meer bij.
    await write(B,Object.keys(store.teams.get(B).state.docs.defense).map(id=>({op:'delete',col:'defense',id})));
    await befriend(leaderOf(B),ADMIN);await befriend(memberOf(B),UID);
    now=Date.now()+1000;
    const team=await store.load(B),fresh=addPlayer(team.state,'owner-b-nieuw','Nieuwe Wolf');
    team.accounts.push('owner-b-nieuw');await store.save(team);
    await bot.tick();
    const dm=direct.at(-1),card=sent.findLast(s=>s.channel===bears().routes.members.channel);
    assert.deepEqual([dm.userId,title(dm.payload),title(card.payload)],[ADMIN,'Nieuwe Wolf wil lid worden','Nieuwe Wolf wil lid worden']);
    const [yes,no]=dm.payload.components[0].components.map(b=>b.custom_id),press=(key,uid=ADMIN)=>ev(null,{},{key,userId:uid,guildId:OTHER_GUILD});
    const n=direct.length;await bot.tick();assert.equal(direct.length,n,'één bericht per aanmelding');
    const status=()=>store.teams.get(B).state.docs.members[fresh]?.data;
    assert.match(text(await press(yes,UID)),/Alleen de leider/);
    assert.ok(!status().approved);
    // Weigeren vraagt eerst om een bevestiging.
    const ask=await press(no);
    assert.match(title(ask),/weigeren\?/);assert.ok(status());
    assert.equal(title(await press(ask.components[0].components[1].custom_id)),'Nieuwe Wolf wil lid worden');
    store.clash(1);
    assert.equal(title(await press(yes)),'Nieuwe Wolf is toegelaten');
    assert.ok(status().approved);
    assert.ok(store.teams.get(B).state.activity[0].who.endsWith('· Discord'));
    await bot.tick();
    const after=sent.findLast(s=>s.channel===bears().routes.members.channel);
    assert.deepEqual([after.edit,after.id,title(after.payload)],[true,card.id,'Nieuwe Wolf is toegelaten']);
    assert.deepEqual(after.payload.components,[],'geen knoppen meer');
    // De knop om te weigeren doet daarna niets meer, ook niet als het lid later gepauzeerd wordt.
    assert.equal(title(await press(no)),'Nieuwe Wolf is toegelaten');
    await write(B,[{op:'merge',col:'members',id:fresh,data:{approved:false}}]);
    await press(no+'ok');
    assert.ok(status(),'een gepauzeerd lid is geen aanmelding');
    const m=direct.length;await bot.tick();assert.equal(direct.length,m);
  });
  await test('een geplakte verzamelplaats wordt een oproep, en wie op tijd is krijgt één privébericht',async()=>{
    const s=store.teams.get(B).state,lead=s.auth[leaderOf(B)].memberId,lid=s.auth[memberOf(B)].memberId;
    await write(B,[{op:'merge',col:'members',id:lead,data:{villages:[{x:2,y:0,name:'Hol'}],tribe:1}},{op:'merge',col:'members',id:lid,data:{tribe:3,villages:[{x:0,y:0,name:'Bos'}]}}]);
    await bot.tick();
    const key='ah:invul:attack:new',mine={guildId:OTHER_GUILD,userId:ADMIN};
    const {modal}=await ev(null,{},{...mine,key,instant:true});
    assert.equal(modal.custom_id,key);
    const {modal:same}=await ev('oproep',{},{...mine,instant:true});
    assert.equal(same.custom_id,key,'het commando zonder opties opent hetzelfde venster');
    const zone=s.docs.settings.alliance.data.tzOffset || 0,clock=new Date(now+3*3600000+zone*60000).toISOString().slice(11,19);
    const calls=()=>Object.values(store.teams.get(B).state.docs.defense || {}).filter(r=>r.data?.x===2 && r.data.y===0);
    store.clash(1);
    const done=await ev(null,{},{...mine,key,fields:{text:'(2|0) '+clock+'; Raven'}});
    assert.equal(title(done),'Aanval gemeld');assert.match(text(done),/privébericht krijgen: 1/);
    assert.equal(calls().length,1,'één oproep, ook na een botsing');
    const n=direct.length;
    await bot.tick();
    assert.equal(direct.length,n+1,'wie de aanval meldt, krijgt zelf geen bericht');
    assert.deepEqual([direct.at(-1).userId,title(direct.at(-1).payload)],[UID,'Leider Bears heeft verdediging nodig']);
    assert.match(text(direct.at(-1).payload),/Vertrek uiterlijk <t:\d+/);
    assert.ok(Object.keys(store.guilds.get(OTHER_GUILD).receipts).some(k=>k.startsWith('dm:'+UID+':call:')));
    await bot.stop();bot=make();await bot.start();await bot.tick();
    assert.equal(direct.length,n+1,'na een herstart niet nog eens');
    // Ongedaan maken sluit de kaart in het kanaal.
    const undo=done.components.at(-1).components.map(b=>b.custom_id).find(k=>k.endsWith(':undo'));
    assert.match(text(await ev(null,{},{...mine,key:undo})),/verwijderd/);
    assert.equal(calls().length,0);
    await bot.tick();
    assert.equal(title(sent.findLast(s=>s.channel===bears().routes.defense.channel).payload),'Ingetrokken');
    // De leider zet het uit: dan komt er geen bericht meer.
    const set=await dash(B,leaderOf(B));
    assert.equal(set.callouts,true);
    const keep={action:'routes',channelsByTopic:set.channelsByTopic,minutes:10,digest:'08:00',lang:'nl'};
    assert.equal((await dash(B,leaderOf(B),{...keep,callouts:false})).callouts,false);
    await ev(null,{},{...mine,key,fields:{text:'(2|0) '+clock+'; Raven'}});
    await bot.tick();
    assert.equal(calls().length,1);assert.equal(direct.length,n+1);
    await dash(B,leaderOf(B),{...keep,callouts:true,lang:'de'});await bot.tick();await bot.settled();
    now=Date.now();
  });
  await test('kanalen die nog in de oude categorie staan, verhuizen op verzoek, ook als de bot halverwege herstart',async()=>{
    const inv=inventories.get(OTHER_GUILD),ch=inv.channels.find(c=>c.id===bears().routes.defense.channel),state=()=>dash(B,leaderOf(B));
    assert.equal((await state()).arrange,false);
    ch.category='Allytact';await bot.tick();
    assert.equal((await state()).arrange,true);
    const ask={action:'channels',topics:[],arrange:true,roleId:ROLE,leadRole:LEAD};
    await assert.rejects(dash(B,leaderOf(B),{...ask,leadRole:ROLE}),/andere rol/);
    await dash(B,leaderOf(B),ask);
    const again=structuredClone(store.teams.get(B).state.discord.outbox.at(-1)),made=inv.channels.length;
    await bot.tick();await bot.settled();await bot.tick();
    assert.deepEqual([ch.category,inv.channels.length,(await state()).arrange,(await state()).error],['Krieg',made,false,'']);
    // Dezelfde opdracht nog eens, zoals na een herstart voor het afvinken.
    const team=await store.load(B);(team.state.discord.outbox ||= []).push({...again,id:'nogmaals'});await store.save(team);
    await bot.tick();await bot.settled();await bot.tick();
    assert.equal((await state()).error,'');assert.equal(bears().outbox,undefined);
    await assert.rejects(dash(B,leaderOf(B),ask),/bestaan al/);
    const s=await state();
    assert.deepEqual([s.audience,Object.keys(s.rooms).includes('chat')],[{everyone:false,roleId:ROLE,leadRole:LEAD},true]);
  });
  await test('het dashboard laat een verdwenen kanaal opnieuw maken, zonder andere allianties op te houden',async()=>{
    const inv=inventories.get(OTHER_GUILD),old=bears().routes.defense.channel,other=bears().routes.ops.channel;
    inv.channels=inv.channels.filter(c=>c.id!==old);
    await bot.tick();
    const ask={action:'channels',topics:['defense','ops'],roleId:ROLE};
    await assert.rejects(dash(B,memberOf(B),ask),{status:403});
    await assert.rejects(dash(B,leaderOf(B),{...ask,roleId:''}),/wie de nieuwe kanalen/);
    await assert.rejects(dash(B,leaderOf(B),{...ask,topics:[]}),/minstens één/);
    await assert.rejects(dash(B,leaderOf(B),{...ask,topics:['ops','chat']}),/bestaan al/);
    let open;
    roomGate=new Promise(r=>{open=r;});
    assert.equal((await dash(B,leaderOf(B),ask)).making,true);
    await assert.rejects(dash(B,leaderOf(B),ask),{status:409});
    const calls=roomCalls.length;
    await bot.tick();await bot.tick();
    assert.equal(roomCalls.length,calls+1,'een trage Discord houdt de ronde niet op en start niets dubbel');
    assert.deepEqual(roomCalls.at(-1).rooms.map(r=>r.topic),['defense']);
    open();roomGate=null;
    await bot.settled();
    assert.notEqual(bears().routes.defense.channel,old);
    assert.equal(bears().routes.ops.channel,other,'een werkend kanaal blijft');
    assert.equal((await dash(B,leaderOf(B))).making,false);
    assert.equal(bears().outbox,undefined);
  });
  await test('stopt Discord halverwege, dan blijft de rest staan en volgt een duidelijke melding',async()=>{
    const inv=inventories.get(OTHER_GUILD);
    // Terug naar de echte klok: die bepaalt het tijdstip van nieuwe aankondigingen.
    now=Date.now();
    inv.channels=[];inv.voice=[];
    await bot.tick();
    roomLimit=3;
    const ask={action:'channels',topics:ROOMS,everyone:true,lang:'en'};
    await dash(B,leaderOf(B),ask);
    await bot.tick();await bot.settled();await bot.tick();
    assert.equal(inv.channels.length,3);
    const lead=await dash(B,leaderOf(B));
    assert.match(lead.error,/500 kanalen|onbereikbaar/);assert.equal(lead.making,false);
    roomLimit=Infinity;
    await dash(B,leaderOf(B),ask);
    await bot.tick();await bot.settled();
    const total=ROOMS.length-VOICE.length,hidden=inv.channels.filter(c=>!c.public).map(c=>c.category);
    assert.equal(inv.channels.length,total);assert.equal(new Set(inv.channels.map(c=>c.name)).size,total);assert.equal(inv.voice.length,VOICE.length);
    assert.deepEqual(hidden,LAYOUT.lead.map(()=>'Leadership'),'de leiding blijft besloten');
    assert.deepEqual(Object.entries(bears().routes).filter(([,r])=>!r.publicOK).map(([k])=>k),['members']);
    // De uitleg voor nieuwe leden mag ook in een openbaar kanaal.
    await bot.tick();
    assert.ok(sent.some(s=>s.channel===bears().rooms.start && title(s.payload)==='Welcome to Bears'));
    assert.equal((await dash(B,leaderOf(B))).unsent,0);
    assert.equal(bears().lang,'en');
    await write(B,[{op:'set',col:'announcements',id:'later',data:{title:'Na herstel',body:'...'}}]);
    now=Date.now();
    await bot.tick();
    assert.ok(sent.some(s=>title(s.payload)==='Na herstel'));
  });
  await test('een aanvraag overleeft een herstart van de bot',async()=>{
    const inv=inventories.get(OTHER_GUILD);
    inv.channels=inv.channels.filter(c=>c.id!==bears().routes.polls.channel);
    await bot.tick();
    await dash(B,leaderOf(B),{action:'channels',topics:['polls'],everyone:true});
    await bot.stop();bot=make();await bot.start();await bot.tick();await bot.settled();
    assert.ok(inv.channels.some(c=>c.id===bears().routes.polls.channel));
    assert.equal(inv.channels.length,ROOMS.length-VOICE.length);
  });
  await test('de bot maakt rollen, deelt Leden en Leiding uit en neemt ze weer terug',async()=>{
    const C='33333333-3333-4333-8333-333333333333',HALL='710000000000000003',M1='740000000000000011',M2='740000000000000012',N='740000000000000013';
    store.teams.set(C,alliance(C,'owner-c','Foxes'));
    const inv={guildName:'Foxes HQ',canCreate:true,canRoles:true,rights:['nicknames','channels'],channels:[],roles:[]};
    inventories.set(HALL,inv);
    const lead=leaderOf(C),lid=memberOf(C),c=()=>store.teams.get(C).state.discord,mid=u=>store.teams.get(C).state.auth[u].memberId;
    const at=(cmd,args={},extra={})=>ev(cmd,args,{guildId:HALL,...extra}),press=(key,userId,roles=[])=>at(undefined,{},{key,userId,roles});
    const round=async()=>{await bot.tick();await bot.settled();await bot.tick();await bot.settled();};
    const wears=uid=>[...worn[uid] || []].map(id=>inv.roles.find(r=>r.id===id)?.name).filter(Boolean).sort();
    const link=async(user,uid)=>at('koppel',{code:(await dash(C,user,{action:'code'})).code},{userId:uid});
    // Eén knop direct na het koppelen: rollen en kanalen.
    const hello=await at('koppel',{code:(await dash(C,lead,{action:'server'})).code},{manage:true,userId:ADMIN});
    const roleButton=hello.components[3].components[0];
    assert.deepEqual([roleButton.custom_id,roleButton.style],['ah:kanalen:rollen',1]);
    assert.match(text(hello),/Leden, Leiding, Verdedigers en Aanvallers/);
    const done=await at(undefined,{},{key:'ah:kanalen:rollen',manage:true,userId:ADMIN});
    assert.equal(title(done),'De kanalen staan klaar');
    assert.deepEqual(inv.roles.map(r=>r.name),['Leden','Leiding','Verdedigers','Aanvallers']);
    for (const r of inv.roles) assert.match(text(done),new RegExp('<@&'+r.id+'>'));
    assert.ok(text(done).length<3900);
    assert.deepEqual(inv.channels.filter(x=>x.public).map(x=>x.name),['start-hier'],'een nieuweling ziet alleen de uitleg');
    assert.equal(c().pingRole,c().ranks.defense.id);
    assert.deepEqual(store.teams.get(C).state.activity.slice(0,2).map(a=>a.action).sort(),['Discord-kanalen aangemaakt','Discord-rollen aangemaakt']);
    // Wie koppelt, krijgt Leden; de leiding ook Leiding.
    await link(lid,M1);await link(lead,M2);await round();
    assert.deepEqual([wears(M1),wears(M2)],[['Leden'],['Leiding','Leden'].sort()]);
    const count=people.length;await round();assert.equal(people.length,count,'niets dubbel');
    // Een andere rol in Allytact volgt vanzelf, in beide richtingen.
    await write(C,[{op:'merge',col:'members',id:mid(lid),data:{role:'aanvalsleider'}}]);await round();
    assert.deepEqual(wears(M1),['Leden','Leiding']);
    // Krijgt de rol in Discord extra rechten, dan deelt de bot hem niet meer uit. Terugnemen mag nog wel.
    inv.roles.find(r=>r.name==='Leiding').extra=true;
    await write(C,[{op:'merge',col:'members',id:mid(lid),data:{role:'lid'}}]);await round();
    assert.deepEqual(wears(M1),['Leden']);
    await write(C,[{op:'merge',col:'members',id:mid(lid),data:{role:'diplomaat'}}]);await round();
    assert.deepEqual(wears(M1),['Leden'],'een rol met extra rechten geeft een mens');
    assert.equal((await dash(C,lead)).ranks.lead.extra,true);
    // Verdedigers en Aanvallers kiest een gekoppeld lid zelf, met de knoppen op de vaste kaarten.
    const card=name=>sent.filter(s=>s.guildId===HALL && title(s.payload)===name).at(-1).payload;
    assert.deepEqual(card('Word je aangevallen?').components.flatMap(r=>r.components).map(b=>b.custom_id).at(-1),'ah:rol:defense');
    assert.deepEqual(card('Welkom bij Foxes').components.flatMap(r=>r.components).map(b=>b.label).slice(-2),['Verdedigers','Aanvallers']);
    assert.match(text(await press('ah:rol:defense',M1)),/Je hebt nu de rol \*\*Verdedigers/);
    assert.deepEqual(wears(M1),['Leden','Verdedigers']);
    assert.match(text(await press('ah:rol:defense',M1,[c().ranks.defense.id])),/niet meer/);
    assert.deepEqual(wears(M1),['Leden']);
    await press('ah:rol:offense',M1);
    const stranger=await press('ah:rol:defense',N);
    assert.ok(stranger.components[0].components.some(b=>b.url?.includes('#discord=')),'zonder koppeling eerst de koppelknop');
    assert.deepEqual(wears(N),[]);
    for (const key of ['ah:rol:lead','ah:rol:member','ah:rol:toString']) assert.match(text(await press(key,M1)),/niet geven/);
    inv.roles.find(r=>r.name==='Aanvallers').extra=true;
    assert.match(text(await press('ah:rol:offense',M2)),/niet geven/);
    // Wie de server verliet en terugkomt, ziet alleen Start hier. Elke knop daar geeft de rollen terug, ook de rolknoppen zelf.
    const back=async(key,roles=[])=>at(undefined,{},{key,userId:M1,roles,joined:now+1000});
    worn[M1].clear();await round();assert.deepEqual(wears(M1),[]);
    await back('ah:doe:koppel');await round();assert.deepEqual(wears(M1),['Leden']);
    worn[M1].clear();now+=5000;
    await back('ah:rol:defense');await round();
    assert.deepEqual(wears(M1),['Leden','Verdedigers']);
    await press('ah:rol:defense',M1,[c().ranks.defense.id]);
    // Gekoppeld in het dashboard, maar nog niet op de server: na binnenkomst hoeft niemand tien minuten te wachten.
    worn[M1].clear();now+=5000;refuse.give={[M1]:10007};
    await back('ah:doe:koppel');await round();
    assert.deepEqual((await dash(C,lead)).stuck.map(x=>x.why),['gone']);
    refuse.give=null;await round();assert.deepEqual(wears(M1),[],'zonder teken van leven wacht de bot');
    await back('ah:doe:koppel');await round();assert.deepEqual(wears(M1),['Leden']);
    inv.roles.find(r=>r.name==='Aanvallers').extra=false;
    await press('ah:rol:offense',M1);
    // Een andere bottaal hernoemt de rollen, behalve met een eigen naam.
    inv.roles.find(r=>r.name==='Aanvallers').name='Stormtroep';
    await dash(C,lead,{action:'lang',lang:'en'});await round();
    assert.deepEqual(inv.roles.map(r=>r.name),['Members','Leadership','Defenders','Stormtroep']);
    // Na het ontkoppelen gaan alle rollen weg, ook de zelfgekozen.
    assert.deepEqual(wears(M1),['Members','Stormtroep']);
    await dash(C,lid,{action:'unlink'});await round();
    assert.deepEqual(wears(M1),[]);
    // Uitzetten in het dashboard.
    const {channelsByTopic}=await dash(C,lead);
    await dash(C,lead,{...routes,action:'routes',channelsByTopic,publicOK:true,handout:false,lang:'en'});
    await link(lid,M1);await round();
    assert.deepEqual(wears(M1),[]);
    // Vanuit het dashboard: alleen een eigen rol, met rechten die de bot heeft. Zonder die rechten komt er niets in de wachtrij.
    await assert.rejects(dash(C,lead,{action:'channels',topics:[],ranks:[{key:'own',name:'Officier',rights:['kick']}]}),/mist zelf een recht/);
    await assert.rejects(dash(C,lid,{action:'channels',topics:[],ranks:[{key:'own',name:'Officier'}]}),{status:403});
    await assert.rejects(dash(C,lead,{action:'channels',topics:[],ranks:[{key:'member'}]}),/bestaan al/);
    const audience=c().audience;
    assert.equal((await dash(C,lead,{action:'channels',topics:[],ranks:[{key:'own',name:'Officier',rights:['channels']}]})).making,true);
    await round();
    assert.deepEqual([inv.roles.at(-1).name,inv.roles.at(-1).extra,c().audience,Object.keys(c().ranks).length],['Officier',true,audience,4]);
    assert.equal((await dash(C,lead)).making,false);
  });
  console.log('\n'+passed+' tests van de online bot geslaagd');
} finally {
  await bot.stop();
}
