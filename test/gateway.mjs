// Oefen de echte discord.js-adapter, zonder in te loggen of berichten te sturen.
import assert from 'node:assert/strict';
import { Client,Events,PermissionFlagsBits as P,GatewayIntentBits,ChannelType,MessageFlags,Routes } from 'discord.js';
import { connect,connectAll,roomReason } from '../discord/gateway.mjs';
import { commandsFor } from '../discord/commands.mjs';
import { message } from '../discord/cards.mjs';
import { planRooms,renamePlan } from '../discord/settings.mjs';
import { BOT_LANGS } from '../discord/text.mjs';
import { tribeRole } from '../discord/people.mjs';
import { TOPICS,BOT_PERMISSIONS,CLOUD_PERMISSIONS } from '../public/discord-options.js';

const gid='111111111111111111',appId='222222222222222222',roomId='333333333333333333',roleId='444444444444444444',userId='555555555555555555';
const log=[],events=[],calls=[];
let instant=null;
let bot,readable=false,memberRoles=[roleId],deferrals=0;
const room={id:roomId,type:ChannelType.GuildText,name:'leden',guild:{id:gid},permissionsFor:member=>({has:flags=>member==='everyone'?readable:Array.isArray(flags) && [P.ViewChannel,P.SendMessages,P.EmbedLinks].every(f=>flags.includes(f))})};
const guild={id:gid,name:'Proef',available:true,members:{me:{id:appId}},
  roles:{everyone:'everyone',cache:new Map([[gid,{id:gid}],[roleId,{id:roleId,name:'Team',mentionable:true}]])},
  channels:{cache:new Map([[roomId,room]])}};
const createClient=options=>{
  bot=new Client(options);
  assert.equal(bot.options.intents.bitfield,GatewayIntentBits.Guilds);
  bot.isReady=()=>true;
  bot.login=async()=>{
    bot.user={id:appId,username:'Proefbot'};
    bot.emit(Events.ClientReady,bot);
  };
  bot.rest.post=async(path,opts)=>{calls.push({path,opts,method:'POST'});return {id:roomId};};
  bot.rest.patch=async(path,opts)=>{calls.push({path,opts,method:'PATCH'});return {id:roomId};};
  bot.rest.get=async(path)=>{calls.push({path,method:'GET'});return {roles:memberRoles};};
  return bot;
};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const bridge=await connect({token:'test-zonder-netwerk',guildId:gid,lang:'de',createClient,onStatus:s=>log.push(s),onInteraction:e=>{
  events.push(e);
  if (e.instant) return instant;
  return e.autocomplete?[{name:'Keuze',value:'abc'}]:message('Hoi','Antwoord');
}});
try {
  assert.equal(log.at(-1).state,'uitnodigen');
  bot.guilds.cache.set(gid,guild);
  bot.emit(Events.GuildCreate,guild);await tick();
  assert.equal(log.at(-1).state,'online');
  assert.equal(calls.length,1);
  assert.equal(calls[0].path,Routes.applicationGuildCommands(appId,gid));
  assert.equal(calls[0].opts.body.options.length,25);
  assert.equal(calls[0].opts.body.name_localizations.nl,'allianz','iedereen ziet de taal van de server');
  await bridge.names('de');
  assert.equal(calls.length,1,'dezelfde taal: niets te doen');
  await Promise.all([bridge.names('tr'),bridge.names('el')]);
  assert.deepEqual(calls.slice(1).map(c=>[c.method,c.opts.body.name,c.opts.body.name_localizations.nl]),[['POST','alliantie','birlik'],['POST','alliantie','συμμαχία']],'de laatste keuze wint');
  assert.equal(log.at(-1).state,'online');
  calls.length=1;
  assert.equal(bridge.inventory().channels[0].public,false);readable=true;
  assert.equal(bridge.inventory().channels[0].public,true);
  assert.equal(bridge.inventory().roles.length,1);
  console.log('  ok  Discord Gateway, installatie, commando en kanaalrechten');
  const i={id:'666666666666666666',user:{bot:false,id:userId,username:'Gebruiker'},guildId:gid,applicationId:appId,
    member:{roles:{cache:new Map([[roleId,{}]])}},token:'dummy',
    commandName:'alliantie',isButton:()=>false,isAutocomplete:()=>false,isChatInputCommand:()=>true,
    options:{data:[{name:'status',options:[{name:'keuze',value:'actief'}]}]},
    deferReply:async({flags})=>{assert.equal(flags,MessageFlags.Ephemeral);deferrals++;},
    respond:async data=>{assert.equal(data[0].value,'abc');}
  };
  const emit=async overrides=>{bot.emit(Events.InteractionCreate,{...i,...overrides});await tick();};
  await emit({guildId:roomId});await emit({user:{bot:true}});await emit({commandName:'anders'});
  assert.equal(events.length,0);
  await emit({});
  assert.equal(events.at(-1).cmd,'status');
  assert.deepEqual(events.at(-1).args,{keuze:'actief'});
  assert.deepEqual(events.at(-1).roles,[roleId]);
  assert.equal(calls.at(-1).path,Routes.webhookMessage(appId,'dummy','@original'));
  assert.ok(!calls.at(-1).opts.auth);
  await emit({isButton:()=>true,isChatInputCommand:()=>false,options:undefined,customId:'ah:events:dag:1:yes'});
  assert.equal(events.at(-1).key,'ah:events:dag:1:yes');
  await emit({isAutocomplete:()=>true,options:{data:[{name:'hulp',options:[{name:'code',value:'ab',focused:true}]}]}});
  assert.equal(events.at(-1).autocomplete.input,'ab');
  assert.equal(deferrals,2);
  // Een invulknop: het venster is het eerste antwoord. Komt er geen venster, dan volgt een gewoon privéantwoord.
  const shown=[],press={isButton:()=>true,isChatInputCommand:()=>false,options:undefined,customId:'ah:invul:sent:abc',showModal:async m=>{shown.push(m.toJSON());}};
  instant={modal:{custom_id:'ah:invul:sent:abc',title:'Naar West',components:[]}};
  await emit(press);
  assert.equal(shown[0].title,'Naar West');
  assert.equal(events.at(-1).instant,true);
  assert.equal(deferrals,2,'na uitstel kan er geen venster meer komen');
  instant=null;await emit(press);
  assert.deepEqual([shown.length,deferrals,events.at(-1).instant],[1,3,undefined]);
  instant=message('Hoi','Al gesloten');const asked=events.length;
  await emit(press);
  assert.equal(events.length,asked+1,'een bericht als eerste antwoord hoeft niet opnieuw gevraagd');
  assert.match(calls.at(-1).opts.body.embeds[0].description,/Al gesloten/);
  await emit({isButton:()=>false,isModalSubmit:()=>true,isChatInputCommand:()=>false,options:undefined,customId:'ah:invul:sent:abc',
    fields:{fields:new Map([['from',{type:3,values:['1|1']}],['n',{type:4,value:'200'}],['tribe',{type:3,values:[]}]])}});
  assert.deepEqual(events.at(-1).fields,{from:'1|1',n:'200',tribe:undefined});
  assert.equal(events.at(-1).key,'ah:invul:sent:abc');
  assert.equal(deferrals,5);
  console.log('  ok  Privé-antwoorden, knoppen, aanvullen en afscherming van andere servers');
  const body=message('Hoi','Proef');
  await bridge.send(roomId,body,{nonce:['events','kaart']});
  assert.ok(calls.at(-1).opts.body.enforce_nonce);
  assert.equal(calls.at(-1).opts.body.nonce.length,24);
  await bridge.send(roomId,body,{id:'bericht'});
  assert.equal(calls.at(-1).path,Routes.channelMessage(roomId,'bericht'));
  assert.equal(calls.at(-1).method,'PATCH');
  await assert.rejects(bridge.send(userId,body),{code:10003});
  await bridge.dm(userId,body,{roleId,active:()=>true,nonce:'dm'});
  assert.equal(calls.at(-3).path,Routes.guildMember(gid,userId));
  assert.equal(calls.at(-2).path,Routes.userChannels());
  await assert.rejects(bridge.dm(userId,body,{roleId,active:()=>false}),{code:10007});
  memberRoles=[];
  await assert.rejects(bridge.dm(userId,body,{roleId,active:()=>true}),{code:10007});
  assert.equal(calls.at(-1).method,'GET');
  console.log('  ok  Ontdubbeling, bericht bijwerken en rolcontrole vóór een privébericht');
} finally { await bridge.close(); }

// Online versie: één bot, elke server zijn eigen commando's.
{
  const other='888888888888888888',calls2=[],events2=[];
  let bot2,refuse=null,time=1000000;
  const states=[];
  const all=await connectAll({token:'test-zonder-netwerk',translate:true,now:()=>time,onStatus:s=>states.push(s),createClient:options=>{
    bot2=new Client(options);
    bot2.isReady=()=>true;
    bot2.login=async()=>{bot2.user={id:appId,username:'Allytact'};bot2.emit(Events.ClientReady,bot2);};
    bot2.rest.put=async(path,opts)=>{if (refuse?.[path]) throw refuse[path];calls2.push({path,opts,method:'PUT'});return [];};
    bot2.rest.post=async(path,opts)=>{calls2.push({path,opts,method:'POST'});return {id:roomId};};
    bot2.rest.patch=async(path,opts)=>{calls2.push({path,opts,method:'PATCH'});return {};};
    return bot2;
  },onInteraction:e=>{events2.push(e);return message('Hoi','Antwoord');}});
  try {
    await tick();
    assert.equal(calls2.length,0,'geen commando wereldwijd');
    assert.equal(states[0].state,'online');
    assert.ok(all.ready());
    assert.equal(all.inventory(gid),null,'nog niet op die server');
    bot2.guilds.cache.set(gid,guild);
    assert.equal(all.inventory(gid).channels[0].id,roomId);
    // Eerst elke server zijn eigen commando's, pas daarna verdwijnt het oude wereldwijde commando.
    const here=Routes.applicationGuildCommands(appId,gid),there=Routes.applicationGuildCommands(appId,other),world=Routes.applicationCommands(appId);
    bot2.guilds.cache.set(other,{id:other,name:'Nieuw',available:true});
    const langs={[gid]:null,[other]:''},puts=()=>calls2.splice(0).map(c=>[c.path,c.opts.body[0]?.name_localizations.nl,c.opts.body[0]?.name_localizations.de,c.opts.body[1]?.name_localizations.nl]);
    const speak=()=>all.names(id=>langs[id]);
    await speak();
    assert.deepEqual(puts(),[[there,'alliantie','allianz','Vertalen']],'niet gekoppeld: ieder zijn eigen taal. Nog onbekend: niets doen en het wereldwijde commando laten staan');
    langs[gid]='tr';refuse={[here]:Object.assign(new Error('storing'),{status:500})};
    await speak();await speak();
    assert.deepEqual(puts(),[],'na een storing pas later opnieuw');
    assert.equal(states.filter(s=>s.state==='fout').length,1);
    time+=61000;refuse=null;
    await Promise.all([speak(),speak()]);
    assert.deepEqual(puts(),[[here,'birlik','birlik','Çevir'],[world,undefined,undefined,undefined]]);
    await speak();
    assert.deepEqual(puts(),[],'niets gewijzigd, dus geen verzoek');
    langs[gid]='it';await speak();
    assert.deepEqual(puts(),[[here,'alleanza','alleanza','Traduci']]);
    // Zonder toestemming voor commando's op één server gaan de andere gewoon door.
    langs[gid]='el';langs[other]='es';refuse={[here]:Object.assign(new Error('Missing Access'),{status:403,code:50001})};
    await speak();time+=61000;await speak();
    assert.deepEqual(puts(),[[there,'alianza','alianza','Traducir']]);
    refuse=null;time+=600000;await speak();
    assert.equal(puts()[0][0],here);
    // Na opnieuw uitnodigen zet de bot alles er weer op.
    bot2.emit(Events.GuildCreate,guild);await speak();
    assert.deepEqual(puts().map(p=>p[0]),[here]);
    assert.ok(commandsFor('',true).every(c=>c.contexts===undefined),'deze velden mogen alleen bij wereldwijde commando’s');
    bot2.guilds.cache.delete(other);
    const base={id:'666666666666666667',user:{bot:false,id:userId,username:'Gebruiker'},applicationId:appId,token:'dummy',
      member:{roles:{cache:new Map()}},commandName:'alliantie',isButton:()=>false,isAutocomplete:()=>false,isChatInputCommand:()=>true,
      options:{data:[{name:'koppel',options:[{name:'code',value:'abc'}]}]},deferReply:async()=>{}};
    bot2.emit(Events.InteractionCreate,{...base,guildId:other,memberPermissions:{has:f=>f===P.ManageGuild}});await tick();
    bot2.emit(Events.InteractionCreate,{...base,guildId:gid,memberPermissions:{has:()=>false}});await tick();
    bot2.emit(Events.InteractionCreate,{...base,guildId:null});await tick();
    assert.deepEqual(events2.map(e=>[e.guildId,e.manage]),[[other,true],[gid,false]]);
    // Apps → Vertalen: alleen de eigen woorden van een lid, bij een bot ook de kaart, en doorgestuurde berichten.
    const menu={...base,guildId:gid,channelId:roomId,commandName:'Translate',isChatInputCommand:()=>false,isMessageContextMenuCommand:()=>true,
      memberPermissions:{has:()=>false},options:{data:[{name:'message',value:'999'}]}};
    const card=[{title:'Titel',description:'Tekst',fields:[{name:'Veld',value:'Waarde'}]}];
    const chosen=async targetMessage=>{bot2.emit(Events.InteractionCreate,{...menu,targetMessage:{id:'999',...targetMessage}});await tick();return events2.at(-1);};
    const own=await chosen({content:'Merhaba',author:{bot:false},embeds:card});
    assert.deepEqual([own.cmd,own.translate],[undefined,{text:'Merhaba',url:'https://discord.com/channels/'+gid+'/'+roomId+'/999'}]);
    assert.equal((await chosen({content:'',author:{bot:true},embeds:card})).translate.text,'Titel\nTekst\nVeld\nWaarde');
    assert.equal((await chosen({content:'',author:{bot:false},embeds:[],messageSnapshots:new Map([['1',{content:'Doorgestuurd'}]])})).translate.text,'Doorgestuurd');
    const seen=events2.length;
    bot2.emit(Events.InteractionCreate,{...menu,commandName:'Anders',targetMessage:{id:'999',content:'x'}});await tick();
    assert.equal(events2.length,seen);
    // Een keuzelijst werkt zijn eigen bericht bij in plaats van een nieuw antwoord te sturen.
    let updated=0;
    bot2.emit(Events.InteractionCreate,{...base,guildId:gid,commandName:undefined,isChatInputCommand:()=>false,isStringSelectMenu:()=>true,customId:'ah:kanalen:taal',values:['tr'],options:undefined,
      memberPermissions:{has:()=>true},deferUpdate:async()=>{updated++;},deferReply:async()=>assert.fail('geen nieuw bericht')});await tick();
    assert.deepEqual([updated,events2.at(-1).key,events2.at(-1).values],[1,'ah:kanalen:taal',['tr']]);
    await all.send(gid,roomId,message('Hoi','Proef'),{nonce:['a']});
    assert.equal(calls2.at(-1).path,Routes.channelMessages(roomId));
    await assert.rejects(all.send(other,roomId,message('Hoi','Proef')),{code:10003},'geen kanaal van een andere server');
    console.log('  ok  Online bot: commando’s per server in de juiste taal, het recht Server beheren, vertalen en een keuzelijst');
  } finally { await all.close(); }
}

// Kanalen aanmaken met een echt serverobject van discord.js; alleen het netwerk is nagebootst.
{
  const botRole='777777777777777771',member='777777777777777772',admin='777777777777777773',boss='777777777777777774';
  const base=P.ViewChannel|P.SendMessages|P.UseApplicationCommands|P.ReadMessageHistory;
  const posts=[],patches=[],events3=[];
  let bot3,ids=800000000000000000n,failAt=Infinity;
  const all=await connectAll({token:'test-zonder-netwerk',createClient:options=>{
    bot3=new Client(options);
    bot3.isReady=()=>true;
    bot3.login=async()=>{bot3.user={id:appId,username:'Allytact'};bot3.emit(Events.ClientReady,bot3);};
    bot3.rest.put=async()=>[];
    bot3.rest.patch=async(path,{body})=>{
      const id=path.split('/').pop(),old=bot3.channels.cache.get(id);
      if (!old) return {};
      patches.push({id,...body});
      return {id,type:old.type,guild_id:gid,name:body.name ?? old.name,topic:body.topic===undefined?old.topic:body.topic,parent_id:old.parentId,position:1,
        permission_overwrites:[...old.permissionOverwrites.cache.values()].map(o=>({id:o.id,type:o.type,allow:String(o.allow.bitfield),deny:String(o.deny.bitfield)}))};
    };
    bot3.rest.post=async(path,{body})=>{
      if (path!==Routes.guildChannels(gid)) return {id:roomId};
      if (posts.length>=failAt) throw Object.assign(new Error('Maximum number of guild channels reached (500)'),{code:30013,status:400});
      posts.push(body);
      return {...body,id:String(++ids),guild_id:gid,position:posts.length};
    };
    return bot3;
  },onInteraction:e=>{events3.push(e);return message('Hoi','Antwoord');}});
  const role=(id,name,permissions,managed=false)=>({id,name,permissions:String(permissions),managed,mentionable:true,position:1,color:0,hoist:false});
  const person=(id,...roles)=>({user:{id,username:'u'+id.slice(-1),discriminator:'0',avatar:null},roles,joined_at:new Date().toISOString(),deaf:false,mute:false,flags:0});
  const join=permissions=>{
    bot3.guilds.cache.delete(gid);
    return bot3.guilds._add({id:gid,name:'Wolves HQ',owner_id:boss,channels:[],
      roles:[role(gid,'@everyone',base),role(roleId,'Leden',0n),role(botRole,'Allytact',permissions,true),role(admin,'Beheer',P.Administrator)],
      members:[person(appId,botRole),person(member,roleId),person(userId),person(admin,admin)]});
  };
  const plan=(body,inv=all.inventory(gid))=>planRooms({routes:{},lang:'nl'},{topics:Object.keys(TOPICS),...body},inv);
  try {
    await tick();
    // De uitnodiging geeft precies de rechten die de bot nodig heeft.
    assert.equal(BigInt(BOT_PERMISSIONS),P.ViewChannel|P.SendMessages|P.EmbedLinks|P.ManageChannels);
    join(P.ViewChannel|P.SendMessages|P.EmbedLinks);
    assert.equal(all.inventory(gid).canCreate,false);
    assert.throws(()=>plan({roleId}),/Kanalen beheren/);
    await assert.rejects(all.rooms(gid,{category:'Allytact',rooms:[],roleId,everyone:false}),{code:50013});
    assert.match(roomReason({code:50013}),/Kanalen beheren/);
    assert.equal(posts.length,0,'zonder recht geen enkel verzoek aan Discord');

    let g=join(BigInt(BOT_PERMISSIONS));
    assert.ok(all.inventory(gid).canCreate);
    assert.throws(()=>plan({}),/wie de nieuwe kanalen/);
    assert.throws(()=>plan({roleId:botRole}),/wie de nieuwe kanalen/,'een botrol is geen doelgroep');
    const {made,error}=await all.rooms(gid,plan({roleId}));
    assert.equal(error,undefined);
    assert.deepEqual(Object.keys(made),Object.keys(TOPICS));
    assert.deepEqual(posts.map(p=>p.name),['Allytact','prikbord','groepstaken','agenda','stemmingen','verdediging','operaties','grondstoffen','alliantiebonussen','dagbericht']);
    const category=g.channels.cache.find(ch=>ch.type===ChannelType.GuildCategory);
    const can=(ch,id,flag)=>ch.permissionsFor(g.members.cache.get(id)).has(flag);
    for (const id of Object.values(made)) {
      const ch=g.channels.cache.get(id);
      assert.equal(ch.parentId,category.id);assert.ok(ch.topic);
      assert.ok(can(ch,appId,[P.ViewChannel,P.SendMessages,P.EmbedLinks]),'de bot schrijft');
      assert.ok(can(ch,member,P.ViewChannel) && !can(ch,member,P.SendMessages),'de gekozen rol leest alleen');
      assert.ok(can(ch,member,P.UseApplicationCommands),'commando’s blijven werken');
      assert.ok(!can(ch,userId,P.ViewChannel),'anderen zien niets');
    }
    // Discord staat alleen rechten toe die de bot zelf heeft; Rollen beheren is niet nodig.
    for (const o of posts.flatMap(p=>p.permission_overwrites)) assert.equal((BigInt(o.allow)|BigInt(o.deny)) & ~(BigInt(BOT_PERMISSIONS)|base),0n);
    const inv=all.inventory(gid);
    assert.equal(inv.channels.length,9);assert.ok(inv.channels.every(ch=>!ch.public && ch.category==='Allytact'));

    // Een andere taal: automatische namen veranderen mee, een eigen naam of omschrijving blijft staan.
    const routes=Object.fromEntries(Object.entries(made).map(([k,channel])=>[k,{channel}]));
    const named=k=>g.channels.cache.get(made[k]);
    named('polls').name='onze-stemhoek';named('ops').topic='Eigen uitleg';
    await all.rename(gid,renamePlan({lang:'tr',routes}));
    assert.deepEqual([named('defense').name,named('defense').topic.slice(0,6),named('polls').name,named('ops').name,named('ops').topic],['savunma','Oyuncu','onze-stemhoek','operasyonlar','Eigen uitleg']);
    assert.equal(patches.length,8);
    assert.ok(can(named('defense'),member,P.ViewChannel) && !can(named('defense'),userId,P.ViewChannel),'de rechten blijven gelijk');
    await all.rename(gid,renamePlan({lang:'tr',routes}));
    assert.equal(patches.length,8,'niets te doen, dus geen verzoek aan Discord');
    named('polls').name='stemmingen';named('ops').topic=null;
    await all.rename(gid,renamePlan({lang:'nl',routes}));
    assert.deepEqual([named('defense').name,named('polls').name],['verdediging','stemmingen']);

    // Nog een keer, bijvoorbeeld na een herstart voor het opslaan: dezelfde kanalen, niets dubbel.
    const n=posts.length;
    assert.deepEqual((await all.rooms(gid,plan({roleId}))).made,made);
    assert.equal(posts.length,n);
    // Voor iedereen: eigen, openbare kanalen. De besloten kanalen blijven besloten.
    const open=await all.rooms(gid,plan({everyone:true,topics:['defense']}));
    assert.notEqual(open.made.defense,made.defense);
    assert.equal(all.inventory(gid).channels.find(ch=>ch.id===open.made.defense).public,true);
    assert.ok(!can(g.channels.cache.get(open.made.defense),userId,P.SendMessages));

    // Halverwege vol: wat er al staat telt mee, en een nieuwe poging maakt alleen de rest.
    g=join(BigInt(BOT_PERMISSIONS));posts.length=0;failAt=4;
    const half=await all.rooms(gid,plan({roleId}));
    assert.equal(Object.keys(half.made).length,3);assert.match(roomReason(half.error),/500 kanalen/);
    failAt=Infinity;
    const rest=await all.rooms(gid,plan({roleId}));
    assert.equal(Object.keys(rest.made).length,9);assert.equal(posts.length,10);
    assert.equal(rest.made.announcements,half.made.announcements);

    // Namen en volksrollen: alleen met de extra rechten uit de online uitnodiging.
    assert.equal(BigInt(CLOUD_PERMISSIONS),BigInt(BOT_PERMISSIONS)|P.ManageNicknames|P.ManageRoles);
    await assert.rejects(all.role(gid,tribeRole('nl',3)),{code:50013});
    assert.deepEqual([all.inventory(gid).canNick,all.inventory(gid).canRoles],[false,false]);
    g=join(BigInt(CLOUD_PERMISSIONS));
    const have=(id,name,position,permissions=0n)=>g.roles._add({...role(id,name,permissions),position});
    g.roles.cache.get(botRole).rawPosition=5;
    assert.deepEqual([all.inventory(gid).canNick,all.inventory(gid).canRoles,all.inventory(gid).owner],[true,true,boss]);
    const wire=[];
    Object.assign(bot3.rest,{post:async(path,{body})=>{wire.push(['POST',path,body]);return {id:'888888888888888881'};},
      patch:async(path,{body})=>{wire.push(['PATCH',path,body]);return {};},put:async path=>{wire.push(['PUT',path]);},delete:async path=>{wire.push(['DELETE',path]);}});
    // Een rol met extra rechten of boven de bot wordt nooit uitgedeeld, ook niet met de juiste naam.
    have('888888888888888882','Galliërs',2,P.ManageMessages);have('888888888888888883','Gauls',9);
    assert.deepEqual(await all.role(gid,tribeRole('nl',3)),{id:'888888888888888881',own:true});
    assert.deepEqual(wire,[['POST',Routes.guildRoles(gid),{name:'Galliërs',color:tribeRole('nl',3).color,permissions:'0'}]]);
    // Een gewone bestaande rol, in welke bottaal ook, wordt hergebruikt en niet hernoemd.
    have('888888888888888884','Romans',2);wire.length=0;
    assert.deepEqual(await all.role(gid,tribeRole('nl',1)),{id:'888888888888888884',own:false});
    assert.deepEqual(await all.role(gid,{...tribeRole('de',1),id:'888888888888888884',own:false}),{id:'888888888888888884',own:false});
    assert.deepEqual(wire,[]);
    // Een eigen rol volgt de taal, tenzij iemand hem zelf hernoemde.
    await all.role(gid,{...tribeRole('de',1),id:'888888888888888884',own:true});
    assert.deepEqual(wire,[['PATCH',Routes.guildRole(gid,'888888888888888884'),{name:'Römer'}]]);
    g.roles.cache.get('888888888888888884').name='Legioen';wire.length=0;
    await all.role(gid,{...tribeRole('nl',1),id:'888888888888888884',own:true});
    assert.equal(await all.role(gid,{...tribeRole('nl',2),id:'1',own:true,renameOnly:true}),null);
    assert.deepEqual(wire,[]);
    await all.nick(gid,member,'Zilverwolf');await all.give(gid,member,'888888888888888884');await all.give(gid,member,'888888888888888884',false);
    assert.deepEqual(wire,[['PATCH',Routes.guildMember(gid,member),{nick:'Zilverwolf'}],['PUT',Routes.guildMemberRole(gid,member,'888888888888888884')],['DELETE',Routes.guildMemberRole(gid,member,'888888888888888884')]]);
    await assert.rejects(all.nick('999999999999999999',member,'x'),{code:10003});
    console.log('  ok  Travian-namen en volksrollen: alleen veilige rollen, geen dubbele en de eigen naam van een rol blijft');

    // Het keuzemenu voor een rol komt als gewone keuze bij de bot binnen.
    bot3.emit(Events.InteractionCreate,{id:'666666666666666668',user:{bot:false,id:userId,username:'Gebruiker'},guildId:gid,applicationId:appId,token:'dummy',
      member:{roles:{cache:new Map()}},memberPermissions:{has:()=>true},isButton:()=>false,isRoleSelectMenu:()=>true,isAutocomplete:()=>false,isChatInputCommand:()=>false,
      customId:'ah:kanalen:rol',values:[roleId],deferReply:async()=>{}});
    await tick();
    assert.deepEqual([events3[0].key,events3[0].values,events3[0].manage],['ah:kanalen:rol',[roleId],true]);
    console.log('  ok  Kanalen aanmaken: rechten per rol, geen dubbele kanalen en verder na een fout');
  } finally { await all.close(); }
}
// Elke taal geeft per onderwerp een eigen, geldige kanaalnaam.
for (const lang of BOT_LANGS) {
  const {rooms}=planRooms({routes:{},lang},{topics:Object.keys(TOPICS),everyone:true},{canCreate:true,channels:[],roles:[]});
  assert.equal(new Set(rooms.map(r=>r.name)).size,9,lang);
  for (const r of rooms) { assert.match(r.name,/^[\p{Ll}\p{N}]+(-[\p{Ll}\p{N}]+)*$/u);assert.ok(r.about.length<=1024); }
}
console.log('\n6 Gateway-tests geslaagd');
