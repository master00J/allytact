// Discord Gateway is uitgaand. We vragen enkel de lijst van servers, rollen
// en kanalen. Berichten, aanwezigheid en de ledenlijst worden niet gelezen.
import { command } from './commands.mjs';
import { message,signature } from './cards.mjs';
import { say,botLang } from './text.mjs';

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
function gone(code) { return Object.assign(new Error('Niet beschikbaar'),{code}); }
const clientOptions=GatewayIntentBits=>({intents:[GatewayIntentBits.Guilds],allowedMentions:{parse:[],repliedUser:false},
  rest:{timeout:12000,retries:1},presence:{status:'online'}});
// Kanalen waarin de bot mag lezen en schrijven, en de rollen die de leider kan kiezen.
function inventoryOf(g,P,ChannelType) {
  const permissions=[P.ViewChannel,P.SendMessages,P.EmbedLinks];
  const canSend=ch=>ch && ch.guild?.id===g?.id && [ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type)
    && g?.members.me && ch.permissionsFor(g.members.me)?.has(permissions);
  const inventory=()=>{
    if (!g) return {guildName:'',channels:[],roles:[]};
    return {
      guildName:g.name,
      roles:[...g.roles.cache.values()].filter(r=>r.id!==g.id && !r.managed).map(r=>({id:r.id,name:r.name,mentionable:r.mentionable})),
      channels:[...g.channels.cache.values()].filter(canSend).map(c=>({id:c.id,name:c.name,
        category:c.parent?.name || '',public:!!c.permissionsFor(g.roles.everyone)?.has(P.ViewChannel)}))
    };
  };
  return {canSend,inventory};
}
// Zet een Discord-interactie om naar een eenvoudig verzoek en stuurt het antwoord privé terug.
async function answer(bot,i,{onInteraction,MessageFlags,Routes,extra={}}) {
  const autocomplete=i.isAutocomplete();
  try {
    if (!autocomplete) await i.deferReply({flags:MessageFlags.Ephemeral});
    const data=i.options?.data?.[0];
    const focused=data?.options?.find(o=>o.focused);
    const event={
      id:i.id,guildId:i.guildId,userId:i.user.id,name:i.user.username,locale:i.locale,roles:i.member?.roles?.cache?[...i.member.roles.cache.keys()]:i.member?.roles || [],
      cmd:data?.name,key:i.customId,args:Object.fromEntries((data?.options || []).map(o=>[o.name,o.value])),
      autocomplete:autocomplete?{field:focused?.name,input:focused?.value}:null,...extra
    };
    const result=await onInteraction(event);
    if (autocomplete) return await i.respond(result);
    // Gebruik het API-formaat ook voor de knoppen in privé-antwoorden.
    await bot.rest.patch(Routes.webhookMessage(i.applicationId,i.token,'@original'),{auth:false,body:result});
  } catch {
    const lang=botLang(i.locale) || 'nl';
    const fallback=message(say(lang,'hq'),say(lang,'retryCheck'));
    if (autocomplete) await i.respond([]).catch(()=>{});
    else if (i.deferred) await i.editReply({embeds:fallback.embeds}).catch(()=>{});
  }
}
const ours=(i,name)=>i.isButton() && i.customId.startsWith('ah:') || (i.isChatInputCommand() || i.isAutocomplete()) && i.commandName===name;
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

export async function connect({token,guildId,onStatus,onInteraction,createClient}) {
  const {Client,GatewayIntentBits,PermissionFlagsBits:P,Events,Routes,ChannelType,MessageFlags}=await import('discord.js');
  const options=clientOptions(GatewayIntentBits);
  const bot=createClient?createClient(options):new Client(options);
  let closed=false,registering=false,registered=false,registrationError=false;
  const guild=()=>bot.guilds.cache.get(guildId);
  const canSend=ch=>inventoryOf(guild(),P,ChannelType).canSend(ch);
  const inventory=()=>inventoryOf(guild(),P,ChannelType).inventory();
  function status() {
    if (closed) return;
    const g=guild();
    const online=bot.isReady() && !!g?.available && registered;
    const state=online?'online':!bot.isReady()?'verbinden':!g?'uitnodigen':registrationError?'fout':'verbinden';
    onStatus({state,appId:bot.user?.id,botName:bot.user?.username,detail:state==='uitnodigen'?'Nodig de bot uit op de gekozen server of controleer het server-ID.':online?'De bot is verbonden.':registrationError?'De registratie van het commando is mislukt. Controleer de installatierechten.':'Verbinding maken…'});
  }
  async function register() {
    if (closed || registering || !bot.isReady() || !guild()?.available) return status();
    if (registered) return status();
    registering=true;
    try {
      // Upsert uitsluitend onze eigen opdracht. Andere slashcommando’s blijven staan.
      await bot.rest.post(Routes.applicationGuildCommands(bot.user.id,guildId),{body:command});
      registered=true;
      registrationError=false;
    } catch { registrationError=true; }
    finally { registering=false; status(); }
  }
  bot.on(Events.ClientReady,register);
  bot.on(Events.GuildCreate,g=>{if(g.id===guildId) register();});
  bot.on(Events.GuildAvailable,g=>{if(g.id===guildId) register();});
  bot.on(Events.GuildDelete,g=>{if(g.id===guildId) {registered=false;status();}});
  bot.on(Events.GuildUnavailable,g=>{if(g.id===guildId) status();});
  bot.on(Events.ShardReconnecting,()=>{if(!closed) onStatus({state:'verbinden',detail:'Discord wordt opnieuw verbonden…'});});
  bot.on(Events.ShardResume,register);
  bot.on(Events.Error,()=>{if(!closed && !bot.isReady()) onStatus({state:'verbinden',detail:'Discord wordt opnieuw verbonden…'});});
  bot.on(Events.InteractionCreate,async i=>{
    if (closed || i.guildId!==guildId || i.user.bot || !ours(i,command.name)) return;
    await answer(bot,i,{onInteraction,MessageFlags,Routes});
  });
  const post=posting(bot,Routes);
  try { await bot.login(token); }
  catch(e) { closed=true;await bot.destroy().catch(()=>{});throw e; }
  return {
    inventory,
    async send(channel,payload,{id,nonce}={}) {
      if (closed || !registered || !canSend(guild()?.channels.cache.get(channel))) throw gone(10003);
      if (id) return bot.rest.patch(Routes.channelMessage(channel,id),{body:payload});
      return post(channel,payload,nonce);
    },
    async dm(userId,payload,{roleId,nonce,active}) {
      if (closed || !registered) throw gone(10003);
      return direct(bot,Routes,guildId,userId,{roleId,active:()=>!closed && active()},dest=>post(dest,payload,nonce));
    },
    async close() { closed=true; await bot.destroy(); }
  };
}

// Online versie: één bot voor alle allianties. Het commando staat wereldwijd geregistreerd en werkt
// alleen in servers. Elke alliantie koppelt haar eigen server; de bot leest geen berichten of ledenlijsten.
export async function connectAll({token,onInteraction,onGuilds=()=>{},onStatus=()=>{},createClient}) {
  const {Client,GatewayIntentBits,PermissionFlagsBits:P,Events,Routes,ChannelType,MessageFlags}=await import('discord.js');
  const bot=createClient?createClient(clientOptions(GatewayIntentBits)):new Client(clientOptions(GatewayIntentBits));
  let closed=false,registered=false;
  const guild=id=>bot.guilds.cache.get(id);
  async function register() {
    if (closed || registered || !bot.isReady()) return;
    try {
      await bot.rest.put(Routes.applicationCommands(bot.user.id),{body:[{...command,contexts:[0],integration_types:[0]}]});
      registered=true;
      onStatus({state:'online',botName:bot.user.username,appId:bot.user.id});
    } catch(e) {
      onStatus({state:'fout',detail:reason(e)});
      // Zonder geregistreerd commando bezorgt de bot niets; probeer het over een minuut opnieuw.
      setTimeout(register,60000).unref?.();
    }
  }
  bot.on(Events.ClientReady,()=>{register();onGuilds();});
  for (const ev of [Events.GuildCreate,Events.GuildDelete,Events.GuildUpdate,Events.GuildAvailable,Events.GuildUnavailable,
    Events.ChannelCreate,Events.ChannelUpdate,Events.ChannelDelete,Events.GuildRoleCreate,Events.GuildRoleUpdate,Events.GuildRoleDelete]) {
    bot.on(ev,()=>{if(!closed) onGuilds();});
  }
  bot.on(Events.ShardResume,()=>{register();onGuilds();});
  bot.on(Events.InteractionCreate,async i=>{
    if (closed || !i.guildId || i.user.bot || !ours(i,command.name)) return;
    // Server beheren of beheerder: nodig om de server aan een alliantie te koppelen.
    await answer(bot,i,{onInteraction,MessageFlags,Routes,extra:{manage:!!i.memberPermissions?.has(P.ManageGuild)}});
  });
  const post=posting(bot,Routes);
  try { await bot.login(token); }
  catch(e) { closed=true;await bot.destroy().catch(()=>{});throw e; }
  return {
    ready:()=>!closed && bot.isReady() && registered,
    botName:()=>bot.user?.username || '',
    appId:()=>bot.user?.id || '',
    // null als de bot niet (meer) op die server zit.
    inventory:id=>{const g=guild(id);return g && g.available!==false?inventoryOf(g,P,ChannelType).inventory():null;},
    async send(guildId,channel,payload,{id,nonce}={}) {
      if (closed || !inventoryOf(guild(guildId),P,ChannelType).canSend(guild(guildId)?.channels.cache.get(channel))) throw gone(10003);
      if (id) return bot.rest.patch(Routes.channelMessage(channel,id),{body:payload});
      return post(channel,payload,nonce);
    },
    async dm(guildId,userId,payload,{roleId,nonce,active}) {
      if (closed || !guild(guildId)) throw gone(10003);
      return direct(bot,Routes,guildId,userId,{roleId,active:()=>!closed && active()},dest=>post(dest,payload,nonce));
    },
    async close() { closed=true; await bot.destroy(); }
  };
}
