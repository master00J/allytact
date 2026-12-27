import { COMMANDS, WAR_COMMANDS, TOPICS, LAYOUT, ROOMS, OPTIONAL, RANKS, RIGHTS, BOT_LANGUAGES, TRANSLATE_NAMES, CLOUD_PERMISSIONS, botInvite, permissionsFor, commandList, topicLabel, slash } from './discord-options.js';
import { t, getLang, serverText } from './i18n.js';

// Statusmeldingen komen van de server in het Nederlands.
async function localize(s) {
  if (!s) return s;
  const out={...s};
  for (const k of ['detail','error']) if (out[k]) out[k]=await serverText(out[k]);
  if (out.self?.warning) out.self={...out.self,warning:await serverText(out.self.warning)};
  if (out.links) out.links=await Promise.all(out.links.map(async l=>l.warning?{...l,warning:await serverText(l.warning)}:l));
  return out;
}

// cloud: de online versie met één Allytact-bot. De leider koppelt de server met een servercode;
// wat het dashboard verstuurt, doet de bot binnen enkele seconden.
export function installDiscord({S,V,A,$,esc,icon,api,me,role,members,mname,list,when,render,openForm,fld,opt,toast,button,head,section,cloud=false}) {
  let state,owner,loading,error,last=0;
  const leader=()=>role()==='leider';
  // Commando's staan op een gekoppelde server in de taal van de bot. Daarvoor ziet elk lid zijn eigen taal.
  const own=()=>!state || state.linked===false?getLang():state.lang || (state.enabled?'nl':getLang());
  const code=sub=>'<code>'+slash(own(),sub)+'</code>';
  const howTo=()=>t('dc.tr.how',{name:TRANSLATE_NAMES[own()]});
  const self=()=>S.scope+'|'+S.me;
  // Ook Aan de slag toont of iemands Discord gekoppeld is.
  const page=()=>['discord','start'].includes(S.view) && S.token && me().approved;
  const post=body=>api('/api/discord',body);
  const channelTitle=c=>(c.category?c.category+' / ':'')+'#'+c.name+(c.public?t('dc.public'):'');
  const label=id=>state.channels.find(c=>c.id===id);
  const link=(href,text)=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${text} ${icon('pijl')}</a>`;
  const invite=()=>cloud?state.invite:state.appId && state.guildId?botInvite(state.appId,state.guildId):'';
  // Kanalen die er nog niet zijn of onbereikbaar werden: die kan de bot zelf aanmaken. rooms zijn de kanalen zonder meldingen.
  const roomless=()=>ROOMS.filter(k=>!label(state.channelsByTopic[k]) && !state.rooms?.[k]);
  const roomName=k=>t('dc.topic.'+k);
  // Rollen die de bot nog niet aanmaakte. Dat kan alleen de online bot.
  const rankless=()=>cloud?Object.keys(RANKS).filter(k=>!state.ranks?.[k]):[];
  const guide=()=>`<div class="panel dc-guide">${section(t('dc.start'))}
    <ol>
      <li><b>${t('dc.botH')}</b><p>${t('dc.botP',{portal:link('https://discord.com/developers/applications','Discord Developer Portal')})}</p></li>
      <li><b>${t('dc.connectH')}</b><p>${t('dc.connectP')}</p></li>
      <li><b>${t('dc.channelsH')}</b><p>${t('dc.channelsP')}</p></li>
      <li><b>${t('dc.linkH')}</b><p>${t('dc.linkP',{cmd:code('koppel')})}</p></li>
    </ol>
    <p class="note small">${t('dc.keepLocal')}</p></div>`;
  const cloudGuide=()=>`<div class="panel dc-guide">${section(t('dc.start'))}
    <ol>
      <li><b>${t('dc.cloud.step1H')}</b><p>${t('dc.cloud.step1P')}</p>${state.invite?link(state.invite,t('action.addBot')):''}</li>
      <li><b>${t('dc.cloud.step2H')}</b><p>${t('dc.cloud.step2P')}</p>${button('dc-server',t('action.serverCode'),'small primary')}</li>
      <li><b>${t('dc.cloud.step3H')}</b><p>${t('dc.cloud.step3P',{cmd:code('koppel')})}</p></li>
      <li><b>${t('dc.channelsH')}</b><p>${t('dc.channelsP')}</p></li>
      <li><b>${t('dc.linkH')}</b><p>${t('dc.cloud.linkP',{cmd:code('koppel')})}</p></li>
    </ol></div>`;
  const listing=list=>`<div class="dc-cmds">${commandList(own(),list).map(([k,d])=>`<div><code>${esc(k)}</code><span>${esc(d)}</span></div>`).join('')}</div>`;
  const commands=()=>`<div class="panel">${section(t('dc.cmds'),`<span class="tag dim">${COMMANDS.length+WAR_COMMANDS.length}</span>`)}
    <p class="muted small">${t('dc.cmdsP',{cmd:code()})}</p>
    ${state.translate?`<p class="note small">${howTo()}</p>`:''}
    ${listing(COMMANDS)}
    <p class="muted small dc-second">${t('dc.cmdsWar',{cmd:code('oorlog')})}</p>
    ${listing(WAR_COMMANDS)}</div>`;
  function account() {
    const l=state.self;
    return `<div class="panel">${section(t('dc.mine'),l?`<span class="tag ally">${t('dc.linked')}</span>`:'')}
      ${l?`<div class="report-row"><span><b>${esc(l.name)}</b><small>${esc(me().name)} · ${l.dm?t('dc.dmOn'):t('dc.dmOff')}</small></span>${button('dc-unlink',t('dc.unlink'),'quiet small',S.me)}</div>
        <p class="muted small">${t('dc.dmHint',{n:Number(state.minutes)})}</p>
        ${l.warning?`<p class="note">${esc(l.warning)}</p>`:''}
        ${button('dc-dm',l.dm?t('dc.dmOffBtn'):t('dc.dmOnBtn'),'small')}`:
        `<p>${cloud && state.online?t('dc.join.how'):t('dc.connectCmd',{cmd:code('koppel')})}</p>
        ${state.online?button('dc-code',t('dc.makeCode'),'primary small',S.me):`<p class="muted small">${cloud && !state.linked?t('dc.cloud.memberWait'):t('dc.waitLeader')}</p>`}`}</div>`;
  }
  function routes() {
    const todo=roomless(),none=todo.length===ROOMS.length,also=Object.keys(LAYOUT).flatMap(g=>LAYOUT[g]).filter(k=>state.rooms?.[k]);
    const make=state.online && !state.making && (todo.length || state.arrange),more=make && !none && todo.includes('chat');
    return `<div class="panel">${section(t('dc.channels'),button('dc-routes',t('dc.setChannels'),make && none?'small':'small primary'))}
      ${state.making?`<p class="note small" role="status">${t('dc.rooms.busy')}</p>`:make && none?`<p>${t('dc.rooms.intro')}</p>${button('dc-rooms',t('action.makeChannels'),'primary')}`:more?`<p class="note small">${t('dc.rooms.more')}</p>`:''}
      <div class="report-row"><span><b>${t('dc.botLang')}</b><small>${t('dc.botLangHint')}</small></span>${button('dc-lang',BOT_LANGUAGES[state.lang] || BOT_LANGUAGES.nl,'small')}</div>
      ${Object.keys(TOPICS).map(k=>{
        const [title,desc]=topicLabel(k);
        const id=state.channelsByTopic[k],ch=label(id);
        return `<div class="report-row"><span><b>${title}</b><small>${desc}</small></span><span class="tag ${!id?'dim':ch && !ch.public?'ally':'alarm'}">${!id?t('dc.off'):ch?'#'+esc(ch.name)+(ch.public?t('dc.public'):''):t('dc.unreachable')}</span></div>`;
      }).join('')}
      ${also.length?`<p class="muted small dc-also">${t('dc.rooms.also',{list:also.map(roomName).join(', ')})}</p>`:''}
      <p class="muted small">${state.reminders?t('dc.reminders',{n:state.minutes}):''}${state.channelsByTopic.report?t('dc.digest',{time:esc(state.digest)}):''}${state.lastSent?t('dc.lastSent',{when:esc(when(state.lastSent))}):''}</p>
      <div class="row">${make && !none?button('dc-rooms',t('dc.rooms.addMore'),'small'):''}${button('dc-test',t('dc.test'),'small')}${Object.values(state.channelsByTopic).some(Boolean)?button('dc-share',t('dc.share'),'small'):''}</div></div>`;
  }
  function requests() {
    const rows=state.pending || [];
    if (!rows.length) return '';
    return `<div class="panel">${section(t('dc.requests'),`<span class="tag">${rows.length}</span>`)}
      <p class="muted small">${t('dc.reqP')}</p>
      ${rows.map(r=>`<div class="report-row"><span><b>${esc(r.player)}</b><small>Discord · ${esc(r.name)} · ${esc(when(r.at))}</small></span>${button('dc-review',t('dc.view'),'small',r.id)}</div>`).join('')}</div>`;
  }
  function profiles() {
    const links=state.links || [];
    const linked=links.map(x=>`<div class="report-row"><span><b>${esc(mname(x.memberId))}</b><small>${esc(x.name)}${x.dm?t('dc.dmOnSmall'):''}</small></span>${button('dc-unlink',t('dc.unlink'),'small quiet',x.memberId)}</div>`).join('');
    return `<div class="panel">${section(t('dc.linkPlayers'),`<span class="tag">${t('dc.linkCount',{n:links.length,total:members().length})}</span>`)}
      <p class="muted small">${t('dc.linkP2')}</p>
      ${links.length<members().length?button('dc-pick',t('action.codeForMember'),'small'):''}${linked}</div>`;
  }
  // Naam en volksrol op de server: wat de bot doet, welk recht nog ontbreekt en bij wie het niet lukte.
  function names() {
    const s=state,on=s.nicks || s.tribes,lacks=s.nicks && !s.canNick || s.tribes && !s.canRoles;
    const why=k=>s.stuck.filter(x=>x.why===k).map(x=>mname(x.memberId)).join(', ');
    // Vertrokken leden: het recht om ze te verwijderen, en wie er nog op de server staat.
    const kicks=k=>(s.kicks || []).filter(x=>x.why===k).map(x=>x.name).join(', ');
    return `<div class="panel" id="dc-names">${section(t('dc.names.h'),on && !lacks?`<span class="tag ally">${t('dc.names.tag')}</span>`:'')}
      <div class="stack-sm"><p class="muted small">${on?t('dc.names.on'):t('dc.names.off')}</p>
      ${on && lacks?`<p class="note small">${t('dc.names.right')}</p>${s.invite?`<div class="row"><a class="btn primary" href="${esc(s.invite)}" target="_blank" rel="noopener noreferrer">${t('dc.names.allow')}</a></div>`:''}`:''}
      ${['owner','above','gone','full'].filter(k=>why(k)).map(k=>`<p class="note small">${t('dc.names.'+k,{names:`<b>${esc(why(k))}</b>`})}</p>`).join('')}
      <p class="muted small">${t(s.kickLeft?'dc.kick.on':'dc.kick.off')}</p>
      ${s.kickLeft && !s.canKick?`<p class="note small">${t('dc.kick.right')}</p>${s.invite && !(on && lacks)?`<div class="row"><a class="btn primary" href="${esc(s.invite)}" target="_blank" rel="noopener noreferrer">${t('dc.names.allow')}</a></div>`:''}`:''}
      ${[['','dc.kick.wait'],['right','dc.kick.wait'],['owner','dc.kick.owner'],['above','dc.names.above'],['mfa','dc.kick.mfa']].filter(([k])=>kicks(k)).map(([k,text])=>`<p class="note small">${t(text,{names:`<b>${esc(kicks(k))}</b>`})}</p>`).join('')}
      ${Object.entries(s.ranks || {}).map(([k,r])=>`<div class="report-row"><span><b>${esc(r.name)}</b><small>${t(r.extra?'dc.ranks.extra':'dc.rank.'+k+'.p')}</small></span></div>`).join('')}
      ${s.online && s.canRoles && !s.making?`<div class="row">${button('dc-ranks',t('dc.ranks.make'),'small')}</div>`:''}</div></div>`;
  }
  function banner() {
    const s=state;
    const url=invite();
    const title=s.demo?t('dc.demoH'):s.offline?t('dc.offlineH'):s.online?s.guildName || t('dc.connected'):s.state==='uitnodigen'?t('dc.inviteH'):s.state==='verbinden'?t('dc.connecting'):
      s.state==='koppelen'?t('dc.cloud.linkH'):s.state==='gepauzeerd'?t('dc.pausedH'):s.state==='fout'?(cloud?t('dc.cloud.downH'):t('dc.checkConn')):s.guildId?t('dc.pausedH'):t('dc.connectAlly');
    const desc=s.demo?t('dc.demoP'):s.offline?t('dc.offlineP'):s.online?
      t('dc.onlineP',{name:s.botName || t('dc.defaultBot'),cmd:slash(own(),'help')}):s.detail || t('dc.leaderManages');
    return `<div class="dc-banner"><span class="dc-icon">${icon('discord')}</span><div><h2>${esc(title)}</h2><p>${esc(desc)}</p></div>
      ${leader() && !s.offline?`<div class="row">
        ${s.state==='uitnodigen' && url?link(url,t('action.inviteBot')):''}
        ${cloud?(s.online?button('dc-routes',t('action.manageNotif'),'small'):s.state==='gepauzeerd'?button('dc-resume',t('action.resume'),'small'):'')
          :s.online?button('dc-routes',t('action.manageNotif'),'small'):s.state!=='verbinden'?button('dc-connect',s.guildId?t('action.reconnect'):t('action.connectBot'),'small'):''}
      </div>`:''}</div>`;
  }
  function controls() {
    if (cloud) {
      if (!leader() || !state.guildId) return '';
      return `<div class="panel">${section(t('dc.connection'))}<p class="muted small">${state.guildName?esc(t('dc.cloud.server',{name:state.guildName}))+'<br>':''}${t('dc.guildId',{id:esc(state.guildId)})}</p>
        ${state.queued?`<p class="muted small">${t('dc.cloud.queued',{n:Number(state.queued)})}</p>`:''}
        <div class="row">${state.enabled?button('dc-pause',t('action.pause'),'small quiet'):button('dc-resume',t('action.resume'),'small')}${button('dc-forget',t('action.clearLink'),'small quiet')}</div></div>`;
    }
    if (!leader() || state.offline || !state.guildId) return '';
    return `<div class="panel">${section(t('dc.connection'))}<p class="muted small">${t('dc.guildId',{id:esc(state.guildId)})}<br>${state.tokenEnv?t('dc.tokenEnv'):t('dc.tokenPc')} · ${state.enabled?t('dc.autoOn'):t('dc.autoOff')}</p>
      <div class="row">${state.enabled?button('dc-pause',t('action.pause'),'small quiet'):''}${state.online?button('dc-connect',t('action.changeToken'),'small quiet'):''}${button('dc-forget',t('action.clearLink'),'small quiet')}</div>
      <details class="rules" data-key="dc-guide"><summary>${t('dc.manual')}</summary>${guide()}</details></div>`;
  }
  function preview() {
    return `<div class="panel">${section(t('dc.whatShare'))}
      <p class="muted small">${t('dc.whatShareP')}</p>
      ${Object.keys(TOPICS).map(k=>{const [title,desc]=topicLabel(k);return `<div class="report-row"><span><b>${title}</b><small>${desc}</small></span></div>`;}).join('')}
      <p class="note small">${t('dc.privateStay')}</p></div>`;
  }
  function show() {
    const s=state;
    if (!s) return `<p class="note">${esc(error || t('dc.load'))}</p>`;
    const manage=leader() && (s.online || cloud && s.linked);
    return `${banner()}
      ${s.online && s.chat?`<p class="note small">${t('dc.chatNote',{cmd:code('overleg')})}</p>`:''}
      ${s.unsent?`<div class="panel first-steps"><div><b>${t('dc.waitingN',{n:s.unsent})}</b><p class="small">${esc(s.error)}</p></div>${button('dc-retry',t('action.retry'),'small')}</div>`:manage && s.error?`<p class="note">${esc(s.error)}</p>`:''}
      <div class="grid2 dc-stack">
        <div class="stack-sm">${manage?requests()+routes():leader()?(cloud?cloudGuide():guide()):account()}${manage?profiles():''}${manage && cloud?names():''}${controls()}</div>
        <div class="stack-sm">${manage?account():leader()?preview():''}${commands()}</div>
      </div>`;
  }
  async function refresh(force=false) {
    if (!page() || loading && !force) return;
    const key=self(),token=S.token,attempt={};
    loading=attempt;
    try {
      const current=await localize(await api('/api/discord'));
      if (self()!==key || token!==S.token || loading!==attempt) return;
      const diff=JSON.stringify(current)!==JSON.stringify(state);
      state=current;owner=key;error='';
      if (page() && (diff || force)) render();
    } catch (e) {
      if (loading===attempt && key===self()) {
        error=e.message;
        if (force) toast(error,'err');
        if (page() && !state) render();
      }
    } finally { if (loading===attempt) {loading=null;last=Date.now();} }
  }
  function ensure() {
    if (owner!==self()) { state=null;owner=self();loading=null;last=0;error=''; }
    if (!loading && !state && !error) refresh();
  }
  V.discord=()=>{
    ensure();
    return `<section class="band"><div class="wrap">${head(t('nav.discord'),t('dc.lead'),button('dc-refresh',t('action.refresh'),'small'))}${show()}</div></section>`;
  };
  setInterval(()=>{if(!document.hidden && page() && Date.now()-last>(state?.making?2500:['verbinden','uitnodigen','koppelen'].includes(state?.state)?(cloud?5000:2500):12000)) refresh();},1500);
  A['dc-refresh']=()=>refresh(true);
  async function act(action,params={},note='') {
    const key=self();
    const current=await localize(await post({action,...params}));
    if (key===self() && page()) {loading=null;last=Date.now();state=current;render();if(note) toast(note);if (action==='connect' && !state.online) setTimeout(()=>refresh(true),400);}
  }
  A['dc-retry']=()=>act('retry',{},t('toast.retryQueued')).catch(e=>toast(e.message,'err'));
  A['dc-resume']=()=>act('resume',{},t('toast.prefSaved')).catch(e=>toast(e.message,'err'));
  A['dc-server']=async()=>{
    try {
      const key=self(),pin=await post({action:'server'});
      if (key!==self()) return;
      openForm({title:t('dc.cloud.codeTitle'),submit:t('action.copyCode'),body:`<p>${t('dc.cloud.codeP',{n:pin.minutes,cmd:code('koppel')})}</p>
        <input id="dc-code" readonly value="${esc(pin.code)}" aria-label="${esc(t('dc.cloud.codeTitle'))}">`,
        async onSubmit() {
          $('#dc-code').select();
          try {await navigator.clipboard.writeText(pin.code);toast(t('toast.codeCopied'));}
          catch {throw new Error(t('err.copyCodeCtrl'));}
        }});
      $('#dc-code').select();
      refresh(true);
    } catch(e) { toast(e.message,'err'); }
  };
  A['dc-dm']=()=>act('dm',{enabled:!state.self.dm},t('toast.prefSaved')).catch(e=>toast(e.message,'err'));
  A['dc-connect']=()=>{
    const s=state;
    openForm({title:t('action.botConnect'),submit:t('action.connectInstall'),body:
      fld('dc-guild',t('dc.guildField'),`<input id="dc-guild" name="guildId" value="${esc(s.guildId)}" inputmode="numeric" pattern="[1-9][0-9]{15,19}" required ${s.guildId?'readonly':''}>`,t('dc.guildHint'))+
      (s.tokenEnv?`<p>${t('dc.tokenEnvP')}</p>`:
        fld('dc-token',t('dc.tokenField'),`<input id="dc-token" name="token" autocomplete="off" type="password" maxlength="250" ${s.hasToken?`placeholder="${esc(t('dc.tokenPh'))}"`:'required'}>`,
          t('dc.tokenHint')))+
      `<p class="note small">${t('dc.connectNote',{cmd:code(),extra:s.guildId?t('dc.resumeNotif'):t('dc.noChannelYet')})}</p>`,
      async onSubmit(fd) {
        try {await act('connect',{guildId:fd.guildId,token:fd.token || ''});}
        finally {const token=$('#dc-token');if(token) token.value='';}
      }});
  };
  A['dc-pause']=()=>openForm({title:t('action.botPause'),body:`<p>${cloud?t('dc.cloud.pauseP'):t('dc.pauseP')}</p>`,submit:t('action.pause'),onSubmit:()=>act('pause')});
  A['dc-forget']=()=>openForm({title:t('action.clearLink'),danger:true,body:`<p>${cloud?t('dc.cloud.forgetP'):t('dc.forgetP')}</p>`,submit:t('action.clearLink'),onSubmit:()=>act('forget')});
  A['dc-unlink']=el=>{
    const memberId=el.dataset.id;
    openForm({title:t('action.unlinkPlayer'),danger:true,body:`<p>${t('dc.unlinkP',{name:`<b>${esc(mname(memberId))}</b>`})}</p>`,submit:t('action.unlink'),onSubmit:()=>act('unlink',{memberId})});
  };
  async function createCode(memberId) {
    const key=self();
    const pin=await post({action:'code',memberId});
    if (key!==self()) return;
    openForm({title:t('dc.codeTitle',{name:mname(memberId)}),submit:t('action.copyCode'),body:`<p>${t('dc.codeP',{n:pin.minutes,cmd:code('koppel')})}</p>
      <input id="dc-code" readonly value="${esc(pin.code)}" aria-label="${esc(t('dc.codeAria'))}">`,
      async onSubmit() {
        $('#dc-code').select();
        try {await navigator.clipboard.writeText(pin.code);toast(t('toast.codeCopied'));}
        catch {throw new Error(t('err.copyCodeCtrl'));}
      }});
    $('#dc-code').select();
    return false;
  }
  A['dc-code']=el=>createCode(el.dataset.id).catch(e=>toast(e.message,'err'));
  // Iemand klikte in Discord op de koppelknop. Toon eerst om welk account het gaat.
  async function join(token) {
    try {
      const {join:who}=await post({action:'join',token}),name=`<b>${esc(who.name)}</b>`;
      openForm({title:t('dc.join.title'),submit:t('dc.join.go'),
        body:`<p>${t('dc.join.p',{name,player:`<b>${esc(who.player)}</b>`,guild:esc(who.guild || 'Discord')})}</p>
          <label class="check"><input type="checkbox" name="own" required><span>${t('dc.join.own',{name:esc(who.name)})}</span></label>
          <p class="note small">${t('dc.join.warn')}</p>`,
        async onSubmit(fd) {
          if (!fd.own) throw new Error(t('dc.join.tick'));
          await post({action:'join',token,confirm:true});
          toast(t('dc.join.done',{name:who.name}));
          state=null;
          if (page()) refresh(true);
        }});
    } catch(e) { toast(e.message,'err'); }
  }
  A['dc-pick']=()=>openForm({title:t('action.codeForMember'),submit:t('action.makeCode'),
    body:fld('dc-pick',t('common.player'),`<select id="dc-pick" name="memberId" required>${members().filter(m=>!state.links.some(x=>x.memberId===m.id)).map(m=>opt(m.id,m.name+(m.managed?' · '+t('common.managed'):''),'')).join('')}</select>`),
    onSubmit:fd=>createCode(fd.memberId)});
  const select=(k,title,items,sel,empty,tip='')=>fld('dc-'+k,title,`<select id="dc-${k}" name="${k}">${empty?opt('',empty,sel):''}${items.map(([id,n])=>opt(id,n,sel)).join('')}</select>`,tip);
  const langSelect=(sel,tip=t('dc.botLangHint'))=>select('lang',t('dc.botLang'),Object.entries(BOT_LANGUAGES),sel,'',tip);
  A['dc-lang']=()=>openForm({title:t('dc.botLang'),body:langSelect(state.lang || 'nl')+`<p class="note small">${t('dc.lang.p')}</p>`,
    onSubmit:fd=>act('lang',{lang:fd.lang},t('toast.prefSaved'))});
  const channelOptions=()=>state.channels.map(c=>[c.id,channelTitle(c)]);
  A['dc-review']=el=>{
    const r=state.pending.find(r=>r.id===el.dataset.id);
    if (!r) return refresh(true);
    const m=members().find(m=>m.managed && m.role==='lid' && m.name.trim().toLowerCase()===r.player.toLowerCase() && !state.links.some(x=>x.memberId===m.id));
    const eligible=m && state.allowRequests;
    openForm({title:t('action.discordReq'),submit:eligible?t('action.grant'):t('action.rejectReq'),danger:!eligible,
      body:`<p>${t('dc.reqP2',{name:`<b>${esc(r.name)}</b>`,player:`<b>${esc(r.player)}</b>`})}</p>
        <p class="muted small">${t('dc.reqMeta',{id:esc(r.userId)})}<br>${t('dc.validUntil',{when:esc(when(r.until))})}</p>
        ${eligible?`<p class="note">${t('dc.checkId')}</p>
          <label class="check"><input type="checkbox" name="checked" required>${t('dc.checked',{name:esc(m.name)})}</label>
          ${button('dc-reject',t('action.rejectReq'),'small quiet',r.id)}`:
          `<p class="note">${!state.allowRequests?t('dc.reqOff'):t('dc.noMatch')}</p>`}`,
      onSubmit:fd=>eligible?act('approve',{id:r.id,memberId:m.id,checked:!!fd.checked},t('toast.playerLinked')):act('reject',{id:r.id},t('toast.reqRefused'))});
  };
  A['dc-reject']=el=>openForm({title:t('action.refuseTitle'),submit:t('action.refuse'),danger:true,body:`<p>${t('dc.rejectP')}</p>`,onSubmit:()=>act('reject',{id:el.dataset.id},t('toast.reqRefused'))});
  A['dc-routes']=()=>{
    const s=state,items=channelOptions(),roles=s.roles;
    openForm({title:t('action.routesTitle'),body:`<p class="note small">${t('dc.routesP')}</p>
      ${!items.length?`<p class="err">${t('dc.noWritable')}</p>`:''}
      ${langSelect(s.lang || getLang(),t('dc.lang.p'))}
      ${select('role',t('dc.whoCmds'),roles.map(r=>[r.id,r.name]),s.roleId,t('dc.allLinked'),t('dc.whoHint'))}
      <div class="fgrid">${Object.keys(TOPICS).map(k=>{const [label,desc]=topicLabel(k);return select('to-'+k,label,items,s.channelsByTopic[k],t('dc.off'),desc);}).join('')}</div>
      ${select('ping',t('dc.pingRole'),roles.filter(r=>r.mentionable).map(r=>[r.id,r.name]),s.pingRole,t('dc.nobody'),t('dc.pingHint'))}
      <div class="fgrid">${fld('dc-time',t('dc.digestTime'),`<input type="time" name="digest" id="dc-time" value="${esc(s.digest)}" required>`)}
      ${select('minutes',t('dc.warnAhead'),[1,5,10,15,30,60].map(n=>[n,t('dc.minN',{n})]),s.minutes)}</div>
      <label class="check"><input type="checkbox" name="reminders" ${s.reminders?'checked':''}>${t('dc.channelRemind')}</label>
      <label class="check"><input type="checkbox" name="allowRequests" ${s.allowRequests?'checked':''}>${t('dc.allowName')}</label>
      <p class="muted small">${t('dc.allowP')}</p>
      <label class="check"><input type="checkbox" name="chat" ${s.chat?'checked':''}>${t('dc.chatOpt',{cmd:code('overleg')})}</label>
      <p class="muted small">${t('dc.chatHint')}</p>
      <label class="check"><input type="checkbox" name="callouts" ${s.callouts?'checked':''}>${t('dc.callouts')}</label>
      <p class="muted small">${t('dc.calloutsP')}</p>
      ${s.canTranslate?`<label class="check"><input type="checkbox" name="translate" ${s.translate?'checked':''}>${t('dc.tr.opt')}</label>
      <p class="muted small">${howTo()} ${t('dc.tr.privacy')}</p>`:''}
      ${cloud?`<label class="check"><input type="checkbox" name="nicks" ${s.nicks?'checked':''}>${t('dc.names.nicks')}</label>
      <label class="check"><input type="checkbox" name="tribes" ${s.tribes?'checked':''}>${t('dc.names.tribes')}</label>`:''}
      ${s.ranks?.member || s.ranks?.lead?`<label class="check"><input type="checkbox" name="handout" ${s.handout?'checked':''}>${t('dc.names.handout')}</label>`:''}
      <div id="dc-public" hidden><label class="check note"><input type="checkbox" name="publicOK">${t('dc.publicOK')}</label></div>`,
      onInput(fd) {
        const warning=Object.keys(TOPICS).some(k=>label(fd['to-'+k])?.public);
        $('#dc-public').hidden=!warning;
        $('#dc-public input').required=warning;
      },
      onSubmit:fd=>act('routes',{lang:fd.lang,...(cloud?{nicks:!!fd.nicks,tribes:!!fd.tribes}:{}),...(s.ranks?.member || s.ranks?.lead?{handout:!!fd.handout}:{}),roleId:fd.role,pingRole:fd.ping,digest:fd.digest,minutes:Number(fd.minutes),reminders:!!fd.reminders,chat:!!fd.chat,callouts:!!fd.callouts,allowRequests:!!fd.allowRequests,publicOK:!!fd.publicOK,...(s.canTranslate?{translate:!!fd.translate}:{}),
        channelsByTopic:Object.fromEntries(Object.keys(TOPICS).map(k=>[k,fd['to-'+k]]))},t('toast.channelsSaved'))});
  };
  // Rollen die de bot aanmaakt, met een vinkje per rol. Alleen de leiding en een eigen rol (own) kunnen extra rechten krijgen.
  const rightsOf=k=>`<details class="dc-rights" data-rights="${k}" ${k==='own'?'open':''} hidden><summary>${t('dc.ranks.rights')}</summary><div>
    ${Object.keys(RIGHTS).map(r=>`<label class="check"><input type="checkbox" name="right-${k}-${r}"><span>${t('dc.right.'+r)}</span></label>`).join('')}
    <p class="muted small">${t('dc.ranks.rightsHint')}</p></div></details>`;
  const rankFields=(keys,on)=>`<fieldset class="dc-ranks"><legend>${t('dc.ranks.h')}</legend>
    ${keys.map(k=>`<label class="check"><input type="checkbox" name="rank-${k}"${on.includes(k)?' checked':''}><span>${t('dc.rank.'+k)}<small>${t('dc.rank.'+k+'.p')}</small></span></label>${k==='lead'?rightsOf(k):''}`).join('')}
    <label class="check"><input type="checkbox" name="rank-own"><span>${t('dc.ranks.own')}<small>${t('dc.ranks.ownP')}</small></span></label>
    <div id="dc-own" hidden>${fld('dc-own-name',t('dc.ranks.name'),'<input id="dc-own-name" name="ownName" maxlength="50" autocomplete="off">')}</div>${rightsOf('own')}
    <p id="dc-lack" class="note small" hidden>${t('dc.ranks.lack')} <a target="_blank" rel="noopener noreferrer">${t('dc.names.allow')} ${icon('pijl')}</a></p></fieldset>`;
  // In het kanalenvenster kies je Leden en Leiding in de keuzelijsten; de andere rollen met een vinkje.
  const rankKeys=fd=>[...Object.keys(RANKS),'own'].filter(k=>fd['rank-'+k] || k==='member' && fd.audience==='new:member' || k==='lead' && fd.lead==='new:lead');
  const picked=fd=>rankKeys(fd).map(key=>({key,...(key==='own'?{name:(fd.ownName || '').trim()}:{}),rights:Object.keys(RIGHTS).filter(r=>fd['right-'+key+'-'+r])}));
  // Rechten die de bot zelf nog niet heeft. Discord laat hem die dan ook niet geven.
  const lacking=fd=>[...new Set(picked(fd).flatMap(r=>r.rights))].filter(r=>!state.rights?.includes(r));
  function rankInput(fd,form) {
    const keys=rankKeys(fd),lacks=lacking(fd),note=$('#dc-lack',form);
    for (const box of form.querySelectorAll('[data-rights]')) box.hidden=!keys.includes(box.dataset.rights);
    if (!note) return;
    $('#dc-own',form).hidden=!keys.includes('own');
    $('#dc-own-name',form).required=keys.includes('own');
    note.hidden=!lacks.length;
    // Houd ook de rechten die de bot al had, anders vallen die bij opnieuw uitnodigen weg.
    if (lacks.length) $('a',note).href=botInvite(state.appId,state.guildId,permissionsFor([...(state.rights || []),...lacks],CLOUD_PERMISSIONS));
  }
  async function ready(fd) {
    if (lacking(fd).length) await refresh(true);
    if (lacking(fd).length) throw new Error(t('dc.ranks.lackErr'));
    return picked(fd);
  }
  A['dc-ranks']=()=>openForm({title:t('dc.ranks.make'),submit:t('dc.rooms.submit'),body:rankFields(rankless(),[])+`<p class="muted small">${t('dc.ranks.note')}</p>`,
    onInput:rankInput,
    async onSubmit(fd) {
      const ranks=await ready(fd);
      if (!ranks.length) throw new Error(t('dc.ranks.none'));
      return act('channels',{ranks,topics:[]},t('dc.rooms.busy'));
    }});
  A['dc-rooms']=()=>{
    const s=state,todo=roomless(),title=t(todo.length===ROOMS.length?'action.makeChannels':'dc.rooms.addMore'),url=invite();
    if (!s.canCreate) return openForm({title,submit:'',body:`<p>${t('dc.rooms.right')}</p>${url?`<p>${link(url,t('dc.rooms.allow'))}</p>`:''}`});
    // De vorige keuze staat klaar, zolang die rollen nog bestaan.
    const roles=s.roles.map(r=>[r.id,r.name]),exists=id=>s.roles.some(r=>r.id===id)?id:'';
    // Is er nog niets gekozen, stel dan een rol voor: eentje die er al is, en anders een nieuwe van de bot. Staan er al
    // kanalen, dan horen de nieuwe bij dezelfde leden; die rol kiest de leider zelf.
    const may=cloud && s.canRoles,first=todo.length===ROOMS.length,free=may?rankless():[],offer=k=>free.includes(k)?[['new:'+k,t('dc.ranks.new',{role:t('dc.rank.'+k)})]]:[];
    const guess=k=>exists(s.ranks?.[k]?.id) || s.roles.find(r=>r.name.toLowerCase()===t('dc.rank.'+k).toLowerCase())?.id || offer(k)[0]?.[0] || '';
    const audience=s.audience?.everyone?'*':exists(s.audience?.roleId) || exists(s.roleId) || (cloud && first?guess('member'):'');
    const lead=exists(s.audience?.leadRole) || (cloud && !s.audience?guess('lead'):'');
    const more=free.filter(k=>k!=='member' && k!=='lead');
    openForm({title,submit:t('dc.rooms.submit'),body:`<p class="note small">${t('dc.rooms.intro')}</p>
      ${fld('dc-audience',t('dc.rooms.who'),`<select id="dc-audience" name="audience" required>${[['',t('dc.rooms.choose')],...offer('member'),...roles,['*',t('dc.rooms.everyone')]].map(([id,n])=>opt(id,n,audience)).join('')}</select>`,t('dc.rooms.whoHint'))}
      <p id="dc-member-new" class="note small" hidden>${t('dc.ranks.memberHint')}</p>
      ${select('lead',t('dc.rooms.lead'),[...offer('lead'),...roles],lead,t('dc.rooms.leadNone'),t('dc.rooms.leadHint'))}
      ${free.includes('lead')?rightsOf('lead'):''}
      ${may?rankFields(more,first?more:[]):cloud && url?`<p class="note small">${t('dc.ranks.right')} ${link(url,t('dc.names.allow'))}</p>`:''}
      ${langSelect(s.lang || getLang())}
      ${Object.entries(LAYOUT).map(([g,keys])=>[g,keys.filter(k=>todo.includes(k))]).filter(([,keys])=>keys.length).map(([g,keys])=>`<fieldset class="dc-rooms"><legend>${t('dc.group.'+g)}</legend>
        ${keys.map(k=>`<label class="check"><input type="checkbox" name="topic-${k}"${OPTIONAL.includes(k)?'':' checked'}><span>${roomName(k)}<small>${t('dc.topic.'+k+'.p')}</small></span></label>`).join('')}</fieldset>`).join('')}
      ${s.arrange?`<label class="check"><input type="checkbox" name="arrange" checked>${t('dc.rooms.arrange')}</label>`:''}
      <p class="muted small">${t('dc.rooms.note')}</p>`,
      onInput(fd,form) {
        $('#dc-member-new',form).hidden=fd.audience!=='new:member';
        rankInput(fd,form);
      },
      onSubmit:async fd=>act('channels',{ranks:cloud?await ready(fd):[],everyone:fd.audience==='*',roleId:fd.audience==='*'?'':fd.audience,leadRole:fd.lead,lang:fd.lang,
        arrange:!!fd.arrange,topics:todo.filter(k=>fd['topic-'+k])},cloud?t('dc.rooms.busy'):t('toast.channelsMade'))});
  };
  A['dc-test']=()=>openForm({title:t('action.testSend'),submit:t('action.sendTest'),
    body:select('channel',t('dc.dest'),channelOptions(),'',t('dc.pickChannel'))+`<p class="note">${t('dc.testNote')}</p>`,
    onSubmit:fd=>act('test',{channel:fd.channel},cloud?t('toast.queued'):t('toast.testSent'))});
  A['dc-share']=()=>{
    const options=[];
    for (const [k,ch] of Object.entries(state.channelsByTopic)) {
      if (!label(ch) || k==='members') continue;
      if (k==='report') {options.push([k,t('dc.topic.report')]);continue;}
      for (const d of list(k)) {
        if (k==='tasks' && (d.assignee!=='iedereen' || d.done) || k==='goals' && d.metric!=='donation' || d.closed || ['gesloten','afgerond','klaar'].includes(d.status)) continue;
        options.push([k+':'+d.id,topicLabel(k)[0]+' · '+(d.title || d.name || mname(d.memberId || d.by))+(d.x!=null?' ('+Number(d.x)+'|'+Number(d.y)+')':'')]);
      }
    }
    openForm({title:t('action.shareDiscord'),submit:t('action.share'),
      body:select('item',t('dc.whatShareItem'),options,'',t('dc.pickTopic'))+'<p id="dc-sendto" class="note small"></p>',
      onInput(fd) {
        const k=fd.item.split(':')[0],c=label(state.channelsByTopic[k]);
        $('#dc-sendto').textContent=c?channelTitle(c)+' · '+topicLabel(k)[1]+'.':'';
      },
      onSubmit(fd) {
        const [topic,id]=fd.item.split(':');
        if(!topic) throw new Error(t('err.needTopic'));
        return act('share',{topic,id},cloud?t('toast.queued'):t('toast.sharedDc'));
      }});
  };
  return {join,code,howTo,status(){ensure();return {state,error};}};
}
