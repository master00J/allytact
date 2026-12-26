import { serverNow } from './clock.js';
import * as C from './calc.js';
import { installDiscord } from './discord.js';
import { installAutomation } from './automation.js';
import { BALLOT, COMMAND, LABELS, ROLES, TROOPS } from './policy.js';
import { csv, calendar, download } from './export.js';
import { unitArt, ROLE_COLORS } from './unit-art.js';
import { t, tn, unitLabel, tribeLabel, roleLabel, getLang } from './i18n.js';
import { slash } from './discord-options.js';

export function installTeam({S,V,A,CHG,$,$$,store,api,esc,icon,N,avatar,list,doc,role,me,isLead,canEdit,canCreate,settings,members,meInfo,mname,tz,cd,when,xy,todayStr,dateLabel,ago,unitName:storedUnit,troopText,
  firstRows,add,write,patch,remove,openForm,fld,opt,toast,render,rerender,feedItems,openDefense,openOps,openReqs,partTimes,myTasks,pending,goalsHTML,stepsHTML,mapBox,villageSelect,pickVillage,annForm,taskForm,copyText,helpFor,targetLabel,booked}) {
  const button = (action, label, cls='', id='', data='') => `<button type="button" class="btn ${cls}" data-act="${action}" data-id="${esc(id)}" ${data}>${label}</button>`;
  const empty = (title,sub='') => `<div class="empty"><b>${esc(title)}</b>${esc(sub)}</div>`;
  const head = (title, sub, actions='') => `<div class="head"><h1>${esc(title)}</h1>${actions}<p>${esc(sub)}</p></div>`;
  const section = (title, slot='') => `<div class="section-title"><h3>${title}</h3>${slot}</div>`;
  const link = (target,label) => `<a class="arrow" href="#${target}">${label}${icon('pijl')}</a>`;
  const dateTime = (key,label,value) => fld('f-'+key,label,`<input type="datetime-local" step="1" id="f-${key}" name="${key}" value="${value ? C.toLocalInput(value,tz()) : ''}">`);
  const input = (key,label,value='',max=100) => fld('f-'+key,label,`<input id="f-${key}" name="${key}" maxlength="${max}" value="${esc(value)}">`);
  const notes = d => fld('f-note',t('note.label'),`<textarea id="f-note" name="note" maxlength="1600">${esc(d?.note)}</textarea>`);
  const optionBar = (name, choices, selected) => `<div class="switcher">${Object.entries(choices).map(([k,l]) => button('switch',esc(l),'small',k,`data-field="${name}" aria-pressed="${selected===k}"`)).join('')}</div>`;
  A.switch = el => {
    S[el.dataset.field] = el.dataset.id;
    render();
  };
  const CLOUD = globalThis.allytact;
  const discordPage = (!CLOUD || CLOUD.discord) && installDiscord({S,V,A,$,esc,icon,api,me,role,members,mname,list,when,render,openForm,fld,opt,toast,button,head,section,cloud:!!CLOUD});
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
  const completed = (task,id) => task.done || responses('tasks',task).some(r => r.by === id);
  const unread = () => posts().filter(a => a.by !== S.me && !mine('announcements',a));
  const eligible = task => members().filter(m => task.assignee === 'iedereen' || task.assignee === m.id);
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
    const word = {tasks:t('board.wordDone'),announcements:t('board.wordRead'),events:t('board.wordReplied'),polls:t('board.wordVoted')}[topic];
    return `<details data-key="${topic}-${d.id}" class="response"><summary>${t('board.ofWord',{n:yes.length,total:count,word})} <span>⌄</span></summary>
      <p><b>${word[0].toUpperCase()+word.slice(1)}</b> · ${names(yes)}</p>
      ${no.length ? `<p><b>${t('board.stillOpen')}</b> · ${names(no)}</p>` : ''}</details>`;
  }
  function editTools(col,d,prefix) {
    return canEdit(col,d) ? button(prefix+'-edit',t('action.edit'),'small quiet',d.id)+button(prefix+'-del',t('action.delete'),'small quiet',d.id) : '';
  }
  function post(a,short=false) {
    const read = a.by === S.me || mine('announcements',a);
    return `<article class="post"><div class="meta">${a.pinned ? `<span class="tag nap">${t('board.pinned')}</span> ` : ''}${esc(mname(a.by))} · ${esc(when(a.upd || a.at))}</div>
      <h3>${esc(a.title)}</h3><div class="body">${esc(short && a.body?.length > 160 ? a.body.slice(0,160)+'…' : a.body)}</div>
      ${short ? '' : breakdown('announcements',a)}
      <div class="row">${read ? `<span class="tag ally">${t('board.read')}</span>` : button('respond',t('board.markRead'),'small',a.id,actionAttrs('announcements','read'))}
      ${!short && canEdit('announcements',a) ? button('ann-pin',a.pinned?t('board.unpin'):t('board.pin'),'small quiet',a.id) + editTools('announcements',a,'ann') : ''}</div></article>`;
  }

  function task(task) {
    const {yes,count} = participants('tasks',task);
    const assigned = task.assignee === S.me || task.assignee === 'iedereen';
    const done = completed(task,S.me);
    const closed = count > 0 && count === yes.length;
    return `<article class="assignment">
      <div class="row">${closed ? `<span class="tag ally">${t('board.finished')}</span>` : !count ? `<span class="tag alarm">${t('board.reassign')}</span>` :
        `<span class="tag">${task.assignee === 'iedereen' ? t('board.everyone') : esc(mname(task.assignee))}</span>`}
        ${task.repeat ? `<span class="tag dim">${task.repeat==='weekly'?t('board.weekly'):t('board.daily')}</span>` : ''}
        ${task.due ? `<span class="tag ${!closed && task.due < todayStr() ? 'alarm':'dim'}">${t('troops.due')} ${esc(dateLabel(task.due))}</span>` : ''}</div>
      <h3>${esc(task.title)}</h3>${task.note ? `<p>${esc(task.note)}</p>` : ''}
      ${breakdown('tasks',task)}
      <div class="row">${assigned && !task.done ? button('respond',done?t('board.reopenMine'):t('board.finishMine'),'small',task.id,actionAttrs('tasks',done?'':'done')) : ''}
        ${editTools('tasks',task,'task')}</div></article>`;
  }
  V.prikbord = () => {
    const tasks = list('tasks').sort((a,b) => (a.due || '9').localeCompare(b.due || '9') || recent(a,b));
    const visible = S.taskFilter === 'mine' ? tasks.filter(task => myTasks().some(m => m.id===task.id)) : tasks;
    return `<section class="band"><div class="wrap">${head(t('board.title'),t('board.lead'))}
      <div class="grid2"><div class="panel">${section(t('board.ann'),canCreate('announcements') ? button('ann-new',icon('plus')+t('board.post'),'primary small') : '')}
        ${posts().map(a => post(a)).join('') || empty(t('board.noAnn'))}</div>
      <div class="panel">${section(t('board.tasks'),canCreate('tasks') ? button('task-new',icon('plus')+t('board.task'),'primary small') : '')}
        ${optionBar('taskFilter',{all:t('board.allTasks'),mine:t('board.mineTasks',{n:myTasks().length})},S.taskFilter || 'all')}
        ${visible.map(task).join('') || empty(t('board.noTasks'))}</div></div>
    </div></section>`;
  };

  function dashboardItem(i) {
    return `<a class="queue-item ${i.cls || ''}" href="${i.href}">
      <span class="symbol">${icon(i.ic)}</span><span><b>${esc(i.title)}</b><small>${esc(i.sub)}</small></span>
      <span class="queue-time">${i.t ? cd(i.t,i.past) : ''}<small>${esc(i.small)}</small></span></a>`;
  }
  // Twee kolommen zonder gaten: elk paneel komt in de kolom die nu het kortst is. Op een telefoon telt alleen de volgorde.
  function columns(panels) {
    const cols = [[], []], size = [0, 0];
    panels.filter(Boolean).forEach((html, i) => {
      const seen = html.split('<details data-key="more-actions"')[0], rows = seen.match(/class="(?:queue-item|report-row|goal|post)\b/g)?.length || 0;
      const c = i && size[1] < size[0] ? 1 : 0;
      cols[c].push(html.replace('<div class="panel', `<div style="order:${i}" class="panel`));
      size[c] += 80 + (html.includes('mini-map') ? 290 : Math.max(1, rows) * (seen.includes('class="report-row') ? 48 : 70));
    });
    return `<div class="home-grid">${cols.map(c => `<div class="home-col">${c.join('')}</div>`).join('')}</div>`;
  }
  V.overzicht = () => {
    const s = settings(), ms = members(), pop = ms.reduce((n,m) => n+m.pop,0), vills = ms.reduce((n,m) => n+m.vills.length,0);
    const feed = feedItems();
    if (role()==='leider' && S.discordPending) feed.push({ic:'discord',href:'#discord',title:t('dash.discordReq',{n:S.discordPending}),sub:t('dash.discordSub'),small:t('dash.review')});
    const flags = auto.followUp();
    if (flags.length) feed.push({ic:'rapport',href:'#wereld/dagrapport',title:t('dash.dailyFlags',{n:flags.length}),sub:flags.map(f=>f.title).join(' · '),small:t('dash.review')});
    const unreadPosts = unread();
    for (const e of list('events').filter(e => !e.closed && e.start > serverNow() && !mine('events',e))) {
      feed.push({ic:'agenda',t:e.start,href:'#agenda',title:e.title,sub:t('dash.rsvp'),small:when(e.start)});
    }
    for (const p of list('polls').filter(p => !pollClosed(p) && !mine('polls',p))) feed.push({ic:'overleg',href:'#overleg',title:p.title,sub:t('dash.castVote'),small:t('dash.vote')});
    if (unreadPosts.length) feed.push({ic:'prikbord',href:'#prikbord',title:unreadPosts[0].title,sub:t('dash.newAnn'),small:t('dash.toRead')});
    for (const d of list('defense_resp').filter(d => [d.memberId || d.by, d.via].includes(S.me) && !d.sent && openDefense().some(o => o.id === d.callId))) feed.push({ic:'verdediging',href:'#verdediging/'+d.callId,t:d.sendAt,title:t('dash.sendHelp'),sub:troopText(d) || storedUnit(d.unit, d.memberId || d.by),small:when(d.sendAt)});
    for (const p of list('respledge').filter(p => (p.memberId || p.by) === S.me && !p.sent && !p.received && openReqs().some(r => r.id === p.reqId))) feed.push({ic:'grondstoffen',href:'#grondstoffen',title:t('dash.sendRes'),sub:t('dash.openPledge'),small:t('game.market')});
    feed.push(...shared.sitters?.feed() || [], ...shared.settle?.feed() || [], ...shared.endgame?.feed() || []);
    feed.sort((a,b) => Number(!!b.cls)-Number(!!a.cls) || (a.t || Infinity)-(b.t || Infinity));
    const metric = (key,ic,label,value,small='') => `<a href="#${key}"><span class="symbol">${icon(ic)}</span><span><small>${label}</small><b>${value}</b> ${small}</span></a>`;
    const cap = C.embassyCapacity(s.embassy);
    const online = ms.filter(m => serverNow()-m.lastSeen < 600000).length;
    const lead = role() === 'leider';
    const next = timeline().filter(i => i.time > serverNow()).slice(0,4);
    const face = shared.roles.face();
    // De leider en de verdedigingsleider zien oude opgaven al in hun eigen paneel.
    const staleN = face === 'aanvalsleider' ? list('troops').filter(r => serverNow() - (r.upd || r.at) > 48 * 3600000).length : 0;
    return `<section class="band home"><div class="wrap">${shared.endgame?.alarms() || ''}
      <div class="panorama">
        <div class="eyebrow">${esc(s.tag || t('common.alliance'))} <span>◆</span> ${esc(S.world?.source || S.gameHost || t('dash.local'))}</div>
        <h1>${esc(s.name)}</h1>
        <p>${t('dash.activeLine',{online,total:ms.length,members:tn(ms.length,'dash.memberWord','dash.membersWord'),tasks:myTasks().length,taskWord:tn(myTasks().length,'dash.taskWord','dash.tasksWord')})}</p>
        <div class="row">${button('def-new',icon('verdediging')+t('dash.reportAttack'),'alarm')}${button('quick',icon('plus')+t('dash.quickAdd'),'glass')}${shared.roles.picker()}</div>
      </div>
        <div class="scoreline">${metric('leden','leden',t('dash.scoreMembers'),ms.length,cap?'/ '+cap:'')}${metric('kaart','dorpen',t('dash.scoreVillages'),vills)}${metric('doelen','doelen',t('dash.scorePop'),pop?N(pop):'–')}${metric('verdediging','verdediging',t('dash.scoreCalls'),openDefense().length)}${metric('aanvallen','aanvallen',t('dash.scoreOps'),openOps().length)}</div>
      ${shared.orders?.mine() || ''}${shared.strike?.mine() || ''}
      ${shared.link?.card() || shared.start?.card() || ''}
      ${!meInfo().vills.length && !shared.link?.missing() || lead && ms.length === 1 ? `<div class="panel first-steps"><div><b>${t('dash.firstTitle')}</b><p class="muted small">${!meInfo().vills.length && !shared.link?.missing() ? t('dash.firstVillages') : t('dash.firstMembers')}</p></div><div class="row">${button('profile',t('dash.profile'),'small')}${lead ? (S.idx ? button('import-roster',t('mem.import'),'small') : '') + button('invite',t('invite.title'),'small primary') + (CLOUD && !CLOUD.discord ? '' : '<a href="#discord" class="btn small">Discord</a>') : ''}</div></div>` : ''}
      ${staleN ? `<div class="panel first-steps"><div><b>${t('troops.stale')}</b><p class="muted small">${t('dash.staleLine', { n: staleN })}</p></div><div class="row">${link('troepen', t('nav.troops'))}${link('kaart', t('dash.openMap'))}</div></div>` : ''}
      ${columns([`<div class="panel queue">${section(t('dash.now')+' <span class="counter">'+feed.length+'</span>',link('agenda',t('nav.agenda')))}
          ${feed.length ? feed.slice(0,5).map(dashboardItem).join('') : empty(t('dash.quiet'),t('dash.quietSub'))}
          ${feed.length > 5 ? `<details data-key="more-actions"><summary>${t('dash.moreActions',{n:feed.length-5})}</summary>${feed.slice(5).map(dashboardItem).join('')}</details>` : ''}
        </div>`,
        ...shared.roles.panels(),
        `<div class="panel mini-map">${section(t('dash.map'),link('kaart',t('dash.openMap')))}${mapBox('mini')}
          <div class="legend"><span>${t('map.own')}</span><span>${t('map.allyShort')}</span><span>${t('map.enemyShort')}</span></div>
        </div>`,
        `<div class="panel">${section(t('nav.board'),link('prikbord',t('dash.viewAll')))}${posts().length ? posts().slice(0,2).map(a => post(a,true)).join('') : canCreate('announcements') ? button('ann-new',t('dash.firstAnn'),'small') : empty(t('dash.noPosts'))}</div>`,
        // Een lid heeft de eigen planning al in een paneel.
        face === 'lid' ? '' : `<div class="panel">${section(t('dash.planning'),link('agenda',t('nav.agenda')))}${next.map(i => dashboardItem({ic:i.section,href:'#'+(i.to || i.section),title:i.title,sub:i.detail,small:when(i.time)})).join('') || empty(t('dash.noEvents'), t('dash.noEventsSub'))}</div>`,
        `<div class="panel">${section(t('dash.goals'),link('doelen',t('dash.allGoals')))}${goalsHTML(true)}</div>`,
        ['leider','diplomaat'].includes(role()) ? `<div class="panel">${section(s.founded?t('dash.founded'):t('dash.founding'),link('doelen',t('dash.allSteps')))}${stepsHTML(true)}</div>` : ''])}
    </div></section>`;
  };
  A.quick = () => {
    const actions = [['paste-all',t('pa.button')],['req-new',t('quick.req')],['settle-new',t('nv.claim')],['sit-new',t('sit.ask')],['troop-new',t('quick.troops')],['event-new',t('quick.event'),'events'],['task-new',t('quick.task'),'tasks'],['ann-new',t('quick.ann'),'announcements'],['op-new',t('quick.op'),'ops'],['poll-new',t('quick.poll'),'polls'],['recruit-new',t('quick.recruit')]];
    openForm({title:t('dash.quickAdd'),submit:'',body:`<div class="quick">${actions.filter(([, ,c]) => !c || canCreate(c)).map(([a,l]) => button(a,icon('plus')+l)).join('')}</div>`});
  };
  A.rotate = async () => {
    await api('/api/rotate',{});
    toast(t('toast.codeRevoked'));
    await A.invite();
  };
  A['invite-link'] = () => copyText($('#inv-link').value,t('invite.linkCopied'),t('invite.link'));
  A['invite-text'] = () => copyText($('#inv-text').value,t('invite.textCopied'),t('invite.message'));
  A.invite = async () => {
    try {
      if (CLOUD?.demo) return openForm({title:t('invite.title'),submit:'',body:`<p>${t('invite.demo')}</p>`});
      const r = await api('/api/joincode');
      if (CLOUD) {
        // Rechte haken horen bij de opmaak van Travian; in de naam van de alliantie zouden ze de link breken.
        const url = location.origin+'/j/'+r.joinCode, name = (settings().name || settings().tag || 'Allytact').replace(/[[\]]/g,'');
        return openForm({title:t('invite.title'),submit:'',body:`<div class="invite"><p>${t('invite.cloud')}</p>
          ${fld('inv-link',t('invite.link'),`<input id="inv-link" readonly value="${esc(url)}">`)}
          <div class="row">${button('invite-link',icon('kopie')+t('invite.copyLink'),'small')}</div>
          ${fld('inv-text',t('invite.message'),`<textarea id="inv-text" rows="9">${esc(t('invite.text',{name,url}))}</textarea>`,t('invite.tip'))}
          <div class="row">${button('invite-text',icon('kopie')+t('invite.copyText'),'primary')}</div>
          <details><summary>${t('invite.rotate')}</summary><p>${t('invite.codeP',{host:esc(location.host)})}</p>
            <div class="calc access-code">${esc(r.joinCode)}</div><p>${t('invite.rotateP')}</p>${button('rotate',t('invite.newCode'),'small')}</details></div>`});
      }
      openForm({title:t('invite.title'),submit:'',body:`<p>${t('invite.local')}</p>
        <div class="calc access-code">${esc(r.joinCode || t('invite.practice'))}</div>
        <p class="muted small">${t('invite.localHint')}</p>`});
    } catch (e) { toast(e.message,'err'); }
  };

  // Eén tijdlijn voor handmatige afspraken en de bestaande acties.
  function timeline() {
    const items = [];
    const put = (section,id,time,title,detail,personal=false,extra={}) => {
      if (Number.isFinite(time)) items.push({key:section+'-'+id,section,time,title,detail,personal,...extra});
    };
    const byDate = date => C.fromLocalInput(date+'T23:59:59',tz());
    for (const e of list('events')) put('agenda',e.id,e.start,e.title,e.location || t('agenda.allyEvent'),mine('events',e)?.choice !== 'no',{event:e,end:e.end});
    for (const d of openDefense()) put('verdediging',d.id,d.arrival,t('agenda.attackOn',{name:d.vName || t('common.village')}),mname(d.memberId)+' · '+xy(d.x,d.y),d.memberId===S.me,{to:'verdediging/'+d.id});
    const defenseById=new Map(openDefense().map(d=>[d.id,d]));
    for (const r of list('defense_resp')) {
      const d = defenseById.get(r.callId);
      if (d && [r.memberId || r.by, r.via].includes(S.me) && !r.sent) put('verdediging','hulp-'+r.id,r.sendAt,t('agenda.sendHelp'),mname(d.memberId)+' · '+xy(d.x,d.y),true,{to:'verdediging/'+d.id});
    }
    for (const o of openOps()) {
      const waves = list('ops_part').filter(p => p.memberId===S.me && p.opId===o.id);
      put('aanvallen',o.id,o.landing,o.name,t('agenda.landing',{xy:xy(o.tx,o.ty)}),waves.length>0);
      for (const p of waves.filter(p => !p.sent)) put('aanvallen','golf-'+p.id,partTimes(o,p).send,t('agenda.depart',{name:o.name}),(storedUnit(p.unit, p.memberId) || t('form.wave'))+' · '+xy(p.fx,p.fy),true);
    }
    for (const p of list('plans')) {
      const d = p.departures.find(r => r.who === S.me);
      put('groepen',p.id,p.landing,p.name,t('agenda.landing',{xy:xy(p.x,p.y)}),!!d,{to:'aanvallen/groepsplannen'});
      if (d && !d.sent) put('groepen','trip-'+p.id,p.landing-d.exact*1000,t('agenda.depart',{name:p.name}),xy(d.fx,d.fy)+' → '+xy(p.x,p.y),true,{to:'aanvallen/groepsplannen'});
    }
    for (const r of openReqs()) if (r.deadline) put('grondstoffen',r.id,r.deadline,t('agenda.resFor',{name:mname(r.memberId || r.by)}),r.reason || t('agenda.deadline'),(r.memberId || r.by) === S.me || list('respledge').some(p => p.reqId===r.id && (p.memberId || p.by)===S.me));
    for (const p of list('respledge').filter(p=>!p.received)) {
      const r=doc('resreq',p.reqId),sender=p.memberId || p.by;
      if (!r || r.status==='klaar' || ![sender,r.memberId || r.by].includes(S.me)) continue;
      const member=members().find(m=>m.id===sender);
      const trip=C.shipment(r,p,member?.tribe,settings().worldSpeed);
      if (trip?.eta) put('grondstoffen','levering-'+p.id,trip.eta,t('agenda.resExpected'),mname(sender)+' → '+mname(r.memberId || r.by),true);
      if (trip?.latest && !p.sent && sender===S.me) put('grondstoffen','levering-'+p.id,trip.latest,t('agenda.sendMerchants'),mname(r.memberId || r.by),true);
    }
    const personalTasks=new Set(myTasks().map(task=>task.id));
    for (const task of list('tasks')) if (task.due && !task.done && participants('tasks',task).no.length) put('prikbord',task.id,byDate(task.due),task.title,task.assignee==='iedereen'?t('board.everyone'):mname(task.assignee),personalTasks.has(task.id));
    for (const p of list('polls')) if (p.deadline && !p.closed) put('overleg',p.id,p.deadline,t('agenda.voteCloses'),p.title,!mine('polls',p));
    for (const d of list('diplo')) if (d.review) put('diplomatie',d.id,byDate(d.review),t('agenda.reviewTreaty',{tag:d.tag}),d.contact || d.name,['leider','diplomaat'].includes(role()));
    for (const r of list('recruits')) if (r.followup && !['ja','nee'].includes(r.status)) put('leden',r.id,byDate(r.followup),t('agenda.contact',{name:r.name}),t('agenda.recruit'),(r.owner || r.by)===S.me,{to:'leden/werving'});
    // Alleen voor wie weg is en voor de sitter: van dan tot dan.
    for (const r of shared.sitters?.live() || []) if ([r.memberId,r.sitter].includes(S.me)) put('leden','sitter-'+r.id,r.start,t(r.memberId===S.me?'sit.agenda':'sit.feedSit',{name:mname(r.memberId)}),r.sitter?mname(r.sitter):t('sit.none'),true,{end:r.end,to:'leden/sitters'});
    for (const c of list('claims')) if (c.for === S.me && c.sent) put('kaart','kolonisten-'+c.id,c.eta,t('nv.agenda'),xy(c.x,c.y),true,{to:'kaart/dorpen'});
    for (const g of list('goals')) if (g.deadline) put('doelen',g.id,byDate(g.deadline),g.title,t('agenda.growthGoal'),role()==='leider');
    return items.sort((a,b) => a.time-b.time);
  }
  function agendaSelection() {
    const mode = S.agendaFilter || 'all';
    return timeline().filter(i => {
      const past = (i.end || i.time) < serverNow();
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
    const open = !e.closed && (e.end || e.start) > serverNow();
    return `<div class="event-actions">${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
      <div class="row">${Object.entries(BALLOT).map(([k]) => {
        const people = rs.filter(r => r.choice === k);
        const label = t('ballot.'+k)+' · '+people.length;
        return open ? button('respond',label,'small '+(selected===k?'primary':''),e.id,actionAttrs('events',selected===k?'':k)+` aria-pressed="${selected===k}"`) : `<span class="tag dim">${label}</span>`;
      }).join('')}${e.closed ? `<span class="tag alarm">${t('board.signClosed')}</span>` : ''}</div>
      ${rs.length ? `<p class="small muted">${rs.map(r => esc(mname(r.by))+' · '+t('ballot.'+r.choice)).join(' &nbsp; ')}</p>` : ''}
      ${breakdown('events',e)}
      ${canEdit('events',e) ? `<div class="row">${button('event-close',e.closed?t('agenda.reopen'):t('agenda.closeSign'),'small quiet',e.id)}${editTools('events',e,'event')}</div>` : ''}</div>`;
  }
  V.agenda = () => {
    const items = agendaSelection();
    let day = '';
    return `<section class="band"><div class="wrap">${head(t('agenda.title'),t('agenda.lead'),
      button('agenda-file',t('agenda.export'),'', '',items.length?'':'disabled')+(canCreate('events')?button('event-new',icon('plus')+t('agenda.event'),'primary'):''))}
      ${optionBar('agendaFilter',{all:t('agenda.coming'),mine:t('agenda.mine'),events:t('agenda.events'),past:t('agenda.past')},S.agendaFilter || 'all')}
      <div class="panel schedule">${items.map(i => {
        const key = C.toLocalInput(i.time,tz()).slice(0,10);
        let date = '';
        if (key !== day) {
          date = `<h3>${key===todayStr()?t('agenda.today'):''}${dateLabel(key)} ${key.slice(0,4)}</h3>`;
          day = key;
        }
        return date+`<div class="schedule-item">
          <div class="num"><b>${C.fmtClock(i.time,tz())}</b><small>${i.end ? t('until',{when:esc(when(i.end))}) : cd(i.time,t('agenda.over'))}</small></div>
          <div><div class="row">${icon(i.section)}<b>${esc(i.title)}</b></div><p class="muted small">${esc(i.detail)}</p>${i.event ? eventActions(i.event) : ''}</div>
          ${!i.event ? link(i.to || i.section,t('agenda.open')) : ''}</div>`;
      }).join('') || empty(t('agenda.empty'),t('agenda.emptySub'))}</div>
    </div></section>`;
  };
  function eventForm(e) {
    openForm({title:e?t('agenda.edit'):t('agenda.new'),body:input('title',t('agenda.subject'),e?.title)+input('location',t('agenda.place'),e?.location)+
      dateTime('start',t('agenda.start'),e?.start)+dateTime('end',t('agenda.end'),e?.end)+notes(e)+
      (e ? `<p class="muted small">${t('board.rsvpAgain')}</p>` : ''),
      async onSubmit(fd) {
        const data = {title:fd.title.trim(),location:fd.location,note:fd.note,start:C.fromLocalInput(fd.start,tz()),end:fd.end?C.fromLocalInput(fd.end,tz()):null};
        if (!data.title || !Number.isFinite(data.start)) throw new Error(t('err.eventTitle'));
        if ((data.end || data.start) < serverNow()) throw new Error(t('err.eventPast'));
        if (e) await patch('events',e,data,true); else await add('events',data,null,true);
        S.agendaFilter='all'; location.hash='agenda'; render();
      }});
  }
  A['agenda-file'] = () => download(t('file.calendar')+'-'+todayStr()+'.ics',calendar(agendaSelection()),'text/calendar');
  A['event-new'] = () => eventForm();
  A['event-edit'] = el => eventForm(doc('events',el.dataset.id));
  A['event-del'] = el => remove('events',doc('events',el.dataset.id),t('agenda.del'));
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
      ${canEdit('messages',m) ? button('chat-del',icon('dicht'),'small quiet',m.id,`aria-label="${t('chat.delAria')}"`) : ''}</div>`).join('') || empty(t('chat.noMsg'),t('chat.noMsgSub'));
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
  const pollClosed = p => p.closed || (p.deadline && p.deadline <= serverNow());
  function poll(p) {
    const rs = responses('polls',p), selected = mine('polls',p)?.choice;
    const closed = pollClosed(p);
    return `<article class="poll"><h3>${esc(p.title)}</h3><div class="muted small">${esc(mname(p.by))} · ${closed?t('chat.closed'):p.deadline?t('chat.until',{when:esc(when(p.deadline))}):t('chat.open')} · ${t('chat.public')}</div>
      ${p.options.map(k => {
        const votes = rs.filter(r => r.choice===k);
        const pct = Math.round(votes.length*100/(rs.length || 1));
        return `<button type="button" class="poll-option" data-act="respond" data-id="${p.id}" ${actionAttrs('polls',selected===k?'':k)} aria-pressed="${selected===k}" ${closed?'disabled':''} style="--pct:${pct}%">
          <span>${selected===k?'✓ ':''}${esc(k)}</span><b>${votes.length} · ${pct}%</b></button>${votes.length ? `<p class="small muted">${votes.map(v => esc(mname(v.by))).join(', ')}</p>` : ''}`;
      }).join('')}
      ${breakdown('polls',p)}
      ${canEdit('polls',p) ? `<div class="row">${!p.deadline || p.deadline>serverNow() ? button('poll-close',p.closed?t('chat.reopen'):t('chat.closePoll'),'small quiet',p.id) : ''}${button('poll-del',t('action.delete'),'small quiet',p.id)}</div>` : ''}
    </article>`;
  }
  const pollsHTML = () => list('polls').sort(recent).map(poll).join('') || empty(t('chat.noPolls'));
  V.overleg = () => `<section class="band"><div class="wrap">${head(t('chat.title'),t('chat.lead'),S.dual?'':button('dm-panel',icon('bericht')+t('dm.title')))}
    <div class="grid2"><div class="panel">${section(t('chat.chat'),isLead()?optionBar('channel',{alliantie:t('chat.ally'),leiding:t('chat.leaders')},channel()):'')}
      ${channel()==='leiding'?`<p class="note small">${t('chat.leadOnly')}</p>`:S.discordChat?`<p class="note small">${t('chat.discordNote',{cmd:slash(S.discordLang || getLang(),'overleg')})}</p>`:''}
      ${messages().length > (S.chatCount || 60) ? button('chat-more',t('chat.earlier'),'small quiet') : ''}
      <div class="chat-log" id="chat-log" role="log">${chatBody()}</div>
      <form class="chat-send" id="chat-form"><textarea rows="2" maxlength="1600" id="chat-text" aria-label="${t('chat.newMsg')}" placeholder="${t('chat.placeholder',{channel:channel()==='leiding'?t('chat.leaders'):t('chat.ally')})}" required>${esc(S.drafts?.[channel()])}</textarea>
        <button type="submit" class="btn primary">${t('chat.postBtn')}</button></form>
    </div><div class="panel">${section(t('chat.polls'),canCreate('polls') ? button('poll-new',icon('plus')+t('chat.poll'),'primary small') : '')}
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
  A['poll-new'] = () => openForm({title:t('chat.newPoll'),submit:t('chat.publish'),
    body:input('title',t('chat.question'))+fld('f-options',t('chat.options'),`<textarea id="f-options" name="options" rows="4" placeholder="${t('chat.optionsPh')}"></textarea>`,t('chat.optionsHint'))+dateTime('deadline',t('chat.deadline')),
    async onSubmit(fd) {
      const deadline = fd.deadline ? C.fromLocalInput(fd.deadline,tz()) : null;
      if (fd.deadline && !(deadline>serverNow())) throw new Error(t('err.pollFuture'));
      const options = fd.options.split('\n').map(s => s.trim()).filter(Boolean);
      await add('polls',{title:fd.title.trim(),options,deadline},null,true);
      location.hash='overleg';
    }});
  A['poll-close'] = el => {
    const p = doc('polls',el.dataset.id);
    patch('polls',p,{closed:!p.closed}).catch(()=>{});
  };
  A['poll-del'] = el => remove('polls',doc('polls',el.dataset.id),t('chat.pollDel'));

  // Troepen zijn handmatige opgaven (plakken of invullen), geen live spelgegevens.
  const commander = () => COMMAND.includes(role());
  const reports = () => list('troops').sort((a,b) => mname(a.memberId).localeCompare(mname(b.memberId)) || (b.upd || b.at)-(a.upd || a.at));
  const ready = r => r.available && doc('members',r.memberId)?.status==='actief' && !stale(r);
  const stale = r => serverNow() - (r.upd || r.at) > 48*3600000;
  const reportStatus = r => stale(r) ? t('troops.stale') : ready(r) ? t('troops.ready') : t('troops.busy');
  const reg = (r,k) => Number(r[k]) || 0;
  const numeric = (k,l,value) => fld('f-'+k,l,`<input type="number" id="f-${k}" inputmode="numeric" name="${k}" min="0" max="1000000000" step="1" value="${Number(value) || 0}">`);
  const memberTribe = id => Number(members().find(m => m.id === id)?.tribe) || 0;
  const BUCKET_KIND = { infantry: 'inf', cavalry: 'cav', attack: 'atk', scouts: 'scout' };
  const BUCKET_SHORT = () => ({ infantry: t('troops.short.infantry'), cavalry: t('troops.short.cavalry'), attack: t('troops.short.attack'), scouts: t('troops.short.scouts') });
  const unitName = (tribe, slot) => unitLabel(tribe, slot) || t('unit.generic', { n: Number(slot) + 1 });
  function unitChip(tribe, slot, count, where = '') {
    const n = Number(count) || 0, label = unitName(tribe, slot);
    const short = slot === 'hero' ? t('unit.heroShort') : C.unitShort(C.units(tribe)[slot]?.[0] || label);
    return `<button type="button" class="unit-chip" data-act="unit-info" data-tribe="${tribe}" data-i="${slot}" data-n="${n}"${where ? ` data-w="${where}"` : ''} aria-haspopup="dialog" aria-label="${esc(t('troops.showSpecs',{name:label,n:N(n)}))}" title="${esc(label)}">${unitArt(tribe, slot)}<b>${N(n)}</b><small>${esc(short)}</small></button>`;
  }
  function bucketChip(tribe, key, n) {
    const slot = (C.UNIT_CLASS[tribe] || []).indexOf(BUCKET_KIND[key]);
    const face = slot >= 0 ? unitArt(tribe, slot) : `<span class="unit-art unit-art-plain">${C.unitIcon(BUCKET_KIND[key])}</span>`;
    return `<span class="unit-chip${n ? '' : ' zero'}" title="${esc(t('troops.' + key) || TROOPS[key])}">${face}<b>${N(n)}</b><small>${esc(BUCKET_SHORT()[key])}</small></span>`;
  }
  function troopCells(r) {
    const tribe = memberTribe(r.memberId);
    if (!C.hasTroopDetail(r)) return Object.keys(BUCKET_KIND).map(k => bucketChip(tribe, k, reg(r, k))).join('');
    const chips = C.troopUnits(r).map((n, i) => n ? unitChip(tribe, i, n) : '').join('') + (Number(r.hero) ? unitChip(tribe, 'hero', r.hero) : '');
    return chips || `<p class="muted small">${t('troops.emptyVillage')}</p>`;
  }
  const STAT_MAX = 200;
  const statBar = (label, v, cls) => `<div class="unit-stat ${cls}"><span>${label}</span><b>${N(v)}</b><i style="--w:${Math.max(2, Math.min(100, Math.round(v * 100 / STAT_MAX)))}%"></i></div>`;
  function specBody(spec, n, where = '') {
    const place = where === 'leger' ? (commander() ? t('troops.inArmyLead') : t('troops.inArmyMine')) : t('troops.inVillage');
    if (spec.kind === 'hero') return `${n ? `<p class="unit-total">${tn(n,'hero.one','hero.many',{place})}</p>` : ''}<p class="muted">${t('troops.heroNote')}</p>`;
    if (spec.off == null) return `<p class="muted">${t('troops.noStats')}</p>`;
    const ws = Number(settings().worldSpeed) || 1;
    const trip = d => C.fmtDuration(C.travelSec(d, spec.speed, 0, ws));
    return (n ? `<div class="unit-total"><small>${t('troops.totalTimes',{n:N(n),name:esc(spec.name),place})}</small>
        <span><b>${N(n * spec.off)}</b> ${t('stat.attackWord')}</span><span><b>${N(n * spec.defInf)}</b> ${t('troops.defInfShort')}</span><span><b>${N(n * spec.defCav)}</b> ${t('troops.defCavShort')}</span><span><b>${N(n * spec.upkeep)}</b> ${t('common.cropHourShort')}</span></div>` : '')
      + `<div class="unit-stats">${statBar(t('stat.attack'), spec.off, 'off')}${statBar(t('stat.defInf'), spec.defInf, 'def')}${statBar(t('stat.defCav'), spec.defCav, 'def')}</div>
      <dl class="kv unit-spec"><dt>${t('stat.speed')}</dt><dd>${t('stat.fieldsHour',{n:spec.speed})}${ws > 1 ? t('stat.worldTimes',{n:ws}) : ''}</dd><dt>${t('stat.upkeep')}</dt><dd>${t('stat.cropHour',{n:N(spec.upkeep)})}</dd>
        <dt>${t('stat.travel')}</dt><dd>${trip(10)} · ${trip(20)} · ${trip(40)}<small class="muted">${t('stat.travelHint')}</small></dd></dl>
      <p class="muted small">${t('stat.smithy')}</p>`;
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
          <p class="muted small">${esc(tribeLabel(spec.tribe))}</p>
          <span class="role-pill">${esc(spec.role)}</span>
        </div>
        <button type="submit" class="btn quiet unit-x" value="cancel" aria-label="${t('action.close')}">${icon('dicht')}</button>
      </div>
      <div class="db">${specBody(spec, n, where)}</div>
      <div class="df"><button class="btn" value="cancel">${t('action.close')}</button></div>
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
      return `<tr><td data-l="${t('guide.unit')}"><button type="button" class="guide-unit" data-act="unit-info" data-tribe="${tribe}" data-i="${i}" aria-haspopup="dialog">${unitArt(tribe, i)}<span><b>${esc(s.name)}</b><small style="--role:${ROLE_COLORS[s.kind]}">${esc(s.role)}</small></span></button></td>
        <td class="r num" data-l="${t('stat.attack')}">${N(s.off)}</td><td class="r num" data-l="${t('troops.defInfShort')}">${N(s.defInf)}</td><td class="r num" data-l="${t('troops.defCavShort')}">${N(s.defCav)}</td><td class="r num" data-l="${t('troops.fieldsH')}">${s.speed}</td><td class="r num" data-l="${t('troops.cropH')}">${N(s.upkeep)}</td></tr>`;
    }).join('');
    return `<div class="switcher guide-tribes" role="group" aria-label="${t('guide.tribe')}">${C.PLAYABLE.map(tr => `<button type="button" class="btn small" data-act="guide-tribe" data-tribe="${tr}" aria-pressed="${tr === tribe}">${esc(tribeLabel(tr))}</button>`).join('')}</div>
      <div class="tbl"><table class="stack guide-table"><thead><tr><th>${t('guide.unit')}</th><th class="r">${t('stat.attack')}</th><th class="r">${t('troops.defInfShort')}</th><th class="r">${t('troops.defCavShort')}</th><th class="r">${t('troops.fieldsH')}</th><th class="r">${t('troops.cropH')}</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="muted small">${t('guide.hint')}</p>`;
  }
  A['unit-guide'] = el => {
    $$('dialog.unit-guide').forEach(g => g.close());
    const tribe = C.PLAYABLE.includes(memberTribe(S.me)) ? memberTribe(S.me) : 1;
    const d = document.createElement('dialog');
    d.className = 'unit-guide';
    d.setAttribute('aria-labelledby', 'unit-guide-title');
    d.innerHTML = `<form method="dialog"><div class="dh"><h2 id="unit-guide-title">${t('troops.guide')}</h2><button type="submit" class="btn quiet" value="cancel" aria-label="${t('action.close')}">${icon('dicht')}</button></div>
      <div class="db" id="guide-body">${guideBody(tribe)}</div>
      <div class="df"><button class="btn" value="cancel">${t('action.close')}</button></div></form>`;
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
    return `<div class="field unit-field"><button type="button" class="unit-ico-btn" data-act="unit-info" data-tribe="${tribe}" data-i="${slot}" aria-haspopup="dialog" aria-label="${esc(t('troops.specsOf',{name:label}))}">${unitArt(tribe, slot)}</button>
      <div><label for="${id}">${esc(label)}</label><input type="number" id="${id}" inputmode="numeric" name="${key}" min="0" max="1000000000" step="1" value="${Number(value) || 0}"></div></div>`;
  }
  function combatLine(r) {
    if (!C.hasTroopDetail(r)) return '';
    const c = C.troopCombat(memberTribe(r.memberId), C.troopUnits(r));
    return c ? `<p class="combat-line">${esc(C.describeCombat(c,{short:true}))}<small>${t('combat.upkeepShort',{n:N(c.upkeep)})}</small></p>` : '';
  }
  // Legeropbouw over alle meetellende opgaven met exacte aantallen, per volk opgeteld.
  const KEY_UNITS = () => [['ram',t('troops.key.ram'),6],['cata',t('troops.key.cata'),7],['chief',t('troops.key.chief'),8],['scout',t('troops.key.scout'),3],['settler',t('troops.key.settler'),9]];
  function armyHTML(active) {
    const byTribe = new Map();
    for (const r of active) {
      if (!C.hasTroopDetail(r)) continue;
      const tribeId = memberTribe(r.memberId);
      if (!byTribe.has(tribeId)) byTribe.set(tribeId, { u: Array(10).fill(0), hero: 0, villages: 0, people: new Set() });
      const e = byTribe.get(tribeId);
      C.troopUnits(r).forEach((n, i) => { e.u[i] += n; });
      e.hero += reg(r, 'hero'); e.villages++; e.people.add(r.memberId);
    }
    if (!byTribe.size) return '';
    const count = kind => [...byTribe].reduce((s, [tid, e]) => s + e.u.reduce((a, n, i) => a + (C.unitKind(tid, i) === kind ? n : 0), 0), 0);
    const kpis = KEY_UNITS().map(([kind, label, slot]) => `<div class="army-kpi${count(kind) ? '' : ' zero'}">${unitArt(0, slot)}<span><small>${label}</small><b>${N(count(kind))}</b></span></div>`).join('');
    const tribes = [...byTribe].sort((a, b) => b[1].villages - a[1].villages).map(([tid, e]) => `<div class="army-row">
        <div class="army-tribe"><b>${esc(tribeLabel(tid))}</b><small>${tn(e.people.size,'count.playerOne','count.players')} · ${tn(e.villages,'count.villageOne','count.villages')}</small></div>
        <div class="unit-grid">${e.u.map((n, i) => n ? unitChip(tid, i, n, 'leger') : '').join('')}${e.hero ? unitChip(tid, 'hero', e.hero, 'leger') : ''}</div></div>`).join('');
    return `<div class="panel army">${section(commander() ? t('troops.armyAlly') : t('troops.armyMine'), `<span class="muted small">${t('troops.armyHint')}</span>`)}
      <div class="army-kpis">${kpis}</div>${tribes}</div>`;
  }
  function troopForm(r, memberId=r?.memberId || S.me) {
    const vs = members().find(m => m.id === memberId)?.vills || [];
    const first = vs.find(v => !reports().some(row => row.x===v.x && row.y===v.y));
    const selected = first ? first.x+'|'+first.y+'|'+(first.name || '') : '';
    const tribe = memberTribe(memberId);
    const names = C.units(tribe);
    const counts = r ? C.troopUnits(r) : Array(10).fill(0);
    openForm({title:(r?t('troops.formEdit'):t('troops.formNew'))+' · '+mname(memberId),body:
      `<p class="note">${r?esc(mname(r.memberId))+' · '+esc(r.vName || t('common.village'))+' '+xy(r.x,r.y):t('troops.formPaste')}</p>`+
      (r ? '' : (vs.length ? fld('f-from',t('troops.fromVillage'),villageSelect('from',vs,selected)) : '')+input('fromXY',vs.length?t('troops.orCoords'):t('troops.coords')))+
      (tribe ? '' : `<p class="note small">${t('troops.unknownTribe')}</p>`)+
      `<div class="fgrid unit-fields">${names.length ? names.map((u,i) => unitField('u'+(i+1),unitLabel(tribe,i) || u[0],counts[i],tribe,i)).join('') : Array.from({length:10},(_,i)=>unitField('u'+(i+1),t('unit.generic',{n:i+1}),counts[i],tribe,i)).join('')}
        ${unitField('hero',t('unit.hero'),r?.hero,tribe,'hero')}</div>
      <div class="fgrid">${numeric('crop',t('troops.crop'),r?.crop)}
        ${fld('f-speed',t('troops.slowest'),`<input type="number" step="any" min="0.1" id="f-speed" name="speed" value="${C.manualSpeed(r, tribe) || ''}" placeholder="${t('troops.auto')}">`)}
        ${numeric('ts',t('troops.ts'),r?.ts ?? doc('members',memberId)?.ts)}</div>${notes(r)}
        <p id="troop-combat" class="note combat-live"></p>
        <label class="check"><input type="checkbox" name="available" ${!r || r.available?'checked':''}>${t('troops.availableAlly')}</label>
        <p class="muted small">${t('troops.formHint')}</p>`,
      onInput(fd) {
        const u = Array.from({length:10},(_,i)=>Number(fd['u'+(i+1)])||0);
        const c = C.troopCombat(tribe, u);
        const el = $('#troop-combat');
        if (el) el.textContent = c ? C.describeCombat(c)+t('troops.smithyLiveDot') : '';
      },
      async onSubmit(fd) {
        const v = r || pickVillage(fd,'from');
        if (!v) throw new Error(t('troops.needVillage'));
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
    const shown = firstRows(selected, 'troops', 20, 8);
    const combat = active.reduce((s,r) => {
      const c = C.hasTroopDetail(r) && C.troopCombat(memberTribe(r.memberId), C.troopUnits(r));
      if (!c) return s;
      s.off += c.off; s.defInf += c.defInf; s.defCav += c.defCav; s.upkeep += c.upkeep; s.n++;
      return s;
    }, {off:0,defInf:0,defCav:0,upkeep:0,n:0});
    const pts = (n, fallback) => combat.n ? N(n) : fallback;
    return `<section class="band"><div class="wrap">${head(commander()?t('troops.titleLead'):t('troops.titleMine'),
      t('troops.lead'),
      button('unit-guide',t('troops.guide'),'quiet')+button('troop-import',t('troops.paste'))+(rows.length ? button('troop-csv',t('troops.csv')) : '')+button('troop-new',icon('plus')+t('troops.new'),'primary'))}
      <div class="scoreline report-summary">
        <div><small>${t('troops.off')}</small><b>${pts(combat.off,'–')}</b></div>
        <div><small>${t('troops.defInf')}</small><b>${pts(combat.defInf,'–')}</b></div>
        <div><small>${t('troops.defCav')}</small><b>${pts(combat.defCav,'–')}</b></div>
        <div><small>${t('troops.upkeep')}</small><b>${pts(combat.upkeep,'–')}</b></div>
        <div><small>${esc(t('troops.crop'))}</small><b>${N(total('crop'))}</b></div>
      </div>
      ${commander() && missing.length ? `<div class="panel first-steps"><div><b>${t('troops.missing',{n:missing.length})}</b><p class="muted small">${names(missing)}</p></div>${button('troop-remind',t('troops.assignTasks'),'small')}</div>` : ''}
      ${armyHTML(active)}
      <div class="panel">${section(t('troops.perVillage'),optionBar('troopFilter',{all:t('troops.filterAll'),...(commander()?{own:t('troops.filterOwn')}:{}),ready:t('troops.filterReady'),stale:t('troops.filterStale')},S.troopFilter || 'all'))}
        ${selected.length ? `<div class="tbl"><table class="stack troops-table"><thead><tr><th>${t('troops.colMember')}</th><th>${t('troops.colTroops')}</th><th>${t('troops.colCrop')}</th><th>${t('troops.colReport')}</th><th></th></tr></thead>
          <tbody>${shown.rows.map(r => `<tr><td data-l="${t('roles.lid')}"><b>${esc(mname(r.memberId))}</b><br><a href="#kaart" data-act="goto" data-x="${r.x}" data-y="${r.y}">${esc(r.vName)} ${xy(r.x,r.y)}</a>${r.note?`<p class="small muted">${esc(r.note)}</p>`:''}</td>
            <td data-l="${t('nav.troops')}"><div class="unit-grid">${troopCells(r)}</div>${combatLine(r)}${C.hasTroopDetail(r)?'':`<p class="muted small">${t('troops.bucketsOnly')}</p>`}</td>
            <td class="num" data-l="${t('troops.colCrop')}">${N(reg(r,'crop'))}</td>
            <td data-l="${t('troops.colReport')}"><span class="tag ${ready(r)?'ally':stale(r)?'alarm':'dim'}">${reportStatus(r)}</span><br><span class="muted small">${esc(when(r.upd || r.at))}</span></td>
            <td>${button('troop-edit',t('troops.update'),'small',r.id)}${button('troop-del',t('action.remove'),'small quiet',r.id)}</td></tr>`).join('')}</tbody></table></div>${shown.more}` : empty(t('troops.none'),t('troops.noneSub'))}
      </div>
    </div></section>`;
  };
  A['member-troops'] = el => troopForm(null,el.dataset.id);
  A['troop-new'] = () => troopForm();
  A['troop-edit'] = el => troopForm(doc('troops',el.dataset.id));
  A['troop-del'] = el => remove('troops',doc('troops',el.dataset.id));
  A['troop-remind'] = () => {
    const title = t('troops.taskTitle');
    const rows = reports();
    const ids = members().filter(m => !rows.some(r => r.memberId===m.id) && !list('tasks').some(task => task.assignee===m.id && task.title===title && !completed(task,m.id)));
    if (!ids.length) return toast(t('toast.taskExists'));
    openForm({title:t('troops.followup'),submit:t('troops.makeTasks'),body:`<p class="note">${names(ids)}</p><p>${t('troops.eachTask')}</p>`+fld('f-due',t('troops.due'),`<input type="date" name="due" id="f-due" value="${todayStr()}">`),
      async onSubmit(fd) {
        const ops = ids.map(m => ({op:'set',col:'tasks',data:{title,assignee:m.id,due:fd.due,note:t('troops.taskNote')}}));
        for (let i=0;i<ops.length;i+=50) await write(ops.slice(i,i+50),true);
        toast(t('toast.tasksMade',{n:ops.length}));
      }});
  };
  A['troop-csv'] = () => download(t('file.troops')+'-'+todayStr()+'.csv',csv([
    [t('troops.csvPlayer'),t('troops.csvVillage'),'X','Y',t('troops.csvTribe'),t('troops.csvUnits'),...Array.from({length:10},(_,i)=>t('troops.csvUnitN',{n:i+1})),t('troops.csvHero'),t('troops.csvOff'),t('troops.csvDefInf'),t('troops.csvDefCav'),t('troops.csvUpkeep'),...['infantry','cavalry','attack','scouts','crop'].map(k=>t('troops.'+k)),t('troops.csvStatus'),t('troops.csvTime'),t('troops.csvNote')],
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
    openForm({title:d?t('mem.recruitEdit'):t('mem.recruitNew'),body:input('name',t('mem.playerName'),d?.name,40)+
      input('xy',t('mem.villageXy'),d?.x != null ? xy(d.x,d.y):'')+
      fld('f-owner',t('mem.owner'),`<select id="f-owner" name="owner">${members().map(m => opt(m.id,m.name,d?.owner || d?.by || S.me)).join('')}</select>`)+
      fld('f-followup',t('mem.followup'),`<input id="f-followup" name="followup" type="date" value="${esc(d?.followup)}">`)+notes(d),
      async onSubmit(fd) {
        const v = C.parseXY(fd.xy);
        if (!v && fd.xy.trim()) throw new Error(t('err.coords'));
        const data = {name:fd.name.trim(),x:v?.x??null,y:v?.y??null,note:fd.note,owner:fd.owner,followup:fd.followup};
        if (d) await patch('recruits',d,data,true); else await add('recruits',{...data,status:'benaderen'},null,true);
        location.hash='leden/werving';
      }});
  }
  A['recruit-new'] = () => recruitForm();
  A['recruit-edit'] = el => recruitForm(doc('recruits',el.dataset.id));
  A['member-csv'] = () => download(t('file.members')+'-'+todayStr()+'.csv',csv([
    [t('mem.csvPlayer'),t('mem.csvRole'),t('mem.csvTribe'),t('mem.csvVillages'),t('mem.csvPop'),t('mem.csvStatus'),t('mem.csvSitter'),t('mem.csvHours'),t('mem.csvSeen')],
    ...members().map(m => [m.name,roleLabel(m.role),tribeLabel(m.tribe),m.vills.length,m.pop,m.status,m.sitter,m.activeHours,C.toLocalInput(m.lastSeen,tz())])
  ]),'text/csv');
  function memberTools() {
    const people = members(), away = people.filter(m => m.status !== 'actief');
    return `<div class="panel roster">
      <div class="row"><input type="search" class="search" id="member-query" placeholder="${t('mem.searchPh')}" aria-label="${t('mem.searchAria')}" value="${esc(S.memberQuery)}">
        <select id="member-filter" data-chg="member-filter" aria-label="${t('mem.groupAria')}">
          ${Object.entries({all:t('mem.all',{n:people.length}),away:t('mem.away',{n:away.length}),managed:t('mem.managed'),inactive:t('mem.inactive'),unlinked:t('mem.unlinked'),...Object.fromEntries(Object.keys(ROLES).map(k=>[k,roleLabel(k)]))}).map(([k,l]) => opt(k,l,S.memberFilter)).join('')}
        </select><span id="member-count" class="muted small"></span>
        ${role()==='leider'?button('member-csv',t('troops.csv'),'small')+(S.idx ? button('import-roster',t('mem.import'),'small'):'')+button('invite',t('mem.invite'),'small')+button('member-new',icon('plus')+t('mem.add'),'primary small'):''}</div>
      ${away.length ? `<p class="muted small">${t('mem.awayLine',{list:away.map(m => esc(m.name)+' ('+esc(m.sitter || t('mem.noSitter'))+')').join(', ')})}</p>` : ''}</div>`;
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
      const match = filter==='all' || filter==='managed' && m.managed || filter===m.role || filter==='away' && m.status!=='actief' || filter==='inactive' && serverNow()-m.lastSeen>48*3600000 || filter==='unlinked' && !m.vills.length;
      const text = [m.name,...m.vills.map(v => v.name+' '+xy(v.x,v.y))].join(' ').toLowerCase();
      row.hidden = !match || !text.includes(q);
      if (!row.hidden) count++;
    }
    el.textContent = t('count.of',{n:count,total:people.length});
  }
  document.addEventListener('input',e => {
    if (e.target.id==='member-query') { S.memberQuery=e.target.value; filterMembers(); }
  });
  CHG['member-filter'] = el => { S.memberFilter=el.value; filterMembers(); };

  V.beheer = () => {
    if (role()!=='leider') return '';
    const activity = S.activity || [];
    const selected = activity.filter(a => !S.logFilter || S.logFilter==='all' || S.logFilter===a.col);
    return `<section class="band"><div class="wrap">${head(t('log.title'),t('log.lead'),(CLOUD?.demo || location.pathname.startsWith('/demo/') ? '' : button('backup',CLOUD?t('log.download'):t('log.backup')))+button('settings',icon('instellingen')+t('nav.settings'),'primary'))}
      <div class="panel">${section(t('log.recent'),`<select data-chg="log" aria-label="${t('log.partAria')}">${opt('all',t('log.allParts'),S.logFilter)}${Object.keys(LABELS).map(k=>opt(k,t('labels.'+k) || LABELS[k],S.logFilter)).join('')}</select>`)}
      ${selected.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('log.when')}</th><th>${t('log.who')}</th><th>${t('log.part')}</th><th>${t('log.action')}</th><th>${t('log.about')}</th></tr></thead><tbody>
        ${selected.map(a => `<tr><td>${esc(when(a.at))}</td><td>${esc(a.who)}</td><td>${esc(t('labels.'+a.col) || LABELS[a.col])}</td><td>${esc(a.action)}</td><td>${esc(a.label)}</td></tr>`).join('')}</tbody></table></div>` :
        empty(t('log.empty'),t('log.emptySub'))}</div></div></section>`;
  };
  A.backup = async () => {
    try {
      const r = await api('/api/backup',{});
      if (CLOUD) return download('allytact.json', JSON.stringify(r), 'application/json');
      openForm({title:t('log.backupTitle'),submit:'',body:`<p>${t('log.backupP')}</p><div class="note">data/${esc(r.file)}</div><p>${t('log.backupHint')}</p>`});
    } catch (e) { toast(e.message,'err'); }
  };
  CHG.log = el => { S.logFilter=el.value; render(); };

  function mounted() {
    if (S.view === 'leden') filterMembers();
    const log = $('#chat-log');
    if (log) log.scrollTop=log.scrollHeight;
  }
  const auto = installAutomation({S,V,A,CHG,$,$$,store,esc,icon,N,list,doc,role,me,isLead,settings,members,meInfo,mname,tz,cd,when,xy,todayStr,dateLabel,
    add,write,openForm,fld,opt,toast,render,openDefense,openOps,openReqs,partTimes,myTasks,pending,button,head,section,empty,link,timeline,ready,names,canEdit,remove,eligible,completed,helpFor,targetLabel,booked,ownOrders:() => shared.orders?.toMe() || []});
  // link komt er later bij, zie installAccountLink.
  const shared = {kit:{button,head,section,empty,link,timeline},discord:discordPage || null,joinDiscord:token => discordPage && discordPage.join(token),completed,unread,newMessages,refreshChat,mounted,memberTools,...auto};
  return shared;
}
