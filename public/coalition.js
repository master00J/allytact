// Coalitie: samenwerken met bevriende allianties op dezelfde spelwereld. Eén gedeelde chat,
// gedeelde verdedigingsoproepen en gezamenlijke operaties. Elke alliantie houdt haar eigen
// hoofdkwartier; alleen wat iemand deelt, staat in de coalitie. Alleen online en in de demo.
import { serverNow } from './clock.js';
import * as C from './calc.js';
import { coverage } from './threats.js';
import { JOB_AREAS } from './policy.js';
import { t, tn, labeled, roleLabel } from './i18n.js';

const SHARE = { defense: ['leider', 'verdedigingsleider'], op: ['leider', 'aanvalsleider'] };

export function installCoalition(x) {
  const { S, V, A, CHG, $, esc, icon, N, avatar, api, store, toast, render, rerender, openForm, fld, opt, confirmBox, copyText,
    when, cd, xy, mapGo, game, sendBtn, tz, role, me, isLead, dateLabel, ago, list, helpForm, joinForm, partTimes, helpValue, replyTag, enabled, demo } = x;
  const KINDS = labeled('kind'), NEEDS = labeled('need'), WAVES = labeled('wave');
  const K = S.coal = { ids: [], byId: {}, loaded: false, canManage: false, team: null, max: 5, sel: store.get('coalition') || '', channel: 'all', drafts: {} };
  const all = () => K.ids.map(id => K.byId[id]).filter(Boolean);
  const current = () => K.byId[K.sel] || all()[0] || null;
  const moment = a => a.kind === 'op' ? a.landing : a.arrival;
  const open = a => a.status !== (a.kind === 'op' ? 'afgerond' : 'gesloten') && moment(a) > serverNow();
  const tag = value => `<span class="tag coal-tag">${esc(value || '?')}</span>`;
  const btn = (action, label, cls = '', data = '') => `<button type="button" class="btn ${cls}" data-act="${action}" ${data}>${label}</button>`;
  const day = ms => dateLabel(C.toLocalInput(ms, tz()).slice(0, 10));

  // ---------- gegevens ----------
  let loading = null, again = false;
  function load(force) {
    if (!enabled || !me().approved) return Promise.resolve();
    if (loading) { again = true; return loading; }
    loading = (async () => {
      try {
        const have = force ? '' : all().map(c => c.id + ':' + c.rev).join(',');
        const r = await api('/api/coalition' + (have ? '?have=' + encodeURIComponent(have) : ''));
        let changed = !K.loaded || !!r.canManage !== K.canManage || r.ids.join() !== K.ids.join();
        Object.assign(K, { ids: r.ids, canManage: !!r.canManage, team: r.team, max: r.max || 5, loaded: true, error: '' });
        for (const id of Object.keys(K.byId)) if (!r.ids.includes(id)) { delete K.byId[id]; changed = true; }
        for (const c of r.coalitions) { K.byId[c.id] = c; changed = true; }
        if (changed) rerender();
      } catch (e) {
        if (!K.loaded) { K.error = e.message; if (S.view === 'coalitie') rerender(); }
      } finally {
        loading = null;
        if (again) { again = false; load(); }
      }
    })();
    return loading;
  }
  async function post(body) {
    const r = await api('/api/coalition', body);
    const id = r.coalition?.id || body.id;
    if (r.coalition) {
      K.byId[id] = r.coalition;
      if (!K.ids.includes(id)) K.ids = [...K.ids, id];
    }
    if (r.gone) {
      delete K.byId[body.id];
      K.ids = K.ids.filter(i => i !== body.id);
    }
    rerender();
    return r;
  }

  // Eigen oproepen en operaties die in een coalitie staan, met de hulp van partners.
  function copies(kind, ref) {
    const out = [];
    for (const c of all()) for (const a of c.alerts || []) if (a.from === K.team && a.kind === kind && a.ref === ref) out.push({ c, a });
    return out;
  }
  function external(kind, ref) {
    return copies(kind, ref).flatMap(({ c, a }) => (c.pledges || []).filter(p => p.alertId === a.id).map(p => ({ ...p, _c: c.id, _a: a })));
  }
  // Oproepen en operaties van partners, één keer per oorspronkelijk onderdeel.
  function partner(kind, onlyOpen = true) {
    const seen = new Set(), out = [];
    for (const c of all()) {
      for (const a of c.alerts || []) {
        const key = a.from + '|' + a.ref;
        if (a.from === K.team || a.kind !== kind || seen.has(key) || (onlyOpen && !open(a))) continue;
        seen.add(key);
        out.push({ c, a, pledges: (c.pledges || []).filter(p => p.alertId === a.id) });
      }
    }
    return out.sort((p, q) => moment(p.a) - moment(q.a));
  }
  const mine = p => p.from === K.team && p.mid === S.me;
  const unitOf = p => {
    const u = C.findUnit(p.unit, Number(p.tribe) || 0);
    return u ? C.unitSpec(u.tribe, u.i).name : p.unit === 'Handelaren' ? t('def.merchants') : p.unit === 'Exacte looptijd' ? t('form.exact') : String(p.unit || '');
  };
  const troopsOf = p => {
    const u = C.plannedUnits(p);
    return u && C.PLAYABLE.includes(Number(p.tribe)) ? C.describeTroops(Number(p.tribe), u, p.hero) : p.troops || unitOf(p);
  };
  const sees = () => all().some(c => c.sees);
  const ownOpen = (kind, d) => kind === 'op' ? d.status !== 'afgerond' && d.landing > serverNow() : d.status !== 'gesloten' && d.arrival > serverNow();
  const mayShare = (kind, d) => enabled && sees() && !d.secret && (SHARE[kind].includes(role()) || (kind === 'defense' && d.memberId === S.me));
  const shareTargets = (kind, ref) => all().filter(c => c.sees && !copies(kind, ref).some(s => s.c.id === c.id));

  // ---------- in de eigen oproep en operatie ----------
  function sharedNote(kind, d) {
    const list = copies(kind, d.id);
    return list.length ? `<p class="coal-shared">${icon('coalitie')}<span>${t('coal.sharedWith', { names: list.map(s => esc(s.c.name)).join(', ') })}</span></p>` : '';
  }
  function shareButton(kind, d) {
    if (!mayShare(kind, d) || !ownOpen(kind, d) || !shareTargets(kind, d.id).length) return '';
    return btn('coal-share', icon('coalitie') + t('coal.share'), 'small', `data-kind="${kind}" data-id="${esc(d.id)}"`);
  }
  // Rijen voor de hulp van partners in de tabel van een eigen oproep.
  function defenseRows(d) {
    const lead = SHARE.defense.includes(role());
    return external('defense', d.id).sort((a, b) => a.eta - b.eta).map(p => {
      const pts = C.helpPoints(p, Number(p.tribe) || 0);
      return `<tr class="coal-row"><td><div class="who">${avatar(p.who)}${esc(p.who)} ${tag(p.tag)}</div></td>
        <td>${esc(troopsOf(p))}<br>${p.units || p.crop ? t('def.defendersCrop', { n: N(p.units || 0), crop: N(p.crop || 0) }) + '<br>' : ''}${pts.defInf || pts.defCav ? `<span class="small">${t('def.ptsLine', { inf: N(pts.defInf), cav: N(pts.defCav) })}</span><br>` : ''}<span class="muted small">${t('def.from', { place: esc(p.fromName || ''), xy: xy(p.fx, p.fy) })}</span></td>
        <td>${p.sent ? t('def.eta', { clock: esc(C.fmtClock(p.eta, tz())) }) : t('def.sendsAt', { clock: esc(C.fmtClock(p.sendAt, tz())) })}<br>${replyTag(d, p)}</td>
        <td class="r">${p.sent ? `<span class="tag dim">${t('common.sent')}</span>` : ''}${lead ? ' ' + btn('coal-unpledge', t('action.remove'), 'small quiet', `data-c="${p._c}" data-id="${esc(p.id)}"`) : ''}</td></tr>`;
    }).join('');
  }
  function waveRows(o) {
    const lead = SHARE.op.includes(role());
    return external('op', o.id).map(p => ({ ...p, ...partTimes(o, p) })).sort((a, b) => a.send - b.send).map(p => `<tr class="coal-row"><td><div class="who">${avatar(p.who)}${esc(p.who)} ${tag(p.tag)}</div></td>
      <td>${esc(p.fromName || '')} ${mapGo(p.fx, p.fy)}</td><td>${esc(unitOf(p))}${p.troops || C.plannedUnits(p) ? `<br><span class="muted small">${esc(troopsOf(p))}</span>` : ''}</td>
      <td>${esc(WAVES[p.wave] || '')} +${Number(p.offset || 0)}s<br><small>${esc(when(p.landing))}</small></td>
      <td class="r num">${C.fmtDuration(p.sec)}</td><td class="r num"><b>${esc(when(p.send))}</b><br><span class="muted small">${p.sent ? t('common.sent') : cd(p.send, t('common.late'))}</span></td>
      <td class="r">${lead ? btn('coal-unpledge', t('action.remove'), 'small quiet', `data-c="${p._c}" data-id="${esc(p.id)}"`) : ''}</td></tr>`).join('');
  }

  // ---------- oproepen en operaties van partners ----------
  function pledgeTable(items, a) {
    if (!items.length) return `<p class="muted">${a.kind === 'op' ? t('coal.noWaves') : t('def.noHelp')}</p>`;
    const rows = items.map(p => {
      const actions = mine(p) ? `${!p.sent ? sendBtn({ ...p, memberId: S.me }, a.kind === 'op' ? a.tx : a.x, a.kind === 'op' ? a.ty : a.y, a.kind === 'op' ? 'attack' : 'reinforce') + btn('coal-sent', t('action.sent'), 'small', `data-c="${p._c}" data-id="${esc(p.id)}"`) : ''}${btn('coal-unpledge', t('action.remove'), 'small quiet', `data-c="${p._c}" data-id="${esc(p.id)}"`)}` : '';
      if (a.kind === 'op') {
        const tm = partTimes(a, p);
        return `<tr class="${mine(p) ? 'mine' : ''}"><td><div class="who">${avatar(p.who)}${esc(p.who)} ${tag(p.tag)}</div></td><td>${esc(troopsOf(p))}<br><span class="muted small">${esc(p.fromName || '')} ${xy(p.fx, p.fy)}</span></td>
          <td class="r num"><b>${esc(when(tm.send))}</b><br><span class="muted small">${p.sent ? t('common.sent') : cd(tm.send, t('common.late'))}</span></td><td class="r">${actions}</td></tr>`;
      }
      return `<tr class="${mine(p) ? 'mine' : ''}"><td><div class="who">${avatar(p.who)}${esc(p.who)} ${tag(p.tag)}</div></td><td>${esc(troopsOf(p))}<br><span class="muted small">${t('def.from', { place: esc(p.fromName || ''), xy: xy(p.fx, p.fy) })}</span></td>
        <td>${p.sent ? t('def.eta', { clock: esc(C.fmtClock(p.eta, tz())) }) : t('def.sendsAt', { clock: esc(C.fmtClock(p.sendAt, tz())) })}<br>${replyTag(a, p)}</td>
        <td class="r">${actions}</td></tr>`;
    }).join('');
    const headCells = a.kind === 'op' ? [t('common.player'), t('form.troops'), t('common.depart'), ''] : [t('common.helper'), t('form.sends'), t('common.time'), ''];
    return `<div class="tbl"><table class="stack"><thead><tr>${headCells.map((h, i) => `<th${i === 2 && a.kind === 'op' ? ' class="r"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function partnerCall({ c, a, pledges }) {
    const items = pledges.map(p => ({ ...p, _c: c.id, _a: a })).sort((p, q) => p.eta - q.eta);
    const goal = coverage(a, items, serverNow(), helpValue).targets.find(g => g.key !== 'crop');
    const meter = goal ? `<div class="goal"><div class="gt"><b>${t('coal.fromCoalition')}</b><span>${N(goal.total)} / ${N(goal.target)}</span></div><div class="meter"><i style="width:${Math.min(100, goal.total * 100 / goal.target)}%"></i></div><small>${t('coal.ownHelpHidden', { tag: esc(a.tag || '') })}</small></div>` : '';
    return `<article class="call coal-call">
      <div class="call-head"><div><h3>${tag(a.tag)} ${esc(a.vName || t('common.village'))} ${mapGo(a.x, a.y)}</h3><p>${esc(a.owner || a.who || '')} · ${esc(KINDS[a.type] || t('common.unknown'))}${a.waves ? ' · ' + tn(Number(a.waves), 'count.wave', 'count.waves') : ''}</p></div>
      <div class="big">${cd(a.arrival, t('common.now'))}<small>${esc(when(a.arrival))}</small></div></div>
      <div class="call-body">
        ${meter}<div class="row call-act">${btn('coal-help', t('action.iHelp'), 'primary', `data-c="${c.id}" data-id="${esc(a.id)}"`)}</div>
        <div class="facts"><span>${t('def.attacker', { name: `<b>${esc(a.attacker || t('form.unknown'))}</b>` })}${a.ax != null && a.ay != null ? ' ' + mapGo(a.ax, a.ay) : ''}</span><span>${t('def.need', { need: `<b>${esc(NEEDS[a.need] || t('need.def'))}</b>` })}</span>${a.vs && a.vs !== 'mix' ? `<span>${t('def.with', { vs: `<b>${t(a.vs === 'inf' ? 'vs.infWord' : 'vs.cavWord')}</b>` })}</span>` : ''}<span>${t('coal.via', { name: esc(c.name) })}</span></div>
        ${a.note ? `<div class="note">${esc(a.note)}</div>` : ''}
        ${pledgeTable(items, a)}
        <div class="row" style="margin-top:12px">${game('tile', a.x, a.y)}${game('rally', a.x, a.y)}</div>
      </div></article>`;
  }
  function partnerOp({ c, a, pledges }) {
    const items = pledges.map(p => ({ ...p, _c: c.id }));
    return `<article class="call coal-call">
      <div class="call-head op"><div><h3>${tag(a.tag)} ${esc(a.name)}</h3><p>${t('op.targetLine', { target: esc(a.target || ''), xy: mapGo(a.tx, a.ty), kind: t('op.kind.' + (a.type === 'nep' || a.type === 'mix' ? a.type : 'echt')) })}</p></div>
      <div class="big">${cd(a.landing, t('common.landed'))}<small>${t('op.landing', { when: esc(when(a.landing)) })}</small></div></div>
      <div class="call-body">
        <div class="facts"><span>${t('coal.leadBy', { name: `<b>${esc(a.who || '')}</b>` })}</span><span>${t('coal.via', { name: esc(c.name) })}</span></div>
        ${a.note ? `<div class="note">${esc(a.note)}</div>` : ''}
        ${pledgeTable(items, a)}
        <div class="row" style="margin-top:12px">${btn('coal-join', items.some(mine) ? t('action.extraWave') : t('action.iJoin'), 'primary', `data-c="${c.id}" data-id="${esc(a.id)}"`)}${game('tile', a.tx, a.ty)}${game('rally', a.tx, a.ty)}</div>
      </div></article>`;
  }
  const partnerCard = id => { const hit = enabled && partner('defense').find(({ a }) => a.id === id); return hit ? partnerCall(hit) : ''; };
  function partnerSection(kind) {
    if (!enabled) return '';
    const items = partner(kind);
    if (!items.length) return '';
    const [h, p] = kind === 'op' ? [t('coal.partnerOps'), t('coal.partnerOpsP')] : [t('coal.partnerCalls'), t('coal.partnerCallsP')];
    return `<div class="coal-band"><div class="section-title"><h2>${icon('coalitie')}${h}</h2></div><p class="muted">${p}</p>
      <div class="${kind === 'op' ? 'stack-sm' : 'grid2'}">${items.map(kind === 'op' ? partnerOp : partnerCall).join('')}</div></div>`;
  }

  // ---------- chat ----------
  const channel = () => isLead() && K.channel === 'leads' ? 'leads' : 'all';
  const seenKey = (c, ch) => 'coal.' + S.me + '.' + c.id + '.' + ch;
  const ownMsg = m => m.from === K.team && m.mid === S.me;
  function unread(c) {
    if (!c.sees) return 0;
    return (c.messages || []).filter(m => !ownMsg(m) && m.at > Number(store.get(seenKey(c, m.channel)) || 0) &&
      !(S.view === 'coalitie' && current()?.id === c.id && m.channel === channel())).length;
  }
  function chatBody(c) {
    const rows = (c.messages || []).filter(m => m.channel === channel());
    if (rows.length && S.view === 'coalitie') store.set(seenKey(c, channel()), String(rows.at(-1).at));
    return rows.slice(-80).map(m => {
      const del = m.from === K.team && (m.mid === S.me || role() === 'leider');
      return `<div class="chat-row${m.from === K.team ? ' own' : ''}">${avatar(m.who)}<div><b>${esc(m.who)}</b> ${tag(m.tag)} <small class="muted">${esc(roleLabel(m.role))} · ${esc(when(m.at))}</small><p>${esc(m.body)}</p></div>
        ${del ? btn('coal-unpost', icon('dicht'), 'small quiet', `data-c="${c.id}" data-id="${esc(m.id)}" aria-label="${t('chat.delAria')}"`) : ''}</div>`;
    }).join('') || `<div class="empty"><b>${t('coal.noMsg')}</b>${t('coal.noMsgSub')}</div>`;
  }
  function refreshChat() {
    const log = $('#coal-log'), c = current();
    if (!log || !c) return;
    const near = log.scrollTop + log.clientHeight >= log.scrollHeight - 60, before = log.scrollTop;
    log.innerHTML = chatBody(c);
    log.scrollTop = near ? log.scrollHeight : before;
  }
  function chatPanel(c) {
    const ch = channel();
    return `<div class="section-title"><h3>${t('coal.chat')}</h3>${isLead() ? `<div class="switcher">${[['all', t('coal.chAll')], ['leads', t('coal.chLeads')]].map(([k, l]) => btn('coal-channel', esc(l), 'small', `data-id="${k}" aria-pressed="${ch === k}"`)).join('')}</div>` : ''}</div>
      <p class="note small">${ch === 'leads' ? t('coal.leadsNote') : t('coal.allNote')}</p>
      <div class="chat-log" id="coal-log" role="log">${chatBody(c)}</div>
      <form class="chat-send" id="coal-form" data-c="${c.id}"><textarea rows="2" maxlength="1600" id="coal-text" aria-label="${t('chat.newMsg')}" placeholder="${esc(t('coal.placeholder', { name: c.name }))}" required>${esc(K.drafts[c.id + ch] || '')}</textarea>
        <button type="submit" class="btn primary">${t('chat.postBtn')}</button></form>`;
  }
  document.addEventListener('input', e => {
    if (e.target.id === 'coal-text' && current()) K.drafts[current().id + channel()] = e.target.value;
  });
  document.addEventListener('submit', async e => {
    const form = e.target;
    if (form.id !== 'coal-form') return;
    e.preventDefault();
    const id = form.dataset.c, ch = channel(), body = $('#coal-text', form).value.trim();
    if (!body) return;
    const submit = $('button', form);
    submit.disabled = true;
    try {
      await post({ id, action: 'post', channel: ch, body });
      K.drafts[id + ch] = '';
      if (S.view === 'coalitie') { render(); $('#coal-text')?.focus({ preventScroll: true }); }
    } catch (err) { toast(err.message, 'err'); submit.disabled = false; }
  });

  // ---------- coalitiepagina ----------
  function sharedPanel(c) {
    const alerts = [...(c.alerts || [])].sort((a, b) => Number(open(b)) - Number(open(a)) || moment(a) - moment(b));
    const own = [...list('defense').filter(d => ownOpen('defense', d) && mayShare('defense', d)).map(d => ['defense', d]),
      ...list('ops').filter(o => ownOpen('op', o) && mayShare('op', o)).map(o => ['op', o])].filter(([k, d]) => !copies(k, d.id).some(s => s.c.id === c.id));
    const card = a => {
      const n = (c.pledges || []).filter(p => p.alertId === a.id).length;
      const ours = a.from === K.team;
      const kindLine = a.kind === 'op' ? t('op.landing', { when: esc(when(a.landing)) }) : t('coal.arrives', { when: esc(when(a.arrival)) });
      const action = !open(a) ? `<span class="tag dim">${t('common.past')}</span>` : ours
        ? `<a class="btn small" href="#${a.kind === 'op' ? 'aanvallen' : 'verdediging'}">${t('coal.openOwn')}</a>${SHARE[a.kind].includes(role()) || a.mid === S.me ? btn('coal-unshare', t('coal.unshare'), 'small quiet', `data-c="${c.id}" data-id="${esc(a.id)}"`) : ''}`
        : btn(a.kind === 'op' ? 'coal-join' : 'coal-help', a.kind === 'op' ? t('action.iJoin') : t('action.iHelp'), 'small primary', `data-c="${c.id}" data-id="${esc(a.id)}"`);
      return `<article class="coal-alert ${a.kind}${open(a) ? '' : ' done'}"><span class="symbol">${icon(a.kind === 'op' ? 'aanvallen' : 'verdediging')}</span>
        <div><b>${tag(a.tag)} ${esc(a.kind === 'op' ? a.name : a.vName || t('common.village'))}</b> ${mapGo(a.kind === 'op' ? a.tx : a.x, a.kind === 'op' ? a.ty : a.y)}
        <small>${kindLine}${open(a) ? ' · ' + cd(moment(a), t('common.now')) : ''}</small>
        <small>${a.kind === 'op' ? tn(n, 'coal.waveOne', 'coal.waveMany') : tn(n, 'coal.pledgeOne', 'coal.pledgeMany')}</small></div>
        <div class="row">${action}</div></article>`;
    };
    return `<div class="section-title"><h3>${t('coal.shared')}</h3>${own.length ? btn('coal-share-pick', icon('plus') + t('coal.share'), 'small primary', `data-c="${c.id}"`) : ''}</div>
      ${alerts.length ? alerts.map(card).join('') : `<div class="empty"><b>${t('coal.noShared')}</b>${t('coal.noSharedSub')}</div>`}
      ${marksHTML(c)}`;
  }
  function membersHTML(c) {
    const mineRow = c.members.find(m => m.id === c.me) || {};
    const chips = c.members.map(m => `<div class="coal-ally${m.id === c.me ? ' mine' : ''}"><b>${esc(m.tag || '?')}</b><span>${esc(m.name || '')}</span>
      <small>${m.id === c.host ? t('coal.host') + ' · ' : ''}${t('coal.since', { date: esc(day(m.joined)) })}${m.access === 'leads' ? ' · ' + t('coal.leadsOnly') : ''}</small>
      ${c.isHost && m.id !== c.me ? btn('coal-remove', t('action.remove'), 'small quiet', `data-c="${c.id}" data-id="${esc(m.id)}"`) : ''}</div>`).join('');
    const manage = c.canManage ? `<div class="row coal-manage">
        <label class="coal-access">${t('coal.access')} <select data-chg="coal-access" data-c="${c.id}">${opt('all', t('coal.accessAll'), mineRow.access)}${opt('leads', t('coal.accessLeads'), mineRow.access)}</select></label>
        ${c.isHost ? btn('coal-invite', icon('plus') + t('coal.invite'), 'small primary', `data-c="${c.id}"`) + btn('coal-rename', t('coal.rename'), 'small', `data-c="${c.id}"`) : ''}
        ${btn('coal-leave', t('coal.leave'), 'small quiet', `data-c="${c.id}"`)}</div>` : '';
    const invite = c.invites?.length ? `<div class="coal-invite"><b>${t('coal.openInvites')}</b>${c.invites.map(r => `<div class="coal-link"><span>${t('coal.codeUntil', { when: esc(until(r)) })}</span>
      <div class="row">${btn('coal-copy', icon('kopie') + t('coal.show'), 'small', `data-c="${c.id}" data-id="${esc(r.key)}"`)}${btn('coal-uninvite', t('coal.revoke'), 'small quiet', `data-c="${c.id}" data-id="${esc(r.key)}"`)}</div></div>`).join('')}<p class="muted small">${t('coal.codeHint')}</p></div>` : '';
    return `<div class="panel coal-top"><div class="coal-name"><span class="eyebrow">${t('nav.coalition')}</span><h2>${esc(c.name)}</h2>
      <p class="muted small">${tn(c.members.length, 'coal.allyOne', 'coal.allyMany')} · ${esc(c.world || '')}</p></div>
      <div class="coal-allies">${chips}</div>${manage}${invite}</div>`;
  }
  // Wie waarvoor instaat, over alle allianties heen. Staat bij de coalitie en bij het eindspel.
  function jobsHTML(c) {
    const lead = isLead(), mine = j => lead && (j.from === K.team || j.team === K.team || c.isHost), rows = c.jobs || [], team = id => c.members.find(m => m.id === id);
    if (!c.sees || !rows.length && !lead) return '';
    return `<div class="panel"><div class="section-title"><h3>${t('eg.coalJobs', { name: esc(c.name) })}</h3>${lead ? btn('coal-job', icon('plus') + t('eg.jobNew'), 'small', `data-c="${c.id}"`) : ''}</div><p class="muted">${t('eg.coalJobsP')}</p>
      <div class="eg-jobs">${JOB_AREAS.map(k => { const own = rows.filter(j => j.area === k); return own.length ? `<section><h4>${t('eg.a.' + k)}</h4><ul>${own.map(j => `<li><div><b>${esc(j.title)}</b><span>${tag(team(j.team)?.tag)} ${j.who ? esc(j.who) : `<span class="tag alarm">${t('eg.nobody')}</span>`}${j.backup ? ` <small class="muted">${t('eg.backup', { name: esc(j.backup) })}</small>` : ''}</span>${j.note ? `<small class="muted">${esc(j.note)}</small>` : ''}</div>
        ${mine(j) ? `<div class="row">${btn('coal-job', t('action.edit'), 'small quiet', `data-c="${c.id}" data-id="${esc(j.id)}"`)}${btn('coal-unjob', t('action.delete'), 'small quiet', `data-c="${c.id}" data-id="${esc(j.id)}"`)}</div>` : ''}</li>`).join('')}</ul></section>` : ''; }).join('') || `<p class="muted">${t('eg.areaNone')}</p>`}</div></div>`;
  }
  A['coal-job'] = el => {
    const c = find(el), j = c?.jobs?.find(r => r.id === el.dataset.id), line = (id, label, name, max, value, need) => fld(id, label, `<input id="${id}" name="${name}" maxlength="${max}"${need ? ' required' : ''} value="${esc(value || '')}">`);
    if (c) openForm({
      title: t(j ? 'eg.jobEdit' : 'eg.jobNew'),
      body: `${line('f-title', t('eg.jobTitle'), 'title', 80, j?.title, true)}<div class="fgrid">${fld('f-area', t('eg.area'), `<select id="f-area" name="area">${JOB_AREAS.map(k => opt(k, t('eg.a.' + k), j?.area)).join('')}</select>`)}
        ${fld('f-team', t('eg.jobTeam'), `<select id="f-team" name="team">${c.members.map(m => opt(m.id, [m.tag, m.name].filter(Boolean).join(' · '), j?.team || K.team)).join('')}</select>`)}${line('f-who', t('eg.jobWho'), 'who', 40, j?.who)}${line('f-backup', t('eg.jobBackup'), 'backup', 40, j?.backup)}</div>
        ${fld('f-note', t('form.note'), `<textarea id="f-note" name="note" rows="3" maxlength="300">${esc(j?.note || '')}</textarea>`)}`,
      async onSubmit(fd) { await post({ id: c.id, action: 'job', ...(j ? { target: j.id } : {}), area: fd.area, title: fd.title, who: fd.who, backup: fd.backup, note: fd.note, team: fd.team }); toast(t('eg.saved')); }
    });
  };
  A['coal-unjob'] = async el => { if (await confirmBox(t('action.confirmDel'), t('action.goneAll'), t('action.delete'))) await post({ id: el.dataset.c, action: 'unjob', target: el.dataset.id }); };
  function logHTML(c) {
    if (!c.log?.length) return '';
    return `<details class="panel coal-recent" data-key="coal-recent-${c.id}"><summary>${t('coal.recent')}</summary><ul>${c.log.slice(0, 15).map(l =>
      `<li>${tag(l.tag)} <b>${esc(l.who)}</b> ${esc(t('coal.log.' + l.what, { label: l.label }))} <small class="muted">${esc(ago(l.at))}</small></li>`).join('')}</ul></details>`;
  }
  function emptyHTML() {
    const steps = [['coal.step1h', 'coal.step1p'], ['coal.step2h', 'coal.step2p'], ['coal.step3h', 'coal.step3p']];
    return `<div class="panel coal-empty"><h2>${t('coal.emptyH')}</h2><p>${t('coal.emptyP')}</p>
      <ol class="coal-steps">${steps.map(([h, p]) => `<li><b>${t(h)}</b><span>${t(p)}</span></li>`).join('')}</ol>
      ${K.canManage ? `<div class="row">${btn('coal-new', icon('plus') + t('coal.new'), 'primary')}${btn('coal-code', t('coal.enterCode'))}</div>` : `<p class="note small">${t('coal.askLeader')}</p>`}</div>`;
  }
  V.coalitie = () => {
    const list = all(), c = current();
    const actions = K.canManage && list.length ? `${list.length < K.max ? btn('coal-new', icon('plus') + t('coal.new'), 'primary') : ''}${btn('coal-code', t('coal.enterCode'))}` : '';
    const intro = `<div class="head"><h1>${t('nav.coalition')}</h1>${actions}<p>${t('coal.lead')}</p></div>`;
    let body;
    if (!K.loaded) body = `<div class="empty"><b>${K.error ? esc(K.error) : t('coal.loading')}</b></div>`;
    else if (!c) body = emptyHTML();
    else {
      const tabs = list.length > 1 ? `<div class="switcher coal-tabs">${list.map(z => btn('coal-pick', esc(z.name) + (unread(z) ? ` <span class="badge">${unread(z)}</span>` : ''), 'small', `data-id="${z.id}" aria-pressed="${z.id === c.id}"`)).join('')}</div>` : '';
      body = tabs + membersHTML(c) + (c.sees
        ? `<div class="grid2 coal-grid"><div class="panel">${chatPanel(c)}</div><div class="panel">${sharedPanel(c)}</div></div>${jobsHTML(c)}${logHTML(c)}`
        : `<div class="empty"><b>${t('coal.hiddenH')}</b>${t('coal.hiddenP')}</div>`);
    }
    return `<section class="band"><div class="wrap">${intro}${body}</div></section>`;
  };

  // ---------- handelingen ----------
  const find = el => K.byId[el.dataset.c];
  const alertOf = el => find(el)?.alerts?.find(a => a.id === el.dataset.id);
  A['coal-pick'] = el => { K.sel = el.dataset.id; store.set('coalition', K.sel); render(); };
  A['coal-channel'] = el => { K.channel = el.dataset.id; render(); };
  A['coal-new'] = () => openForm({
    title: t('coal.new'), submit: t('coal.create'),
    body: fld('f-name', t('coal.name'), `<input id="f-name" name="name" required minlength="2" maxlength="40" placeholder="${esc(t('coal.namePh'))}">`, t('coal.newHint')),
    async onSubmit(fd) {
      const r = await post({ action: 'create', name: fd.name });
      K.sel = r.coalition.id; store.set('coalition', K.sel);
      location.hash = 'coalitie';
      toast(t('coal.created'));
    }
  });
  A['coal-code'] = () => openForm({
    title: t('coal.enterCode'), submit: t('coal.joinBtn'),
    body: fld('f-code', t('coal.code'), `<input id="f-code" name="code" required maxlength="200" autocomplete="off" spellcheck="false" placeholder="${esc(location.origin)}/c/…">`, t('coal.joinHint')),
    async onSubmit(fd) {
      const r = await post({ action: 'join', code: fd.code });
      K.sel = r.coalition.id; store.set('coalition', K.sel);
      location.hash = 'coalitie';
      toast(t('coal.joined', { name: r.coalition.name }));
    }
  });
  // Een week vooruit zijn seconden ruis.
  const until = r => when(r.until).replace(/:\d\d$/, '');
  // De link met een kant-en-klaar bericht. Rechte haken horen bij de opmaak van Travian; in een naam zouden ze de link breken.
  function inviteBox(c, r) {
    const plain = s => String(s || '').replace(/[[\]]/g, ''), us = c.members.find(m => m.id === c.me) || {}, url = location.origin + '/c/' + r.code;
    openForm({ title: t('coal.invite'), submit: '', body: `<div class="invite"><p>${t('coal.linkP')}</p>${demo ? `<p class="note small">${t('coal.linkDemo')}</p>` : ''}
      ${fld('inv-link', t('coal.code'), `<input id="inv-link" readonly value="${esc(url)}">`, t('coal.codeUntil', { when: esc(until(r)) }))}
      <div class="row">${btn('invite-link', icon('kopie') + t('invite.copyLink'), 'small')}</div>
      ${fld('inv-text', t('invite.message'), `<textarea id="inv-text" rows="9">${esc(t('coal.linkText', { host: plain(us.name || us.tag), name: plain(c.name), url, when: until(r) }))}</textarea>`, t('coal.linkTip'))}
      <div class="row">${btn('invite-text', icon('kopie') + t('invite.copyText'), 'primary')}</div></div>` });
  }
  A['coal-invite'] = async el => {
    const r = await post({ id: el.dataset.c, action: 'invite' });
    inviteBox(K.byId[el.dataset.c], r);
  };
  A['coal-copy'] = el => { const c = find(el), r = c?.invites?.find(r => r.key === el.dataset.id); if (r) inviteBox(c, r); };
  A['coal-uninvite'] = el => post({ id: el.dataset.c, action: 'uninvite', target: el.dataset.id });
  A['coal-rename'] = el => {
    const c = find(el);
    openForm({ title: t('coal.rename'), body: fld('f-name', t('coal.name'), `<input id="f-name" name="name" required minlength="2" maxlength="40" value="${esc(c.name)}">`),
      onSubmit: fd => post({ id: c.id, action: 'rename', name: fd.name }) });
  };
  A['coal-leave'] = async el => {
    const c = find(el);
    if (!await confirmBox(t('coal.leaveH', { name: c.name }), t('coal.leaveP'), t('coal.leave'))) return;
    await post({ id: c.id, action: 'leave' });
    toast(t('coal.left'));
  };
  A['coal-remove'] = async el => {
    const c = find(el), m = c.members.find(z => z.id === el.dataset.id);
    if (!await confirmBox(t('coal.removeH', { tag: m?.tag || '?' }), t('coal.removeP'), t('action.remove'))) return;
    await post({ id: c.id, action: 'remove', target: el.dataset.id });
  };
  CHG['coal-access'] = el => { el.blur(); post({ id: el.dataset.c, action: 'access', access: el.value }).catch(e => { toast(e.message, 'err'); render(); }); };
  A['coal-unpost'] = el => post({ id: el.dataset.c, action: 'unpost', target: el.dataset.id });
  async function share(kind, ref, targets) {
    const run = async id => { await post({ id, action: 'share', kind, ref }); toast(t('coal.sharedToast')); };
    if (targets.length === 1) {
      if (await confirmBox(t('coal.shareH'), t('coal.shareP', { name: targets[0].name }), t('coal.share'))) await run(targets[0].id);
      return;
    }
    openForm({ title: t('coal.shareH'), submit: t('coal.share'),
      body: fld('f-coal', t('coal.which'), `<select id="f-coal" name="coal">${targets.map(c => opt(c.id, c.name)).join('')}</select>`, t('coal.shareHint')),
      onSubmit: fd => run(fd.coal) });
  }
  A['coal-share'] = el => share(el.dataset.kind, el.dataset.id, shareTargets(el.dataset.kind, el.dataset.id));
  A['coal-share-pick'] = el => {
    const c = find(el);
    const own = [...list('defense').filter(d => ownOpen('defense', d) && mayShare('defense', d)).map(d => ['defense', d, t('coal.pickCall', { name: d.vName || t('common.village'), xy: xy(d.x, d.y), when: when(d.arrival) })]),
      ...list('ops').filter(o => ownOpen('op', o) && mayShare('op', o)).map(o => ['op', o, t('coal.pickOp', { name: o.name, when: when(o.landing) })])]
      .filter(([k, d]) => !copies(k, d.id).some(s => s.c.id === c.id));
    openForm({ title: t('coal.shareIn', { name: c.name }), submit: t('coal.share'),
      body: fld('f-item', t('coal.what'), `<select id="f-item" name="item">${own.map(([k, d, l]) => opt(k + ':' + d.id, l)).join('')}</select>`, t('coal.shareHint')),
      async onSubmit(fd) {
        const [kind, ref] = String(fd.item).split(':');
        await post({ id: c.id, action: 'share', kind, ref });
        toast(t('coal.sharedToast'));
      } });
  };
  A['coal-unshare'] = async el => {
    if (!await confirmBox(t('coal.unshareH'), t('coal.unshareP'), t('coal.unshare'))) return;
    await post({ id: el.dataset.c, action: 'unshare', alert: el.dataset.id });
  };
  A['coal-help'] = el => {
    const c = find(el), a = alertOf(el);
    if (!a) return;
    helpForm({ ...a }, S.me, null, data => post({ id: c.id, action: 'pledge', alert: a.id, data }));
  };
  A['coal-join'] = el => {
    const c = find(el), a = alertOf(el);
    if (!a) return;
    joinForm({ ...a, kind: a.type }, S.me, data => post({ id: c.id, action: 'pledge', alert: a.id, data }));
  };
  A['coal-sent'] = async el => {
    const r = await post({ id: el.dataset.c, action: 'sent', target: el.dataset.id, sent: true });
    const p = r.coalition?.pledges?.find(p => p.id === el.dataset.id), a = p?.eta && r.coalition.alerts.find(a => a.id === p.alertId);
    if (a) toast(t(p.eta > a.arrival ? 'toast.sentLate' : 'toast.sentEta', { clock: C.fmtClock(p.eta, tz()) }), p.eta > a.arrival ? 'err' : '');
  };
  A['coal-unpledge'] = async el => {
    if (!await confirmBox(t('action.confirmDel'), t('coal.unpledgeP'), t('action.remove'))) return;
    await post({ id: el.dataset.c, action: 'unpledge', target: el.dataset.id });
  };

  // ---------- kaart ----------
  const markLabel = k => k === 'plek' ? t('coal.mark.plek') : t('mark.' + k);
  const markTag = k => k === 'gevaar' ? 'alarm' : k === 'doel' ? 'nap' : '';
  // Gedeelde markeringen van alle coalities, één per plek.
  function mapMarks() {
    const seen = new Set(), out = [];
    for (const c of all()) {
      for (const m of c.marks || []) {
        const key = m.x + '|' + m.y;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ ...m, _c: c.id, _name: c.name });
      }
    }
    return out;
  }
  const mayUnmark = m => m.from === K.team && (m.mid === S.me || isLead());
  function mapSvg(on) {
    const shapes = [], labels = [];
    if (!enabled || !on) return { shapes, labels };
    for (const m of mapMarks()) {
      shapes.push(`<path class="coalmark ${m.kind}" d="M${m.x} ${-m.y - 0.95}l.95 .95-.95 .95-.95-.95z"><title>${esc('[' + (m.tag || '') + '] ' + markLabel(m.kind) + (m.label ? ' · ' + m.label : '') + ' ' + xy(m.x, m.y))}</title></path>`);
      labels.push(`<text class="lbl coal" data-order="4" x="${m.x}" y="${-m.y}" text-anchor="middle">${esc('[' + (m.tag || '?') + ']')}</text>`);
    }
    return { shapes, labels };
  }
  function tileInfo(sel) {
    if (!enabled || !sel) return '';
    return mapMarks().filter(m => m.x === sel.x && m.y === sel.y).map(m => `<p style="margin-top:8px">${tag(m.tag)} <span class="tag ${markTag(m.kind)}">${esc(markLabel(m.kind))}</span> ${esc(m.label || '')}
      <span class="muted small">· ${esc(m.who)} · ${esc(m._name)}</span>${mayUnmark(m) ? ' ' + btn('coal-unmark', t('action.remove'), 'small quiet', `data-c="${m._c}" data-id="${esc(m.id)}"`) : ''}</p>`).join('');
  }
  function tileAction(sel) {
    if (!enabled || !sel || !sees() || mapMarks().some(m => m.x === sel.x && m.y === sel.y) || Math.max(Math.abs(sel.x), Math.abs(sel.y)) > 200) return '';
    return btn('coal-mark', icon('coalitie') + t('coal.markBtn'), '', `data-x="${sel.x}" data-y="${sel.y}"`);
  }
  function marksHTML(c) {
    const items = [...(c.marks || [])].sort((a, b) => b.at - a.at);
    return `<div class="section-title coal-sub"><h3>${t('coal.onMap')}</h3><a class="btn small" href="#kaart">${icon('kaart')}${t('nav.map')}</a></div>
      ${items.length ? `<ul class="coal-marks">${items.map(m => `<li>${tag(m.tag)} <span class="tag ${markTag(m.kind)}">${esc(markLabel(m.kind))}</span> ${mapGo(m.x, m.y)} ${esc(m.label || '')} <small class="muted">· ${esc(m.who)}</small>
        ${mayUnmark(m) ? btn('coal-unmark', icon('dicht'), 'small quiet', `data-c="${c.id}" data-id="${esc(m.id)}" aria-label="${t('action.remove')}"`) : ''}</li>`).join('')}</ul>` : `<p class="muted small">${t('coal.noMarks')}</p>`}`;
  }
  A['coal-mark'] = el => {
    const x = Number(el.dataset.x), y = Number(el.dataset.y);
    const targets = all().filter(c => c.sees);
    const kinds = isLead() ? ['doel', 'gevaar', 'plek'] : ['plek'];
    openForm({
      title: t('coal.markTitle', { xy: xy(x, y) }), submit: t('action.save'),
      body: (targets.length > 1 ? fld('f-coal', t('coal.which'), `<select id="f-coal" name="coal">${targets.map(c => opt(c.id, c.name)).join('')}</select>`) : '')
        + fld('f-kind', t('form.kind'), `<select id="f-kind" name="kind">${kinds.map(k => opt(k, markLabel(k), kinds[0])).join('')}</select>`, t('coal.markHint'))
        + fld('f-label', t('form.note'), `<input id="f-label" name="label" maxlength="80">`),
      async onSubmit(fd) {
        await post({ id: fd.coal || targets[0].id, action: 'mark', x, y, kind: fd.kind, label: fd.label || '' });
        toast(t('coal.marked'));
      }
    });
  };
  A['coal-unmark'] = el => post({ id: el.dataset.c, action: 'unmark', target: el.dataset.id });

  // ---------- elders in het hoofdkwartier ----------
  function badge() {
    if (!enabled) return 0;
    return all().reduce((n, c) => n + unread(c), 0) + partner('defense').filter(x => !x.pledges.some(mine)).length;
  }
  function feed() {
    if (!enabled) return [];
    const out = [];
    for (const { a, pledges } of partner('defense')) {
      const own = pledges.filter(p => mine(p) && !p.sent);
      if (own.length) for (const p of own) out.push({ ic: 'verdediging', href: '#verdediging/' + a.id, t: p.sendAt, title: t('coal.feedSend', { tag: a.tag || '', name: a.vName || '' }), sub: troopsOf(p), small: when(p.sendAt), past: t('common.late') });
      else out.push({ ic: 'coalitie', href: '#verdediging/' + a.id, t: a.arrival, title: t('coal.feedCall', { tag: a.tag || '', name: a.vName || t('common.village'), xy: xy(a.x, a.y) }), sub: tn(pledges.length, 'coal.pledgeOne', 'coal.pledgeMany'), small: when(a.arrival), past: t('common.now') });
    }
    for (const { a, pledges } of partner('op')) {
      for (const p of pledges.filter(p => mine(p) && !p.sent)) {
        const tm = partTimes(a, p);
        out.push({ ic: 'aanvallen', href: '#aanvallen', t: tm.send, title: t('feed.departFor', { name: a.name }), sub: (a.tag ? '[' + a.tag + '] ' : '') + troopsOf(p), small: t('feed.departSmall', { when: when(tm.send) }), past: t('common.late') });
      }
    }
    const unreadN = all().reduce((n, c) => n + unread(c), 0);
    if (unreadN) out.push({ ic: 'coalitie', href: '#coalitie', t: null, title: tn(unreadN, 'coal.feedMsgOne', 'coal.feedMsgMany'), sub: all().filter(unread).map(c => c.name).join(' · '), small: t('nav.coalition') });
    return out;
  }
  // Spelallianties van partners: de kaart toont ze als bondgenoot.
  function partnerAids() {
    const out = new Set();
    for (const c of all()) for (const m of c.members) if (m.id !== K.team && m.aid > 0) out.add(Number(m.aid));
    return out;
  }
  // Wat eigen leden aan partners beloofden. Die troepen zijn niet vrij voor een eigen oproep.
  const ownPledges = () => all().flatMap(c => (c.pledges || []).filter(p => p.from === K.team && p.eta).map(p =>
    ({ ...p, memberId: p.mid, callId: p.alertId, arrival: (c.alerts || []).find(a => a.id === p.alertId)?.arrival || 0 })));
  // Na een eigen wijziging aan een gedeelde oproep of operatie de kopie meteen bijwerken.
  function touched(ops) {
    if (enabled && K.loaded && ops.some(o => (o.col === 'defense' && copies('defense', o.id).length) || (o.col === 'ops' && copies('op', o.id).length))) load();
  }
  if (enabled) setInterval(() => { if (!document.hidden && me().approved) load(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (enabled && !document.hidden && K.loaded) load(); });

  return { jobs: () => K.loaded ? all().map(jobsHTML).join('') : '', load, mapSvg, tileInfo, tileAction, sharedNote, shareButton, defenseRows, waveRows, externalHelp: ref => external('defense', ref), ownPledges, partnerCard, partnerSection, refreshChat, badge, feed, partnerAids, touched,
    mounted() { const log = $('#coal-log'); if (log) log.scrollTop = log.scrollHeight; } };
}
