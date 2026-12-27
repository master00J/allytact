// Oefen de echte discord.js-adapter, zonder in te loggen of berichten te sturen.
import assert from 'node:assert/strict';
import { Client,Events,PermissionFlagsBits as P,GatewayIntentBits,ChannelType,MessageFlags,Routes } from 'discord.js';
import { connect,connectAll,roomReason } from '../discord/gateway.mjs';
import { commandsFor } from '../discord/commands.mjs';
import { message } from '../discord/cards.mjs';
import { planRooms,adoptRooms,canArrange,renamePlan } from '../discord/settings.mjs';
import { BOT_LANGS } from '../discord/text.mjs';
import { tribeRole } from '../discord/people.mjs';
import { TOPICS,LAYOUT,ROOMS,VOICE,OPTIONAL,groupOf,RANKS,RIGHTS,permissionsFor,BOT_PERMISSIONS,CLOUD_PERMISSIONS } from '../public/discord-options.js';

const gid='111111111111111111',appId='222222222222222222',roomId='333333333333333333',roleId='444444444444444444',userId='555555555555555555';
const log=[],events=[],calls=[];
let instant=null;
let bot,readable=false,memberRoles=[roleId],memberGone=false,deferrals=0;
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
  bot.rest.get=async(path)=>{
    calls.push({path,method:'GET'});
    if (memberGone) throw Object.assign(new Error('Unknown Member'),{code:10007,status:404});
    return {roles:memberRoles};
  };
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
  assert.equal(calls.length,2,'/alliantie en /oorlog');
  assert.equal(calls[1].opts.body.name_localizations.nl,'krieg');
  assert.equal(calls[0].path,Routes.applicationGuildCommands(appId,gid));
  assert.equal(calls[0].opts.body.options.length,25);
  assert.equal(calls[0].opts.body.name_localizations.nl,'allianz','iedereen ziet de taal van de server');
  await bridge.names('de');
  assert.equal(calls.length,2,'dezelfde taal: niets te doen');
  await Promise.all([bridge.names('tr'),bridge.names('el')]);
  assert.deepEqual(calls.slice(2).map(c=>[c.method,c.opts.body.name,c.opts.body.name_localizations.nl]),[['POST','alliantie','birlik'],['POST','oorlog','savaş'],['POST','alliantie','συμμαχία'],['POST','oorlog','πόλεμος']],'de laatste keuze wint');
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
  // Een knop in een privébericht: Discord noemt dan geen server en geen rollen. De server staat achter de sleutel.
  const ids=r=>JSON.stringify(r).match(/"custom_id":"[^"]*"/g) || [];
  let updates=0;
  const alone={...press,guildId:null,member:null,customId:'ah:invul:sent:abc@'+gid,deferUpdate:async()=>{updates++;}};
  const before=events.length;
  await emit({...alone,customId:'ah:invul:sent:abc'});await emit({...alone,customId:'ah:invul:sent:abc@'+roomId});
  assert.equal(events.length,before,'zonder server of voor een andere server: geen antwoord');
  instant={modal:{custom_id:'ah:invul:sent:abc',title:'Naar West',components:[]}};
  await emit(alone);await tick();
  assert.deepEqual([events.at(-1).guildId,events.at(-1).key,events.at(-1).roles],[gid,'ah:invul:sent:abc',[roleId]],'de rollen vraagt de bot zelf op');
  assert.equal(shown.at(-1).custom_id,'ah:invul:sent:abc@'+gid,'het venster weet daarna nog bij welke server het hoort');
  instant=null;
  await emit({...alone,isButton:()=>false,isModalSubmit:()=>true,fields:{fields:new Map([['n',{type:4,value:'5'}]])}});await tick();
  assert.deepEqual([events.at(-1).guildId,events.at(-1).key,events.at(-1).fields],[gid,'ah:invul:sent:abc',{n:'5'}]);
  // Toelaten of weigeren werkt het bericht zelf bij: in een privébericht, en in een antwoord dat alleen de lezer ziet.
  const waits=deferrals;
  await emit({...alone,customId:'ah:members:nieuw:0:admit@'+gid});await tick();
  assert.deepEqual([updates,deferrals,events.at(-1).key],[1,waits,'ah:members:nieuw:0:admit']);
  await emit({...press,customId:'ah:members:nieuw:0:admit',message:{flags:{has:f=>f===MessageFlags.Ephemeral}},deferUpdate:alone.deferUpdate});
  assert.deepEqual([updates,deferrals],[2,waits]);
  await emit({...press,customId:'ah:members:nieuw:0:admit',message:{flags:{has:()=>false}},deferUpdate:alone.deferUpdate});
  assert.deepEqual([updates,deferrals],[2,waits+1],'in een kanaal blijft de kaart voor iedereen staan');
  // Wie de server verliet, krijgt geen gegevens meer.
  const seen=events.length;
  memberGone=true;
  await emit({...alone,customId:'ah:members:nieuw:0:admit@'+gid});await tick();
  assert.equal(events.length,seen);
  assert.match(calls.at(-1).opts.body.embeds[0].description,/rol/);
  memberGone=false;
  await bridge.dm(userId,message('Hoi','Proef',[{type:2,style:1,label:'Klik',custom_id:'ah:doe:help'}]),{roleId,active:()=>true,nonce:'dm'});
  assert.deepEqual(ids(calls.at(-1).opts.body),['"custom_id":"ah:doe:help@'+gid+'"']);
  await bridge.send(roomId,message('Hoi','Proef',[{type:2,style:1,label:'Klik',custom_id:'ah:doe:help'}]),{nonce:['a']});
  assert.deepEqual(ids(calls.at(-1).opts.body),['"custom_id":"ah:doe:help"'],'in een kanaal is de server bekend');
  // /alliantie oproep zonder opties opent meteen het plakvenster.
  instant={modal:{custom_id:'ah:invul:attack:new',title:'Aanval melden',components:[]}};
  const call=options=>emit({options:{data:[{name:'oproep',options}]},showModal:press.showModal});
  await call([]);
  assert.equal(shown.at(-1).custom_id,'ah:invul:attack:new');
  const count=shown.length;
  await call([{name:'dorp',value:'1|1'},{name:'aankomst',value:'12:00:00'}]);
  assert.equal(shown.length,count,'met opties een gewoon antwoord');
  instant=null;
  console.log('  ok  Knoppen en vensters in privéberichten, met de rollen van dat moment');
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
    const langs={[gid]:null,[other]:''},puts=()=>calls2.splice(0).map(c=>[c.path,c.opts.body[0]?.name_localizations.nl,c.opts.body[0]?.name_localizations.de,c.opts.body[2]?.name_localizations.nl]);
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
  const leadRole='777777777777777775',chief='777777777777777776';
  const base=P.ViewChannel|P.SendMessages|P.UseApplicationCommands|P.ReadMessageHistory|P.Connect|P.Speak;
  const posts=[],patches=[],events3=[],newRoles=[],orders=[];
  let bot3,ids=800000000000000000n,failAt=Infinity;
  const all=await connectAll({token:'test-zonder-netwerk',createClient:options=>{
    bot3=new Client(options);
    bot3.isReady=()=>true;
    bot3.login=async()=>{bot3.user={id:appId,username:'Allytact'};bot3.emit(Events.ClientReady,bot3);};
    bot3.rest.put=async()=>[];
    bot3.rest.patch=async(path,{body})=>{
      if (path===Routes.guildRoles(gid)) { orders.push(body);return []; }
      const id=path.split('/').pop(),old=bot3.channels.cache.get(id);
      if (!old) return {};
      patches.push({id,...body});
      return {id,type:old.type,guild_id:gid,name:body.name ?? old.name,topic:body.topic===undefined?old.topic:body.topic,parent_id:body.parent_id ?? old.parentId,position:1,
        permission_overwrites:[...old.permissionOverwrites.cache.values()].map(o=>({id:o.id,type:o.type,allow:String(o.allow.bitfield),deny:String(o.deny.bitfield)}))};
    };
    bot3.rest.post=async(path,{body})=>{
      if (path===Routes.guildRoles(gid)) {
        const made=JSON.parse(JSON.stringify(body));newRoles.push(made);
        return {...made,id:String(++ids),color:0,position:1,managed:false};
      }
      if (path!==Routes.guildChannels(gid)) return {id:roomId};
      if (posts.length>=failAt) throw Object.assign(new Error('Maximum number of guild channels reached (500)'),{code:30013,status:400});
      posts.push(body);
      return {...body,id:String(++ids),guild_id:gid,position:posts.length};
    };
    return bot3;
  },onInteraction:e=>{events3.push(e);return message('Hoi','Antwoord');}});
  const role=(id,name,permissions,managed=false)=>({id,name,permissions:String(permissions),managed,mentionable:true,position:1,color:0,hoist:false});
  const person=(id,...roles)=>({user:{id,username:'u'+id.slice(-1),discriminator:'0',avatar:null},roles,joined_at:new Date().toISOString(),deaf:false,mute:false,flags:0});
  const join=(permissions,channels=[])=>{
    bot3.guilds.cache.delete(gid);
    return bot3.guilds._add({id:gid,name:'Wolves HQ',owner_id:boss,channels,
      roles:[role(gid,'@everyone',base),role(roleId,'Leden',0n),role(leadRole,'Leiding',0n),role(botRole,'Allytact',permissions,true),role(admin,'Beheer',P.Administrator)],
      members:[person(appId,botRole),person(member,roleId),person(chief,roleId,leadRole),person(userId),person(admin,admin)]});
  };
  const plan=(body,inv=all.inventory(gid),c={routes:{},lang:'nl'})=>planRooms(c,{topics:ROOMS,...body},inv);
  try {
    await tick();
    // De uitnodiging geeft precies de rechten die de bot nodig heeft.
    assert.equal(BigInt(BOT_PERMISSIONS),P.ViewChannel|P.SendMessages|P.EmbedLinks|P.ManageChannels);
    join(P.ViewChannel|P.SendMessages|P.EmbedLinks);
    assert.equal(all.inventory(gid).canCreate,false);
    assert.throws(()=>plan({roleId}),/Kanalen beheren/);
    await assert.rejects(all.rooms(gid,{groups:[],rooms:[],roleId,everyone:false}),{code:50013});
    assert.match(roomReason({code:50013}),/Kanalen beheren/);
    assert.equal(posts.length,0,'zonder recht geen enkel verzoek aan Discord');

    let g=join(BigInt(BOT_PERMISSIONS));
    assert.ok(all.inventory(gid).canCreate);
    assert.throws(()=>plan({}),/wie de nieuwe kanalen/);
    assert.throws(()=>plan({roleId:botRole}),/wie de nieuwe kanalen/,'een botrol is geen doelgroep');
    assert.throws(()=>plan({roleId,leadRole:roleId}),/andere rol/,'anders lezen alle leden mee met de leiding');
    assert.throws(()=>plan({roleId,leadRole:botRole}),/andere rol/);
    const first=plan({roleId,leadRole}),{made,groups,error}=await all.rooms(gid,first);
    assert.equal(error,undefined);
    assert.deepEqual(Object.keys(made),ROOMS);assert.deepEqual(Object.keys(groups),Object.keys(LAYOUT));
    assert.deepEqual(posts.map(p=>p.name),['Allytact','Algemeen','Oorlog','Economie','Leiding',
      'start-hier','prikbord','agenda','stemmingen','dagbericht','algemene-chat','vragen-en-hulp','sitters','gevechtsverslagen','Spraakchat',
      'verdediging','operaties','oorlogschat','Commandokamer','grondstoffen','nieuwe-dorpen','groepstaken','alliantiebonussen','leidingoverleg','aanmeldingen','diplomatie']);
    const at=id=>g.channels.cache.get(id),can=(ch,id,flag)=>ch.permissionsFor(g.members.cache.get(id)).has(flag);
    for (const [k,id] of Object.entries(made)) {
      const ch=at(id),voice=VOICE.includes(k),lead=groupOf(k)==='lead',talks=!voice && k!=='start' && !Object.hasOwn(TOPICS,k),reader=lead?chief:member;
      assert.equal(ch.parentId,groups[groupOf(k)],k);
      assert.equal(ch.type,voice?ChannelType.GuildVoice:ChannelType.GuildText,k);
      if (!voice) assert.ok(ch.topic,k);
      assert.ok(can(ch,appId,[P.ViewChannel,P.SendMessages,P.EmbedLinks]),k+': de bot schrijft');
      assert.ok(can(ch,reader,P.ViewChannel),k+': de gekozen rol leest');
      assert.equal(can(ch,reader,P.SendMessages),talks || voice,k+': schrijven kan alleen waar leden praten');
      if (voice) assert.ok(can(ch,member,[P.Connect,P.Speak]),k);
      else assert.ok(can(ch,reader,[P.UseApplicationCommands,P.ReadMessageHistory]),k+': commando’s blijven werken');
      assert.ok(!can(ch,userId,P.ViewChannel),k+': anderen zien niets');
      if (lead) assert.ok(!can(ch,member,P.ViewChannel),k+': leden zien de kanalen van de leiding niet');
      assert.ok(can(ch,admin,P.ViewChannel),k);
    }
    for (const [k,id] of Object.entries(groups)) assert.deepEqual([can(at(id),member,P.ViewChannel),can(at(id),chief,P.ViewChannel),can(at(id),userId,P.ViewChannel)],[k!=='lead',true,false],k);
    // Discord staat alleen rechten toe die de bot zelf heeft; Rollen beheren is niet nodig.
    for (const o of posts.flatMap(p=>p.permission_overwrites)) assert.equal((BigInt(o.allow)|BigInt(o.deny)) & ~BigInt(BOT_PERMISSIONS),0n);
    const inv=all.inventory(gid);
    assert.deepEqual([inv.channels.length,inv.voice.length],[ROOMS.length-VOICE.length,VOICE.length]);
    assert.ok(inv.channels.every(ch=>!ch.public));
    assert.equal(inv.channels.find(ch=>ch.id===made.chat).category,'Algemeen');
    console.log('  ok  Kanalen in categorieën: leden praten in de chat, lezen de meldingen en zien de leiding niet');

    // Een andere taal: automatische namen veranderen mee, een eigen naam of omschrijving blijft staan.
    const c={routes:{},lang:'nl'},named=k=>at(made[k]);
    adoptRooms(c,{made,groups},first,Date.now());
    assert.deepEqual([Object.keys(c.routes).sort(),Object.keys(c.rooms).sort()],[Object.keys(TOPICS).sort(),ROOMS.filter(k=>!Object.hasOwn(TOPICS,k)).sort()]);
    named('polls').name='onze-stemhoek';named('ops').topic='Eigen uitleg';named('chat').name='kroeg';at(groups.eco).name='Handel';
    await all.rename(gid,renamePlan({...c,lang:'tr'}));
    assert.deepEqual([named('defense').name,named('defense').topic.slice(0,6),named('polls').name,named('ops').name,named('ops').topic,named('chat').name,named('voice').name,at(groups.war).name,at(groups.eco).name],
      ['savunma','Oyuncu','onze-stemhoek','operasyonlar','Eigen uitleg','kroeg','Sesli sohbet','Savaş','Handel']);
    assert.ok(patches.every(p=>p.id!==made.chat && p.id!==groups.eco));
    assert.ok(can(named('defense'),member,P.ViewChannel) && !can(named('defense'),userId,P.ViewChannel),'de rechten blijven gelijk');
    const sentPatches=patches.length;
    await all.rename(gid,renamePlan({...c,lang:'tr'}));
    assert.equal(patches.length,sentPatches,'niets te doen, dus geen verzoek aan Discord');
    named('polls').name='stemmingen';named('ops').topic=null;named('chat').name='algemene-chat';at(groups.eco).name='Economie';
    await all.rename(gid,renamePlan(c));
    assert.deepEqual([named('defense').name,named('polls').name,named('voice').name,at(groups.war).name],['verdediging','stemmingen','Spraakchat','Oorlog']);

    // Nog een keer, bijvoorbeeld na een herstart voor het opslaan: dezelfde kanalen, niets dubbel.
    const n=posts.length;
    assert.deepEqual((await all.rooms(gid,plan({roleId,leadRole}))).made,made);
    assert.equal(posts.length,n);
    // Wat al gekoppeld is, blijft staan. Alleen een verwijderd kanaal komt terug, in dezelfde categorie.
    assert.deepEqual(plan({roleId,leadRole},undefined,c).rooms,[]);
    g.channels.cache.delete(made.chat);g.channels.cache.delete(made.voice);
    const again=plan({roleId,leadRole},undefined,c);
    assert.deepEqual([again.rooms.map(r=>r.topic),again.groups.map(x=>x.id)],[['chat','voice'],[groups.talk]]);
    const back=await all.rooms(gid,again);
    assert.deepEqual([posts.length,at(back.made.chat).parentId],[n+2,groups.talk]);
    // Voor iedereen: eigen, openbare kanalen. De besloten kanalen blijven besloten, en de leiding altijd.
    const open=await all.rooms(gid,plan({everyone:true,leadRole,topics:['defense','chat','leaders']}));
    assert.notEqual(open.made.defense,made.defense);assert.equal(open.made.leaders,made.leaders);
    assert.equal(all.inventory(gid).channels.find(ch=>ch.id===open.made.defense).public,true);
    assert.deepEqual([can(at(open.made.defense),userId,P.SendMessages),can(at(open.made.chat),userId,P.SendMessages)],[false,true]);
    console.log('  ok  Kanalen aanmaken: eigen namen blijven, niets dubbel en alleen openbaar op verzoek');

    // Zonder leidingrol zien alleen beheerders de kanalen van de leiding, ook als de rest openbaar is.
    for (const who of [{roleId},{everyone:true}]) {
      g=join(BigInt(BOT_PERMISSIONS));
      const {made:hidden}=await all.rooms(gid,plan({...who,topics:['leaders','members']}));
      for (const id of Object.values(hidden)) assert.deepEqual([member,chief,userId,admin,appId].map(p=>can(at(id),p,P.ViewChannel)),[false,false,false,true,true]);
    }

    // Halverwege vol: wat er al staat telt mee, en een nieuwe poging maakt alleen de rest.
    g=join(BigInt(BOT_PERMISSIONS));posts.length=0;failAt=8;
    const half=await all.rooms(gid,plan({roleId,leadRole}));
    assert.deepEqual([Object.keys(half.made).length,Object.keys(half.groups).length],[3,5]);assert.match(roomReason(half.error),/500 kanalen/);
    failAt=Infinity;
    const rest=await all.rooms(gid,plan({roleId,leadRole}));
    assert.equal(Object.keys(rest.made).length,ROOMS.length);assert.equal(posts.length,ROOMS.length+5);
    assert.equal(rest.made.announcements,half.made.announcements);

    // Een server van voor deze indeling: alles stond in één categorie. Op verzoek verhuizen de kanalen, met hun eigen rechten.
    const cat='790000000000000001',mine=[{id:appId,type:1,allow:String(P.ViewChannel|P.SendMessages|P.EmbedLinks),deny:'0'}];
    const secret=[{id:gid,type:0,allow:'0',deny:String(P.ViewChannel|P.SendMessages)},{id:roleId,type:0,allow:String(P.ViewChannel),deny:'0'},...mine];
    const older=['announcements','defense','resreq','goals','ops'].map((k,i)=>({k,id:'79000000000000001'+i,name:['prikbord','verdediging','hulp-gezocht','alliantiebonussen','operaties'][i]}));
    g=join(BigInt(BOT_PERMISSIONS),[{id:cat,type:ChannelType.GuildCategory,name:'Allytact',position:0,permission_overwrites:secret},
      ...older.map((o,i)=>({id:o.id,type:ChannelType.GuildText,name:o.name,position:i,parent_id:o.k==='ops'?null:cat,permission_overwrites:secret}))]);
    const was={lang:'nl',routes:Object.fromEntries(older.map(o=>[o.k,{channel:o.id,since:1}]))};
    assert.ok(canArrange(was,all.inventory(gid)));
    posts.length=patches.length=0;
    const tidy=plan({roleId,leadRole,arrange:true,topics:['start','chat']},undefined,was);
    assert.deepEqual(tidy.moves,[{id:older[1].id,group:'war'},{id:older[3].id,group:'eco'}],'een eigen naam of eigen plek blijft waar hij is');
    const moved=await all.rooms(gid,tidy);
    assert.equal(moved.error,undefined);
    assert.equal(moved.groups.info,cat,'de bestaande categorie wordt gebruikt');
    assert.deepEqual(posts.map(p=>p.name),['Algemeen','Oorlog','Economie','start-hier','algemene-chat']);
    assert.equal(posts[3].position,0,'de uitleg voor nieuwe leden komt bovenaan');
    assert.deepEqual(patches.map(p=>[p.id,p.parent_id]),[[older[1].id,moved.groups.war],[older[3].id,moved.groups.eco]]);
    assert.ok(patches.every(p=>p.permission_overwrites===undefined),'de rechten van een verhuisd kanaal blijven zoals ze zijn');
    adoptRooms(was,moved,tidy,2);
    assert.equal(canArrange(was,all.inventory(gid)),false);
    assert.equal(was.routes.defense.since,1,'verhuizen verandert niets aan de meldingen');
    // Alleen verhuizen, zonder nieuwe kanalen, kan ook. Een tweede keer is er niets te doen.
    assert.deepEqual(plan({roleId,arrange:true,topics:[]},undefined,was),{everyone:false,roleId,leadRole:'',lang:'nl',ranks:[],rooms:[],moves:[],groups:[]});
    assert.throws(()=>plan({roleId,topics:[]},undefined,was),/minstens één/);
    console.log('  ok  Leiding afgeschermd, verder na een fout en een oude server netjes in categorieën');

    // Rollen die de bot zelf aanmaakt. Leden zien de kanalen pas met de rol; de uitleg met de koppelknop ziet iedereen.
    const all4=Object.keys(RANKS).map(key=>({key})),fresh4={roleId:'new:member',leadRole:'new:lead',ranks:all4};
    g=join(BigInt(BOT_PERMISSIONS));
    assert.throws(()=>plan(fresh4),/Rollen beheren/);
    g=join(BigInt(CLOUD_PERMISSIONS));
    g.roles.cache.get(botRole).rawPosition=5;
    assert.deepEqual(all.inventory(gid).rights,['nicknames','channels','kick']);
    assert.throws(()=>plan({roleId:'new:member'}),/wie de nieuwe kanalen/,'een nieuwe rol moet ook gevraagd zijn');
    assert.throws(()=>plan({roleId,leadRole:'new:lead'}),/andere rol/);
    assert.throws(()=>plan({ranks:[{key:'admin'}],topics:[]}),/uit de lijst/);
    assert.throws(()=>plan({ranks:[{key:'own',name:' '}],topics:[]}),/een naam/);
    assert.throws(()=>plan({ranks:[{key:'lead',rights:['messages']}],topics:[]}),/mist zelf een recht/);
    assert.deepEqual(plan({ranks:[{key:'member',rights:['channels']},{key:'member'},{key:'lead',rights:['channels','administrator']}],topics:[]}).ranks.map(r=>[r.key,r.rights]),
      [['member',[]],['lead',['channels']]],'gewone leden krijgen nooit extra rechten, en onbekende rechten bestaan niet');
    posts.length=0;
    const cr={routes:{},lang:'nl'},setup=plan(fresh4,undefined,cr),built=await all.rooms(gid,setup);
    assert.equal(built.error,undefined);
    // Er stonden al rollen met de namen Leden en Leiding. Die neemt de bot niet over.
    assert.deepEqual(newRoles.map(r=>[r.name,r.permissions,r.hoist,r.mentionable]),[['Allytact Leden','0',false,false],['Allytact Leiding','0',true,false],['Verdedigers','0',false,true],['Aanvallers','0',false,true]]);
    assert.deepEqual(orders,[],'zonder extra rechten blijft de volgorde van de rollen zoals die is');
    const put=(id,...roles)=>g.members._add({...person(id,...roles)});
    put(userId,built.ranks.member);put(chief,built.ranks.member,built.ranks.lead);
    const sees3=id=>[userId,chief,member].map(p=>can(at(id),p,P.ViewChannel));
    assert.deepEqual(['start','defense','chat','leaders'].map(k=>sees3(built.made[k])),[[true,true,true],[true,true,false],[true,true,false],[false,true,false]]);
    assert.equal(can(at(built.made.start),member,P.SendMessages),false);
    assert.equal(can(at(built.made.chat),userId,P.SendMessages),true);
    adoptRooms(cr,built,setup,5);
    assert.deepEqual([cr.audience,cr.pingRole,Object.keys(cr.ranks)],[{everyone:false,roleId:built.ranks.member,leadRole:built.ranks.lead},built.ranks.defense,Object.keys(RANKS)]);
    // Nog een keer: dezelfde rollen en kanalen.
    const twice=plan(fresh4,undefined,cr);
    assert.deepEqual([twice.ranks,twice.rooms,twice.roleId,twice.leadRole],[[],[],built.ranks.member,built.ranks.lead]);
    // Een verwijderde rol komt terug, en wie de naam van een eigen rol dubbel kiest, krijgt een uitleg.
    g.roles.cache.delete(built.ranks.offense);
    assert.deepEqual(plan({ranks:all4,topics:[]},undefined,cr).ranks.map(r=>r.key),['offense']);
    const dup=await all.rooms(gid,plan({ranks:[{key:'own',name:'verdedigers'}],topics:[]},undefined,cr));
    assert.match(roomReason(dup.error),/deze naam/);
    // Extra rechten: precies wat gekozen is, en vlak onder de bot zodat dempen en hernoemen werken.
    const every=Object.keys(RIGHTS);
    g=join(BigInt(permissionsFor(every,CLOUD_PERMISSIONS)));g.roles.cache.get(botRole).rawPosition=5;g.roles.cache.get(admin).rawPosition=6;
    assert.deepEqual(all.inventory(gid).rights,every);
    newRoles.length=0;
    const own=await all.rooms(gid,plan({ranks:[{key:'own',name:'@Officier',rights:['messages','timeout','voice']}],topics:[]}));
    assert.equal(own.error,undefined);
    assert.deepEqual([newRoles[0].name,BigInt(newRoles[0].permissions)],['Officier',P.ManageMessages|P.ModerateMembers|P.MuteMembers|P.MoveMembers]);
    assert.equal(permissionsFor(every),String(P.ManageMessages|P.ModerateMembers|P.ManageNicknames|P.MuteMembers|P.MoveMembers|P.MentionEveryone|P.ManageChannels|P.KickMembers));
    assert.equal(orders.length,1);
    assert.equal(orders[0].at(-1).id,own.ranks.own);
    assert.ok(orders[0].every(r=>![gid,botRole,admin].includes(r.id)),'alleen rollen onder de bot verhuizen');
    assert.deepEqual(all.inventory(gid).roles.filter(r=>r.extra).map(r=>r.name).sort(),['Beheer','Officier']);
    adoptRooms(cr,own,{lang:'nl',roleId:'',leadRole:'',everyone:false},6);
    assert.equal(cr.ranks.own,undefined);
    assert.equal(cr.audience.roleId,built.ranks.member,'alleen rollen maken verandert niets aan wie de kanalen ziet');
    console.log('  ok  Rollen aanmaken: precies de gekozen rechten, nooit een bestaande rol en nieuwe leden zien alleen Start hier');

    // Namen en volksrollen: alleen met de extra rechten uit de online uitnodiging.
    g=join(BigInt(BOT_PERMISSIONS));
    assert.equal(BigInt(CLOUD_PERMISSIONS),BigInt(BOT_PERMISSIONS)|P.ManageNicknames|P.ManageRoles|P.KickMembers);
    await assert.rejects(all.role(gid,tribeRole('nl',3)),{code:50013});
    assert.deepEqual([all.inventory(gid).canNick,all.inventory(gid).canRoles,all.inventory(gid).canKick],[false,false,false]);
    g=join(BigInt(CLOUD_PERMISSIONS));
    const have=(id,name,position,permissions=0n)=>g.roles._add({...role(id,name,permissions),position});
    g.roles.cache.get(botRole).rawPosition=5;
    assert.deepEqual([all.inventory(gid).canNick,all.inventory(gid).canRoles,all.inventory(gid).canKick,all.inventory(gid).owner],[true,true,true,boss]);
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
    // Wie de alliantie verliet, gaat van de server. Wie er al af is, telt als gelukt; een geweigerd recht niet.
    const why=[];let answer=null;
    bot3.rest.delete=async(path,opts)=>{why.push([path,opts]);if (answer) throw Object.assign(new Error('nee'),{code:answer});};
    await all.kick(gid,member,'Allytact: niet meer in de alliantie');
    assert.deepEqual(why,[[Routes.guildMember(gid,member),{reason:'Allytact: niet meer in de alliantie'}]]);
    answer=10007;await all.kick(gid,member,'x');
    answer=50013;await assert.rejects(all.kick(gid,member,'x'),{code:50013});
    await assert.rejects(all.kick('999999999999999999',member,'x'),{code:10003});
    console.log('  ok  Travian-namen en volksrollen: alleen veilige rollen, geen dubbele en de eigen naam van een rol blijft');

    // Het keuzemenu voor een rol komt als gewone keuze bij de bot binnen.
    bot3.emit(Events.InteractionCreate,{id:'666666666666666668',user:{bot:false,id:userId,username:'Gebruiker'},guildId:gid,applicationId:appId,token:'dummy',
      member:{roles:{cache:new Map()}},memberPermissions:{has:()=>true},isButton:()=>false,isRoleSelectMenu:()=>true,isAutocomplete:()=>false,isChatInputCommand:()=>false,
      customId:'ah:kanalen:rol',values:[roleId],deferReply:async()=>{}});
    await tick();
    assert.deepEqual([events3[0].key,events3[0].values,events3[0].manage],['ah:kanalen:rol',[roleId],true]);
  } finally { await all.close(); }
}
// Elke taal geeft per onderwerp een eigen, geldige kanaalnaam.
assert.ok(OPTIONAL.every(k=>ROOMS.includes(k)) && Object.keys(TOPICS).every(k=>ROOMS.includes(k)));
for (const lang of BOT_LANGS) {
  const {rooms,groups}=planRooms({routes:{},lang},{topics:ROOMS,everyone:true},{canCreate:true,channels:[],roles:[]});
  assert.equal(new Set(rooms.map(r=>r.name)).size,ROOMS.length,lang);
  assert.equal(new Set(groups.map(x=>x.name)).size,5,lang);
  for (const r of rooms) {
    if (VOICE.includes(r.topic)) { assert.ok(r.name && r.name.length<=100 && r.about===undefined);continue; }
    assert.match(r.name,/^[\p{Ll}\p{N}]+(-[\p{Ll}\p{N}]+)*$/u);assert.ok(r.about.length<=1024);
  }
}
console.log('\n10 Gateway-tests geslaagd');
