// War Room: alles wat de leiding tijdens een oorlog in één blik moet zien, met directe acties per aangevallen dorp.
// Het rekenwerk staat in war.js. Er staat niets op het scherm wat deze rol elders niet ook al mag zien.
import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, tn } from './i18n.js';
import { warTargets, travelling, dayLanes } from './war.js';

const HOUR = 3600000, SPANS = [3, 12, 24];
const MARK_ICON = { attack: 'verdediging', landing: 'aanvallen', help: 'troepen', late: 'troepen', send: 'pijl', crop: 'grondstoffen' };

export function installWar(x) {
  const { S, V, A, store, esc, icon, N, list, members, mname, xy, when, tz, cd, openDefense, openOps, partTimes, helpValue, cropNow, CO, THREATS, PLAN, mapGo, pace, focusButton, button, empty, section, link, render } = x;
  S.war = { sel: null, span: SPANS.includes(Number(store.get('war.span'))) ? Number(store.get('war.span')) : 12 };
  S.warMap = { cx: 0, cy: 0, span: 40, key: null };
  const spot = p => p.x + '|' + p.y;
  const who = p => p.who ? p.who + (p.tag ? ' [' + p.tag + ']' : '') : mname(p.memberId || p.by);
  const place = g => `${esc(g.name || t('common.village'))} ${xy(g.x, g.y)}`;
  const clock = at => C.fmtClock(at, tz()).slice(0, 5);
  const needLabel = kind => ['inf', 'cav', 'mix'].includes(kind) ? t(kind === 'mix' ? 'th.points' : 'def.vs.' + kind) : kind === 'crop' ? t('need.graan') : t('common.defenders');

  // Eén momentopname per scherm: kaart, lijst en tijdlijn rekenen met dezelfde cijfers.
  let board = null;
  function snapshot() {
    const now = serverNow(), calls = openDefense(), crops = cropNow(), targets = warTargets(THREATS.prepare(calls), crops);
    const moving = travelling(calls, d => [...list('defense_resp').filter(r => r.callId === d.id), ...CO.externalHelp(d.id)], now);
    const waves = o => list('ops_part').filter(p => p.opId === o.id).map(p => ({ ...p, send: partTimes(o, p).send }));
    const lanes = dayLanes({ targets, moving, ops: openOps(), waves, crops, names: c => c.r.vName || c.r.name || '', now, span: S.war.span * HOUR });
    if (S.war.sel && !targets.some(g => g.key === S.war.sel)) S.war.sel = null;
    return board = { now, calls, targets, crops, moving, lanes, sources: PLAN.pool({ calls, now }), dry: [...crops.values()].filter(c => c.net < 0 && c.emptyAt < now + 24 * HOUR).sort((a, b) => a.emptyAt - b.emptyAt) };
  }

  // ---- kaart ----
  function fit(force) {
    const b = board || snapshot(), key = b.targets.map(g => g.key).join(' ');
    if (!force && S.warMap.key === key) return;
    const pts = b.targets.length ? [...b.targets, ...b.moving.filter(m => m.p.fx != null).map(m => ({ x: m.p.fx, y: m.p.fy }))] : members().flatMap(m => m.vills);
    S.warMap.key = key;
    if (!pts.length) return;
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    Object.assign(S.warMap, { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, span: Math.min(180, Math.max(22, x1 - x0 + 10, (y1 - y0 + 8) * 1.7)) });
  }
  function mapSvg() {
    const b = board, out = [], labels = [];
    if (!b) return '';
    for (const s of b.sources) if (!s.reason) out.push(`<circle class="force def" cx="${s.r.x}" cy="${-s.r.y}" r="${(0.75 + Math.min(1, Math.sqrt((s.points?.defInf || s.amount * 40)) / 300)).toFixed(2)}"/>`);
    for (const { d, p, state, late } of b.moving) {
      if (p.fx == null || p.fy == null || state === 'missed') continue;
      out.push(`<line class="aid ${state}${late ? ' late' : ''}" x1="${p.fx}" y1="${-p.fy}" x2="${d.x}" y2="${-d.y}"/>`);
      if (state !== 'road') continue;
      const f = Math.min(1, Math.max(0, (b.now - p.sendAt) / Math.max(1, p.eta - p.sendAt)));
      out.push(`<circle class="aid-dot" cx="${(p.fx + (d.x - p.fx) * f).toFixed(2)}" cy="${(-p.fy - (d.y - p.fy) * f).toFixed(2)}" r=".38"/>`);
    }
    for (const g of b.targets) {
      out.push(`<circle class="ring war ${g.priority}${S.war.sel === g.key ? ' sel' : ''}" cx="${g.x}" cy="${-g.y}" r="${S.war.sel === g.key ? 1.9 : 1.5}"/>`);
      labels.push(`<text class="lbl war-lbl" data-order="-1" x="${g.x}" y="${-g.y}" text-anchor="middle">${esc(g.name || xy(g.x, g.y))} · ${clock(g.first)}</text>`);
    }
    return out.join('') + labels.join('');
  }
  // Een klik kiest het dichtstbijzijnde doel. Naast een doel opent dat vak op de gewone kaart.
  function pick(tile) {
    const near = (board?.targets || []).map(g => ({ g, d: C.dist(g, tile) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d <= Math.max(1.5, S.warMap.span / 22)) return choose(near.g.key);
    A.goto({ dataset: { x: tile.x, y: tile.y } });
  }
  function choose(key, focus) {
    S.war.sel = S.war.sel === key ? null : key;
    render();
    if (focus) document.querySelector(`[data-act="war-pick"][data-id="${key}"]`)?.focus({ preventScroll: true });
    else document.querySelector('.war-target.on')?.scrollIntoView({ block: 'nearest' });
  }
  A['war-pick'] = el => {
    const g = board?.targets.find(g => g.key === el.dataset.id);
    if (g && S.war.sel !== g.key) Object.assign(S.warMap, { cx: g.x, cy: g.y });
    choose(el.dataset.id, true);
  };
  A['war-fit'] = () => { fit(true); render(); };
  A['war-span'] = el => { S.war.span = Number(el.dataset.id); store.set('war.span', S.war.span); render(); document.querySelector(`[data-act="war-span"][data-id="${S.war.span}"]`)?.focus(); };
  const mapBox = () => `<div class="mapwrap war-map"><svg class="map" id="map-war" role="img" tabindex="0" aria-label="${t('war.mapAria')}" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + -"></svg>
    <div class="mapctl"><button type="button" data-act="zoom" data-map="war" data-d="-1" aria-label="${t('map.zoomIn')}">${icon('plus')}</button><button type="button" data-act="zoom" data-map="war" data-d="1" aria-label="${t('map.zoomOut')}">${icon('min')}</button><button type="button" data-act="war-fit" aria-label="${t('war.fit')}" title="${t('war.fit')}">${icon('scherm')}</button></div>
    <div class="maptip" role="status" hidden></div><div class="mapinfo" id="mapinfo-war" hidden></div></div>
    <div class="legend war-legend"><span class="k-attack">${t('war.legendAttack')}</span><span class="k-help">${t('war.legendHelp')}</span><span class="k-free">${t('war.legendFree')}</span></div>`;

  // ---- doelen ----
  function targetCard(g) {
    const on = S.war.sel === g.key, calls = g.rows.map(r => r.d), help = board.moving.filter(m => spot(m.d) === g.key), count = s => help.filter(m => m.state === s).length;
    const state = [count('there') && t('war.there', { n: count('there') }), count('road') && t('war.road', { n: count('road') }), count('planned') && t('war.planned', { n: count('planned') })].filter(Boolean).join(' · ');
    const gaps = Object.entries(g.gaps).map(([kind, v]) => `<div class="war-gap"><span>${needLabel(kind)}</span><b class="${v.missing ? 'short' : 'ok'}">${v.missing ? t('war.lack', { n: N(v.missing) }) : t('def.enough')}</b>
      <div class="meter"><i style="width:${Math.min(100, v.total * 100 / v.target)}%"></i></div></div>`).join('');
    const dry = g.crop && g.crop.net < 0 && g.crop.emptyAt < g.last + 24 * HOUR;
    return `<article class="war-target ${g.priority}${on ? ' on' : ''}">
      <button type="button" class="war-head" data-act="war-pick" data-id="${esc(g.key)}" aria-pressed="${on}"><span><b>${place(g)}</b><small>${esc(mname(g.owner))} · ${tn(calls.length, 'war.attackOne', 'war.attacks')} · ${tn(g.waves, 'count.wave', 'count.waves')}</small></span>
        <span class="queue-time">${cd(g.first, t('common.now'))}<small>${t('th.priority.' + g.priority)}</small></span></button>
      ${gaps || `<p class="muted small">${t('def.unknownNeed')}</p>`}
      <p class="small war-help">${state || t('war.noHelp')}${g.missed ? ` · <b class="short">${t('war.missed', { n: g.missed })}</b>` : ''}${PLAN.asked(calls)}</p>
      ${dry ? `<p class="small call-warn">${icon('grondstoffen')}<span>${g.crop.emptyAt <= board.now ? t('def.cropNow') : t('def.cropEmpty', { when: `<b>${esc(when(g.crop.emptyAt))}</b>` })}</span></p>` : ''}
      <div class="row">${calls.length > 1 ? calls.map(d => `<a class="btn small" href="#verdediging/${esc(d.id)}">${t('war.openAt', { when: clock(d.arrival) })}</a>`).join('') : `<a class="btn small" href="#verdediging/${esc(calls[0].id)}">${t('war.open')}</a>`}
        ${PLAN.button(calls)}${button('copy-call', icon('kopie') + t('def.helpMsg'), 'small', calls[0].id)}${CO.shareButton('defense', calls.find(d => CO.shareButton('defense', d)) || calls[0])}</div></article>`;
  }

  // ---- tijdlijn ----
  function markText(m, lane) {
    const name = m.who ? esc(who(m.who)) : '';
    return `${clock(m.at)} · ` + ({ attack: () => t('war.mAttack', { waves: tn(m.n, 'count.wave', 'count.waves') }), landing: () => t('war.mLanding'), help: () => t('war.mHelp', { name }), late: () => t('war.mLate', { name }), send: () => t('war.mSend', { name }), crop: () => t('war.mCrop') })[m.kind]();
  }
  function track(lane, now, span) {
    const groups = [];
    for (const m of lane.marks) {
      const at = Math.min(99, Math.max(0.5, (m.at - now) * 100 / span)), last = groups.findLast(g => g.kind === m.kind);
      if (last && at - last.at < 2.2) last.marks.push(m); else groups.push({ kind: m.kind, at, marks: [m] });
    }
    return groups.map(g => {
      const text = g.marks.map(m => markText(m, lane)).join('\n'), id = g.marks[0].id, href = lane.type === 'op' ? '#aanvallen' : g.kind === 'crop' ? '#grondstoffen' : '#verdediging/' + id;
      return `<a class="mk ${g.kind}" style="left:${g.at.toFixed(2)}%" href="${esc(href)}" title="${text}" aria-label="${text}">${icon(MARK_ICON[g.kind])}${g.marks.length > 1 ? `<b>${g.marks.length}</b>` : ''}</a>`;
    }).join('');
  }
  function timelineHTML() {
    const { lanes, now } = board, span = S.war.span * HOUR, step = { 3: 0.5, 12: 2, 24: 4 }[S.war.span] * HOUR, off = tz() * 60000, ticks = [];
    for (let at = Math.ceil((now + off) / step) * step - off; at < now + span; at += step) ticks.push(at);
    const grid = ticks.map(at => `<i style="left:${((at - now) * 100 / span).toFixed(2)}%"></i>`).join('');
    const choice = `<div class="switcher" role="group" aria-label="${t('war.timeline')}">${SPANS.map(h => button('war-span', t('war.hours', { n: h }), 'small', String(h), `aria-pressed="${S.war.span === h}"`)).join('')}</div>`;
    return `<div class="panel war-time">${section(t('war.timeline'), choice)}${lanes.length ? `<div class="lanes">
      <div class="lane axis" aria-hidden="true"><span></span><div class="track">${ticks.map(at => `<span style="left:${((at - now) * 100 / span).toFixed(2)}%">${clock(at)}</span>`).join('')}</div></div>
      ${lanes.map(l => `<div class="lane ${l.type}"><span class="lane-name"><b>${esc(l.name || xy(l.x, l.y))}</b><small>${xy(l.x, l.y)}</small></span><div class="track">${grid}${track(l, now, span)}</div></div>`).join('')}</div>
      <div class="lane-legend">${[['attack', 'kAttack'], ['send', 'kSend'], ['help', 'kHelp'], ['late', 'kLate'], ['crop', 'kCrop'], ...(lanes.some(l => l.marks?.some(m => m.kind === 'landing')) ? [['landing', 'kLanding']] : [])].map(([k, key]) => `<span><i class="mk ${k}">${icon(MARK_ICON[k])}</i>${t('war.' + key)}</span>`).join('')}</div>`
      : empty(t('war.noTimeline', { n: S.war.span }))}</div>`;
  }

  // ---- onderweg, vrij en graan ----
  function movingHTML() {
    const rows = board.moving.filter(m => m.state !== 'there').sort((a, b) => (a.state === 'missed' ? 0 : a.state === 'planned' ? a.p.sendAt : a.p.eta) - (b.state === 'missed' ? 0 : b.state === 'planned' ? b.p.sendAt : b.p.eta));
    const tone = { road: 'ally', planned: 'dim', missed: 'alarm' };
    return `<div class="panel">${section(t('war.travel'), `<span class="counter">${rows.length}</span>`)}${rows.length ? rows.slice(0, 12).map(({ d, p, state, late }) => `<a class="report-row" href="#verdediging/${esc(d.id)}"><span><b>${esc(who(p))}</b><small>→ ${esc(d.vName || xy(d.x, d.y))} · ${p.crop > 0 && !p.units ? N(p.crop) + ' ' + t('need.graan').toLowerCase() : N(helpValue(p, d.vs || 'mix')) + ' ' + t('war.points')}</small></span>
      <span class="r"><span class="tag ${late ? 'alarm' : tone[state]}">${t(late && state !== 'missed' ? 'war.sLate' : 'war.s.' + state)}</span><small>${state === 'missed' ? esc(when(p.sendAt)) : cd(state === 'planned' ? p.sendAt : p.eta, t('common.now'))}</small></span></a>`).join('') : empty(t('war.noTravel'))}</div>`;
  }
  function freeHTML() {
    const free = board.sources.filter(s => !s.reason).sort((a, b) => (b.points?.defInf || 0) + (b.points?.defCav || 0) - (a.points?.defInf || 0) - (a.points?.defCav || 0)), why = new Map();
    for (const s of board.sources) if (s.reason && s.reason !== 'empty') why.set(s.reason, (why.get(s.reason) || 0) + 1);
    return `<div class="panel">${section(t('home.pool'), link('troepen', t('nav.troops')))}${free.length ? free.slice(0, 8).map(s => `<div class="report-row"><span><b>${esc(s.m.name)}</b><small>${esc(s.r.vName || t('common.village'))} ${mapGo(s.r.x, s.r.y)}${s.sitter ? ' · ' + t('war.viaSitter', { name: esc(mname(s.sitter)) }) : ''}</small></span>
      <span class="r"><b class="num">${s.points ? `${N(s.points.defInf)} / ${N(s.points.defCav)}` : N(s.amount)}</b><small>${s.points ? t('war.infCav') : t('common.defenders')}</small></span></div>`).join('') : empty(t('war.noFree'), t('war.noFreeSub'))}
      ${free.length > 8 ? `<p class="muted small">${t('home.more', { n: free.length - 8 })}</p>` : ''}
      ${why.size ? `<p class="muted small war-why">${t('war.notCounted')} ${[...why].map(([k, n]) => `${t('war.why.' + k)} (${n})`).join(', ')}.</p>` : ''}</div>`;
  }
  function cropHTML() {
    return `<div class="panel">${section(t('home.crops'), link('grondstoffen', t('nav.resources')))}${board.dry.length ? board.dry.slice(0, 8).map(c => `<div class="report-row"><span><b>${esc(c.r.vName || c.r.name || t('common.village'))}</b><small>${mapGo(c.x, c.y)} · ${t('home.cropSub', { n: N(Math.round(c.present)), net: N(c.net) })}${c.old ? ' · ' + t('home.cropOld') : ''}</small></span>
      <span class="r">${cd(c.emptyAt, t('home.cropGone'))}<small>${esc(when(c.emptyAt))}</small></span></div>`).join('') : empty(t('home.noCrops'), t('home.noCropsSub'))}</div>`;
  }

  V.oorlog = () => {
    const b = snapshot(), now = b.now;
    fit();
    const points = kinds => b.targets.reduce((n, g) => n + kinds.reduce((m, k) => m + (g.gaps[k]?.missing || 0), 0), 0), lack = points(['inf', 'cav', 'mix']), heads = points(['units']);
    const worth = states => b.moving.filter(m => states.includes(m.state) && !m.late).reduce((n, { d, p }) => n + helpValue(p, d.vs || 'mix'), 0);
    const free = k => b.sources.reduce((n, s) => n + (s.reason ? 0 : s.points?.[k] || 0), 0), first = b.targets.length ? Math.min(...b.targets.map(g => g.first > now ? g.first : Infinity)) : Infinity;
    const stat = (label, value, small = '', cls = '') => `<div class="${cls}"><small>${label}</small><b>${value}</b><span>${small}</span></div>`;
    const waves = b.targets.reduce((n, g) => n + g.waves, 0);
    return `<section class="band war"><div class="wrap">
      ${x.EG.alarms()}<div class="head"><h1>${t('nav.war')}</h1>${focusButton()}${x.EG.alarmButton()}${button('paste-incoming', icon('kopie') + t('troops.paste'))}${button('def-new', icon('verdediging') + t('dash.reportAttack'), 'alarm')}
        <p class="war-live${S.online ? '' : ' off'}"><i></i>${S.online ? t('war.live', { n: pace() / 1000 }) : t('server.offline')}</p></div>
      <div class="war-stats">
        ${stat(t('war.sAttacks'), N(b.calls.filter(d => d.arrival > now).length), t('war.sOn', { v: tn(b.targets.length, 'find.village', 'find.villages'), w: tn(waves, 'count.wave', 'count.waves') }), b.targets.length ? 'hot' : '')}
        ${stat(t('war.sFirst'), Number.isFinite(first) ? cd(first, t('common.now')) : '–', Number.isFinite(first) ? esc(when(first)) : t('war.calm'))}
        ${stat(t('war.sLack'), N(lack), heads ? t('war.sHeads', { n: N(heads) }) : t('war.points'), lack || heads ? 'hot' : 'good')}
        ${stat(t('war.sRoad'), N(worth(['road', 'there'])), t('war.sPlanned', { n: N(worth(['planned'])) }))}
        ${stat(t('home.pool'), N(free('defInf')), t('war.sFree', { n: N(free('defCav')) }))}
        ${stat(t('war.sCrop'), N(b.dry.length), t('war.sCropSub'), b.dry.length ? 'hot' : '')}
      </div>
      <div class="war-grid"><div class="panel">${mapBox()}</div>
        <div class="war-list">${PLAN.bar(b.calls)}${b.targets.map(targetCard).join('') || `<div class="panel">${empty(t('war.none'), t('home.calmSub'))}</div>`}</div></div>
      ${timelineHTML()}
      ${PLAN.ordersHTML()}
      <div class="war-three">${movingHTML()}${freeHTML()}${cropHTML()}</div>
    </div></section>`;
  };
  return { mapSvg, pick, view: () => S.warMap };
}
