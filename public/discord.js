import { TOPICS, COMMANDS } from './discord-options.js';

export function installDiscord({S,V,A,$,esc,icon,api,me,role,members,mname,list,when,render,openForm,fld,opt,toast,button,head,section}) {
  let state,owner,loading,error,last=0;
  const leader=()=>role()==='leider';
  const self=()=>S.scope+'|'+S.me;
  const page=()=>S.view==='discord' && S.token && me().approved;
  const post=body=>api('/api/discord',body);
  const channelTitle=c=>(c.category?c.category+' / ':'')+'#'+c.name+(c.public?' · openbaar':'');
  const label=id=>state.channels.find(c=>c.id===id);
  const link=(href,text)=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${text} ${icon('pijl')}</a>`;
  const guide=()=>`<div class="panel dc-guide">${section('Zo begin je')}
    <ol>
      <li><b>Maak een bot voor je alliantie</b><p>Open de ${link('https://discord.com/developers/applications','Discord Developer Portal')}, kies <i>New Application</i> en open <i>Bot</i>. Kopieer het bottoken via <i>Reset Token</i> bij je nieuwe bot. Laat de extra intents uit en het veld <i>Interactions Endpoint URL</i> leeg.</p></li>
      <li><b>Verbind je server</b><p>Zet in Discord onder Geavanceerd de ontwikkelaarsmodus aan. Klik met rechts op je server en kies Server-ID kopiëren. Vul dit nummer en het token hier in. Open daarna de uitnodiging en kies je server.</p></li>
      <li><b>Kies besloten kanalen</b><p>Geef de bot toegang om kanalen te zien, berichten te versturen en links in te sluiten. Beperk elk kanaal in Discord tot de juiste spelers. Zet daarna per onderwerp de meldingen aan.</p></li>
      <li><b>Koppel leden</b><p>Geef ieder lid privé een eigen Discord-code. Met <code>/alliantie koppel</code> kan die speler meedoen vanaf Discord, ook als het dashboard alleen op jouw pc staat.</p></li>
    </ol>
    <p class="note small">Laat de lokale server draaien voor commando’s en meldingen. Het browservenster mag dicht.</p></div>`;
  const commands=()=>`<div class="panel">${section('Commando’s',`<span class="tag dim">${COMMANDS.length}</span>`)}
    <p class="muted small">Typ <code>/alliantie</code> en kies een opdracht. Het antwoord is alleen zichtbaar voor jou. Wijzigingen komen in het dashboard en eventueel in een ingesteld kanaal.</p>
    <div class="dc-cmds">${COMMANDS.map(([k,d])=>`<div><code>${esc(k)}</code><span>${esc(d)}</span></div>`).join('')}</div></div>`;
  function account() {
    const l=state.self;
    return `<div class="panel">${section('Mijn Discord',l?'<span class="tag ally">Gekoppeld</span>':'')}
      ${l?`<div class="report-row"><span><b>${esc(l.name)}</b><small>${esc(me().name)} · ${l.dm?'Privéberichten aan':'Privéberichten uit'}</small></span>${button('dc-unlink','Ontkoppel','quiet small',S.me)}</div>
        <p class="muted small">Ontvang nieuwe persoonlijke taken en een seintje ${Number(state.minutes)} minuten voor je vertrek of een bevestigde afspraak. Controleer zelf de vertrektijd in Travian.</p>
        ${l.warning?`<p class="note">${esc(l.warning)}</p>`:''}
        ${button('dc-dm',l.dm?'Privéberichten uitzetten':'Privéberichten aanzetten','small')}`:
        `<p>Verbind je spelersprofiel via <code>/alliantie koppel</code> in Discord.</p>
        ${state.online?button('dc-code','Maak mijn Discord-code','primary small',S.me):'<p class="muted small">Zodra de leider de bot verbindt, kun je hier een eenmalige code maken.</p>'}`}</div>`;
  }
  function routes() {
    return `<div class="panel">${section('Kanalen',button('dc-routes','Kanalen instellen','small primary'))}
      ${Object.entries(TOPICS).map(([k,[title,desc]])=>{
        const id=state.channelsByTopic[k],ch=label(id);
        return `<div class="report-row"><span><b>${title}</b><small>${desc}</small></span><span class="tag ${!id?'dim':ch && !ch.public?'ally':'alarm'}">${!id?'Uit':ch?'#'+esc(ch.name)+(ch.public?' · openbaar':''):'Onbereikbaar'}</span></div>`;
      }).join('')}
      <p class="muted small">${state.reminders?'Herinneringen '+state.minutes+' minuten vooraf. ':''}${state.channelsByTopic.report?'Dagbericht om '+esc(state.digest)+' servertijd. ':''}${state.lastSent?'Laatst verzonden · '+esc(when(state.lastSent)):''}</p>
      <div class="row">${button('dc-test','Testbericht','small')}${Object.values(state.channelsByTopic).some(Boolean)?button('dc-share','Bestaand item delen','small'):''}</div></div>`;
  }
  function requests() {
    const rows=state.pending || [];
    if (!rows.length) return '';
    return `<div class="panel">${section('Koppelaanvragen',`<span class="tag">${rows.length}</span>`)}
      <p class="muted small">Controleer de identiteit eerst in Travian. Alleen een gelijknamig beheerprofiel met de rol Lid kan via een aanvraag gekoppeld worden.</p>
      ${rows.map(r=>`<div class="report-row"><span><b>${esc(r.player)}</b><small>Discord · ${esc(r.name)} · ${esc(when(r.at))}</small></span>${button('dc-review','Bekijken','small',r.id)}</div>`).join('')}</div>`;
  }
  function profiles() {
    const links=state.links || [];
    const linked=links.map(x=>`<div class="report-row"><span><b>${esc(mname(x.memberId))}</b><small>${esc(x.name)}${x.dm?' · privéberichten aan':''}</small></span>${button('dc-unlink','Ontkoppel','small quiet',x.memberId)}</div>`).join('');
    return `<div class="panel">${section('Spelers koppelen',`<span class="tag">${links.length} / ${members().length}</span>`)}
      <p class="muted small">Een Discord-code geeft één goedgekeurd lid toegang tot zijn eigen opdrachten, ook bij een beheerprofiel. De rol komt uit de ledenlijst.</p>
      ${links.length<members().length?button('dc-pick','Code voor een lid','small'):''}${linked}</div>`;
  }
  function banner() {
    const s=state;
    const url=s.appId && s.guildId?'https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:s.appId,guild_id:s.guildId,disable_guild_select:'true',scope:'bot applications.commands',permissions:'19456'}):'';
    const title=s.demo?'Discord in de demo':s.offline?'Offlinemodus':s.online?s.guildName || 'Verbonden':s.state==='uitnodigen'?'Nodig de bot uit':s.state==='verbinden'?'Verbinding maken…':s.state==='fout'?'Controleer de verbinding':s.guildId?'Bot gepauzeerd':'Verbind je alliantie';
    const desc=s.demo?'Bekijk welke gegevens je kunt delen. De oefenwereld heeft geen toegang tot Discord.':s.offline?'Start de lokale server zonder OFFLINE=1 om Discord te gebruiken.':s.online?
      (s.botName || 'Alliantie HQ')+' is online. Gebruik /alliantie help in je server.':s.detail || 'De leider beheert de verbinding met Discord.';
    return `<div class="dc-banner"><span class="dc-icon">${icon('discord')}</span><div><h2>${esc(title)}</h2><p>${esc(desc)}</p></div>
      ${leader() && !s.offline?`<div class="row">
        ${s.state==='uitnodigen' && url?link(url,'Bot uitnodigen'):''}
        ${s.online?button('dc-routes','Meldingen beheren','small'):s.state!=='verbinden'?button('dc-connect',s.guildId?'Opnieuw verbinden':'Bot verbinden','small'):''}
      </div>`:''}</div>`;
  }
  function controls() {
    if (!leader() || state.offline || !state.guildId) return '';
    return `<div class="panel">${section('Verbinding')}<p class="muted small">Server-ID · ${esc(state.guildId)}<br>${state.tokenEnv?'Token uit de omgeving':'Bottoken op deze pc'} · ${state.enabled?'Automatisch starten aan':'Gepauzeerd'}</p>
      <div class="row">${state.enabled?button('dc-pause','Pauzeren','small quiet'):''}${state.online?button('dc-connect','Token wijzigen','small quiet'):''}${button('dc-forget','Koppeling wissen','small quiet')}</div>
      <details class="rules" data-key="dc-guide"><summary>Handleiding</summary>${guide()}</details></div>`;
  }
  function preview() {
    return `<div class="panel">${section('Wat kun je delen?')}
      <p class="muted small">Kies straks per onderwerp een Discord-kanaal. Voor ieder onderwerp staan meldingen eerst uit.</p>
      ${Object.values(TOPICS).map(([t,d])=>`<div class="report-row"><span><b>${t}</b><small>${d}</small></span></div>`).join('')}
      <p class="note small">Privénotities, de leidingchat en volledige troepenlijsten blijven in het dashboard.</p></div>`;
  }
  function show() {
    const s=state;
    if (!s) return `<p class="note">${esc(error || 'Discord-instellingen laden…')}</p>`;
    return `${banner()}
      ${s.online && s.chat?'<p class="note small">De algemene alliantiechat is beschikbaar via <code>/alliantie overleg</code>.</p>':''}
      ${s.unsent?`<div class="panel first-steps"><div><b>${s.unsent} meldingen wachten</b><p class="small">${esc(s.error)}</p></div>${button('dc-retry','Opnieuw proberen','small')}</div>`:''}
      <div class="grid2 dc-stack">
        <div class="stack-sm">${s.online && leader()?requests()+routes():leader()?guide():account()}${leader() && s.online?profiles():''}${controls()}</div>
        <div class="stack-sm">${leader() && s.online?account():!s.online && leader()?preview():''}${commands()}</div>
      </div>`;
  }
  async function refresh(force=false) {
    if (!page() || loading && !force) return;
    const key=self(),token=S.token,attempt={};
    loading=attempt;
    try {
      const current=await api('/api/discord');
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
  V.discord=()=>{
    if (owner!==self()) { state=null;owner=self();loading=null;last=0;error=''; }
    if (!loading && !state && !error) refresh();
    return `<section class="band"><div class="wrap">${head('Discord','Laat leden vanuit Discord reageren op de planning.',button('dc-refresh','Vernieuwen','small'))}${show()}</div></section>`;
  };
  setInterval(()=>{if(!document.hidden && page() && Date.now()-last>(['verbinden','uitnodigen'].includes(state?.state)?2500:12000)) refresh();},1500);
  A['dc-refresh']=()=>refresh(true);
  async function act(action,params={},note='') {
    const key=self();
    const current=await post({action,...params});
    if (key===self() && page()) {loading=null;last=Date.now();state=current;render();if(note) toast(note);if (action==='connect' && !state.online) setTimeout(()=>refresh(true),400);}
  }
  A['dc-retry']=()=>act('retry',{},'Nieuwe poging ingepland.').catch(e=>toast(e.message,'err'));
  A['dc-dm']=()=>act('dm',{enabled:!state.self.dm},'Voorkeur bijgewerkt.').catch(e=>toast(e.message,'err'));
  A['dc-connect']=()=>{
    const s=state;
    openForm({title:'Bot verbinden',submit:'Verbinden en commando installeren',body:
      fld('dc-guild','Discord-server-ID',`<input id="dc-guild" name="guildId" value="${esc(s.guildId)}" inputmode="numeric" pattern="[1-9][0-9]{15,19}" required ${s.guildId?'readonly':''}>`,'Rechtsklik op de server met ontwikkelaarsmodus aan.')+
      (s.tokenEnv?'<p>De server gebruikt DISCORD_TOKEN.</p>':
        fld('dc-token','Bottoken',`<input id="dc-token" name="token" autocomplete="off" type="password" maxlength="250" ${s.hasToken?'placeholder="Leeg laten om het huidige token te gebruiken"':'required'}>`,
          'Gebruik alleen het token van een eigen Discord-bot. Op Windows bewaart de server het versleuteld onder je Windows-account.'))+
      `<p class="note small">De bot maakt verbinding met Discord en installeert <code>/alliantie</code> op deze server zodra je hem uitnodigt. ${s.guildId?'Eerder gekozen meldingen worden hervat.':'Er worden nog geen kanaalberichten geplaatst.'} Deel het token nooit in een chat.</p>`,
      async onSubmit(fd) {
        try {await act('connect',{guildId:fd.guildId,token:fd.token || ''});}
        finally {const token=$('#dc-token');if(token) token.value='';}
      }});
  };
  A['dc-pause']=()=>openForm({title:'Bot pauzeren',body:'<p>De bot stopt met reageren en berichten sturen. Het token en de instellingen blijven op deze pc bewaard.</p>',submit:'Pauzeren',onSubmit:()=>act('pause')});
  A['dc-forget']=()=>openForm({title:'Koppeling wissen',danger:true,body:'<p>Het lokaal bewaarde token, de kanaalkeuzes en alle ledenkoppelingen worden gewist. De berichten en bot op Discord blijven staan. Een eventueel ingestelde omgevingsvariabele blijft behouden.</p>',submit:'Koppeling wissen',onSubmit:()=>act('forget')});
  A['dc-unlink']=el=>{
    const memberId=el.dataset.id;
    openForm({title:'Speler ontkoppelen',danger:true,body:`<p>De Discord-toegang en herinneringen voor <b>${esc(mname(memberId))}</b> stoppen. Het spelersprofiel in de tool blijft behouden.</p>`,submit:'Ontkoppelen',onSubmit:()=>act('unlink',{memberId})});
  };
  async function createCode(memberId) {
    const key=self();
    const pin=await post({action:'code',memberId});
    if (key!==self()) return;
    openForm({title:'Discord-code voor '+mname(memberId),submit:'Kopieer code',body:`<p>Gebruik deze code binnen ${pin.minutes} minuten bij <code>/alliantie koppel</code>. Deel hem uitsluitend privé met deze speler.</p>
      <input id="dc-code" readonly value="${esc(pin.code)}" aria-label="Discord-code">`,
      async onSubmit() {
        $('#dc-code').select();
        try {await navigator.clipboard.writeText(pin.code);toast('Discord-code gekopieerd.');}
        catch {throw new Error('Gebruik Ctrl+C om de geselecteerde code te kopiëren.');}
      }});
    $('#dc-code').select();
    return false;
  }
  A['dc-code']=el=>createCode(el.dataset.id).catch(e=>toast(e.message,'err'));
  A['dc-pick']=()=>openForm({title:'Code voor een lid',submit:'Code maken',
    body:fld('dc-pick','Speler',`<select id="dc-pick" name="memberId" required>${members().filter(m=>!state.links.some(x=>x.memberId===m.id)).map(m=>opt(m.id,m.name+(m.managed?' · beheerprofiel':''),'')).join('')}</select>`),
    onSubmit:fd=>createCode(fd.memberId)});
  const select=(k,title,items,sel,empty,tip='')=>fld('dc-'+k,title,`<select id="dc-${k}" name="${k}">${empty?opt('',empty,sel):''}${items.map(([id,n])=>opt(id,n,sel)).join('')}</select>`,tip);
  const channelOptions=()=>state.channels.map(c=>[c.id,channelTitle(c)]);
  A['dc-review']=el=>{
    const r=state.pending.find(r=>r.id===el.dataset.id);
    if (!r) return refresh(true);
    const m=members().find(m=>m.managed && m.role==='lid' && m.name.trim().toLowerCase()===r.player.toLowerCase() && !state.links.some(x=>x.memberId===m.id));
    const eligible=m && state.allowRequests;
    openForm({title:'Discord-aanvraag',submit:eligible?'Toegang verlenen':'Aanvraag weigeren',danger:!eligible,
      body:`<p><b>${esc(r.name)}</b> vraagt toegang tot het profiel van <b>${esc(r.player)}</b>.</p>
        <p class="muted small">Discord-ID · ${esc(r.userId)}<br>Geldig tot ${esc(when(r.until))}</p>
        ${eligible?`<p class="note">Vraag de speler via een vertrouwd kanaal of dit Discord-ID van hen is. Een gelijke naam is geen bewijs.</p>
          <label class="check"><input type="checkbox" name="checked" required>Ik heb de identiteit van ${esc(m.name)} gecontroleerd.</label>
          ${button('dc-reject','Aanvraag weigeren','small quiet',r.id)}`:
          `<p class="note">${!state.allowRequests?'Aanvragen staan uit.':'Er is geen passend vrij beheerprofiel met rol Lid. Controleer de ledenlijst of gebruik een persoonlijke Discord-code.'}</p>`}`,
      onSubmit:fd=>eligible?act('approve',{id:r.id,memberId:m.id,checked:!!fd.checked},'Speler gekoppeld.'):act('reject',{id:r.id},'Aanvraag geweigerd.')});
  };
  A['dc-reject']=el=>openForm({title:'Aanvraag weigeren',submit:'Weigeren',danger:true,body:'<p>Deze aanvraag verdwijnt. Het lid kan later een nieuwe aanvraag indienen.</p>',onSubmit:()=>act('reject',{id:el.dataset.id},'Aanvraag geweigerd.')});
  A['dc-routes']=()=>{
    const s=state,items=channelOptions(),roles=s.roles;
    openForm({title:'Meldingen per kanaal',body:`<p class="note small">Iedereen die een kanaal kan lezen, ziet de ingestelde meldingen. Controleer ook de rechten van andere rollen in Discord. Alleen nieuwe items worden automatisch geplaatst.</p>
      ${!items.length?'<p class="err">Geen beschrijfbaar kanaal gevonden. Geef de bot toegang om berichten te versturen en links in te sluiten.</p>':''}
      ${select('role','Wie mag commando’s gebruiken?',roles.map(r=>[r.id,r.name]),s.roleId,'Alle gekoppelde leden','Een extra Discord-rol beperkt de toegang tot de commando’s. De dashboardrol bepaalt wat een speler mag doen.')}
      <div class="fgrid">${Object.entries(TOPICS).map(([k,[label,desc]])=>select('to-'+k,label,items,s.channelsByTopic[k],'Uit',desc)).join('')}</div>
      ${select('ping','Rol vermelden bij nieuwe verdediging',roles.filter(r=>r.mentionable).map(r=>[r.id,r.name]),s.pingRole,'Niemand','Alleen rollen die vermeld mogen worden.')}
      <div class="fgrid">${fld('dc-time','Dagbericht in servertijd',`<input type="time" name="digest" id="dc-time" value="${esc(s.digest)}" required>`)}
      ${select('minutes','Waarschuwing vooraf',[1,5,10,15,30,60].map(n=>[n,n+' min']),s.minutes)}</div>
      <label class="check"><input type="checkbox" name="reminders" ${s.reminders?'checked':''}>Ook kanaalherinneringen voor afspraken, stemmingen, verdediging, operaties en grondstoffen</label>
      <label class="check"><input type="checkbox" name="allowRequests" ${s.allowRequests?'checked':''}>Aanvragen met alleen een spelernaam toestaan</label>
      <p class="muted small">Een aanvrager krijgt pas toegang na controle en goedkeuring door de leider. Elke aanvraag vervalt na zeven dagen.</p>
      <label class="check"><input type="checkbox" name="chat" ${s.chat?'checked':''}>Gekoppelde leden mogen met <code>/alliantie overleg</code> berichten in de algemene alliantiechat lezen en plaatsen.</label>
      <p class="muted small">Deze optie maakt de laatste acht algemene chatberichten opvraagbaar, ook eerdere berichten. De leidingchat blijft in het dashboard.</p>
      <div id="dc-public" hidden><label class="check note"><input type="checkbox" name="publicOK">Ik heb gecontroleerd dat iedereen op de server de informatie voor de gekozen openbare kanalen mag zien.</label></div>`,
      onInput(fd) {
        const warning=Object.keys(TOPICS).some(k=>label(fd['to-'+k])?.public);
        $('#dc-public').hidden=!warning;
        $('#dc-public input').required=warning;
      },
      onSubmit:fd=>act('routes',{roleId:fd.role,pingRole:fd.ping,digest:fd.digest,minutes:Number(fd.minutes),reminders:!!fd.reminders,chat:!!fd.chat,allowRequests:!!fd.allowRequests,publicOK:!!fd.publicOK,
        channelsByTopic:Object.fromEntries(Object.keys(TOPICS).map(k=>[k,fd['to-'+k]]))},'Kanaalkeuzes opgeslagen.')});
  };
  A['dc-test']=()=>openForm({title:'Testbericht versturen',submit:'Testbericht versturen',
    body:select('channel','Bestemming',channelOptions(),'','Kies een kanaal')+'<p class="note">Discord ontvangt een kort testbericht zonder alliantiegegevens.</p>',
    onSubmit:fd=>act('test',{channel:fd.channel},'Testbericht verstuurd.')});
  A['dc-share']=()=>{
    const options=[];
    for (const [k,ch] of Object.entries(state.channelsByTopic)) {
      if (!label(ch)) continue;
      if (k==='report') {options.push([k,'Dagbericht']);continue;}
      for (const d of list(k)) {
        if (k==='tasks' && (d.assignee!=='iedereen' || d.done) || k==='goals' && d.metric!=='donation' || d.closed || ['gesloten','afgerond','klaar'].includes(d.status)) continue;
        options.push([k+':'+d.id,TOPICS[k][0]+' · '+(d.title || d.name || mname(d.memberId || d.by))+(d.x!=null?' ('+Number(d.x)+'|'+Number(d.y)+')':'')]);
      }
    }
    openForm({title:'Delen via Discord',submit:'Delen met kanaal',
      body:select('item','Wat wil je delen?',options,'','Selecteer een onderwerp')+'<p id="dc-sendto" class="note small"></p>',
      onInput(fd) {
        const k=fd.item.split(':')[0],c=label(state.channelsByTopic[k]);
        $('#dc-sendto').textContent=c?channelTitle(c)+' · '+TOPICS[k][1]+'. Een eerder geplaatst item wordt bijgewerkt.':'Je kunt alleen items delen waarvoor een kanaal ingesteld is.';
      },
      onSubmit(fd) {
        const [topic,id]=fd.item.split(':');
        if(!topic) throw new Error('Selecteer een onderwerp.');
        return act('share',{topic,id},'Gedeeld via Discord.');
      }});
  };
}
