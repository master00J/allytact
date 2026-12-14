import * as C from './calc.js';
import { installDiscord } from './discord.js';
import { installAutomation } from './automation.js';
import { BALLOT, COMMAND, LABELS, ROLES, TROOPS } from './policy.js';
import { csv, calendar, download } from './export.js';
import { unitArt, ROLE_COLORS } from './unit-art.js';

export function installTeam({S,V,A,CHG,$,$$,store,api,esc,icon,N,avatar,list,doc,role,me,isLead,canEdit,canCreate,settings,members,meInfo,mname,tz,cd,when,xy,todayStr,dateLabel,ago,
  add,write,patch,remove,openForm,fld,opt,toast,render,rerender,feedItems,openDefense,openOps,openReqs,partTimes,myTasks,pending,goalsHTML,stepsHTML,mapBox,villageSelect,pickVillage,annForm,taskForm}) {
  const button = (action, label, cls='', id='', data='') => `<button type="button" class="btn ${cls}" data-act="${action}" data-id="${esc(id)}" ${data}>${label}</button>`;
  const empty = (title,sub='') => `<div class="empty"><b>${esc(title)}</b>${esc(sub)}</div>`;
  const head = (title, sub, actions='') => `<div class="head"><h1>${esc(title)}</h1>${actions}<p>${esc(sub)}</p></div>`;
  const section = (title, slot='') => `<div class="section-title"><h3>${title}</h3>${slot}</div>`;
  const link = (target,label) => `<a class="arrow" href="#${target}">${label}${icon('pijl')}</a>`;
  const dateTime = (key,label,value) => fld('f-'+key,label,`<input type="datetime-local" step="1" id="f-${key}" name="${key}" value="${value ? C.toLocalInput(value,tz()) : ''}">`);
  const input = (key,label,value='',max=100) => fld('f-'+key,label,`<input id="f-${key}" name="${key}" maxlength="${max}" value="${esc(value)}">`);
  const notes = d => fld('f-note','Notitie',`<textarea id="f-note" name="note" maxlength="1600">${esc(d?.note)}</textarea>`);
  const optionBar = (name, choices, selected) => `<div class="switcher">${Object.entries(choices).map(([k,l]) => button('switch',esc(l),'small',k,`data-field="${name}" aria-pressed="${selected===k}"`)).join('')}</div>`;
  A.switch = el => {
    S[el.dataset.field] = el.dataset.id;
    render();
  };
  const CLOUD = globalThis.allytact;
  if (!CLOUD) installDiscord({S,V,A,$,esc,icon,api,me,role,members,mname,list,when,render,openForm,fld,opt,toast,button,head,section});
  const names = ms => ms.map(m => esc(m.name)).join(', ') || '–';
  const recent = (a,b) => b.at - a.at;
  const posts = () => list('announcements').sort((a,b) => Number(!!b.pinned)-Number(!!a.pinned) || recent(a,b));
  // Bouw één index per synchronisatie. Bij zestig spelers kunnen er duizenden
  // individuele antwoorden zijn voor dezelfde lijst op het prikbord.
  function responses(topic,d) {
    if (!S.replyIndex || S.replyIndex.rev!==S.rev || S.replyIndex.docs!==S.docs) {
      const byTopic=new Map();
      const approved=new Set(members().map(m=>m.id));
      for (const r of list('responses')) {
        if (!approved.has(r.by)) continue;
        const key=[r.topic,r.targetId,r.round].join(':');
        if (!byTopic.has(key)) byTopic.set(key,[]);
        byTopic.get(key).push(r);
      }
      S.replyIndex={docs:S.docs,rev:S.rev,byTopic};
    }
    return S.replyIndex.byTopic.get([topic,d.id,d.round || 1].join(':')) || [];
  }
  const mine = (topic,d) => responses(topic,d).find(r => r.by === S.me);
  const completed = (t,id) => t.done || responses('tasks',t).some(r => r.by === id);
  const unread = () => posts().filter(a => a.by !== S.me && !mine('announcements',a));
  const eligible = t => members().filter(m => t.assignee === 'iedereen' || t.assignee === m.id);
  const participants = (topic,d) => {
    const people = topic === 'tasks' ? eligible(d) : members();
    const ids = new Set(responses(topic,d).map(r => r.by));
    if (topic === 'announcements') ids.add(d.by);
    if (topic === 'tasks' && d.done) people.forEach(m => ids.add(m.id));
    return {yes:people.filter(m => ids.has(m.id)), no:people.filter(m => !ids.has(m.id)), count:people.length};
  };
  const actionAttrs = (topic,choice) => `data-topic="${topic}" data-choice="${esc(choice)}"`;
  async function respond(topic,id,choice) {
    const d = doc(topic,id);
    if (!d) return;
    const prev = list('responses').find(r => r.by === S.me && r.targetId === id && r.topic === topic);
    if (!choice) {
      if (prev) await write([{op:'delete',col:'responses',id:prev.id,ifV:prev._v}]);
      return;
    }
    const data = {topic, targetId:id, choice, round:d.round || 1};
    if (prev) await patch('responses',prev,data); else await add('responses',data);
  }
  A.respond = async el => {
    el.disabled = true;
    try { await respond(el.dataset.topic,el.dataset.id,el.dataset.choice); } catch { el.disabled = false; }
  };
  function breakdown(topic,d) {
    const {yes,no,count} = participants(topic,d);
    const word = {tasks:'klaar',announcements:'gelezen',events:'gereageerd',polls:'gestemd'}[topic];
    return `<details data-key="${topic}-${d.id}" class="response"><summary>${yes.length} van ${count} ${word} <span>⌄</span></summary>
      <p><b>${word[0].toUpperCase()+word.slice(1)}</b> · ${names(yes)}</p>
      ${no.length ? `<p><b>Nog open</b> · ${names(no)}</p>` : ''}</details>`;
  }
  function editTools(col,d,prefix) {
    return canEdit(col,d) ? button(prefix+'-edit','Bewerken','small quiet',d.id)+button(prefix+'-del','Verwijderen','small quiet',d.id) : '';
  }
  function post(a,short=false) {
    const read = a.by === S.me || mine('announcements',a);
    return `<article class="post"><div class="meta">${a.pinned ? '<span class="tag nap">Vastgezet</span> ' : ''}${esc(mname(a.by))} · ${esc(when(a.upd || a.at))}</div>
      <h3>${esc(a.title)}</h3><div class="body">${esc(short && a.body?.length > 160 ? a.body.slice(0,160)+'…' : a.body)}</div>
      ${short ? '' : breakdown('announcements',a)}
      <div class="row">${read ? '<span class="tag ally">Gelezen</span>' : button('respond','Markeer als gelezen','small',a.id,actionAttrs('announcements','read'))}
      ${!short && canEdit('announcements',a) ? button('ann-pin',a.pinned?'Losmaken':'Vastzetten','small quiet',a.id) + editTools('announcements',a,'ann') : ''}</div></article>`;
  }

  function task(t) {
    const {yes,count} = participants('tasks',t);
    const assigned = t.assignee === S.me || t.assignee === 'iedereen';
    const done = completed(t,S.me);
    const closed = count > 0 && count === yes.length;
    return `<article class="assignment">
      <div class="row">${closed ? '<span class="tag ally">Afgerond</span>' : !count ? '<span class="tag alarm">Opnieuw toewijzen</span>' :
        `<span class="tag">${t.assignee === 'iedereen' ? 'Iedereen' : esc(mname(t.assignee))}</span>`}
        ${t.repeat ? `<span class="tag dim">${t.repeat==='weekly'?'Wekelijks':'Dagelijks'}</span>` : ''}
        ${t.due ? `<span class="tag ${!closed && t.due < todayStr() ? 'alarm':'dim'}">Uiterlijk ${esc(dateLabel(t.due))}</span>` : ''}</div>
      <h3>${esc(t.title)}</h3>${t.note ? `<p>${esc(t.note)}</p>` : ''}
      ${breakdown('tasks',t)}
      <div class="row">${assigned && !t.done ? button('respond',done?'Heropen voor mij':'Mijn taak afronden','small',t.id,actionAttrs('tasks',done?'':'done')) : ''}
        ${editTools('tasks',t,'task')}</div></article>`;
  }
  V.prikbord = () => {
    const tasks = list('tasks').sort((a,b) => (a.due || '9').localeCompare(b.due || '9') || recent(a,b));
    const visible = S.taskFilter === 'mine' ? tasks.filter(t => myTasks().some(m => m.id===t.id)) : tasks;
    return `<section class="band"><div class="wrap">${head('Prikbord','Bevestig wat je gelezen hebt. Taken voor iedereen worden per lid afgevinkt.')}
      <div class="grid2"><div class="panel">${section('Aankondigingen',canCreate('announcements') ? button('ann-new',icon('plus')+'Bericht','primary small') : '')}
        ${posts().map(a => post(a)).join('') || empty('Geen aankondigingen')}</div>
      <div class="panel">${section('Taken',canCreate('tasks') ? button('task-new',icon('plus')+'Taak','primary small') : '')}
        ${optionBar('taskFilter',{all:'Alle taken',mine:'Voor mij ('+myTasks().length+')'},S.taskFilter || 'all')}
        ${visible.map(task).join('') || empty('Geen taken in deze selectie')}</div></div>
    </div></section>`;
  };

  function dashboardItem(i) {
    return `<a class="queue-item ${i.cls || ''}" href="${i.href}">
      <span class="symbol">${icon(i.ic)}</span><span><b>${esc(i.title)}</b><small>${esc(i.sub)}</small></span>
      <span class="queue-time">${i.t ? cd(i.t,i.past) : ''}<small>${esc(i.small)}</small></span></a>`;
  }
  V.overzicht = () => {
    const s = settings(), ms = members(), pop = ms.reduce((n,m) => n+m.pop,0), vills = ms.reduce((n,m) => n+m.vills.length,0);
    const feed = feedItems();
    if (role()==='leider' && S.discordPending) feed.push({ic:'discord',href:'#discord',title:'Discord-aanvragen · '+S.discordPending,sub:'Controleer de identiteit van de aanvragers',small:'Nakijken'});
    const flags = auto.followUp();
    if (flags.length) feed.push({ic:'rapport',href:'#rapport',title:'Dagrapport · '+flags.length+' aandachtspunten',sub:flags.map(f=>f.title).join(' · '),small:'Nakijken'});
    const unreadPosts = unread();
    for (const e of list('events').filter(e => !e.closed && e.start > Date.now() && !mine('events',e))) {
      feed.push({ic:'agenda',t:e.start,href:'#agenda',title:e.title,sub:'Geef je aanwezigheid door',small:when(e.start)});
    }
    for (const p of list('polls').filter(p => !pollClosed(p) && !mine('polls',p))) feed.push({ic:'overleg',href:'#overleg',title:p.title,sub:'Breng je stem uit',small:'Stemming'});
    if (unreadPosts.length) feed.push({ic:'prikbord',href:'#prikbord',title:unreadPosts[0].title,sub:'Nieuwe aankondiging',small:'Te lezen'});
    for (const d of list('defense_resp').filter(d => (d.memberId || d.by) === S.me && !d.sent && openDefense().some(o => o.id === d.callId))) feed.push({ic:'verdediging',href:'#verdediging',t:d.sendAt,title:'Verstuur je hulp',sub:d.troops || d.unit,small:when(d.sendAt)});
    for (const p of list('respledge').filter(p => (p.memberId || p.by) === S.me && !p.sent && !p.received && openReqs().some(r => r.id === p.reqId))) feed.push({ic:'grondstoffen',href:'#grondstoffen',title:'Verstuur je grondstoffen',sub:'Openstaande toezegging',small:'Marktplaats'});
    feed.sort((a,b) => Number(!!b.cls)-Number(!!a.cls) || (a.t || Infinity)-(b.t || Infinity));
    const metric = (key,ic,label,value,small='') => `<a href="#${key}"><span class="symbol">${icon(ic)}</span><span><small>${label}</small><b>${value}</b> ${small}</span></a>`;
    const cap = C.embassyCapacity(s.embassy);
    const online = ms.filter(m => Date.now()-m.lastSeen < 600000).length;
    const lead = role() === 'leider';
    const next = timeline().filter(i => i.time > Date.now()).slice(0,4);
    return `<section class="band home"><div class="wrap">
      <div class="panorama">
        <div class="eyebrow">${esc(s.tag || 'Alliantie')} <span>◆</span> ${esc(S.world?.source || S.gameHost || 'Lokaal')}</div>
        <h1>${esc(s.name)}</h1>
        <p>${online} van ${ms.length} ${ms.length===1?'lid':'leden'} recent actief · ${myTasks().length} open ${myTasks().length===1?'taak':'taken'} voor jou</p>
        <div class="row">${button('def-new',icon('verdediging')+'Aanval melden','alarm')}${button('quick',icon('plus')+'Snel toevoegen','glass')}</div>
      </div>
      <div class="scoreline">${metric('leden','leden','Leden',ms.length,cap?'/ '+cap:'')}${metric('kaart','dorpen','Dorpen',vills)}${metric('doelen','doelen','Inwoners',pop?N(pop):'–')}${metric('verdediging','verdediging','Oproepen',openDefense().length)}${metric('aanvallen','aanvallen','Operaties',openOps().length)}</div>
      ${!meInfo().vills.length || lead && ms.length === 1 ? `<div class="panel first-steps"><div><b>Richt je hoofdkwartier verder in</b><p class="muted small">${!meInfo().vills.length ? 'Koppel je speler of vul je dorpen handmatig in.' : 'Neem je leden over van de kaart en nodig je team uit.'}</p></div><div class="row">${button('profile','Mijn profiel','small')}${lead ? (S.idx ? button('import-roster','Van kaart overnemen','small') : '') + button('invite','Leden uitnodigen','small primary') + (CLOUD ? '' : '<a href="#discord" class="btn small">Discord</a>') : ''}</div></div>` : ''}
      <div class="home-grid">
        <div class="panel queue">${section('Nu belangrijk <span class="counter">'+feed.length+'</span>',link('agenda','Agenda'))}
          ${feed.length ? feed.slice(0,5).map(dashboardItem).join('') : empty('Rustig aan het front','Geen openstaande acties.')}
          ${feed.length > 5 ? `<details data-key="more-actions"><summary>Alle acties bekijken (+${feed.length-5})</summary>${feed.slice(5).map(dashboardItem).join('')}</details>` : ''}
        </div>
        <div class="panel mini-map">${section('Gebiedskaart',link('kaart','Open kaart'))}${mapBox('mini')}
          <div class="legend"><span>Eigen</span><span>Bondgenoot</span><span>Vijand</span></div>
        </div>
        <div class="panel">${section('Prikbord',link('prikbord','Alles bekijken'))}${posts().length ? posts().slice(0,2).map(a => post(a,true)).join('') : canCreate('announcements') ? button('ann-new','Eerste aankondiging plaatsen','small') : empty('Nog geen berichten')}</div>
        <div class="panel">${section('Op de planning',link('agenda','Agenda'))}${next.map(i => dashboardItem({ic:i.section,href:'#'+i.section,title:i.title,sub:i.detail,small:when(i.time)})).join('') || empty('Geen afspraken', 'Geplande acties verschijnen hier.')}</div>
        <div class="panel">${section('Groeidoelen',link('doelen','Alle doelen'))}${goalsHTML(true)}</div>
        <div class="panel">${section(s.founded?'Uitbouw':'Oprichting',link('doelen','Alle stappen'))}${stepsHTML(true)}</div>
      </div>
    </div></section>`;
  };
  A.quick = () => {
    const actions = [['req-new','Grondstoffen vragen'],['troop-new','Troepen opgeven'],['event-new','Afspraak plannen','events'],['task-new','Taak toewijzen','tasks'],['ann-new','Aankondiging plaatsen','announcements'],['op-new','Operatie plannen','ops'],['poll-new','Stemming starten','polls'],['recruit-new','Kandidaat toevoegen']];
    openForm({title:'Snel toevoegen',submit:'',body:`<div class="quick">${actions.filter(([, ,c]) => !c || canCreate(c)).map(([a,l]) => button(a,icon('plus')+l)).join('')}</div>`});
  };
  A.rotate = async () => {
    await api('/api/rotate',{});
    toast('De oude code is ingetrokken.');
    await A.invite();
  };
  A.invite = async () => {
    try {
      if (CLOUD?.demo) return openForm({title:'Leden uitnodigen',submit:'',body:'<p>In je eigen alliantie vind je hier een privécode. Leden vragen daarmee toegang aan. Probeer het goedkeuren van een aanmelding op de ledenpagina.</p>'});
      const r = await api('/api/joincode');
      if (CLOUD) return openForm({title:'Leden uitnodigen',submit:'',body:`<p>Deel deze code privé. Leden kiezen op ${esc(location.host)} bij Mijn account voor Lid worden. Je keurt elke aanvraag zelf goed.</p>
        <div class="calc access-code">${esc(r.joinCode)}</div>
        <p>Bestaat er al een beheerprofiel? Open het lid en kies Account koppelen voor een eenmalige code.</p>
        <details><summary>Toegangscode wijzigen</summary><p>De oude code werkt daarna niet meer. Bestaande leden houden toegang.</p>${button('rotate','Nieuwe code maken','small')}</details>`});
      openForm({title:'Leden uitnodigen',submit:'',body:`<p>Deel deze code privé. Elke nieuwe speler meldt zich aan met een eigen naam. Je laat ze daarna toe bij Leden.</p>
        <div class="calc access-code">${esc(r.joinCode || 'Oefenwereld')}</div>
        <p class="muted small">Op deze pc kan een lid een ander browserprofiel of privévenster gebruiken. Het adres 127.0.0.1 werkt alleen op deze pc.</p>`});
    } catch (e) { toast(e.message,'err'); }
  };

  // Eén tijdlijn voor handmatige afspraken en de bestaande acties.
  function timeline() {
    const items = [];
    const put = (section,id,time,title,detail,personal=false,extra={}) => {
      if (Number.isFinite(time)) items.push({key:section+'-'+id,section,time,title,detail,personal,...extra});
    };
    const byDate = date => C.fromLocalInput(date+'T23:59:59',tz());
    for (const e of list('events')) put('agenda',e.id,e.start,e.title,e.location || 'Alliantieafspraak',mine('events',e)?.choice !== 'no',{event:e,end:e.end});
    for (const d of openDefense()) put('verdediging',d.id,d.arrival,'Aanval op '+(d.vName || 'dorp'),mname(d.memberId)+' · '+xy(d.x,d.y),d.memberId===S.me);
    const defenseById=new Map(openDefense().map(d=>[d.id,d]));
    for (const r of list('defense_resp')) {
      const d = defenseById.get(r.callId);
      if (d && (r.memberId || r.by)===S.me && !r.sent) put('verdediging','hulp-'+r.id,r.sendAt,'Hulp versturen',mname(d.memberId)+' · '+xy(d.x,d.y),true);
    }
    for (const o of openOps()) {
      const waves = list('ops_part').filter(p => p.memberId===S.me && p.opId===o.id);
      put('aanvallen',o.id,o.landing,o.name,'Landing · '+xy(o.tx,o.ty),waves.length>0);
      for (const p of waves.filter(p => !p.sent)) put('aanvallen','golf-'+p.id,partTimes(o,p).send,'Vertrek voor '+o.name,(p.unit || 'Golf')+' · '+xy(p.fx,p.fy),true);
    }
    for (const r of openReqs()) if (r.deadline) put('grondstoffen',r.id,r.deadline,'Grondstoffen voor '+mname(r.memberId || r.by),r.reason || 'Deadline',(r.memberId || r.by) === S.me || list('respledge').some(p => p.reqId===r.id && (p.memberId || p.by)===S.me));
    for (const p of list('respledge').filter(p=>!p.received)) {
      const r=doc('resreq',p.reqId),sender=p.memberId || p.by;
      if (!r || r.status==='klaar' || ![sender,r.memberId || r.by].includes(S.me)) continue;
      const member=members().find(m=>m.id===sender);
      const trip=C.shipment(r,p,member?.tribe,settings().worldSpeed);
      if (trip?.eta) put('grondstoffen','levering-'+p.id,trip.eta,'Grondstoffen verwacht',mname(sender)+' → '+mname(r.memberId || r.by),true);
      if (trip?.latest && !p.sent && sender===S.me) put('grondstoffen','levering-'+p.id,trip.latest,'Handelaren versturen',mname(r.memberId || r.by),true);
    }
    const personalTasks=new Set(myTasks().map(t=>t.id));
    for (const t of list('tasks')) if (t.due && !t.done && participants('tasks',t).no.length) put('prikbord',t.id,byDate(t.due),t.title,t.assignee==='iedereen'?'Iedereen':mname(t.assignee),personalTasks.has(t.id));
    for (const p of list('polls')) if (p.deadline && !p.closed) put('overleg',p.id,p.deadline,'Stemming sluit',p.title,!mine('polls',p));
    for (const d of list('diplo')) if (d.review) put('diplomatie',d.id,byDate(d.review),'Verdrag nakijken · '+d.tag,d.contact || d.name,['leider','diplomaat'].includes(role()));
    for (const r of list('recruits')) if (r.followup && !['ja','nee'].includes(r.status)) put('leden',r.id,byDate(r.followup),'Contact met '+r.name,'Werving',(r.owner || r.by)===S.me);
    for (const g of list('goals')) if (g.deadline) put('doelen',g.id,byDate(g.deadline),g.title,'Groeidoel',role()==='leider');
    return items.sort((a,b) => a.time-b.time);
  }
  function agendaSelection() {
    const mode = S.agendaFilter || 'all';
    return timeline().filter(i => {
      const past = (i.end || i.time) < Date.now();
      if (mode === 'past') return past;
      if (past) return false;
      if (mode === 'mine') return i.personal;
      if (mode === 'events') return !!i.event;
      return true;
    });
  }
  function eventActions(e) {
    const selected = mine('events',e)?.choice;
    const rs = responses('events',e);
    const open = !e.closed && (e.end || e.start) > Date.now();
    return `<div class="event-actions">${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
      <div class="row">${Object.entries(BALLOT).map(([k,l]) => {
        const people = rs.filter(r => r.choice === k);
        const label = l+' · '+people.length;
        return open ? button('respond',label,'small '+(selected===k?'primary':''),e.id,actionAttrs('events',selected===k?'':k)+` aria-pressed="${selected===k}"`) : `<span class="tag dim">${label}</span>`;
      }).join('')}${e.closed ? '<span class="tag alarm">Inschrijving gesloten</span>' : ''}</div>
      ${rs.length ? `<p class="small muted">${rs.map(r => esc(mname(r.by))+' · '+BALLOT[r.choice]).join(' &nbsp; ')}</p>` : ''}
      ${breakdown('events',e)}
      ${canEdit('events',e) ? `<div class="row">${button('event-close',e.closed?'Inschrijving heropenen':'Inschrijving sluiten','small quiet',e.id)}${editTools('events',e,'event')}</div>` : ''}</div>`;
  }
  V.agenda = () => {
    const items = agendaSelection();
    let day = '';
    return `<section class="band"><div class="wrap">${head('Agenda','Afspraken, deadlines en vertrektijden in servertijd. Een agenda-export is een momentopname.',
      button('agenda-file','Exporteer .ics','', '',items.length?'':'disabled')+(canCreate('events')?button('event-new',icon('plus')+'Afspraak','primary'):''))}
      ${optionBar('agendaFilter',{all:'Komend',mine:'Voor mij',events:'Afspraken',past:'Voorbij'},S.agendaFilter || 'all')}
      <div class="panel schedule">${items.map(i => {
        const key = C.toLocalInput(i.time,tz()).slice(0,10);
        let date = '';
        if (key !== day) {
          date = `<h3>${key===todayStr()?'Vandaag · ':''}${dateLabel(key)} ${key.slice(0,4)}</h3>`;
          day = key;
        }
        return date+`<div class="schedule-item">
          <div class="num"><b>${C.fmtClock(i.time,tz())}</b><small>${i.end ? 'tot '+esc(when(i.end)) : cd(i.time,'voorbij')}</small></div>
          <div><div class="row">${icon(i.section)}<b>${esc(i.title)}</b></div><p class="muted small">${esc(i.detail)}</p>${i.event ? eventActions(i.event) : ''}</div>
          ${!i.event ? link(i.section,'Open') : ''}</div>`;
      }).join('') || empty('Geen items in deze selectie','Maak een afspraak of plan een actie in de tool.')}</div>
    </div></section>`;
  };
  function eventForm(e) {
    openForm({title:e?'Afspraak aanpassen':'Afspraak plannen',body:input('title','Onderwerp',e?.title)+input('location','Locatie of kanaal',e?.location)+
      dateTime('start','Begin in servertijd',e?.start)+dateTime('end','Einde in servertijd (optioneel)',e?.end)+notes(e)+
      (e ? '<p class="muted small">Bij een wijziging bevestigen leden hun aanwezigheid opnieuw.</p>' : ''),
      async onSubmit(fd) {
        const data = {title:fd.title.trim(),location:fd.location,note:fd.note,start:C.fromLocalInput(fd.start,tz()),end:fd.end?C.fromLocalInput(fd.end,tz()):null};
        if (!data.title || !Number.isFinite(data.start)) throw new Error('Vul een onderwerp en begintijd in.');
        if ((data.end || data.start) < Date.now()) throw new Error('De afspraak ligt volledig in het verleden.');
        if (e) await patch('events',e,data,true); else await add('events',data,null,true);
        S.agendaFilter='all'; location.hash='agenda'; render();
      }});
  }
  A['agenda-file'] = () => download('alliantie-'+todayStr()+'.ics',calendar(agendaSelection()),'text/calendar');
  A['event-new'] = () => eventForm();
  A['event-edit'] = el => eventForm(doc('events',el.dataset.id));
  A['event-del'] = el => remove('events',doc('events',el.dataset.id),'Deze afspraak en alle reacties worden verwijderd.');
  A['event-close'] = el => {
    const e = doc('events',el.dataset.id);
    patch('events',e,{closed:!e.closed}).catch(()=>{});
  };

  // Overleg
  const channel = () => isLead() && S.channel==='leiding' ? 'leiding':'alliantie';
  const chatKey = name => 'chat.' + S.me + '.' + name;
  const messages = () => list('messages').filter(m => m.channel===channel()).sort(recent);
  const newMessages = () => list('messages').filter(m => m.by !== S.me && m.at > Number(store.get(chatKey(m.channel)) || 0) && !(S.view==='overleg' && m.channel===channel())).length;
  function chatBody() {
    const rows = messages();
    if (rows[0]) store.set(chatKey(channel()),String(rows[0].at));
    return rows.slice(0,S.chatCount||60).reverse().map(m => `<div class="chat-row">${avatar(mname(m.by))}<div>
      <b>${esc(mname(m.by))}</b> <small class="muted">${esc(when(m.at))}</small><p>${esc(m.body)}</p></div>
      ${canEdit('messages',m) ? button('chat-del',icon('dicht'),'small quiet',m.id,'aria-label="Bericht verwijderen"') : ''}</div>`).join('') || empty('Nog geen berichten','Begin het gesprek met je team.');
  }
  function refreshChat() {
    const log = $('#chat-log');
    if (!log) return;
    const near = log.scrollTop + log.clientHeight >= log.scrollHeight-60;
    const before = log.scrollTop;
    log.innerHTML = chatBody();
    const board = $('#poll-list');
    if (board) {
      const open = new Set([...board.querySelectorAll('details[open]')].map(d=>d.dataset.key));
      board.innerHTML = pollsHTML();
      for (const d of board.querySelectorAll('details')) d.open=open.has(d.dataset.key);
    }
    log.scrollTop = near ? log.scrollHeight : before;
  }
  const pollClosed = p => p.closed || (p.deadline && p.deadline <= Date.now());
  function poll(p) {
    const rs = responses('polls',p), selected = mine('polls',p)?.choice;
    const closed = pollClosed(p);
    return `<article class="poll"><h3>${esc(p.title)}</h3><div class="muted small">${esc(mname(p.by))} · ${closed?'Gesloten':p.deadline?'Tot '+esc(when(p.deadline)):'Open'} · openbaar</div>
      ${p.options.map(k => {
        const votes = rs.filter(r => r.choice===k);
        const pct = Math.round(votes.length*100/(rs.length || 1));
        return `<button type="button" class="poll-option" data-act="respond" data-id="${p.id}" ${actionAttrs('polls',selected===k?'':k)} aria-pressed="${selected===k}" ${closed?'disabled':''} style="--pct:${pct}%">
          <span>${selected===k?'✓ ':''}${esc(k)}</span><b>${votes.length} · ${pct}%</b></button>${votes.length ? `<p class="small muted">${votes.map(v => esc(mname(v.by))).join(', ')}</p>` : ''}`;
      }).join('')}
      ${breakdown('polls',p)}
      ${canEdit('polls',p) ? `<div class="row">${!p.deadline || p.deadline>Date.now() ? button('poll-close',p.closed?'Heropenen':'Stemming sluiten','small quiet',p.id) : ''}${button('poll-del','Verwijderen','small quiet',p.id)}</div>` : ''}
    </article>`;
  }
  const pollsHTML = () => list('polls').sort(recent).map(poll).join('') || empty('Geen stemmingen');
  V.overleg = () => `<section class="band"><div class="wrap">${head('Overleg','Spreek af in de chat of breng je stem uit. Stemmingen zijn zichtbaar voor de hele alliantie.')}
    <div class="grid2"><div class="panel">${section('Chat',isLead()?optionBar('channel',{alliantie:'Alliantie',leiding:'Leiding'},channel()):'')}
      ${channel()==='leiding'?'<p class="note small">Alleen zichtbaar voor de leiding, inclusief de diplomaat.</p>':S.discordChat?'<p class="note small">Gekoppelde leden kunnen de laatste acht berichten ook in Discord opvragen via <b>/alliantie overleg</b>.</p>':''}
      ${messages().length > (S.chatCount || 60) ? button('chat-more','Eerdere berichten','small quiet') : ''}
      <div class="chat-log" id="chat-log" role="log">${chatBody()}</div>
      <form class="chat-send" id="chat-form"><textarea rows="2" maxlength="1600" id="chat-text" aria-label="Nieuw bericht" placeholder="Bericht aan de ${channel()}…" required>${esc(S.drafts?.[channel()])}</textarea>
        <button type="submit" class="btn primary">Plaats bericht</button></form>
    </div><div class="panel">${section('Stemmingen',canCreate('polls') ? button('poll-new',icon('plus')+'Stemming','primary small') : '')}
      <div id="poll-list">${pollsHTML()}</div></div>
    </div></div></section>`;
  document.addEventListener('input',e => {
    if (e.target.id==='chat-text') (S.drafts ||= {})[channel()] = e.target.value;
  });
  document.addEventListener('submit',async e => {
    const form = e.target;
    if (form.id!=='chat-form') return;
    e.preventDefault();
    const group = channel(), body = $('#chat-text',form).value.trim();
    if (!body) return;
    const submit = $('button',form); submit.disabled = true;
    try {
      await add('messages',{channel:group,body});
      if (S.drafts?.[group]?.trim() === body) S.drafts[group]='';
      if (channel()===group && S.view==='overleg') { render(); $('#chat-text').focus({preventScroll:true}); }
    } catch { submit.disabled=false; }
  });
  A['chat-del'] = el => remove('messages',doc('messages',el.dataset.id));
  A['chat-more'] = () => { S.chatCount = (S.chatCount || 60)+60; render(); };
  A['poll-new'] = () => openForm({title:'Stemming starten',submit:'Publiceren',
    body:input('title','Vraag')+fld('f-options','Keuzes','<textarea id="f-options" name="options" rows="4" placeholder="Eén optie per regel"></textarea>','Twee tot acht opties. Stemmen zijn openbaar en kunnen tot sluiting gewijzigd worden.')+dateTime('deadline','Sluiting in servertijd (optioneel)'),
    async onSubmit(fd) {
      const deadline = fd.deadline ? C.fromLocalInput(fd.deadline,tz()) : null;
      if (fd.deadline && !(deadline>Date.now())) throw new Error('Kies een sluitingstijd in de toekomst.');
      const options = fd.options.split('\n').map(s => s.trim()).filter(Boolean);
      await add('polls',{title:fd.title.trim(),options,deadline},null,true);
      location.hash='overleg';
    }});
  A['poll-close'] = el => {
    const p = doc('polls',el.dataset.id);
    patch('polls',p,{closed:!p.closed}).catch(()=>{});
  };
  A['poll-del'] = el => remove('polls',doc('polls',el.dataset.id),'De stemming en alle stemmen worden verwijderd.');

  // Troepen zijn handmatige opgaven (plakken of invullen), geen live spelgegevens.
  const commander = () => COMMAND.includes(role());
  const reports = () => list('troops').sort((a,b) => mname(a.memberId).localeCompare(mname(b.memberId)) || (b.upd || b.at)-(a.upd || a.at));
  const ready = r => r.available && doc('members',r.memberId)?.status==='actief' && !stale(r);
  const stale = r => Date.now() - (r.upd || r.at) > 48*3600000;
  const reportStatus = r => stale(r) ? 'Ouder dan 48 u' : ready(r) ? 'Beschikbaar' : 'Niet inzetbaar';
  const reg = (r,k) => Number(r[k]) || 0;
  const numeric = (k,l,value) => fld('f-'+k,l,`<input type="number" id="f-${k}" inputmode="numeric" name="${k}" min="0" max="1000000000" step="1" value="${Number(value) || 0}">`);
  const memberTribe = id => Number(members().find(m => m.id === id)?.tribe) || 0;
  const BUCKET_KIND = { infantry: 'inf', cavalry: 'cav', attack: 'atk', scouts: 'scout' };
  const BUCKET_SHORT = { infantry: 'Def voet', cavalry: 'Def paard', attack: 'Aanval', scouts: 'Verk.' };
  const unitName = (tribe, slot) => slot === 'hero' ? 'Held' : (C.units(tribe)[slot]?.[0] || 'Eenheid ' + (Number(slot) + 1));
  function unitChip(tribe, slot, count, where = '') {
    const n = Number(count) || 0, label = unitName(tribe, slot);
    const short = slot === 'hero' ? 'Held' : C.unitShort(label);
    return `<button type="button" class="unit-chip" data-act="unit-info" data-tribe="${tribe}" data-i="${slot}" data-n="${n}"${where ? ` data-w="${where}"` : ''} aria-haspopup="dialog" aria-label="${esc(label)}: ${N(n)}. Toon kenmerken." title="${esc(label)}">${unitArt(tribe, slot)}<b>${N(n)}</b><small>${esc(short)}</small></button>`;
  }
  function bucketChip(tribe, key, n) {
    const slot = (C.UNIT_CLASS[tribe] || []).indexOf(BUCKET_KIND[key]);
    const face = slot >= 0 ? unitArt(tribe, slot) : `<span class="unit-art unit-art-plain">${C.unitIcon(BUCKET_KIND[key])}</span>`;
    return `<span class="unit-chip${n ? '' : ' zero'}" title="${esc(TROOPS[key])}">${face}<b>${N(n)}</b><small>${esc(BUCKET_SHORT[key])}</small></span>`;
  }
  function troopCells(r) {
    const tribe = memberTribe(r.memberId);
    if (!C.hasTroopDetail(r)) return Object.keys(BUCKET_KIND).map(k => bucketChip(tribe, k, reg(r, k))).join('');
    const chips = C.troopUnits(r).map((n, i) => n ? unitChip(tribe, i, n) : '').join('') + (Number(r.hero) ? unitChip(tribe, 'hero', r.hero) : '');
    return chips || '<p class="muted small">Geen eenheden in dit dorp.</p>';
  }
  const STAT_MAX = 200;
  const statBar = (label, v, cls) => `<div class="unit-stat ${cls}"><span>${label}</span><b>${N(v)}</b><i style="--w:${Math.max(2, Math.min(100, Math.round(v * 100 / STAT_MAX)))}%"></i></div>`;
  function specBody(spec, n, where = '') {
    const place = where === 'leger' ? (commander() ? 'in het alliantieleger' : 'in je leger') : 'in dit dorp';
    if (spec.kind === 'hero') return `${n ? `<p class="unit-total"><b>${N(n)}</b> ${n === 1 ? 'held' : 'helden'} ${place}</p>` : ''}<p class="muted">De held heeft eigen uitrusting en vaardigheden. Zijn punten tellen niet mee in de alliantietotalen.</p>`;
    if (spec.off == null) return '<p class="muted">Geen basispunten bekend voor dit volk. Stel bij het lid het volk in om de kenmerken te zien.</p>';
    const ws = Number(settings().worldSpeed) || 1;
    const trip = d => C.fmtDuration(C.travelSec(d, spec.speed, 0, ws));
    return (n ? `<div class="unit-total"><small>${N(n)} × ${esc(spec.name)} ${place}</small>
        <span><b>${N(n * spec.off)}</b> aanval</span><span><b>${N(n * spec.defInf)}</b> def inf</span><span><b>${N(n * spec.defCav)}</b> def cav</span><span><b>${N(n * spec.upkeep)}</b> graan/u</span></div>` : '')
      + `<div class="unit-stats">${statBar('Aanval', spec.off, 'off')}${statBar('Verdediging tegen infanterie', spec.defInf, 'def')}${statBar('Verdediging tegen cavalerie', spec.defCav, 'def')}</div>
      <dl class="kv unit-spec"><dt>Snelheid</dt><dd>${spec.speed} velden per uur${ws > 1 ? ' · wereld ×' + ws : ''}</dd><dt>Onderhoud</dt><dd>${N(spec.upkeep)} graan per uur</dd>
        <dt>Reistijd</dt><dd>${trip(10)} · ${trip(20)} · ${trip(40)}<small class="muted"> voor 10, 20 en 40 velden zonder toernooiveld</small></dd></dl>
      <p class="muted small">Basiswaarden bij smidse 0. Een hogere smidse verhoogt de punten in het spel.</p>`;
  }
  function showUnitSheet(tribe, slot, opener, n = 0, where = '') {
    $$('dialog.unit-sheet').forEach(el => el.close());
    const spec = C.unitSpec(tribe, slot);
    const d = document.createElement('dialog');
    d.className = 'unit-sheet';
    d.setAttribute('aria-labelledby', 'unit-sheet-title');
    d.innerHTML = `<form method="dialog">
      <div class="unit-hero" style="--role:${ROLE_COLORS[spec.kind] || ROLE_COLORS.atk}">${unitArt(spec.tribe, slot, 'unit-art unit-art-big')}
        <div class="unit-sheet-copy">
          <h2 id="unit-sheet-title">${esc(spec.name)}</h2>
          <p class="muted small">${esc(C.tribeName(spec.tribe))}</p>
          <span class="role-pill">${esc(spec.role)}</span>
        </div>
        <button type="submit" class="btn quiet unit-x" value="cancel" aria-label="Sluiten">${icon('dicht')}</button>
      </div>
      <div class="db">${specBody(spec, n, where)}</div>
      <div class="df"><button class="btn" value="cancel">Sluiten</button></div>
    </form>`;
    document.body.append(d);
    d.addEventListener('close', () => {
      d.remove();
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
    });
    d.showModal();
  }
  A['unit-info'] = el => {
    const slot = el.dataset.i === 'hero' ? 'hero' : Number(el.dataset.i);
    showUnitSheet(Number(el.dataset.tribe), slot, el, Number(el.dataset.n) || 0, el.dataset.w || '');
  };
  function guideBody(tribe) {
    const rows = C.units(tribe).map((u, i) => {
      const s = C.unitSpec(tribe, i);
      return `<tr><td data-l="Eenheid"><button type="button" class="guide-unit" data-act="unit-info" data-tribe="${tribe}" data-i="${i}" aria-haspopup="dialog">${unitArt(tribe, i)}<span><b>${esc(s.name)}</b><small style="--role:${ROLE_COLORS[s.kind]}">${esc(s.role)}</small></span></button></td>
        <td class="r num" data-l="Aanval">${N(s.off)}</td><td class="r num" data-l="Def inf">${N(s.defInf)}</td><td class="r num" data-l="Def cav">${N(s.defCav)}</td><td class="r num" data-l="Velden/u">${s.speed}</td><td class="r num" data-l="Graan/u">${N(s.upkeep)}</td></tr>`;
    }).join('');
    return `<div class="switcher guide-tribes" role="group" aria-label="Volk">${C.PLAYABLE.map(t => `<button type="button" class="btn small" data-act="guide-tribe" data-tribe="${t}" aria-pressed="${t === tribe}">${esc(C.tribeName(t))}</button>`).join('')}</div>
      <div class="tbl"><table class="stack guide-table"><thead><tr><th>Eenheid</th><th class="r">Aanval</th><th class="r">Def inf</th><th class="r">Def cav</th><th class="r">Velden/u</th><th class="r">Graan/u</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="muted small">Basiswaarden van Travian Legends bij smidse 0. Kies een eenheid voor reistijden en details.</p>`;
  }
  A['unit-guide'] = el => {
    $$('dialog.unit-guide').forEach(g => g.close());
    const tribe = C.PLAYABLE.includes(memberTribe(S.me)) ? memberTribe(S.me) : 1;
    const d = document.createElement('dialog');
    d.className = 'unit-guide';
    d.setAttribute('aria-labelledby', 'unit-guide-title');
    d.innerHTML = `<form method="dialog"><div class="dh"><h2 id="unit-guide-title">Eenhedengids</h2><button type="submit" class="btn quiet" value="cancel" aria-label="Sluiten">${icon('dicht')}</button></div>
      <div class="db" id="guide-body">${guideBody(tribe)}</div>
      <div class="df"><button class="btn" value="cancel">Sluiten</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { d.remove(); if (el?.isConnected) el.focus(); });
    d.showModal();
  };
  A['guide-tribe'] = el => {
    const body = $('#guide-body');
    if (body) body.innerHTML = guideBody(Number(el.dataset.tribe));
    $(`#guide-body [data-tribe="${el.dataset.tribe}"][data-act="guide-tribe"]`)?.focus();
  };
  function unitField(key, label, value, tribe, slot) {
    const id = 'f-' + key;
    return `<div class="field unit-field"><button type="button" class="unit-ico-btn" data-act="unit-info" data-tribe="${tribe}" data-i="${slot}" aria-haspopup="dialog" aria-label="Kenmerken van ${esc(label)}">${unitArt(tribe, slot)}</button>
      <div><label for="${id}">${esc(label)}</label><input type="number" id="${id}" inputmode="numeric" name="${key}" min="0" max="1000000000" step="1" value="${Number(value) || 0}"></div></div>`;
  }
  function combatLine(r) {
    if (!C.hasTroopDetail(r)) return '';
    const c = C.troopCombat(memberTribe(r.memberId), C.troopUnits(r));
    return c ? `<p class="combat-line">${esc(C.describeCombat(c,{short:true}))}<small> · ${N(c.upkeep)} onderhoud/u</small></p>` : '';
  }
  // Legeropbouw over alle meetellende opgaven met exacte aantallen, per volk opgeteld.
  const KEY_UNITS = [['ram','Rammen',6],['cata','Katapulten',7],['chief','Veroveraars',8],['scout','Verkenners',3],['settler','Kolonisten',9]];
  function armyHTML(active) {
    const byTribe = new Map();
    for (const r of active) {
      if (!C.hasTroopDetail(r)) continue;
      const t = memberTribe(r.memberId);
      if (!byTribe.has(t)) byTribe.set(t, { u: Array(10).fill(0), hero: 0, villages: 0, people: new Set() });
      const e = byTribe.get(t);
      C.troopUnits(r).forEach((n, i) => { e.u[i] += n; });
      e.hero += reg(r, 'hero'); e.villages++; e.people.add(r.memberId);
    }
    if (!byTribe.size) return '';
    const count = kind => [...byTribe].reduce((s, [t, e]) => s + e.u.reduce((a, n, i) => a + (C.unitKind(t, i) === kind ? n : 0), 0), 0);
    const kpis = KEY_UNITS.map(([kind, label, slot]) => `<div class="army-kpi${count(kind) ? '' : ' zero'}">${unitArt(0, slot)}<span><small>${label}</small><b>${N(count(kind))}</b></span></div>`).join('');
    const tribes = [...byTribe].sort((a, b) => b[1].villages - a[1].villages).map(([t, e]) => `<div class="army-row">
        <div class="army-tribe"><b>${esc(C.tribeName(t))}</b><small>${e.people.size} ${e.people.size === 1 ? 'speler' : 'spelers'} · ${e.villages} ${e.villages === 1 ? 'dorp' : 'dorpen'}</small></div>
        <div class="unit-grid">${e.u.map((n, i) => n ? unitChip(t, i, n, 'leger') : '').join('')}${e.hero ? unitChip(t, 'hero', e.hero, 'leger') : ''}</div></div>`).join('');
    return `<div class="panel army">${section(commander() ? 'Alliantieleger' : 'Mijn leger', '<span class="muted small">Beschikbare opgaven met exacte aantallen</span>')}
      <div class="army-kpis">${kpis}</div>${tribes}</div>`;
  }
  function troopForm(r, memberId=r?.memberId || S.me) {
    const vs = members().find(m => m.id === memberId)?.vills || [];
    const first = vs.find(v => !reports().some(row => row.x===v.x && row.y===v.y));
    const selected = first ? first.x+'|'+first.y+'|'+(first.name || '') : '';
    const tribe = memberTribe(memberId);
    const names = C.units(tribe);
    const counts = r ? C.troopUnits(r) : Array(10).fill(0);
    openForm({title:(r?'Opgave bijwerken':'Troepen opgeven')+' · '+mname(memberId),body:
      `<p class="note">${r?esc(mname(r.memberId))+' · '+esc(r.vName || 'Dorp')+' '+xy(r.x,r.y):'Plak de verzamelplaats via Opgaven plakken, of vul hier de exacte aantallen in. Tel elke eenheid één keer.'}</p>`+
      (r ? '' : (vs.length ? fld('f-from','Vanuit dorp',villageSelect('from',vs,selected)) : '')+input('fromXY',vs.length?'Of coördinaten (x|y)':'Coördinaten van je dorp (x|y)'))+
      (tribe ? '' : '<p class="note small">Het volk van dit lid is nog onbekend. Stel het in bij het profiel voor de juiste namen en punten.</p>')+
      `<div class="fgrid unit-fields">${names.length ? names.map(([n],i) => unitField('u'+(i+1),n,counts[i],tribe,i)).join('') : Array.from({length:10},(_,i)=>unitField('u'+(i+1),'Eenheid '+(i+1),counts[i],tribe,i)).join('')}
        ${unitField('hero','Held',r?.hero,tribe,'hero')}</div>
      <div class="fgrid">${numeric('crop',TROOPS.crop,r?.crop)}
        ${fld('f-speed','Traagste verdediger (velden/u)',`<input type="number" step="any" min="0.1" id="f-speed" name="speed" value="${C.manualSpeed(r, tribe) || ''}" placeholder="automatisch">`)}
        ${numeric('ts','Toernooiveld van dit dorp',r?.ts ?? doc('members',memberId)?.ts)}</div>${notes(r)}
        <p id="troop-combat" class="note combat-live"></p>
        <label class="check"><input type="checkbox" name="available" ${!r || r.available?'checked':''}>Beschikbaar voor de alliantie</label>
        <p class="muted small">Punten zijn basiswaarden zonder smidse. De held telt niet mee. Zichtbaar voor de eigenaar, de leider en de aanvals- en verdedigingsleider.</p>`,
      onInput(fd) {
        const u = Array.from({length:10},(_,i)=>Number(fd['u'+(i+1)])||0);
        const c = C.troopCombat(tribe, u);
        const el = $('#troop-combat');
        if (el) el.textContent = c ? C.describeCombat(c)+'. Zonder smidse en zonder held.' : '';
      },
      async onSubmit(fd) {
        const v = r || pickVillage(fd,'from');
        if (!v) throw new Error('Kies een dorp of vul geldige coördinaten in.');
        const u = Array.from({length:10},(_,i)=>Number(fd['u'+(i+1)])||0);
        const data = {ts:Number(fd.ts),x:v.x,y:v.y,vName:r?.vName || v.name || '',note:fd.note,available:!!fd.available,memberId,
          ...C.troopFields(tribe,u,{hero:Number(fd.hero)||0,crop:Number(fd.crop)||0,speed:Number(fd.speed)||undefined})};
        if (r) await patch('troops',r,data,true); else await add('troops',data,null,true);
        S.troopFilter='all'; location.hash='troepen'; render();
      }});
  }
  V.troepen = () => {
    const rows = reports(), active = rows.filter(ready);
    const missing = members().filter(m => !rows.some(r => r.memberId===m.id));
    const total = k => active.reduce((s,r) => s+reg(r,k),0);
    const selected = rows.filter(r => S.troopFilter==='own' ? r.memberId===S.me : S.troopFilter==='ready'?ready(r):S.troopFilter==='stale'?stale(r):true);
    const combat = active.reduce((s,r) => {
      const c = C.hasTroopDetail(r) && C.troopCombat(memberTribe(r.memberId), C.troopUnits(r));
      if (!c) return s;
      s.off += c.off; s.defInf += c.defInf; s.defCav += c.defCav; s.upkeep += c.upkeep; s.n++;
      return s;
    }, {off:0,defInf:0,defCav:0,upkeep:0,n:0});
    const pts = (n, fallback) => combat.n ? N(n) : fallback;
    return `<section class="band"><div class="wrap">${head(commander()?'Troepenoverzicht':'Mijn troepen',
      'Plak de verzamelplaats of het Plus-troepenoverzicht (Ctrl+A in Travian). Punten zijn Travian-basiswaarden (smidse 0), zonder held. Alleen beschikbare opgaven van actieve leden uit de laatste 48 uur tellen mee.',
      button('unit-guide','Eenhedengids','quiet')+button('troop-import','Opgaven plakken')+(rows.length ? button('troop-csv','Exporteer CSV') : '')+button('troop-new',icon('plus')+'Troepen opgeven','primary'))}
      <div class="scoreline report-summary">
        <div><small>Offensief</small><b>${pts(combat.off,'–')}</b></div>
        <div><small>Def. infanterie</small><b>${pts(combat.defInf,'–')}</b></div>
        <div><small>Def. cavalerie</small><b>${pts(combat.defCav,'–')}</b></div>
        <div><small>Onderhoud / u</small><b>${pts(combat.upkeep,'–')}</b></div>
        <div><small>${esc(TROOPS.crop)}</small><b>${N(total('crop'))}</b></div>
      </div>
      ${commander() && missing.length ? `<div class="panel first-steps"><div><b>Nog geen opgave · ${missing.length}</b><p class="muted small">${names(missing)}</p></div>${button('troop-remind','Taken toewijzen','small')}</div>` : ''}
      ${armyHTML(active)}
      <div class="panel">${section('Per dorp',optionBar('troopFilter',{all:'Alles',...(commander()?{own:'Van mij'}:{}),ready:'Beschikbaar',stale:'Verouderd'},S.troopFilter || 'all'))}
        ${selected.length ? `<div class="tbl"><table class="stack troops-table"><thead><tr><th>Lid en dorp</th><th>Troepen</th><th>Graan</th><th>Opgave</th><th></th></tr></thead>
          <tbody>${selected.map(r => `<tr><td data-l="Lid"><b>${esc(mname(r.memberId))}</b><br><a href="#kaart" data-act="goto" data-x="${r.x}" data-y="${r.y}">${esc(r.vName)} ${xy(r.x,r.y)}</a>${r.note?`<p class="small muted">${esc(r.note)}</p>`:''}</td>
            <td data-l="Troepen"><div class="unit-grid">${troopCells(r)}</div>${combatLine(r)}${C.hasTroopDetail(r)?'':`<p class="muted small">Alleen bakjes. Plak de verzamelplaats voor exacte aantallen.</p>`}</td>
            <td class="num" data-l="Graan">${N(reg(r,'crop'))}</td>
            <td data-l="Opgave"><span class="tag ${ready(r)?'ally':stale(r)?'alarm':'dim'}">${reportStatus(r)}</span><br><span class="muted small">${esc(when(r.upd || r.at))}</span></td>
            <td>${button('troop-edit','Bijwerken','small',r.id)}${button('troop-del','Weg','small quiet',r.id)}</td></tr>`).join('')}</tbody></table></div>` : empty('Geen opgaven in deze selectie','Plak de verzamelplaats of maak per dorp een opgave.')}
      </div>
    </div></section>`;
  };
  A['member-troops'] = el => troopForm(null,el.dataset.id);
  A['troop-new'] = () => troopForm();
  A['troop-edit'] = el => troopForm(doc('troops',el.dataset.id));
  A['troop-del'] = el => remove('troops',doc('troops',el.dataset.id));
  A['troop-remind'] = () => {
    const title = 'Geef je troepen op';
    const rows = reports();
    const ids = members().filter(m => !rows.some(r => r.memberId===m.id) && !list('tasks').some(t => t.assignee===m.id && t.title===title && !completed(t,m.id)));
    if (!ids.length) return toast('Deze leden hebben al een openstaande taak.');
    openForm({title:'Opvolging troepen',submit:'Taken aanmaken',body:`<p class="note">${names(ids)}</p><p>Elk van deze leden krijgt een eigen taak op het prikbord.</p>`+fld('f-due','Uiterlijk',`<input type="date" name="due" id="f-due" value="${todayStr()}">`),
      async onSubmit(fd) {
        const ops = ids.map(m => ({op:'set',col:'tasks',data:{title,assignee:m.id,due:fd.due,note:'Vul per dorp je beschikbare aantallen in bij Troepen.'}}));
        for (let i=0;i<ops.length;i+=50) await write(ops.slice(i,i+50),true);
        toast(ops.length+' taken aangemaakt.');
      }});
  };
  A['troop-csv'] = () => download('troepen-'+todayStr()+'.csv',csv([
    ['Speler','Dorp','X','Y','Volk','Eenheden',...Array.from({length:10},(_,i)=>'Eenheid '+(i+1)),'Held','Offensief','Def infanterie','Def cavalerie','Onderhoud',...Object.values(TROOPS),'Status','Servertijd','Notitie'],
    ...reports().map(r => {
      const tribe = memberTribe(r.memberId);
      const c = C.hasTroopDetail(r) ? C.troopCombat(tribe, C.troopUnits(r)) : null;
      return [mname(r.memberId),r.vName,r.x,r.y,C.tribeName(tribe),C.hasTroopDetail(r)?C.describeTroops(tribe,C.troopUnits(r),reg(r,'hero')):'',
        ...Array.from({length:10},(_,i)=>C.hasTroopDetail(r)?C.troopUnits(r)[i]:''),
        C.hasTroopDetail(r)?reg(r,'hero'):'',
        c?c.off:'',c?c.defInf:'',c?c.defCav:'',c?c.upkeep:'',
        ...Object.keys(TROOPS).map(k => reg(r,k)),reportStatus(r),C.toLocalInput(r.upd || r.at,tz()),r.note];
    })
  ]),'text/csv');

  // Werving, ledenbeheer en overdracht
  function recruitForm(d) {
    openForm({title:d?'Kandidaat opvolgen':'Kandidaat toevoegen',body:input('name','Spelernaam',d?.name,40)+
      input('xy','Dorp (x|y, optioneel)',d?.x != null ? xy(d.x,d.y):'')+
      fld('f-owner','Verantwoordelijke',`<select id="f-owner" name="owner">${members().map(m => opt(m.id,m.name,d?.owner || d?.by || S.me)).join('')}</select>`)+
      fld('f-followup','Opvolgen op',`<input id="f-followup" name="followup" type="date" value="${esc(d?.followup)}">`)+notes(d),
      async onSubmit(fd) {
        const v = C.parseXY(fd.xy);
        if (!v && fd.xy.trim()) throw new Error('Controleer de coördinaten.');
        const data = {name:fd.name.trim(),x:v?.x??null,y:v?.y??null,note:fd.note,owner:fd.owner,followup:fd.followup};
        if (d) await patch('recruits',d,data,true); else await add('recruits',{...data,status:'benaderen'},null,true);
        location.hash='leden';
      }});
  }
  A['recruit-new'] = () => recruitForm();
  A['recruit-edit'] = el => recruitForm(doc('recruits',el.dataset.id));
  A['member-csv'] = () => download('leden-'+todayStr()+'.csv',csv([
    ['Speler','Rol','Volk','Dorpen','Inwoners','Status','Sitter','Actieve uren','Laatst gezien (servertijd)'],
    ...members().map(m => [m.name,ROLES[m.role],C.tribeName(m.tribe),m.vills.length,m.pop,m.status,m.sitter,m.activeHours,C.toLocalInput(m.lastSeen,tz())])
  ]),'text/csv');
  function memberTools() {
    const people = members(), away = people.filter(m => m.status !== 'actief');
    return `<div class="panel roster">
      <div class="row"><input type="search" class="search" id="member-query" placeholder="Zoek op naam of dorp" aria-label="Zoek leden" value="${esc(S.memberQuery)}">
        <select id="member-filter" data-chg="member-filter" aria-label="Selecteer groep">
          ${Object.entries({all:'Alle leden ('+people.length+')',away:'Afwezig ('+away.length+')',managed:'Beheerprofielen',inactive:'48 uur niet gezien',unlinked:'Zonder dorp',...ROLES}).map(([k,l]) => opt(k,l,S.memberFilter)).join('')}
        </select><span id="member-count" class="muted small"></span>
        ${role()==='leider'?button('member-csv','Exporteer CSV','small')+(S.idx ? button('import-roster','Van kaart overnemen','small'):'')+button('invite','Uitnodigen','small')+button('member-new',icon('plus')+'Lid toevoegen','primary small'):''}</div>
      ${away.length ? `<p class="muted small">Afwezig · ${away.map(m => esc(m.name)+' ('+esc(m.sitter || 'geen sitter')+')').join(', ')}</p>` : ''}</div>`;
  }
  function filterMembers() {
    const el = $('#member-count');
    if (!el) return;
    const filter = S.memberFilter || 'all', q = (S.memberQuery || '').toLowerCase().trim();
    const people = members();
    let count = 0;
    for (const row of $$('tr[data-act="member"]')) {
      const m = people.find(m => m.id===row.dataset.id);
      if (!m) continue;
      const match = filter==='all' || filter==='managed' && m.managed || filter===m.role || filter==='away' && m.status!=='actief' || filter==='inactive' && Date.now()-m.lastSeen>48*3600000 || filter==='unlinked' && !m.vills.length;
      const text = [m.name,...m.vills.map(v => v.name+' '+xy(v.x,v.y))].join(' ').toLowerCase();
      row.hidden = !match || !text.includes(q);
      if (!row.hidden) count++;
    }
    el.textContent = count+' van '+people.length;
  }
  document.addEventListener('input',e => {
    if (e.target.id==='member-query') { S.memberQuery=e.target.value; filterMembers(); }
  });
  CHG['member-filter'] = el => { S.memberFilter=el.value; filterMembers(); };

  V.beheer = () => {
    if (role()!=='leider') return '';
    const activity = S.activity || [];
    const selected = activity.filter(a => !S.logFilter || S.logFilter==='all' || S.logFilter===a.col);
    return `<section class="band"><div class="wrap">${head('Logboek','De laatste 250 wijzigingen, alleen zichtbaar voor leiders.',(CLOUD?.demo || location.pathname.startsWith('/demo/') ? '' : button('backup',CLOUD?'Gegevens downloaden':'Lokale back-up'))+button('settings',icon('instellingen')+'Instellingen','primary'))}
      <div class="panel">${section('Recente wijzigingen',`<select data-chg="log" aria-label="Onderdeel">${opt('all','Alle onderdelen',S.logFilter)}${Object.entries(LABELS).map(([k,l])=>opt(k,l,S.logFilter)).join('')}</select>`)}
      ${selected.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Servertijd</th><th>Door</th><th>Onderdeel</th><th>Actie</th><th>Betreft</th></tr></thead><tbody>
        ${selected.map(a => `<tr><td>${esc(when(a.at))}</td><td>${esc(a.who)}</td><td>${esc(LABELS[a.col])}</td><td>${esc(a.action)}</td><td>${esc(a.label)}</td></tr>`).join('')}</tbody></table></div>` :
        empty('Nog geen wijzigingen','Nieuwe wijzigingen verschijnen hier.')}</div></div></section>`;
  };
  A.backup = async () => {
    try {
      const r = await api('/api/backup',{});
      if (CLOUD) return download('allytact.json', JSON.stringify(r), 'application/json');
      openForm({title:'Back-up gemaakt',submit:'',body:`<p>De kopie van de alliantiegegevens staat in de projectmap.</p><div class="note">data/${esc(r.file)}</div><p>Bewaar deze kopie privé. Ze bevat ook toegangscodes en sessiegegevens.</p>`});
    } catch (e) { toast(e.message,'err'); }
  };
  CHG.log = el => { S.logFilter=el.value; render(); };

  function mounted() {
    if (S.view === 'leden') filterMembers();
    const log = $('#chat-log');
    if (log) log.scrollTop=log.scrollHeight;
  }
  const auto = installAutomation({S,V,A,CHG,$,$$,store,esc,icon,N,list,doc,role,me,isLead,settings,members,meInfo,mname,tz,cd,when,xy,todayStr,dateLabel,
    add,write,openForm,fld,opt,toast,render,openDefense,openOps,openReqs,partTimes,myTasks,pending,button,head,section,empty,link,timeline,ready,names,canEdit,remove,eligible,completed});
  return {completed,unread,newMessages,refreshChat,mounted,memberTools,...auto};
}
