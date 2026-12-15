// Oefen de echte discord.js-adapter, zonder in te loggen of berichten te sturen.
import assert from 'node:assert/strict';
import { Client,Events,PermissionFlagsBits as P,GatewayIntentBits,ChannelType,MessageFlags,Routes } from 'discord.js';
import { connect,connectAll } from '../discord/gateway.mjs';
import { message } from '../discord/cards.mjs';

const gid='111111111111111111',appId='222222222222222222',roomId='333333333333333333',roleId='444444444444444444',userId='555555555555555555';
const log=[],events=[],calls=[];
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
const bridge=await connect({token:'test-zonder-netwerk',guildId:gid,createClient,onStatus:s=>log.push(s),onInteraction:e=>{
  events.push(e);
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

// Online versie: één bot, elke server, het commando wereldwijd en alleen in servers.
{
  const other='888888888888888888',calls2=[],events2=[];
  let bot2;
  const all=await connectAll({token:'test-zonder-netwerk',createClient:options=>{
    bot2=new Client(options);
    bot2.isReady=()=>true;
    bot2.login=async()=>{bot2.user={id:appId,username:'Allytact'};bot2.emit(Events.ClientReady,bot2);};
    bot2.rest.put=async(path,opts)=>{calls2.push({path,opts,method:'PUT'});return [];};
    bot2.rest.post=async(path,opts)=>{calls2.push({path,opts,method:'POST'});return {id:roomId};};
    bot2.rest.patch=async(path,opts)=>{calls2.push({path,opts,method:'PATCH'});return {};};
    return bot2;
  },onInteraction:e=>{events2.push(e);return message('Hoi','Antwoord');}});
  try {
    await tick();
    assert.equal(calls2[0].path,Routes.applicationCommands(appId));
    assert.deepEqual(calls2[0].opts.body[0].contexts,[0],'alleen in servers, niet in privéberichten');
    assert.ok(all.ready());
    assert.equal(all.inventory(gid),null,'nog niet op die server');
    bot2.guilds.cache.set(gid,guild);
    assert.equal(all.inventory(gid).channels[0].id,roomId);
    const base={id:'666666666666666667',user:{bot:false,id:userId,username:'Gebruiker'},applicationId:appId,token:'dummy',
      member:{roles:{cache:new Map()}},commandName:'alliantie',isButton:()=>false,isAutocomplete:()=>false,isChatInputCommand:()=>true,
      options:{data:[{name:'koppel',options:[{name:'code',value:'abc'}]}]},deferReply:async()=>{}};
    bot2.emit(Events.InteractionCreate,{...base,guildId:other,memberPermissions:{has:f=>f===P.ManageGuild}});await tick();
    bot2.emit(Events.InteractionCreate,{...base,guildId:gid,memberPermissions:{has:()=>false}});await tick();
    bot2.emit(Events.InteractionCreate,{...base,guildId:null});await tick();
    assert.deepEqual(events2.map(e=>[e.guildId,e.manage]),[[other,true],[gid,false]]);
    await all.send(gid,roomId,message('Hoi','Proef'),{nonce:['a']});
    assert.equal(calls2.at(-1).path,Routes.channelMessages(roomId));
    await assert.rejects(all.send(other,roomId,message('Hoi','Proef')),{code:10003},'geen kanaal van een andere server');
    console.log('  ok  Online bot: wereldwijd commando, elke server en het recht Server beheren');
  } finally { await all.close(); }
}
console.log('\n4 Gateway-tests geslaagd');
