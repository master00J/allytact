// Discord Gateway is uitgaand. We vragen enkel de lijst van servers, rollen
// en kanalen. Aanwezigheid en de ledenlijst worden niet gelezen, en berichten evenmin: alleen het
// bericht dat een lid zelf aanwijst om te vertalen, stuurt Discord mee.
import { commandsFor,COMMAND,TRANSLATE,WAR } from './commands.mjs';
import { message,signature } from './cards.mjs';
import { isForm } from './window.mjs';
import { pastes } from './respond.mjs';
import { say,botLang } from './text.mjs';
import { RIGHTS,permissionsFor } from '../public/discord-options.js';

export const snowflake=id=>typeof id==='string' && /^[1-9]\d{15,19}$/.test(id);
export function reason(e) {
  if (e?.code==='ERR_MODULE_NOT_FOUND') return 'Installeer eerst de Discord-bibliotheek met npm ci in de projectmap.';
  if (e?.code==='TokenInvalid' || e?.status===401) return 'Dit bottoken werkt niet. Controleer het token bij Bot in de Developer Portal.';
  if (e?.code===50007) return 'Privébericht geblokkeerd. Controleer de privacyinstellingen in Discord.';
  if (e?.code===10008) return 'Dit Discord-bericht is verwijderd.';
  if (e?.code===10007) return 'Het lid is niet langer aanwezig of mist de vereiste rol.';
  if (e?.code===10003 || e?.status===403 || e?.status===404) return 'Controleer de server, het kanaal en de rechten van de bot.';
  if (e?.status===429) return 'Discord vraagt om even te wachten.';
  if (e?.status===400) return 'Discord weigerde de inhoud. Controleer het gekozen kanaal en de invoer.';
  return 'Discord is niet bereikbaar. Controleer de internetverbinding en probeer opnieuw.';
}
// Waarom kanalen of rollen (ranks) aanmaken niet lukte.
export function roomReason(e) {
  if (e?.code==='ROLE_NAME') return 'Er bestaat al een rol met deze naam. Kies een andere naam.';
  if (e?.code===30005) return 'Deze Discord-server zit aan het maximum aantal rollen. Verwijder er eerst een paar.';
  if (e?.ranks && (e.code===50013 || e.code===50001)) return 'De bot mist het recht Rollen beheren. Open de uitnodiging opnieuw en sta het toe.';
  if (e?.ranks && e.code===60003) return 'Discord vraagt hier tweestapsverificatie van de eigenaar van de bot. Maak de rol zelf en kies hem in het dashboard.';
  if (e?.code===50013 || e?.code===50001) return 'De bot mist het recht Kanalen beheren. Open de uitnodiging opnieuw en sta het toe.';
  if (e?.code===30013) return 'Deze Discord-server zit aan het maximum van 500 kanalen. Verwijder er eerst een paar.';
  if (e?.code===60003) return 'Discord vraagt hier tweestapsverificatie van de eigenaar van de bot. Maak de kanalen zelf en kies ze in het dashboard.';
  return reason(e);
}
function gone(code) { return Object.assign(new Error('Niet beschikbaar'),{code}); }
const clientOptions=GatewayIntentBits=>({intents:[GatewayIntentBits.Guilds],allowedMentions:{parse:[],repliedUser:false},
  rest:{timeout:12000,retries:1},presence:{status:'online'}});
// Rechten die een rol geeft boven op wat iedereen op de server al mag.
const extras=(g,bits)=>BigInt(bits ?? 0) & ~BigInt(g.roles.everyone?.permissions?.bitfield ?? 0);
// Kanalen waarin de bot mag lezen en schrijven, en de rollen die de leider kan kiezen. extra: een rol met extra rechten,
// die de bot nooit uitdeelt.
function inventoryOf(g,P,ChannelType) {
  const permissions=[P.ViewChannel,P.SendMessages,P.EmbedLinks];
  const canSend=ch=>ch && ch.guild?.id===g?.id && [ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type)
    && g?.members.me && ch.permissionsFor(g.members.me)?.has(permissions);
  const inventory=()=>{
    if (!g) return {guildName:'',channels:[],roles:[]};
    return {
      guildName:g.name,
      canCreate:!!g.members.me?.permissions?.has(P.ManageChannels),
      canNick:!!g.members.me?.permissions?.has(P.ManageNicknames),canRoles:!!g.members.me?.permissions?.has(P.ManageRoles),
      canKick:!!g.members.me?.permissions?.has(P.KickMembers),owner:g.ownerId || '',
      rights:Object.keys(RIGHTS).filter(k=>g.members.me?.permissions?.has(BigInt(permissionsFor([k])))),
      roles:[...g.roles.cache.values()].filter(r=>r.id!==g.id && !r.managed).map(r=>({id:r.id,name:r.name,mentionable:r.mentionable,...(extras(g,r.permissions?.bitfield)?{extra:true}:{})})),
      voice:[...g.channels.cache.values()].filter(c=>c.type===ChannelType.GuildVoice && c.permissionsFor(g.members.me)?.has(P.ViewChannel)).map(c=>({id:c.id,name:c.name})),
      channels:[...g.channels.cache.values()].filter(canSend).map(c=>({id:c.id,name:c.name,
        category:c.parent?.name || '',public:!!c.permissionsFor(g.roles.everyone)?.has(P.ViewChannel)}))
    };
  };
  return {canSend,inventory};
}
// Maak een rol met de gekozen rechten (zie planRanks). Een bestaande rol met die naam neemt de bot nooit over: die kan toegang
// geven tot kanalen waar Allytact niets mee te maken heeft.
async function createRank(g,P,{key,name,permissions,color,hoist=false,mentionable=false}) {
  if (!g.members.me?.permissions?.has(P.ManageRoles)) throw gone(50013);
  const taken=[...g.roles.cache.values()].some(r=>r.name.toLowerCase()===name.toLowerCase());
  if (taken && key==='own') throw gone('ROLE_NAME');
  const role=await g.roles.create({name:taken?'Allytact '+name:name,permissions:BigInt(permissions),...(color?{colors:{primaryColor:color}}:{}),hoist,mentionable,reason:'Allytact'});
  return role.id;
}
// Dempen, hernoemen en verwijderen werkt in Discord alleen bij leden van wie de hoogste rol lager staat. Zet rollen met zulke
// rechten daarom vlak onder de bot. Lukt dat niet, dan kan een beheerder ze zelf slepen.
async function raise(g,{Routes},ids) {
  const top=g.members.me.roles.highest,below=[...g.roles.cache.values()].filter(r=>r.id!==g.id && top.comparePositionTo(r)>0).sort((a,b)=>a.comparePositionTo(b));
  const order=[...below.filter(r=>!ids.includes(r.id)),...below.filter(r=>ids.includes(r.id))];
  if (!ids.length || order.every((r,i)=>r===below[i])) return;
  await g.client.rest.patch(Routes.guildRoles(g.id),{body:order.map((r,i)=>({id:r.id,position:i+1})),reason:'Allytact'}).catch(()=>{});
}
// Maak eerst de gevraagde rollen, en dan de categorieën en kanalen (zie planRooms). Lezen mag de gekozen rol of iedereen; schrijven mogen leden
// alleen in de kanalen om te praten (talk). Wat van de leiding is (lead), ziet alleen de leidingrol. Bestaat een passend
// kanaal al in de categorie, bijvoorbeeld na een onderbroken poging, dan gebruikt de bot dat. Bij een fout halverwege tellen
// de kanalen die er al zijn gewoon mee.
async function createRooms(g,discord,{groups,rooms,ranks=[],moves=[],roleId,leadRole,everyone}) {
  const {PermissionFlagsBits:P,ChannelType,OverwriteType}=discord,me=g?.members.me,made={},homes={},ranked={};
  try {
    for (const r of ranks) ranked[r.key]=await createRank(g,P,r);
    await raise(g,discord,ranks.filter(r=>r.rights.length).map(r=>ranked[r.key]));
  } catch(e) { return {made,groups:homes,ranks:ranked,error:Object.assign(e,{ranks:true})}; }
  if (ranks.length && !rooms.length && !moves.length) return {made,groups:homes,ranks:ranked};
  [roleId,leadRole]=[roleId,leadRole].map(id=>id?.startsWith('new:')?ranked[id.slice(4)]:id);
  if (!me?.permissions?.has(P.ManageChannels)) {
    if (!ranks.length) throw gone(50013);
    return {made,groups:homes,ranks:ranked,error:gone(50013)};
  }
  const {canSend}=inventoryOf(g,P,ChannelType);
  const sees=(ch,who)=>!!ch.permissionsFor(who)?.has(P.ViewChannel);
  const role=id=>id && g.roles.cache.get(id),V=P.ViewChannel,S=P.SendMessages;
  // Wat van de leiding is, mag niet per ongeluk zichtbaar zijn voor de leden.
  const fits=(ch,{lead,voice,open=everyone})=>(voice?ch.type===ChannelType.GuildVoice && sees(ch,me):canSend(ch))
    && (lead?!sees(ch,g.roles.everyone) && (!role(leadRole) || sees(ch,role(leadRole))) && (!role(roleId) || !sees(ch,role(roleId)))
      :sees(ch,g.roles.everyone)===open && (open || !!role(roleId) && sees(ch,role(roleId))));
  const existing=test=>[...g.channels.cache.values()].find(test);
  // Discord staat alleen rechten toe die de bot zelf heeft. Verbinden en spreken volgen dus de gewone rechten van de server.
  function permissionOverwrites({lead,voice,talk,open:all=everyone}) {
    const open=all && !lead,who=lead?leadRole:roleId,may=talk?[V,S]:[V],shut=voice || talk && open?[]:[S];
    return [
      {id:g.id,type:OverwriteType.Role,allow:open?may:[],deny:open?shut:voice?[V]:[V,S]},
      ...(!open && who?[{id:who,type:OverwriteType.Role,allow:may,deny:[]}]:[]),
      {id:me.id,type:OverwriteType.Member,allow:[V,S,P.EmbedLinks],deny:[]}
    ];
  }
  try {
    for (const {group,id,name,...kind} of groups) {
      const usable=ch=>ch.type===ChannelType.GuildCategory && ch.permissionsFor(me)?.has([V,P.ManageChannels]);
      const home=existing(ch=>ch.id===id && usable(ch)) || existing(ch=>usable(ch) && ch.name.toLowerCase()===name.toLowerCase())
        || await g.channels.create({name,type:ChannelType.GuildCategory,permissionOverwrites:permissionOverwrites(kind),reason:'Allytact'});
      homes[group]=home.id;
    }
    // Eerst de bestaande kanalen, zodat de nieuwe eronder komen. Hun rechten blijven zoals ze zijn.
    for (const {id,group} of moves) {
      const ch=g.channels.cache.get(id);
      if (!ch || ch.parentId===homes[group]) continue;
      if (!ch.permissionsFor(me)?.has([V,P.ManageChannels])) throw gone(50013);
      await ch.edit({parent:homes[group],lockPermissions:false,reason:'Allytact'});
    }
    for (const {topic,group,name,about,...kind} of rooms) {
      const parent=homes[group],type=kind.voice?ChannelType.GuildVoice:ChannelType.GuildText;
      const room=existing(ch=>ch.parentId===parent && ch.name===name && fits(ch,kind))
        || await g.channels.create({name,type,...(about?{topic:about}:{}),parent,permissionOverwrites:permissionOverwrites(kind),reason:'Allytact',
          // De uitleg voor nieuwe leden hoort bovenaan, ook als de andere kanalen er al stonden.
          ...(topic==='start'?{position:0}:{})});
      made[topic]=room.id;
    }
    return {made,groups:homes,ranks:ranked};
  } catch(error) { return {made,groups:homes,ranks:ranked,error}; }
}
// Hernoem kanalen die nog een automatische naam hebben (zie renamePlan). Een eigen omschrijving blijft staan.
async function renameRooms(g,{PermissionFlagsBits:P},rooms) {
  for (const {id,name,about,known} of rooms) {
    const ch=g?.channels.cache.get(id);
    if (!ch || !known.some(k=>k.name===ch.name)) continue;
    const next={...(ch.name!==name?{name}:{}),...(ch.topic!==about && known.some(k=>k.about===ch.topic)?{topic:about}:{})};
    if (!Object.keys(next).length) continue;
    if (!ch.permissionsFor(g.members.me)?.has([P.ViewChannel,P.ManageChannels])) throw gone(50013);
    await ch.edit({...next,reason:'Allytact'});
  }
}
// De rol voor een volk. Zonder eerdere rol telt een bestaande rol met die naam, maar alleen als die geen extra rechten
// geeft: anders zou een gekozen volk iemand ongemerkt meer laten mogen. own: de bot heeft hem zelf gemaakt.
async function roleFor(g,{PermissionFlagsBits:P,Routes},rest,{id,own,name,color,known,renameOnly}) {
  const me=g?.members.me;
  if (!me?.permissions?.has(P.ManageRoles)) throw gone(50013);
  const roles=[...g.roles.cache.values()],below=r=>me.roles.highest.comparePositionTo(r)>0;
  const plain=r=>r.id!==g.id && !r.managed && !extras(g,r.permissions.bitfield);
  const mine=id && roles.find(r=>r.id===id);
  if (mine && !below(mine)) throw gone(50013);
  if (renameOnly && !mine) return null;
  const role=mine || roles.find(r=>known.includes(r.name) && plain(r) && below(r));
  if (!role) return {id:(await rest.post(Routes.guildRoles(g.id),{body:{name,color,permissions:'0'},reason:'Allytact'})).id,own:true};
  // Na een andere taal krijgt een eigen rol de nieuwe naam, tenzij iemand hem zelf hernoemde.
  if (mine && own && role.name!==name && known.includes(role.name)) await rest.patch(Routes.guildRole(g.id,role.id),{body:{name},reason:'Allytact'});
  return {id:role.id,own:!!(mine && own)};
}
// De tekst van een bericht. Bij gewone leden tellen alleen hun eigen woorden, geen voorbeelden van links.
const textOf=m=>[m.content,
  ...(m.author?.bot || m.webhookId?m.embeds || []:[]).flatMap(e=>[e.title,e.description,...(e.fields || []).flatMap(f=>[f.name,f.value])]),
  ...[...(m.messageSnapshots?.values() || [])].map(textOf)].filter(Boolean).join('\n');
// Een knop in een privébericht hoort bij geen server. Daarom staat het server-ID daar achter elke sleutel, ook in een
// venster of antwoord dat eruit volgt.
const HOME=/@([1-9]\d{15,19})$/;
export const tagged=(payload,guildId)=>JSON.parse(JSON.stringify(payload,(k,x)=>k==='custom_id' && typeof x==='string' && x.startsWith('ah:') && !HOME.test(x)?x+'@'+guildId:x));
const homeOf=i=>i.guildId || HOME.exec(i.customId || '')?.[1] || '';
// Deze knoppen vervangen het bericht waar ze onder staan, als alleen de lezer dat bericht ziet.
const STAYS=/^ah:(members:|kanalen:leiding$)/;
// Een Discord-interactie als eenvoudig verzoek.
function describe(i,target,extra) {
  const data=target?null:i.options?.data?.[0],focused=data?.options?.find(o=>o.focused);
  return {
    id:i.id,guildId:homeOf(i),userId:i.user.id,name:i.user.username,locale:i.locale,roles:i.member?.roles?.cache?[...i.member.roles.cache.keys()]:i.member?.roles || [],joined:i.member?.joinedTimestamp || Date.parse(i.member?.joined_at) || 0,
    cmd:data?.name,key:i.customId?.replace(HOME,''),values:i.values,
    // Een ingevuld venster: per veld de tekst of de gekozen optie.
    ...(i.isModalSubmit?.()?{fields:Object.fromEntries([...i.fields.fields].map(([id,x])=>[id,x.values?.length>1?[...x.values]:x.values?x.values[0]:x.value]))}:{}),
    args:Object.fromEntries((data?.options || []).map(o=>[o.name,o.value])),
    autocomplete:i.isAutocomplete()?{field:focused?.name,input:focused?.value}:null,
    ...(target?{translate:{text:textOf(target),url:'https://discord.com/channels/'+[i.guildId,i.channelId,target.id].join('/')}}:{}),...extra
  };
}
// Beantwoordt een interactie. Alleen wie klikte ziet het antwoord.
async function answer(bot,i,{onInteraction,MessageFlags,Routes,extra={}}) {
  const autocomplete=i.isAutocomplete(),alone=!i.guildId;
  const target=i.isMessageContextMenuCommand?.()?i.targetMessage:null;
  const own=payload=>alone?tagged(payload,homeOf(i)):payload;
  try {
    const event=describe(i,target,extra);
    // In een privébericht stuurt Discord geen rollen mee. De bot vraagt ze zelf op.
    let member=null,known=!alone;
    const asking=alone && bot.rest.get(Routes.guildMember(event.guildId,event.userId)).then(m=>{member=m;known=true;},e=>{
      if (e?.code!==10007 && e?.status!==404) throw e;
      known=true;
    });
    asking && asking.catch(()=>{});
    const joined=()=>{
      if (!alone) return true;
      if (!member || member.pending) return false;
      Object.assign(event,{roles:member.roles || [],joined:Date.parse(member.joined_at) || 0});
      return true;
    };
    // Een invulvenster kan alleen het eerste antwoord zijn, binnen drie seconden. Komt er geen venster, dan volgt
    // hetzelfde antwoord als bij elke andere knop.
    let result=null;
    if (i.isButton?.() && isForm(event.key) || i.isChatInputCommand?.() && pastes(event)) {
      if (alone) await Promise.race([asking.catch(()=>{}),new Promise(done=>setTimeout(done,1800).unref?.())]);
      if (known && joined()) result=await onInteraction({...event,instant:true});
      if (result?.modal) { const window=own(result.modal);return await i.showModal({toJSON:()=>window}); }
    }
    // Een keuzelijst werkt het bericht bij waar hij in staat; bijna al het andere krijgt een eigen privéantwoord.
    if (i.isStringSelectMenu?.() || STAYS.test(event.key || '') && (alone || i.message?.flags?.has?.(MessageFlags.Ephemeral))) await i.deferUpdate();
    else if (!autocomplete) await i.deferReply({flags:MessageFlags.Ephemeral});
    if (alone) await asking;
    if (!joined()) { const lang=botLang(i.locale) || 'en';result=message(say(lang,'hq'),say(lang,'roleCheck')); }
    result ||= await onInteraction(event);
    if (autocomplete) return await i.respond(result);
    // Gebruik het API-formaat ook voor de knoppen in privé-antwoorden.
    await bot.rest.patch(Routes.webhookMessage(i.applicationId,i.token,'@original'),{auth:false,body:own(result)});
  } catch {
    const lang=botLang(i.locale) || 'en';
    const fallback=message(say(lang,'hq'),say(lang,'retryCheck'));
    if (autocomplete) await i.respond([]).catch(()=>{});
    else if (i.deferred) await i.editReply({embeds:fallback.embeds}).catch(()=>{});
  }
}
const ours=i=>(i.isButton() || i.isRoleSelectMenu?.() || i.isStringSelectMenu?.() || i.isModalSubmit?.()) && i.customId.startsWith('ah:')
  || (i.isChatInputCommand() || i.isAutocomplete()) && [COMMAND,WAR].includes(i.commandName)
  || !!i.isMessageContextMenuCommand?.() && i.commandName===TRANSLATE;
// Eén lid per opt-in. Een vertrek of ingetrokken rol stopt nieuwe berichten.
async function direct(bot,Routes,guildId,userId,{roleId,active},post) {
  const current=await bot.rest.get(Routes.guildMember(guildId,userId));
  if (current.pending || roleId && !current.roles?.includes(roleId)) throw gone(10007);
  if (!active()) throw gone(10007);
  const dest=await bot.rest.post(Routes.userChannels(),{body:{recipient_id:userId}});
  if (!active()) throw gone(10007);
  return post(dest.id);
}
const posting=(bot,Routes)=>(channel,payload,nonce)=>bot.rest.post(Routes.channelMessages(channel),{body:{
  ...payload,nonce:signature(nonce),enforce_nonce:true
}});

// lang is de taal van de commando's op de server.
export async function connect({token,guildId,lang='nl',onStatus,onInteraction,createClient}) {
  const discord=await import('discord.js');
  const {Client,GatewayIntentBits,PermissionFlagsBits:P,Events,Routes,ChannelType,MessageFlags}=discord;
  const options=clientOptions(GatewayIntentBits);
  const bot=createClient?createClient(options):new Client(options);
  let closed=false,registering=false,registered='',registrationError=false;
  const guild=()=>bot.guilds.cache.get(guildId);
  const canSend=ch=>inventoryOf(guild(),P,ChannelType).canSend(ch);
  const inventory=()=>inventoryOf(guild(),P,ChannelType).inventory();
  function status() {
    if (closed) return;
    const g=guild();
    const online=bot.isReady() && !!g?.available && !!registered;
    const state=online?'online':!bot.isReady()?'verbinden':!g?'uitnodigen':registrationError?'fout':'verbinden';
    onStatus({state,appId:bot.user?.id,botName:bot.user?.username,detail:state==='uitnodigen'?'Nodig de bot uit op de gekozen server of controleer het server-ID.':online?'De bot is verbonden.':registrationError?'De registratie van het commando is mislukt. Controleer de installatierechten.':'Verbinding maken…'});
  }
  async function register() {
    if (closed || registering || !bot.isReady() || !guild()?.available) return status();
    if (registered===lang) return status();
    registering=true;
    try {
      // Upsert uitsluitend onze eigen opdracht. Andere slashcommando’s blijven staan.
      while (registered!==lang) {
        const next=lang;
        for (const body of commandsFor(next)) await bot.rest.post(Routes.applicationGuildCommands(bot.user.id,guildId),{body});
        registered=next;
      }
      registrationError=false;
    } catch { registrationError=true; }
    finally { registering=false; status(); }
  }
  bot.on(Events.ClientReady,register);
  bot.on(Events.GuildCreate,g=>{if(g.id===guildId) register();});
  bot.on(Events.GuildAvailable,g=>{if(g.id===guildId) register();});
  bot.on(Events.GuildDelete,g=>{if(g.id===guildId) {registered='';status();}});
  bot.on(Events.GuildUnavailable,g=>{if(g.id===guildId) status();});
  bot.on(Events.ShardReconnecting,()=>{if(!closed) onStatus({state:'verbinden',detail:'Discord wordt opnieuw verbonden…'});});
  bot.on(Events.ShardResume,register);
  bot.on(Events.Error,()=>{if(!closed && !bot.isReady()) onStatus({state:'verbinden',detail:'Discord wordt opnieuw verbonden…'});});
  bot.on(Events.InteractionCreate,async i=>{
    if (closed || i.user.bot || !ours(i) || homeOf(i)!==guildId) return;
    await answer(bot,i,{onInteraction,MessageFlags,Routes});
  });
  const post=posting(bot,Routes);
  try { await bot.login(token); }
  catch(e) { closed=true;await bot.destroy().catch(()=>{});throw e; }
  return {
    inventory,
    async rooms(plan) {
      if (closed || !registered) throw gone(10003);
      return createRooms(guild(),discord,plan);
    },
    async rename(rooms) {
      if (closed || !registered) throw gone(10003);
      return renameRooms(guild(),discord,rooms);
    },
    // De commando's in een andere taal.
    async names(next) {
      lang=next;
      await register();
    },
    async send(channel,payload,{id,nonce}={}) {
      if (closed || !registered || !canSend(guild()?.channels.cache.get(channel))) throw gone(10003);
      if (id) return bot.rest.patch(Routes.channelMessage(channel,id),{body:payload});
      return post(channel,payload,nonce);
    },
    async dm(userId,payload,{roleId,nonce,active}) {
      if (closed || !registered) throw gone(10003);
      return direct(bot,Routes,guildId,userId,{roleId,active:()=>!closed && active()},dest=>post(dest,tagged(payload,guildId),nonce));
    },
    async close() { closed=true; await bot.destroy(); }
  };
}

// Online versie: één bot voor alle allianties. Elke server krijgt de commando's in zijn eigen taal (zie names).
// Elke alliantie koppelt haar eigen server; de bot leest geen kanalen of ledenlijsten.
// Met translate staat ook Vertalen in het menu van elk bericht.
export async function connectAll({token,translate=false,onInteraction,onGuilds=()=>{},onStatus=()=>{},createClient,now=Date.now}) {
  const discord=await import('discord.js');
  const {Client,GatewayIntentBits,PermissionFlagsBits:P,Events,Routes,ChannelType,MessageFlags}=discord;
  const bot=createClient?createClient(clientOptions(GatewayIntentBits)):new Client(clientOptions(GatewayIntentBits));
  // named: in welke taal de commando's op een server staan. later: wanneer een mislukte server weer aan de beurt is.
  const named=new Map(),later=new Map();
  let closed=false,cleared=false,naming=null;
  const guild=id=>bot.guilds.cache.get(id);
  async function nameAll(langOf) {
    let waiting=false;
    for (const {id,available} of [...bot.guilds.cache.values()]) {
      const lang=langOf(id);
      if (closed) return;
      if (lang===null) waiting=true;
      if (lang===null || available===false || named.get(id)===lang) continue;
      if (later.get(id)?.until>now()) { waiting ||= later.get(id).again;continue; }
      try {
        await bot.rest.put(Routes.applicationGuildCommands(bot.user.id,id),{body:commandsFor(lang,translate)});
        later.delete(id);
        if (guild(id)) named.set(id,lang);
      } catch(e) {
        // Zonder toestemming voor commando's helpt snel herhalen niet; een storing gaat vanzelf over.
        const again=e?.status!==403;
        if (!later.has(id)) onStatus({state:'fout',detail:'De commando’s op een server bijwerken lukte niet. '+reason(e)});
        later.set(id,{again,until:now()+(again?60000:600000)});
        waiting ||= again;
      }
    }
    // Vroeger stond het commando wereldwijd. Dat gaat pas weg als elke server zijn eigen commando's heeft, anders
    // staat er even niets. Blijft het staan, dan ziet iedereen elk commando dubbel.
    if (waiting || cleared || closed || later.get('')?.until>now()) return;
    try {
      await bot.rest.put(Routes.applicationCommands(bot.user.id),{body:[]});
      cleared=true;
    } catch(e) { later.set('',{until:now()+60000});throw e; }
  }
  bot.on(Events.ClientReady,()=>{onStatus({state:'online',botName:bot.user.username,appId:bot.user.id});onGuilds();});
  // Na opnieuw uitnodigen begint een server zonder commando's.
  for (const ev of [Events.GuildCreate,Events.GuildDelete]) bot.on(ev,g=>{named.delete(g.id);later.delete(g.id);});
  for (const ev of [Events.GuildCreate,Events.GuildDelete,Events.GuildUpdate,Events.GuildAvailable,Events.GuildUnavailable,
    Events.ChannelCreate,Events.ChannelUpdate,Events.ChannelDelete,Events.GuildRoleCreate,Events.GuildRoleUpdate,Events.GuildRoleDelete]) {
    bot.on(ev,()=>{if(!closed) onGuilds();});
  }
  bot.on(Events.ShardResume,()=>onGuilds());
  bot.on(Events.InteractionCreate,async i=>{
    if (closed || i.user.bot || !ours(i) || !homeOf(i)) return;
    // Server beheren of beheerder: nodig om de server aan een alliantie te koppelen.
    await answer(bot,i,{onInteraction,MessageFlags,Routes,extra:{manage:!!i.memberPermissions?.has(P.ManageGuild)}});
  });
  const post=posting(bot,Routes);
  try { await bot.login(token); }
  catch(e) { closed=true;await bot.destroy().catch(()=>{});throw e; }
  return {
    ready:()=>!closed && bot.isReady(),
    // Zet de commando's op elke server in de juiste taal, voor zover dat nog moet. langOf(id) geeft de taal van de
    // alliantie, '' voor een server zonder alliantie of null als het nu niet bekend is. Nooit twee rondes tegelijk.
    names(langOf) {
      return naming ||= nameAll(langOf).finally(()=>{naming=null;});
    },
    botName:()=>bot.user?.username || '',
    appId:()=>bot.user?.id || '',
    // null als de bot niet (meer) op die server zit.
    inventory:id=>{const g=guild(id);return g && g.available!==false?inventoryOf(g,P,ChannelType).inventory():null;},
    async rooms(guildId,plan) {
      if (closed || !guild(guildId)) throw gone(10003);
      return createRooms(guild(guildId),discord,plan);
    },
    async rename(guildId,rooms) {
      if (closed || !guild(guildId)) throw gone(10003);
      return renameRooms(guild(guildId),discord,rooms);
    },
    async nick(guildId,userId,nick) {
      if (closed || !guild(guildId)) throw gone(10003);
      await bot.rest.patch(Routes.guildMember(guildId,userId),{body:{nick},reason:'Allytact'});
    },
    // Verwijder iemand van de server. Wie er al niet meer op zit, is ook weg.
    async kick(guildId,userId,why) {
      if (closed || !guild(guildId)) throw gone(10003);
      await bot.rest.delete(Routes.guildMember(guildId,userId),{reason:why}).catch(e=>{if (e?.code!==10007) throw e;});
    },
    async role(guildId,want) {
      if (closed || !guild(guildId)) throw gone(10003);
      return roleFor(guild(guildId),discord,bot.rest,want);
    },
    async give(guildId,userId,roleId,on=true) {
      if (closed || !guild(guildId)) throw gone(10003);
      // Een rol die niet meer bestaat, is ook weg.
      await bot.rest[on?'put':'delete'](Routes.guildMemberRole(guildId,userId,roleId),{reason:'Allytact'}).catch(e=>{if (on || e?.code!==10011) throw e;});
    },
    async send(guildId,channel,payload,{id,nonce}={}) {
      if (closed || !inventoryOf(guild(guildId),P,ChannelType).canSend(guild(guildId)?.channels.cache.get(channel))) throw gone(10003);
      if (id) return bot.rest.patch(Routes.channelMessage(channel,id),{body:payload});
      return post(channel,payload,nonce);
    },
    async dm(guildId,userId,payload,{roleId,nonce,active}) {
      if (closed || !guild(guildId)) throw gone(10003);
      return direct(bot,Routes,guildId,userId,{roleId,active:()=>!closed && active()},dest=>post(dest,tagged(payload,guildId),nonce));
    },
    async close() { closed=true; await bot.destroy(); }
  };
}
