// De Allytact-bot voor de online versie. Eén langlopend proces bedient alle allianties: het leest
// de werkruimtes in Supabase, beantwoordt commando's en knoppen en verstuurt de meldingen.
// Start met bot.js. Draai er maar één tegelijk, anders kunnen meldingen dubbel aankomen.
import { randomBytes } from 'node:crypto';
import { log,markLeavers,requireThat } from '../domain.mjs';
import { hasAccess } from '../cloud/db.mjs';
import { hash,tidy,enqueue } from '../cloud/discord.mjs';
import { ROOMS as KINDS,OPTIONAL,RANKS,BOT_LANGUAGES,CLOUD_PERMISSIONS,botInvite } from '../public/discord-options.js';
import { viewOf,clean,message } from './cards.mjs';
import { help,howToTranslate } from './commands.mjs';
import { deliveries,mayPost,strayed,RANK,CHOICE } from './plan.mjs';
import { DO } from './window.mjs';
import { partnerCalls,partnerHelp } from '../cloud/coalition.mjs';
import { connectAll,reason,roomReason,snowflake } from './gateway.mjs';
import { peoplePlan,rankRole,tribeRole,tribeKey,who } from './people.mjs';
import { fresh,replyLang,canUse,respond } from './respond.mjs';
import { outgoing,planRooms,adoptRooms,renamePlan,rankNames,roomExample,saveLang } from './settings.mjs';
import { say,sayServer,botLang,localeLang,languageName,cmd } from './text.mjs';

// Servercode uit het dashboard: alliantie-ID, punt, geheime sleutel.
export const SERVER_CODE=/^([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\.([A-F0-9]{24})$/i;
// Keuzes voor wie de server net koppelde: de taal van de kanalen en wie ze ziet.
const ROOMS='ah:kanalen:';
const codesIn=state=>({
  get:pin=>state.secret?.discordCodes?.[hash(pin)],
  delete:pin=>{ if (state.secret?.discordCodes) delete state.secret.discordCodes[hash(pin)]; }
});
const entry=(guildId,allianceId,row={})=>({guildId,allianceId,team:null,receipts:row.receipts || {},failed:new Map(),
  lastSent:row.status?.lastSent || 0,problem:'',nameProblem:'',shown:'',unsaved:false,busy:new Set(),refused:new Map(),dressing:null,dressAt:0,spoken:null});

// translate vertaalt een bericht (zie translate.mjs). Zonder die functie bestaat Vertalen niet in Discord.
// site is het adres van het dashboard, voor de knop waarmee een lid zijn Discord-account koppelt.
export function createBot({store,token,site='https://www.allytact.com',translate=null,adapter=connectAll,now=Date.now,logger=console,every=5000}) {
  const guilds=new Map(),interactions=new Map(),limited=new Map(),maps=new Map(),coalitions=new Map(),making=new Map();
  let api=null,timer=null,running=null,stopped=false,linksAt=0,beatAt=0;
  const canTranslate=c=>!!translate && c?.translate!==false;
  let naming=null;

  // De dagkaart uit de database; het dashboard haalt hem op bij Travian.
  async function mapFor(team) {
    const offset=team.state.docs.settings?.alliance?.data?.tzOffset || 0;
    const source=team.world+':'+offset,hit=maps.get(source);
    if (hit && now()-hit.at<600000) return hit.world;
    let world=hit?.world || null;
    try { world=await store.map(team.world,offset) || world; } catch {}
    maps.set(source,{world,at:now()});
    return world;
  }
  // Hulpvragen van coalitiepartners en hun hulp op eigen oproepen. Elke 20 seconden de revisies; de inhoud alleen na een
  // wijziging. Bij een storing blijft de laatst bekende lijst staan.
  const allied=team=>coalitions.get(team.id)?.shared || {calls:[],help:{}};
  async function partnersFor(team) {
    const hit=coalitions.get(team.id);
    if (!store.coalitionRevs || hit && now()-hit.at<20000) return allied(team);
    let shared=allied(team);
    try {
      const revs=await store.coalitionRevs(team.id);
      const key=revs.map(r=>r.id+':'+r.revision).sort().join();
      if (!hit || hit.key!==key) {
        const rows=revs.length?await store.coalitions(team.id):[];
        shared={calls:partnerCalls(team.id,rows),help:partnerHelp(team.id,rows)};
      }
      coalitions.set(team.id,{at:now(),key,shared});
    } catch { coalitions.set(team.id,{...hit,at:now(),shared}); }
    return shared;
  }
  const viewFor=(team,world)=>{
    const {help,calls}=allied(team);
    const pledges=calls.flatMap(({alert,pledges})=>pledges.filter(p=>p.from===team.id && p.eta)
      .map(p=>({...p,memberId:p.mid,callId:p.alertId,arrival:alert.arrival})));
    return viewOf(team.state,world,now(),team.world,team.state.discord.lang || 'nl',new Map(),help,pledges);
  };
  async function sync(force=false) {
    if (force || !linksAt || now()-linksAt>30000) {
      const rows=await store.links(),seen=new Set();
      linksAt=now();
      for (const r of rows) {
        seen.add(r.guild_id);
        if (guilds.get(r.guild_id)?.allianceId!==r.alliance_id) guilds.set(r.guild_id,entry(r.guild_id,r.alliance_id,r));
      }
      for (const id of guilds.keys()) if (!seen.has(id)) guilds.delete(id);
    }
    const list=[...guilds.values()];
    const revs=await store.revisions([...new Set(list.map(g=>g.allianceId))]);
    for (const g of list) {
      const rev=revs.get(g.allianceId);
      if (rev===undefined) { guilds.delete(g.guildId);continue; }
      if (!g.team || g.team.revision+':'+g.team.billing_rev!==rev) g.team=await store.load(g.allianceId);
    }
  }
  // Lees, wijzig en bewaar met de revisie als slot. Bij een gelijktijdige wijziging opnieuw vanaf de database.
  // Commando's lezen altijd vers (fresh), zodat bijvoorbeeld een net gemaakte code meteen werkt.
  async function mutate(g,fn,fresh=false) {
    for (let attempt=0;attempt<4;attempt++) {
      const team=attempt || fresh || !g.team ? await store.load(g.allianceId) : g.team;
      requireThat(team,'Deze alliantie bestaat niet meer.',404);
      // Na een fout is g.team leeg. De foutmelding moet dan nog steeds in de taal van deze server.
      g.spoken=team.state.discord;
      let out;
      try { out=fn(team.state,team) || {}; }
      catch(e) { g.team=null;throw e; }
      if (!out.dirty) { g.team=team;return out.value; }
      try { await store.save(team);team.revision++;g.team=team;return out.value; }
      catch(e) { g.team=null;if (e.status!==409) throw e; }
    }
    requireThat(false,'Iemand heeft net iets gewijzigd. Controleer de nieuwe gegevens en probeer opnieuw.',409);
  }
  const unqueue=(g,ids)=>mutate(g,state=>{
    const list=state.discord?.outbox;
    if (!list?.some(i=>ids.has(i.id))) return {};
    state.discord.outbox=list.filter(i=>!ids.has(i.id));
    if (!state.discord.outbox.length) delete state.discord.outbox;
    return {dirty:true};
  });
  // Kanalen aanmaken en hernoemen. Per server één aanvraag tegelijk, zodat dubbel klikken geen dubbele kanalen geeft.
  function inTurn(g,work) {
    const job=(making.get(g.guildId) || Promise.resolve()).then(work);
    const settled=job.then(()=>{},()=>{});
    making.set(g.guildId,settled);
    settled.then(()=>{if (making.get(g.guildId)===settled) making.delete(g.guildId);});
    return job;
  }
  const rooms=(g,body)=>inTurn(g,()=>makeRooms(g,body));
  // De namen van kanalen en eigen rollen volgen de taal van de bot.
  const renames=g=>inTurn(g,async()=>{
    const team=await store.load(g.allianceId),c=team?.state.discord;
    if (!c?.enabled || c.guildId!==g.guildId || !hasAccess(team)) return;
    try { await api.rename(g.guildId,renamePlan(c)); }
    catch(e) { requireThat(false,roomReason(e),409); }
    if (!api.inventory(g.guildId)?.canRoles) return;
    try { for (const r of rankNames(c)) await api.role(g.guildId,{...r,own:true,renameOnly:true}); }
    catch(e) { requireThat(false,roomReason(Object.assign(e,{ranks:true})),409); }
  });
  async function makeRooms(g,body) {
    const team=await store.load(g.allianceId),c=team?.state.discord;
    requireThat(c?.enabled && c.guildId===g.guildId && hasAccess(team),'Koppel eerst je Discord-server.');
    const plan=planRooms(c,body,api.inventory(g.guildId));
    let result={made:{},groups:{},ranks:{}};
    if (plan.rooms.length || plan.moves.length || plan.ranks.length) {
      try { result=await api.rooms(g.guildId,plan); }
      catch(error) { result={...result,error}; }
    }
    const {made,groups,ranks={},error}=result;
    // Bewaar ook bij een fout wat er al staat, zodat een nieuwe poging alleen de rest aanmaakt.
    const all=await mutate(g,state=>{
      const c=state.discord;
      if (c?.guildId!==g.guildId) return {};
      if ((c.lang || 'nl')!==plan.lang) enqueue(c,{action:'names'},now());
      adoptRooms(c,{made,groups,ranks},plan,now());
      if (!error) delete c.setup;
      for (const [what,list] of [['Discord-rollen aangemaakt',ranks],['Discord-kanalen aangemaakt',made]]) if (Object.keys(list).length) {
        log(state,clean(body.by,60),'settings',what,clean(api.inventory(g.guildId)?.guildName,60));
        state.rev++;
      }
      return {dirty:true,value:{...Object.fromEntries(Object.entries(c.routes).map(([k,r])=>[k,r.channel])),...c.rooms}};
    },true);
    if (error) requireThat(false,roomReason(error),409);
    return {all:all || {},made,ranks};
  }
  // Het antwoord na het koppelen, in de taal van wie koppelde: kies de taal van de kanalen en wie ze ziet.
  function welcome(g,c,name,lang) {
    const L=(k,vars)=>say(lang,k,vars),inv=api.inventory(g.guildId),allowed=inv?.canCreate,ranks=allowed && inv.canRoles;
    const reply=message(L('srv.linked',{name:clean(name,50)}),[L('srv.lang',{lang:BOT_LANGUAGES[c.lang],ex:roomExample(c.lang)}),
      L('srv.linkedP',{cmd:cmd(c.lang,'koppel')}),...(ranks?[L('rooms.ranksP',{btn:L('rooms.ranks')})]:[]),L('srv.people'),...(allowed?[]:[L('rooms.right')])].join('\n\n'),[
      ...(ranks?[{type:2,style:1,label:L('rooms.ranks'),custom_id:ROOMS+'rollen'}]:[]),
      {type:2,style:2,label:L('rooms.everyone'),custom_id:ROOMS+'iedereen'},
      ...(allowed?[]:[{type:2,style:5,label:L('rooms.allow'),url:botInvite(api.appId(),g.guildId,CLOUD_PERMISSIONS)}])
    ],0x277f78);
    reply.components.unshift(
      {type:1,components:[{type:3,custom_id:ROOMS+'taal',options:Object.entries(BOT_LANGUAGES).map(([value,label])=>({label,value,default:value===c.lang}))}]},
      {type:1,components:[{type:6,custom_id:ROOMS+'leiding',placeholder:L('rooms.lead'),min_values:0,max_values:1,
        ...(c.setup?.lead?{default_values:[{id:c.setup.lead,type:'role'}]}:{})}]},
      {type:1,components:[{type:6,custom_id:ROOMS+'rol',placeholder:L('rooms.pick'),min_values:1,max_values:1}]});
    return reply;
  }
  // De keuze direct na het koppelen: een taal, de rol van de leiding, en dan een rol of iedereen op de server.
  async function pickRooms(g,e) {
    const team=await store.load(g.allianceId),c=team?.state.discord,lang=replyLang(e,c),L=(k,vars)=>say(lang,k,vars);
    const mine=c=>requireThat(e.manage && c?.guildId===e.guildId && c.setup?.by===e.userId && c.setup.until>now(),
      'Deze keuze is verlopen. Laat de kanalen aanmaken in het dashboard bij Discord.',409);
    mine(c);
    if (!hasAccess(team)) return message(L('hq'),L('expired'));
    if (!c.enabled) return message(L('hq'),L('paused'));
    if ([ROOMS+'taal',ROOMS+'leiding'].includes(e.key)) return mutate(g,state=>{
      mine(state.discord);
      // Een rolkeuze kan ook @everyone zijn, met het ID van de server. Dat is nooit de leiding.
      if (e.key===ROOMS+'taal') saveLang(state.discord,e.values?.[0]);
      else state.discord.setup.lead=e.values?.[0]===e.guildId?'':e.values?.[0] || '';
      return {dirty:true,value:welcome(g,state.discord,state.docs.settings?.alliance?.data?.name || '',replyLang(e,state.discord))};
    },true);
    // Met één knop maakt de bot ook de rollen: Leden voor wie gekoppeld is, en Leiding als daar nog geen rol voor gekozen is.
    const roles=e.key===ROOMS+'rollen',lead=c.setup.lead || (roles?'new:lead':'');
    const roleId=roles?'new:member':e.key===ROOMS+'rol'?e.values?.[0]:'';
    const {all,ranks}=await rooms(g,{topics:KINDS.filter(k=>!OPTIONAL.includes(k)),roleId,leadRole:lead,by:clean(e.name,60)+' · Discord',
      ranks:roles?Object.keys(RANKS).filter(k=>k!=='lead' || lead==='new:lead').map(key=>({key})):[],
      everyone:e.key===ROOMS+'iedereen' || roleId===e.guildId});
    return message(L('rooms.done'),KINDS.filter(k=>all[k]).map(k=>'<#'+all[k]+'> · '+L('dc.topic.'+k)).join('\n')
      +(Object.keys(ranks).length?'\n\n'+Object.entries(ranks).map(([k,id])=>'<@&'+id+'> · '+L('dc.rank.'+k+'.p')).join('\n')+'\n'+L('rooms.ranksMore'):'')
      +'\n\n'+L('rooms.next')+(lead?'':'\n\n'+L('rooms.noLead'))+(canTranslate(c)?'\n\n'+howToTranslate(lang,c.lang || 'nl'):''),[],0x277f78);
  }
  function context(team,c,e,world,flags) {
    const state=team.state,t=now();
    return {db:state,c,receipts:guilds.get(e.guildId)?.receipts,translate:canTranslate(c),v:viewFor(team,world).as(replyLang(e,c)),now:t,codes:codesIn(state),limited,
      once(id) {
        for (const [k,x] of interactions) if (x<=t) interactions.delete(k);
        return snowflake(id) && !interactions.has(id);
      },
      save(){flags.dirty=true;},
      // Eén persoonlijke link per Discord-account, een kwartier geldig. De database bewaart alleen een vingerafdruk.
      join(who) {
        const tries='join:'+who.uid,recent=(limited.get(tries) || []).filter(x=>t-x<600000);
        const box=(state.secret ||= {}).discordJoin ||= {},key=randomBytes(16).toString('hex');
        for (const [k,r] of Object.entries(box)) if (r.uid===who.uid || r.until<=t) delete box[k];
        if (recent.length>=6 || Object.keys(box).length>=200) return '';
        limited.set(tries,[...recent,t]);
        box[hash(key)]={...who,until:t+900000};
        flags.dirty=true;
        return site+'/app/?id='+team.id+'#discord='+key;
      },
      changed(who,what,label){log(state,who,'settings',what,label);state.rev++;flags.dirty=true;},
      wrote(){flags.dirty=true;}};
  }
  // Wie de server verliet en terugkwam, is naam en rollen kwijt. Dan mag de bot ze opnieuw geven. Was iemand er nog niet toen
  // de bot het probeerde, dan hoeft die niet op de volgende ronde te wachten.
  function returned(g,e) {
    if (e.joined && g.refused.get(e.userId)?.why==='gone') g.refused.delete(e.userId);
    if (e.joined>g.receipts[who(e.userId)]?.at && !g.dressing) delete g.receipts[who(e.userId)];
  }
  async function linked(g,e) {
    if (!g.team) g.team=await store.load(g.allianceId);
    const world=g.team?await mapFor(g.team):null;
    if (e.autocomplete) {
      const team=g.team,c=team?.state.discord;
      if (!c?.enabled || c.guildId!==e.guildId || !hasAccess(team) || !canUse(c,e,snowflake)) return [];
      return respond(e,context(team,c,e,world,{}));
    }
    // Een invulvenster moet er meteen staan. De gegevens in het geheugen zijn hoogstens enkele seconden oud, en bij het
    // bewaren telt weer de database. Ziet dit lid hier geen venster, dan volgt het gewone antwoord.
    if (e.instant) {
      const team=g.team,c=team?.state.discord;
      if (!c?.enabled || c.guildId!==e.guildId || !hasAccess(team) || !canUse(c,e,snowflake)) return null;
      return respond(e,context(team,c,e,world,{}));
    }
    const result=await mutate(g,(state,team)=>{
      const c=state.discord,lang=replyLang(e,c),L=(k,vars)=>say(lang,k,vars);
      if (!c || c.guildId!==e.guildId) return {value:message(L('hq'),L('srv.notLinked',{cmd:cmd(lang,'koppel')}))};
      requireThat(!(e.cmd==='koppel' && SERVER_CODE.test(String(e.args?.code || '').trim())),'Deze Discord-server is al aan een alliantie gekoppeld.',409);
      if (!hasAccess(team)) return {value:message(L('hq'),L('expired'))};
      if (!c.enabled) return {value:message(L('hq'),L('paused'))};
      if (!canUse(c,e,snowflake)) return {value:message(L('hq'),L('roleCheck'))};
      const flags={dirty:tidy(state,now())};
      const value=respond(e,context(team,c,e,world,flags));
      return {dirty:flags.dirty,value};
    },true);
    interactions.set(e.id,now()+900000);
    returned(g,e);
    return result;
  }
  // Een lid zet zelf de rol Verdedigers of Aanvallers aan of uit. Alleen gekoppelde leden, en nooit een rol met extra rechten.
  async function chooseRank(g,e) {
    if (!g.team) g.team=await store.load(g.allianceId);
    const state=g.team?.state,c=state?.discord,lang=replyLang(e,c),L=(k,vars)=>say(lang,k,vars),only=k=>message(L('hq'),L(k));
    const key=e.key.slice(RANK.length),member=state?.docs.members?.[c?.links?.[e.userId]?.memberId]?.data;
    // Zonder koppeling volgt de uitleg met de persoonlijke koppelknop, en na een pauze of zonder abonnement de gewone melding.
    if (!member?.approved || !c.enabled || c.guildId!==e.guildId || !hasAccess(g.team) || !canUse(c,e,snowflake)) return linked(g,{...e,key:DO.link});
    const role=CHOICE.includes(key) && rankRole(c,api.inventory(g.guildId),key);
    if (!role) return only('ranks.gone');
    const on=!e.roles?.includes(role.id);
    try { await api.give(g.guildId,e.userId,role.id,on); }
    catch(err) { requireThat(false,roomReason(Object.assign(err,{ranks:true})),409); }
    returned(g,e);
    // Onthoud het, zodat de rol na het ontkoppelen ook weggaat.
    const mine=g.receipts[who(e.userId)] ||= {at:now()};
    mine.ranks={...mine.ranks,[key]:role.id};
    if (!on) delete mine.ranks[key];
    await persist(g);
    return message(clean(role.name,80),L(on?'ranks.on':'ranks.off',{role:clean(role.name,80)}),[],0x277f78);
  }
  // Iemand koos Vertalen in het menu van een bericht. De vertaling is in de eigen taal van dat lid: zijn keuze bij de bot
  // of anders zijn Discord-taal, ook als de bot die taal zelf niet spreekt. Het hele antwoord volgt die taal.
  async function translated(g,e) {
    const team=g && (g.team || await store.load(g.allianceId)),c=team?.state.discord;
    const chosen=c?.links?.[e.userId]?.speaks,lang=chosen || botLang(e.locale) || replyLang(e,c),L=(k,vars)=>say(lang,k,vars),only=k=>message(L('tr.name'),L(k));
    if (!c || c.guildId!==e.guildId) return message(L('hq'),L('srv.notLinked',{cmd:cmd(lang,'koppel')}));
    if (!hasAccess(team)) return only('expired');
    if (!c.enabled) return only('paused');
    if (!canUse(c,e,snowflake)) return only('roleCheck');
    if (!canTranslate(c)) return only('tr.off');
    const {text,url}=e.translate;
    if (!text.trim()) return only('tr.empty');
    const to=chosen || localeLang(e.locale || lang);
    let result;
    try { result=await translate({text,locale:to,allianceId:g.allianceId,userId:e.userId}); }
    catch(err) { return only('tr.'+(['wait','day'].includes(err.why)?err.why:'fail')); }
    if (result.source===to || result.text===text.trim()) return only('tr.same');
    // De tekst is van een lid, niet van de bot: geen link die achter andere woorden schuilgaat.
    const words=result.text.replace(/\]\(/g,'] (');
    return message(languageName(lang,result.source)+' → '+languageName(lang,to),
      (words.length>3700?words.slice(0,3700)+'…':words)+'\n\n['+L('tr.original')+']('+url+')');
  }
  // Een nog niet gekoppelde server: alleen de servercode uit het dashboard werkt hier.
  async function unlinked(e) {
    const lang=botLang(e.locale) || 'en',L=(k,vars)=>say(lang,k,vars);
    if (e.autocomplete) return [];
    if (e.cmd==='help') return help(lang,!!translate);
    const found=e.cmd==='koppel' && SERVER_CODE.exec(String(e.args?.code || '').trim());
    if (!found) return message(L('hq'),L('srv.notLinked',{cmd:cmd(lang,'koppel')}));
    requireThat(e.manage,'Alleen iemand met het recht Server beheren kan deze server koppelen.',403);
    const tries='server:'+e.userId,recent=(limited.get(tries) || []).filter(t=>now()-t<600000);
    requireThat(recent.length<6,'Te veel pogingen. Wacht tien minuten.');
    limited.set(tries,[...recent,now()]);
    const g=entry(e.guildId,found[1].toLowerCase());
    const valid=state=>{const s=state?.secret?.discordServer;return !!s && s.until>now() && s.hash===hash(found[2].toUpperCase());};
    const team=await store.load(g.allianceId);
    requireThat(team && valid(team.state),'Deze servercode is ongeldig of verlopen.');
    requireThat(hasAccess(team),'Er is geen actief abonnement. Ga naar je account.',402);
    await store.link(e.guildId,g.allianceId);
    let reply;
    try {
      g.team=team;
      reply=await mutate(g,state=>{
        requireThat(valid(state),'Deze servercode is ongeldig of verlopen.');
        delete state.secret.discordServer;
        const {receipts,...settings}=fresh();
        state.discord={...settings,guildId:e.guildId,enabled:true,lang,setup:{by:e.userId,until:now()+1800000}};
        log(state,clean(e.name,60)+' · Discord','settings','Discord-server gekoppeld',clean(api?.inventory(e.guildId)?.guildName,60));
        state.rev++;
        return {dirty:true,value:welcome(g,state.discord,state.docs.settings?.alliance?.data?.name || '',lang)};
      });
    } catch(err) {
      await store.unlink(e.guildId).catch(()=>{});
      throw err;
    }
    limited.delete(tries);
    guilds.set(e.guildId,g);
    return reply;
  }
  async function interact(e) {
    try {
      if (!linksAt) await sync(true);
      const g=guilds.get(e.guildId);
      if (e.translate) return await translated(g,e);
      if (g && e.key?.startsWith(ROOMS)) return await pickRooms(g,e);
      if (g && e.key?.startsWith(RANK)) return await chooseRank(g,e);
      return await (g?linked(g,e):unlinked(e));
    } catch(err) {
      const g=guilds.get(e.guildId),lang=replyLang(e,g?.team?.state.discord || g?.spoken);
      return e.autocomplete?[]:message(say(lang,'hq'),err.status && err.status<500?clean(sayServer(lang,err.message)):say(lang,'failed'),[],0xb13c31);
    }
  }

  function failedDelivery(g,key,e) {
    const count=Math.min((g.failed.get(key)?.count || 0)+1,7);
    g.failed.set(key,{count,until:now()+Math.min(900000,15000*2**count),reason:reason(e)});
  }
  async function persist(g) {
    try { await store.receipts(g.guildId,g.receipts);g.unsaved=false; } catch { g.unsaved=true; }
  }
  async function record(g,job,result) {
    g.receipts[job.key]={messageId:result?.id,channel:job.channel,hash:job.hash,expires:job.expires || undefined,at:now()};
    g.lastSent=now();
    g.failed.delete(job.key);
    await persist(g);
  }
  const stillLinked=(g,job)=>{
    const s=g.team?.state,l=s?.discord?.links?.[job.uid];
    return !stopped && !!l?.dm && l.memberId===job.memberId && !!s.docs.members?.[job.memberId]?.data?.approved;
  };
  // Kanalen aanmaken of hernoemen op verzoek van het dashboard. Dit loopt los van de ronde langs alle allianties, want Discord
  // kan een server laten wachten. De aanvraag blijft in de wachtrij tot hij klaar is, ook na een herstart.
  // Elk houdt zijn eigen melding: gelukt hernoemen wist niet dat het aanmaken bleef steken.
  const later={channels:rooms,names:renames};
  function roomsLater(g,item) {
    const field=item.action==='names'?'nameProblem':'problem';
    g.busy.add(item.id);
    later[item.action](g,item).then(()=>{g[field]='';},e=>{
      if (!(e.status && e.status<500)) throw e;
      g[field]=e.message;
    }).then(()=>unqueue(g,new Set([item.id]))).catch(e=>logger.warn('Kanalen bijwerken mislukt:',e?.code || e?.status || e?.name))
      .finally(()=>g.busy.delete(item.id));
  }
  // Testberichten en direct delen uit het dashboard.
  async function outbox(g,inv) {
    const team=g.team,c=team.state.discord,items=c.outbox.filter(i=>!g.busy.has(i.id)).slice(0,10);
    for (const item of items) if (later[item.action]) roomsLater(g,item);
    const direct=items.filter(i=>!later[i.action]);
    if (!direct.length) return;
    await partnersFor(team);
    const v=viewFor(team,await mapFor(team));
    for (const item of direct) {
      if (item.action==='retry') { g.failed.clear();g.refused.clear();g.dressAt=0;g.problem=g.nameProblem='';continue; }
      try {
        const {dest,payload,key,hash:sig}=outgoing(v,c,inv,item);
        const old=key && g.receipts[key];
        const id=old?.channel===dest && !old.missing?old.messageId:undefined;
        const result=await api.send(g.guildId,dest,payload,{nonce:key?[g.guildId,dest,key]:[g.guildId,dest,item.id],id});
        if (key) await record(g,{key,channel:dest,hash:sig},result);
        g.lastSent=now();g.problem='';
      } catch(e) { g.problem=e.status && e.status<500?e.message:reason(e); }
    }
    await unqueue(g,new Set(direct.map(i=>i.id)));
  }
  // Naam en volksrol van gekoppelde leden. Dit loopt los van de ronde langs alle allianties, want Discord laat zulke
  // wijzigingen maar langzaam toe. Per keer een paar leden; de volgende ronde pakt de rest.
  function dressLater(g,world,inv) {
    const {state}=g.team,c=state.discord;
    if (g.dressing || g.dressAt>now()) return;
    for (const [uid,r] of g.refused) if (r.until<=now() || !c.links?.[uid] && !c.kicks?.[uid]) g.refused.delete(uid);
    const jobs=peoplePlan(state,world,c,g.receipts,inv).filter(j=>!g.refused.has(j.uid)).slice(0,10);
    const lang=c.lang || 'nl',old=c.tribes!==false && inv.canRoles?Object.keys(g.receipts).filter(k=>k.startsWith('tribe:') && g.receipts[k].own && g.receipts[k].lang!==lang):[];
    if (!jobs.length && !old.length) return;
    g.dressing=dress(g,jobs,lang,old.map(k=>Number(k.slice(6)))).catch(e=>{
      g.dressAt=now()+60000;
      logger.warn('Namen en rollen bijwerken mislukt:',e?.code || e?.status || e?.name);
    }).finally(()=>{g.dressing=null;});
  }
  async function dress(g,jobs,lang,old) {
    const roles=new Map();
    async function role(tribe) {
      if (!roles.has(tribe)) {
        const had=g.receipts[tribeKey(tribe)];
        const r=await api.role(g.guildId,{...tribeRole(lang,tribe),id:had?.id,own:had?.own});
        roles.set(tribe,r.id);
        g.receipts[tribeKey(tribe)]={id:r.id,own:r.own,lang};
      }
      return roles.get(tribe);
    }
    // Een weigering geldt voor dit lid en blokkeert de anderen niet; een storing stopt de ronde en komt later terug.
    const no=e=>[10007,10011,10013,30005,50013].includes(e?.code) || e?.status>=400 && e.status<500 && ![401,429].includes(e.status);
    const WHY={50013:'above',30005:'full',10007:'gone',10013:'gone',60003:'mfa'};
    async function attempt(uid,fn) {
      try { await fn();return true; }
      catch(e) {
        if (!no(e)) throw e;
        g.refused.set(uid,{until:now()+600000,why:WHY[e.code] || ''});
        if (!WHY[e.code]) logger.warn('Discord weigerde een naam of rol:',e.code || e.status);
        return false;
      }
    }
    try {
      for (const tribe of old) {
        const had=g.receipts[tribeKey(tribe)];
        try { await api.role(g.guildId,{...tribeRole(lang,tribe),id:had.id,own:true,renameOnly:true}); } catch(e) { if (!no(e)) throw e; }
        had.lang=lang;
      }
      for (const {uid,nick,tribe,give=[],take=[],leave,kick,roles:last} of jobs) {
        if (stopped) return;
        if (kick) {
          // Intussen kan de leider dit lid weer hebben toegelaten.
          if (!g.team?.state.discord?.kicks?.[uid] || !await attempt(uid,()=>api.kick(g.guildId,uid,say(lang,'left.why')))) continue;
          await mutate(g,state=>{
            const k=state.discord?.kicks?.[uid];
            if (!k) return {};
            delete state.discord.kicks[uid];
            log(state,'Discord','members','van de Discord-server verwijderd',k.name);
            state.rev++;
            return {dirty:true};
          });
          continue;
        }
        if (leave) {
          for (const id of last) await attempt(uid,()=>api.give(g.guildId,uid,id,false));
          delete g.receipts[who(uid)];
          await persist(g);
          continue;
        }
        const done=x=>Object.assign(g.receipts[who(uid)] ||= {},x,{at:now()});
        if (nick && await attempt(uid,()=>api.nick(g.guildId,uid,nick))) done({nick});
        if (tribe && g.refused.get(uid)?.why!=='gone') await attempt(uid,async()=>{
          const next=await role(tribe),before=g.receipts[who(uid)]?.role;
          await api.give(g.guildId,uid,next);
          done({tribe,role:next});
          if (before && before!==next) await api.give(g.guildId,uid,before,false);
        });
        for (const [key,id,on] of [...give.map(x=>[...x,true]),...take.map(x=>[...x,false])]) {
          if (g.refused.get(uid)?.why==='gone') break;
          await attempt(uid,async()=>{
            await api.give(g.guildId,uid,id,on);
            const ranks={...g.receipts[who(uid)]?.ranks,[key]:id};
            if (!on) delete ranks[key];
            done({ranks});
          });
        }
        await persist(g);
      }
    } finally { if (old.length) await persist(g); }
  }
  async function pump(g) {
    const usable=team=>{const c=team?.state.discord;return !!c?.enabled && c.guildId===g.guildId && hasAccess(team);};
    if (!api?.ready() || !usable(g.team)) return;
    const inv=api.inventory(g.guildId);
    if (!inv) return;
    // De bot vergelijkt de leden zelf ook met de laatste dagkaart, zodat een vertrek telt zonder dat iemand het dashboard opent.
    const map=await mapFor(g.team),left=({state,owner_id},dry)=>{
      const id=state.auth[owner_id]?.memberId,me=state.docs.members?.[id]?.data;
      return !!me && markLeavers(state,map,{...me,id},id,dry,now());
    };
    if (left(g.team,true)) await mutate(g,(state,team)=>({dirty:left(team,false)}));
    if (g.team && tidy(g.team.state,now(),true)) await mutate(g,state=>({dirty:tidy(state,now())}));
    if (g.team?.state.discord?.outbox?.length) await outbox(g,inv);
    const team=g.team,c=team?.state.discord;
    if (!usable(team)) return;
    const partners=(await partnersFor(team)).calls,world=await mapFor(team),v=viewFor(team,world);
    // De bot kan iemand al verwijderd hebben voordat het bericht daarover vertrekt.
    const kicks=Object.fromEntries(Object.entries(c.kicks || {}).filter(([uid])=>uid!==inv.owner));
    dressLater(g,world,inv);
    // Verlopen bewijzen en kaarten in een kanaal dat niet meer voor dit onderwerp gekozen is.
    let stale=false;
    for (const [k,r] of Object.entries(g.receipts)) {
      if (r.expires && r.expires<now() || strayed(c,k,r)) { delete g.receipts[k];stale=true; }
    }
    if (stale) await persist(g);
    let count=0;
    const pending=new Set();
    const reach=new Set([...inv.channels,...(inv.voice || [])].map(ch=>ch.id));
    for (const job of deliveries(v,{...c,kicks,canKick:inv.canKick,receipts:g.receipts,partners,reach})) {
      pending.add(job.key);
      if (g.failed.get(job.key)?.until>now()) continue;
      if (++count>12) break;
      if (job.id && g.receipts[job.key]?.missing) continue;
      if (job.channel) {
        const room=inv.channels.find(ch=>ch.id===job.channel);
        if (!mayPost(c,job.key,room)) {
          g.failed.set(job.key,{until:now()+120000,count:1,reason:'Een kanaal is onbereikbaar of openbaar geworden. Controleer en bewaar de kanaalkeuzes opnieuw.'});
          continue;
        }
      }
      const nonce=[g.guildId,job.channel || job.uid,job.key];
      let result;
      try {
        result=job.uid?await api.dm(g.guildId,job.uid,job.payload,{nonce,roleId:c.roleId,active:()=>stillLinked(g,job)})
          :await api.send(g.guildId,job.channel,job.payload,{nonce,id:job.id});
      } catch(e) {
        if (job.id && e.code===10008) {
          g.receipts[job.key].missing=true;
          g.failed.delete(job.key);
          await persist(g);
        } else if (job.uid && [10007,50007].includes(e.code)) {
          g.failed.delete(job.key);
          await mutate(g,state=>{
            const l=state.discord?.links?.[job.uid];
            if (!l || l.memberId!==job.memberId) return {};
            l.dm=0;l.warning=reason(e);
            return {dirty:true};
          }).catch(()=>{});
        } else failedDelivery(g,job.key,e);
        continue;
      }
      await record(g,job,result);
    }
    if (count<=12) for (const k of g.failed.keys()) if (!pending.has(k)) g.failed.delete(k);
  }
  // Wat het dashboard over de server toont: kanalen, rollen, status en een teken van leven.
  async function report() {
    if (!api?.ready()) return;
    const at=new Date(now()).toISOString();
    for (const g of guilds.values()) {
      if (g.unsaved) await persist(g);
      const inventory=api.inventory(g.guildId) || {missing:true,guildName:'',channels:[],roles:[]};
      const first=[...g.failed.values()][0];
      const status={unsent:g.failed.size,error:first?.reason || g.problem || g.nameProblem || '',lastSent:g.lastSent || 0,botName:api.botName(),translate:!!translate,
        names:Object.fromEntries([...g.refused].filter(([uid,r])=>uid && r.why).map(([uid,r])=>[uid,r.why]))};
      const shown=JSON.stringify([inventory,status]);
      if (shown===g.shown) continue;
      await store.status(g.guildId,{inventory,status,seen_at:at});
      g.shown=shown;
    }
    if (now()-beatAt>=60000) { await store.heartbeat([...guilds.keys()],at);beatAt=now(); }
  }
  // De commando's staan op elke server in de taal van de bot. Dit loopt los van de ronde langs alle allianties, want
  // Discord kan ons laten wachten. Een server zonder alliantie krijgt geen vaste taal.
  function nameCommands() {
    if (!api?.ready()) return;
    const langs=new Map([...guilds.values()].map(g=>[g.guildId,g.team?g.team.state.discord?.lang || 'nl':null]));
    naming=api.names(id=>langs.has(id)?langs.get(id):'').catch(e=>logger.warn('Commando’s bijwerken mislukt:',e?.code || e?.status || e?.name));
  }
  async function run() {
    if (limited.size>500) for (const [k,t] of limited) if (!t.some(x=>now()-x<600000)) limited.delete(k);
    try {
      await sync();
      nameCommands();
      for (const g of [...guilds.values()]) {
        try { await pump(g); }
        catch(e) { logger.warn('Bezorgen mislukt voor een Discord-server:',e?.code || e?.status || e?.name); }
      }
      await report();
    } catch(e) { logger.warn('Database niet bereikbaar:',e?.status || e?.code || e?.name); }
  }
  // Nooit twee rondes tegelijk; wie tijdens een ronde vraagt, wacht op die ronde.
  function tick() {
    if (stopped) return Promise.resolve();
    running ||= run().finally(()=>{running=null;});
    return running;
  }
  async function start() {
    api=await adapter({token,translate:!!translate,onInteraction:interact,onStatus:s=>{
      if (s.state==='online') logger.log('Allytact-bot online als '+s.botName+'. Gekoppelde servers: '+guilds.size+'.');
      else if (s.detail) logger.warn('Discord: '+s.detail);
    }});
    await sync(true).catch(e=>logger.warn('Database niet bereikbaar:',e?.status || e?.code || e?.name));
    timer=setInterval(tick,every);
    tick();
    return api;
  }
  async function stop() {
    stopped=true;
    clearInterval(timer);
    await running?.catch(()=>{});
    await api?.close();
  }
  // Wacht tot lopende aanvragen voor kanalen en commando's klaar zijn.
  const settled=async()=>{
    while (making.size || [...guilds.values()].some(g=>g.busy.size || g.dressing)) await new Promise(r=>setTimeout(r,5));
    await naming;
  };
  return {start,stop,tick,sync,interact,settled,pump:id=>pump(guilds.get(id)),guilds};
}

// Start met de omgevingsvariabelen. Het token en de databasesleutel worden nooit gelogd.
// DISCORD_BOT_TOKEN is dezelfde waarde onder de naam die veel Pterodactyl-eggs gebruiken.
export async function startBot(env=process.env,{logger=console}={}) {
  const token=(env.DISCORD_TOKEN || env.DISCORD_BOT_TOKEN || '').trim();
  const missing=[...(token?[]:['DISCORD_TOKEN']),...['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY'].filter(k=>!env[k]?.trim())];
  if (missing.length) throw new Error('Vul eerst in: '+missing.join(', '));
  const {database}=await import('../cloud/db.mjs');
  const {discordStore}=await import('../cloud/discord-store.mjs');
  // Zonder sleutel van Anthropic werkt alles behalve het vertalen van berichten.
  const apiKey=env.ANTHROPIC_API_KEY?.trim();
  const translate=apiKey?(await import('./translate.mjs')).createTranslator({apiKey,logger}):null;
  logger.log('Vertalen staat '+(translate?'aan.':'uit, want ANTHROPIC_API_KEY ontbreekt.'));
  const site=env.APP_URL?.trim().replace(/\/+$/,'');
  const bot=createBot({store:discordStore(database(env)),token,translate,logger,...(/^https:/.test(site)?{site}:{})});
  await bot.start();
  return bot;
}
