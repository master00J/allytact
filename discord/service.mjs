import { log,requireThat,validId } from '../domain.mjs';
import { TOPICS,BOT_LANGUAGES } from '../public/discord-options.js';
import { viewOf,clean,message } from './cards.mjs';
import { deliveries,mayPost } from './plan.mjs';
import { connect,reason,roomReason,snowflake } from './gateway.mjs';
import { secretStore } from './secret.mjs';
import { say,sayServer } from './text.mjs';
import { fresh,pinCode,denied,replyLang as langOf,canUse as allowed,respond } from './respond.mjs';
import { saveRoutes,saveLang,renamePlan,planRooms,adoptRooms,roomsOf,canArrange,review,outgoing } from './settings.mjs';

const leader=me=>requireThat(me?.approved && me.role==='leider','Dit kan alleen de leider beheren.',403);
const nowIso=()=>new Date().toISOString();
export function createDiscord({read,world,save,dir,offline=false,adapter=connect,secret=secretStore(dir),now=Date.now,host=()=>''}) {
  const view=()=>viewOf(read(),world(),now(),host(),config().lang || 'nl');
  const config=()=>read().discord || fresh();
  const limited=new Map(),codes=new Map(),interactions=new Map(),failed=new Map();
  let api=null,version=0,stopped=false,pumping=false,timer,rerun=false,retry=0,problem='';
  let status={state:'uit',detail:'Discord is uitgeschakeld.'};
  const online=()=>!offline && config().enabled && !!api && status.state==='online' && !stopped;
  const inventory=()=>api?.inventory() || {guildName:'',channels:[],roles:[]};
  function changed(who,what,label='Discord') {
    log(read(),who,'settings',what,label);
    read().rev++;
    save();
  }
  function ensure() {
    if (!read().discord) read().discord=fresh();
    return read().discord;
  }
  function cleanLinks() {
    const c=read().discord;
    if (!c) return;
    let dirty=false;
    const valid=id=>!!read().docs.members?.[id]?.data?.approved;
    for (const [k,v] of codes) if (v.until<=now() || !valid(v.memberId)) codes.delete(k);
    for (const [uid,l] of Object.entries(c.links)) {
      if (!valid(l.memberId)) { delete c.links[uid];dirty=true; }
    }
    for (const [uid,r] of Object.entries(c.pending || {})) {
      if (r.until<=now() || c.links[uid]) {delete c.pending[uid];dirty=true;}
    }
    for (const [k,v] of Object.entries(c.receipts)) if (v.expires && v.expires<now()) { delete c.receipts[k];dirty=true; }
    if (dirty) save();
  }
  function failedDelivery(key,e) {
    const count=Math.min((failed.get(key)?.count || 0)+1,7);
    failed.set(key,{count,until:now()+Math.min(900000,15000*2**count),reason:reason(e)});
  }
  function record(job,result) {
    const c=ensure();
    c.receipts[job.key]={messageId:result?.id,channel:job.channel,hash:job.hash,expires:job.expires || undefined,at:now()};
    c.lastSent=now();
    failed.delete(job.key);
    save();
  }
  async function pump() {
    if (!online()) return;
    if (pumping) { rerun=true;return; }
    pumping=true;
    const ver=version;
    try {
      cleanLinks();
      let count=0;
      const snapshot=view(),rev=read().rev;
      const pending=new Set();
      const open=inventory(),reach=new Set([...open.channels,...(open.voice || [])].map(ch=>ch.id));
      for (const job of deliveries(snapshot,{...config(),reach})) {
        if (version!==ver || !online()) break;
        // Na een wijziging opnieuw plannen voordat we de volgende melding delen.
        if (rev!==read().rev) { rerun=true;break; }
        pending.add(job.key);
        if (failed.get(job.key)?.until>now()) continue;
        if (++count>12) { wake(2000);break; }
        if (job.id && config().receipts[job.key]?.missing) continue;
        if (job.channel) {
          const room=inventory().channels.find(ch=>ch.id===job.channel);
          if (!mayPost(config(),job.key,room)) {
            failed.set(job.key,{until:now()+120000,count:1,reason:'Een kanaal is onbereikbaar of openbaar geworden. Controleer en bewaar de kanaalkeuzes opnieuw.'});
            continue;
          }
        }
        const nonce=[config().guildId,job.channel || job.uid,job.key];
        try {
          const result=job.uid?await api.dm(job.uid,job.payload,{nonce,roleId:config().roleId,
            active:()=>online() && ver===version && !!config().links[job.uid]?.dm && config().links[job.uid].memberId===job.memberId && !!read().docs.members?.[job.memberId]?.data?.approved
          }):await api.send(job.channel,job.payload,{nonce,id:job.id});
          if (ver===version) record(job,result);
        } catch(e) {
          if (ver!==version) break;
          if (job.id && e.code===10008) {
            config().receipts[job.key].missing=true;
            failed.delete(job.key);
            save();
          } else if (job.uid && [10007,50007].includes(e.code)) {
            const l=config().links[job.uid];
            if (l && l.memberId===job.memberId) { l.dm=0; l.warning=reason(e);save(); }
            failed.delete(job.key);
          } else failedDelivery(job.key,e);
        }
      }
      if (count<=12 && rev===read().rev) for (const k of failed.keys()) if (!pending.has(k)) failed.delete(k);
    } finally {
      pumping=false;
      if (rerun) { rerun=false;wake(); }
    }
  }
  function wake(delay=300) {
    if (timer || !online()) return;
    timer=setTimeout(()=>{timer=undefined;pump().catch(()=>{status.detail='Opslaan of bezorgen mislukt. Controleer het logboek.';});},delay);
    timer.unref();
  }
  const canUse=e=>online() && allowed(config(),e,snowflake);
  const replyLang=e=>langOf(e,config());
  function handle(e) {
    const lang=replyLang(e),L=(k,vars)=>say(lang,k,vars);
    if (!canUse(e)) return e.autocomplete?[]:message(L('hq'),L('roleCheck'));
    return respond(e,{db:read(),c:config(),v:view().as(lang),now:now(),codes,limited,
      once(id) {
        for (const [k,t] of interactions) if (t<=now()) interactions.delete(k);
        if (!snowflake(id) || interactions.has(id)) return false;
        interactions.set(id,now()+900000);
        return true;
      },
      save,changed,wrote(){save();wake();}});
  }
  function interact(event) {
    try { return handle(event); }
    catch (e) {
      const lang=replyLang(event);
      return event.autocomplete?[]:message(say(lang,'hq'),e.status && e.status<500?clean(sayServer(lang,e.message)):say(lang,'failed'),[],0xb13c31);
    }
  }
  async function disconnect() {
    ++version;
    clearTimeout(timer);
    timer=undefined;
    failed.clear();
    codes.clear();
    const old=api;
    api=null;
    status={state:'uit',detail:'Discord is uitgeschakeld.'};
    if (old) await old.close().catch(()=>{});
  }
  async function activate() {
    if (stopped || offline || !config().enabled) return;
    const ver=++version;
    retry=now()+120000;
    status={state:'verbinden',detail:'Verbinding met Discord maken…'};
    let token;
    try { token=secret.read(); } catch {}
    if (!token) { status={state:'fout',detail:'Het bottoken ontbreekt of kan niet worden geopend. Vul het opnieuw in.'};return; }
    try {
      const next=await adapter({token,guildId:config().guildId,lang:config().lang || 'nl',
        onStatus:s=>{
          if (ver!==version) return;
          status={...status,...s};
          if (s.state==='online') wake();
        },
        onInteraction:e=>ver===version?interact(e):denied(replyLang(e),config().lang || 'nl')});
      if (ver!==version) return await next.close();
      api=next;
      wake();
    } catch (e) {
      if (ver===version) status={state:'fout',retryable:!(e.status===401 || ['TokenInvalid','ERR_MODULE_NOT_FOUND'].includes(e.code)),detail:reason(e)};
    }
  }
  function summary(me) {
    const c=config(),l=Object.entries(c.links).find(([,x])=>x.memberId===me.id);
    const base={offline,state:offline?'offline':status.state==='online' && !api?'verbinden':status.state,online:online(),enabled:c.enabled,minutes:c.minutes,chat:!!c.chat,lang:c.lang || '',
      self:l?{name:l[1].name,dm:!!l[1].dm,warning:l[1].warning}:null};
    if (me.role!=='leider' || offline) return base;
    const info=inventory();
    return {...base,...info,detail:status.detail,botName:status.botName,appId:status.appId,
      guildId:c.guildId,roleId:c.roleId,pingRole:c.pingRole,digest:c.digest,reminders:c.reminders,
      channelsByTopic:Object.fromEntries(Object.entries(c.routes).map(([k,r])=>[k,r.channel])),
      rooms:roomsOf(c,info),arrange:canArrange(c,info),audience:c.audience || null,callouts:c.callouts!==false,
      tokenEnv:secret.env,hasToken:!!c.hasToken || secret.env,lastSent:c.lastSent,
      allowRequests:!!c.allowRequests,pending:Object.entries(c.pending || {}).filter(([,r])=>r.until>now()).map(([userId,r])=>({...r,userId})),
      links:Object.values(c.links).map(l=>({memberId:l.memberId,name:l.name,dm:!!l.dm,warning:l.warning})),
      unsent:failed.size,error:[...failed.values()][0]?.reason || problem};
  }
  let locked=false;
  async function manage(me,body,local) {
    leader(me);
    const c=ensure();
    if (body.action==='connect') {
      requireThat(local,'Stel de bot in op de pc waarop de tool draait.',403);
      const guildId=String(body.guildId || '').trim();
      requireThat(snowflake(guildId),'Vul het numerieke Discord-server-ID in.');
      requireThat(!c.guildId || guildId===c.guildId,'Gebruik eerst Koppeling wissen om veilig van server te wisselen.');
      const token=String(body.token || '').trim();
      requireThat(!token || !secret.env,'Het token staat in DISCORD_TOKEN. Laat het veld leeg.');
      requireThat(!token || /^[A-Za-z0-9._-]{30,250}$/.test(token),'Geef het bottoken op, zonder voorvoegsel of spaties.');
      requireThat(token || secret.env || c.hasToken,'Vul een bottoken in.');
      if (token) {
        try { secret.save(token); } catch { requireThat(false,'Het bottoken kon niet veilig worden bewaard. Controleer de lokale schrijfrechten.',500); }
      }
      await disconnect();
      if (c.guildId && !c.enabled) {
        for (const route of Object.values(c.routes)) route.since=now();
      }
      c.guildId=guildId;
      if (token) c.hasToken=true;
      c.enabled=true;
      changed(me.name,'Discord aangezet');
      activate().catch(()=>{});
      return summary(me);
    }
    if (body.action==='pause' || body.action==='forget') {
      requireThat(local,'Beheer de verbinding op de server-pc.',403);
      await disconnect();
      c.enabled=false;
      if (body.action==='forget') {
        try {secret.forget();} catch {requireThat(false,'Het token kon niet worden gewist. Controleer de lokale map.',500);}
        read().discord=fresh();
      }
      changed(me.name,body.action==='forget'?'Discord-koppeling gewist':'Discord gepauzeerd');
      return summary(me);
    }
    requireThat(online(),'Maak eerst verbinding met de Discord-server.');
    const inv=inventory();
    if (['approve','reject'].includes(body.action)) {
      const {request,memberId}=review(c,body,view().people,now());
      if (memberId) for (const [key,x] of codes) if (x.memberId===memberId) codes.delete(key);
      changed(me.name,body.action==='approve'?'Discord-koppeling goedgekeurd':'Discord-aanvraag geweigerd',request.player);
      return summary(me);
    }
    const lang=c.lang || 'nl';
    // Discord kan een nieuwe naam even laten wachten; daar wacht het dashboard niet op.
    const rename=()=>{
      if (c.lang===lang) return;
      problem='';
      Promise.all([api.names(c.lang),api.rename(renamePlan(c))]).catch(e=>{problem=roomReason(e);});
    };
    if (body.action==='lang') {
      saveLang(c,body.lang);
      changed(me.name,'Taal van de Discord-bot gewijzigd',BOT_LANGUAGES[c.lang]);
      rename();
      wake();
      return summary(me);
    }
    if (body.action==='routes') {
      saveRoutes(c,body,inv,now());
      failed.clear();
      changed(me.name,'Discord-kanalen bijgewerkt');
      rename();
      wake();
      return summary(me);
    }
    if (body.action==='channels') {
      // Rollen aanmaken en uitdelen kan alleen de online bot.
      const plan=planRooms(c,{...body,ranks:[]},inv),ver=version;
      requireThat(plan.rooms.length || plan.moves.length,'Alle gekozen kanalen bestaan al.',409);
      let result;
      try { result=await api.rooms(plan); }
      catch(e) { requireThat(false,roomReason(e),502); }
      requireThat(version===ver,'De verbinding is gewijzigd. Controleer Discord.');
      adoptRooms(c,result,plan,now());
      failed.clear();
      if (Object.keys(result.made).length) changed(me.name,'Discord-kanalen aangemaakt');
      rename();
      wake();
      if (result.error) requireThat(false,roomReason(result.error),502);
      return summary(me);
    }
    if (body.action==='retry') {
      failed.clear();wake();return summary(me);
    }
    if (body.action==='test' || body.action==='share') {
      const test=body.action==='test';
      const {dest,payload,key,hash}=outgoing(view(),c,inv,body);
      const ver=version,old=c.receipts[key];
      const messageId=old?.channel===dest && !old.missing?old.messageId:undefined;
      const nonce=key?[c.guildId,dest,key]:[c.guildId,dest,nowIso()];
      let result;
      try { result=await api.send(dest,payload,{nonce,id:messageId}); }
      catch(e) { requireThat(false,reason(e),502); }
      requireThat(version===ver,'De verbinding is gewijzigd. Controleer Discord.');
      if (key) record({key,channel:dest,hash},result);
      c.lastSent=now();
      changed(me.name,test?'Discord-test verstuurd':'gedeeld via Discord',test?'Testbericht':TOPICS[body.topic][0]);
      return summary(me);
    }
    requireThat(false,'Onbekende Discord-actie.');
  }
  async function request(me,body=null,local=false) {
    requireThat(me?.approved,'Alleen voor goedgekeurde leden.',403);
    if (!body) return summary(me);
    requireThat(!offline,'Discord is uitgeschakeld in de demo en in de offlinemodus.',403);
    const c=ensure();
    const target=String(body.memberId || me.id);
    if (body.action==='code' || body.action==='unlink' || body.action==='dm') {
      requireThat(me.id===target || me.role==='leider' && body.action!=='dm','Je mag alleen je eigen account beheren.',403);
      const m=read().docs.members?.[target]?.data;
      requireThat(validId(target) && m?.approved,'Kies een goedgekeurd lid.');
      const entry=Object.entries(c.links).find(([,l])=>l.memberId===target);
      if (body.action==='code') {
        requireThat(online(),'Maak eerst verbinding met Discord.');
        requireThat(!entry,'Dit lid is al gekoppeld.');
        for (const [k,r] of codes) if (r.memberId===target || r.until<now()) codes.delete(k);
        const pin=pinCode();
        codes.set(pin,{memberId:target,until:now()+900000});
        changed(me.name,'Discord-code aangemaakt',m.name);
        return {code:pin,minutes:15};
      }
      requireThat(entry,'Dit lid heeft nog geen Discord-koppeling.');
      if (body.action==='unlink') {
        delete c.links[entry[0]];
        changed(me.name,'Discord ontkoppeld',m.name);
      } else {
        entry[1].dm=body.enabled===true?now():0;
        delete entry[1].warning;
        changed(me.name,'Discord-privéberichten '+(entry[1].dm?'aan':'uit'),m.name);
      }
      return summary(me);
    }
    leader(me);
    requireThat(!locked,'Er loopt nog een Discord-actie. Probeer zo opnieuw.',409);
    try { locked=true;return await manage(me,body,local); }
    finally { locked=false; }
  }
  const clock=setInterval(()=>{
    if (status.retryable && !api && config().enabled && now()>=retry) activate().catch(()=>{});
    if (limited.size>200) for (const [k,t] of limited) if (t.at(-1)<now()-600000) limited.delete(k);
    wake();
  },15000);
  clock.unref();
  return {request,activate,pump,afterWrite:()=>{cleanLinks();wake();},async close(){stopped=true;clearInterval(clock);await disconnect();}};
}
