import { randomBytes } from 'node:crypto';
import { applyOps,log,requireThat,validId } from '../domain.mjs';
import { TOPICS } from '../public/discord-options.js';
import { viewOf,clean,message,signature } from './cards.mjs';
import { execute,help,autocomplete } from './commands.mjs';
import { deliveries,shareable } from './plan.mjs';
import { connect,reason,snowflake } from './gateway.mjs';
import { secretStore } from './secret.mjs';
import { say,botLang,cmd,BOT_LANGS } from './text.mjs';
import { translateServer } from '../public/server-text.js';

const fresh=()=>({enabled:false,guildId:'',routes:{},links:{},receipts:{},minutes:10,digest:'08:00',roleId:'',pingRole:'',reminders:false,chat:false,allowRequests:false,pending:{}});
const code=()=>randomBytes(8).toString('hex').toUpperCase();
const leader=me=>requireThat(me?.approved && me.role==='leider','Dit kan alleen de leider beheren.',403);
const nowIso=()=>new Date().toISOString();
const denied=(lang='nl')=>message(say(lang,'hq'),say(lang,'denied',{cmd:cmd(lang,'koppel')}),[],0xa84335);
export function createDiscord({read,world,save,dir,offline=false,adapter=connect,secret=secretStore(dir),now=Date.now,host=()=>''}) {
  const view=()=>viewOf(read(),world(),now(),host(),config().lang || 'nl');
  const config=()=>read().discord || fresh();
  const limited=new Map(),codes=new Map(),interactions=new Map(),failed=new Map();
  let api=null,version=0,stopped=false,pumping=false,timer,rerun=false,retry=0;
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
      for (const job of deliveries(snapshot,config())) {
        if (version!==ver || !online()) break;
        // Na een wijziging opnieuw plannen voordat we de volgende melding delen.
        if (rev!==read().rev) { rerun=true;break; }
        pending.add(job.key);
        if (failed.get(job.key)?.until>now()) continue;
        if (++count>12) { wake(2000);break; }
        if (job.id && config().receipts[job.key]?.missing) continue;
        if (job.channel) {
          const room=inventory().channels.find(ch=>ch.id===job.channel);
          const topic=job.key.startsWith('day:')?'report':job.key.split(':')[job.key.startsWith('remind:')?1:0];
          if (!room || room.public && !config().routes[topic]?.publicOK) {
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
  function canUse(e) {
    const c=config();
    return online() && e.guildId===c.guildId && snowflake(e.userId) && (!c.roleId || e.roles?.includes(c.roleId));
  }
  // Antwoorden volgen de Discord-taal van het lid, anders de taal van de alliantie.
  const replyLang=e=>botLang(e.locale) || config().lang || 'nl';
  function handle(e) {
    const lang=replyLang(e),L=(k,vars)=>say(lang,k,vars);
    if (!canUse(e)) return e.autocomplete?[]:message(L('hq'),L('roleCheck'));
    const c=config(),uid=e.userId,link=c.links[uid],v=view().as(lang);
    // Privéberichten gebruiken de laatst bekende Discord-taal van het lid.
    if (link && botLang(e.locale) && link.lang!==botLang(e.locale)) { link.lang=botLang(e.locale);save(); }
    const m=link && v.get('members',link.memberId);
    const me=m?.approved?{id:link.memberId,...m}:null;
    if (e.autocomplete) return me?autocomplete(v,me,e.cmd,e.autocomplete.field,e.autocomplete.input):[];
    if (e.cmd==='help') return help(lang);
    const key=e.id;
    for (const [k,t] of interactions) if (t<=now()) interactions.delete(k);
    if (!snowflake(key) || interactions.has(key)) return message(L('hq'),L('handled'));
    interactions.set(key,now()+900000);
    if (e.cmd==='koppel') {
      const rate=limited.get(uid) || [];
      const recent=rate.filter(t=>now()-t<600000);
      requireThat(recent.length<6,'Te veel pogingen. Wacht tien minuten.');
      limited.set(uid,[...recent,now()]);
      requireThat(!link,'Je bent al gekoppeld. Ontkoppel eerst je huidige account.');
      const pin=String(e.args?.code || '').trim().toUpperCase();
      const player=String(e.args?.spelernaam || '').trim();
      if (!pin) {
        requireThat(c.allowRequests,'Vraag de leider om een persoonlijke Discord-code.');
        requireThat(player.length>=2 && player.length<=40,'Vul je spelernaam in om een koppeling aan te vragen.');
        c.pending ||= {};
        requireThat(c.pending[uid] || Object.keys(c.pending).length<120,'Er zijn te veel aanvragen. Neem contact op met de leider.');
        c.pending[uid]={id:code(),name:clean(e.name,60),player,at:now(),until:now()+7*86400000};
        changed('Discord','koppeling aangevraagd',player);
        return message(L('reqTitle'),L('reqP',{cmd:cmd(lang,'overzicht')}));
      }
      requireThat(!player,'Gebruik een code of een spelernaam, niet beide.');
      const request=codes.get(pin);
      const target=request && v.get('members',request.memberId);
      requireThat(target?.approved && request.until>now() && !Object.values(c.links).some(l=>l.memberId===request.memberId),'Deze Discord-code is ongeldig of verlopen.');
      codes.delete(pin);limited.delete(uid);
      if (c.pending) delete c.pending[uid];
      c.links[uid]={memberId:request.memberId,name:clean(e.name,60),at:now(),dm:0,...(botLang(e.locale)?{lang:botLang(e.locale)}:{})};
      changed(target.name,'Discord gekoppeld',target.name);
      return message(L('linked',{name:clean(target.name)}),L('linkedP',{overview:cmd(lang,'overzicht'),dm:cmd(lang,'meldingen')}));
    }
    if (!me) return denied(lang);
    if (e.cmd==='ontkoppel') {
      delete c.links[uid];
      changed(me.name,'Discord ontkoppeld',me.name);
      return message(L('hq'),L('unlinked'));
    }
    if (e.cmd==='meldingen') {
      link.dm=e.args?.keuze==='aan'?now():0;
      delete link.warning;
      changed(me.name,'privéberichten '+(link.dm?'aan':'uit'),me.name);
      return message(L('hq'),L(link.dm?'dmOn':'dmOff'));
    }
    const result=execute({v,me,chat:c.chat,cmd:e.cmd,args:e.args,key:e.key,write:ops=>{
      applyOps(read(),me,ops);
      // Markeer de bron, zonder het Discord-token, de code of de opdracht te loggen.
      read().activity[0].who=me.name+' · Discord';
      save();wake();
    }});
    return result;
  }
  function interact(event) {
    try { return handle(event); }
    catch (e) {
      const lang=replyLang(event);
      return event.autocomplete?[]:message(say(lang,'hq'),e.status && e.status<500?clean(translateServer(e.message,lang)):say(lang,'failed'),[],0xb13c31);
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
      const next=await adapter({token,guildId:config().guildId,
        onStatus:s=>{
          if (ver!==version) return;
          status={...status,...s};
          if (s.state==='online') wake();
        },
        onInteraction:e=>ver===version?interact(e):denied(replyLang(e))});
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
      tokenEnv:secret.env,hasToken:!!c.hasToken || secret.env,lastSent:c.lastSent,
      allowRequests:!!c.allowRequests,pending:Object.entries(c.pending || {}).filter(([,r])=>r.until>now()).map(([userId,r])=>({...r,userId})),
      links:Object.values(c.links).map(l=>({memberId:l.memberId,name:l.name,dm:!!l.dm,warning:l.warning})),
      unsent:failed.size,error:[...failed.values()][0]?.reason};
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
    const channel=id=>inv.channels.find(x=>x.id===id);
    const role=id=>inv.roles.find(x=>x.id===id);
    if (['approve','reject'].includes(body.action)) {
      const entry=Object.entries(c.pending || {}).find(([,r])=>r.id===body.id);
      requireThat(entry && entry[1].until>now(),'Deze aanvraag is gewijzigd of verlopen.',409);
      const [uid,request]=entry;
      if (body.action==='approve') {
        requireThat(c.allowRequests && body.checked===true,'Controleer eerst de identiteit buiten Discord.');
        const match=view().people.find(m=>m.id===body.memberId && m.managed && m.role==='lid' && m.name.trim().toLowerCase()===request.player.toLowerCase());
        requireThat(match && !c.links[uid] && !Object.values(c.links).some(x=>x.memberId===match.id),'Kies het gelijknamige, ongekoppelde beheerprofiel met de rol Lid.');
        for (const [key,x] of codes) if (x.memberId===match.id) codes.delete(key);
        c.links[uid]={memberId:match.id,name:request.name,at:now(),dm:0};
      }
      delete c.pending[uid];
      changed(me.name,body.action==='approve'?'Discord-koppeling goedgekeurd':'Discord-aanvraag geweigerd',request.player);
      return summary(me);
    }
    if (body.action==='routes') {
      const routes={};
      const incoming=body.channelsByTopic;
      requireThat(incoming && typeof incoming==='object' && !Array.isArray(incoming),'Kies per onderwerp een kanaal.');
      for (const [k,id] of Object.entries(incoming)) {
        if (!id) continue;
        requireThat(Object.hasOwn(TOPICS,k) && channel(id),'Een gekozen kanaal is niet beschikbaar.');
        requireThat(!channel(id).public || body.publicOK===true,'Bevestig de zichtbaarheid van openbare kanalen.');
        routes[k]={channel:id,since:c.routes[k]?.channel===id?c.routes[k].since:now(),publicOK:!!channel(id).public && body.publicOK===true};
      }
      requireThat(!body.roleId || role(body.roleId),'De vereiste Discord-rol bestaat niet.');
      requireThat(!body.pingRole || routes.defense && role(body.pingRole)?.mentionable,'Kies een vermeldbare rol en een verdedigingskanaal.');
      requireThat([1,5,10,15,30,60].includes(body.minutes) && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.digest),'Kies een geldige tijd en waarschuwingstermijn.');
      requireThat(!body.lang || BOT_LANGS.includes(body.lang),'Kies een taal voor de bot.');
      for (const [k,old] of Object.entries(c.routes)) {
        if (old.channel===routes[k]?.channel) continue;
        for (const key of Object.keys(c.receipts)) if (key.startsWith(k+':') || key.startsWith('remind:'+k+':')) delete c.receipts[key];
      }
      Object.assign(c,{routes,lang:body.lang || c.lang || 'nl',roleId:body.roleId || '',pingRole:body.pingRole || '',minutes:body.minutes,digest:body.digest,reminders:!!body.reminders,chat:body.chat===true,allowRequests:body.allowRequests===true});
      failed.clear();
      changed(me.name,'Discord-kanalen bijgewerkt');
      wake();
      return summary(me);
    }
    if (body.action==='retry') {
      failed.clear();wake();return summary(me);
    }
    if (body.action==='test' || body.action==='share') {
      const test=body.action==='test',topic=body.topic,id=body.id;
      const dest=test?body.channel:c.routes[topic]?.channel;
      requireThat(channel(dest),'Kies eerst een beschikbaar kanaal.');
      requireThat(test || !channel(dest).public || c.routes[topic]?.publicOK,'Dit kanaal is openbaar geworden. Controleer de kanaalkeuzes opnieuw.');
      const v=view();
      let payload,key,hash;
      if (test) payload=message(v.L('hq'),v.L('test'));
      else if (topic==='report') payload=v.report();
      else {
        const d=validId(id) && v.list(topic).find(r=>r.id===id);
        requireThat(shareable(topic,d) && v.current(topic,d),'Dit onderwerp kan niet worden gedeeld.');
        payload=v.card(topic,d);
        key=topic+':'+id;
        hash=signature(payload);
      }
      const ver=version,old=c.receipts[key];
      const messageId=old?.channel===dest && !old.missing?old.messageId:undefined;
      const nonce=key?[c.guildId,dest,key]:[c.guildId,dest,nowIso()];
      let result;
      try { result=await api.send(dest,payload,{nonce,id:messageId}); }
      catch(e) { requireThat(false,reason(e),502); }
      requireThat(version===ver,'De verbinding is gewijzigd. Controleer Discord.');
      if (key) record({key,channel:dest,hash},result);
      c.lastSent=now();
      changed(me.name,test?'Discord-test verstuurd':'gedeeld via Discord',test?'Testbericht':TOPICS[topic][0]);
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
        const pin=code();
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
