// Oefen de echte discord.js-adapter, zonder in te loggen of berichten te sturen.
import assert from 'node:assert/strict';
import { Client,Events,PermissionFlagsBits as P,GatewayIntentBits,ChannelType,MessageFlags,Routes } from 'discord.js';
import { connect } from '../discord/gateway.mjs';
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
console.log('\n3 Gateway-tests geslaagd');
