// Wereld: statistieken van de hele spelwereld, veroveringen, allianties opzoeken, een volglijst en
// regio's op speciale werelden. Alles uit de openbare dagkaarten (map.sql); geen spelsessie.
import * as C from './calc.js';
import { t, tn, tribeLabel } from './i18n.js';
import { worldNow, worldTrend, delta, allyRows, playerRows, conquestList, conquestTotals, allyProfile, watchEvents, regionRows } from './worldstats.js';

export function installWorld(x) {
  const { S, V, A, CHG, $, esc, icon, N, list, add, remove, canCreate, canEdit, settings, relations, mapGo, xy, dateLabel, toast, render, meInfo, activityTag, when } = x;
  const W = S.worldv = { tab: 'stats', aid: null, period: 7, q: '' };
  const signed = n => n == null ? '–' : (n > 0 ? '+' : n < 0 ? '−' : '±') + N(Math.abs(n));
  const dtag = n => n == null ? '<span class="muted">–</span>' : `<span class="num ${n > 0 ? 'up' : n < 0 ? 'down' : 'muted'}">${signed(n)}</span>`;
  const today = () => S.world?.day || new Date().toISOString().slice(0, 10);
  const daysAgo = n => new Date(Date.parse(today() + 'T00:00:00Z') - n * 86400000).toISOString().slice(0, 10);
  const own = () => Number(settings().aid) || 0;
  const tagBtn = (aid, tag) => aid ? `<button type="button" class="link-button" data-act="w-ally" data-aid="${aid}">${esc('[' + (tag || '?') + ']')}</button>` : `<span class="muted">${t('common.noAlly')}</span>`;
  function relTag(aid) {
    if (!aid || !S.idx) return '';
    if (aid === own()) return `<span class="tag ally">${t('world.ours')}</span>`;
    const v = S.idx.byAid.get(aid)?.villages[0];
    const r = v ? relations()(v) : 'other';
    return ['ally', 'nap', 'enemy'].includes(r) ? `<span class="tag ${r === 'enemy' ? 'alarm' : r === 'ally' ? 'ally' : ''}">${t('world.rel.' + r)}</span>` : '';
  }
  const conquests = () => conquestList(S.world?.hist);
  const ourHomes = () => meInfo().vills.length ? meInfo().vills : [];
  const allyVillages = () => {
    const a = S.idx?.byAid.get(own());
    return a ? a.villages : ourHomes();
  };

  // ---------- volglijst ----------
  const watched = () => list('watch').sort((a, b) => a.at - b.at);
  const eventsFor = w => watchEvents(w, { changes: S.world?.changes || [], conquests: conquests(), growth: S.world?.growth || {}, idx: S.idx, today: today() });
  const eventText = (e) => t('watch.ev.' + e.type, { who: e.who || '', village: e.village || '', other: e.other || '', tag: e.tag || e.otherTag || '', n: N(Math.abs(e.n || 0)) });
  function watchStats(w) {
    if (!S.idx) return null;
    if (w.kind === 'player') {
      const p = S.idx.byUid.get(Number(w.uid));
      return p ? { name: p.player, tag: p.tag, aid: p.aid, pop: p.pop, villages: p.villages.length, at: p.cap || p.villages[0], g: S.world?.growth?.[p.uid] } : null;
    }
    const a = S.idx.byAid.get(Number(w.aid));
    if (!a) return null;
    const h = S.world?.hist?.allyHist?.[a.aid] || [];
    return { name: '[' + a.tag + ']', tag: a.tag, aid: a.aid, pop: a.pop, villages: a.villages.length, members: a.players.size, d1: h[0] == null ? null : a.pop - h[0], at: a.villages[0] };
  }
  function watchCard(w) {
    const s = watchStats(w), ev = eventsFor(w).slice(0, 6);
    const head = s ? `<h3>${w.kind === 'ally' ? tagBtn(s.aid, s.tag) : esc(s.name)} ${w.kind === 'player' && s.aid ? tagBtn(s.aid, s.tag) : ''}</h3>
      <p class="muted small">${w.kind === 'player' ? t('watch.player') : t('watch.ally')} · ${t('world.villagesN', { n: N(s.villages) })} · ${N(s.pop)} ${t('map.popShort')}${w.kind === 'ally' ? ' · ' + tn(s.members, 'world.memberOne', 'world.membersN') + ' · ' + t('world.day1', { d: signed(s.d1) }) : ''}</p>
      ${w.kind === 'player' ? `<p class="small" style="margin-top:4px">${activityTag(s.g)}</p>` : ''}`
      : `<h3>${esc(w.label)}</h3><p class="muted small">${t('watch.gone')}</p>`;
    return `<article class="panel wcard">${head}
      ${ev.length ? `<ul class="wevents">${ev.map(e => `<li><span class="tag ${['lost', 'gone', 'idle', 'idleMany', 'shrink', 'left'].includes(e.type) ? 'alarm' : ['took', 'new', 'joined'].includes(e.type) ? 'grow' : 'dim'}">${esc(e.day === today() ? t('watch.today') : dateLabel(e.day))}</span> ${esc(eventText(e))}${e.x != null ? ' ' + mapGo(e.x, e.y) : ''}</li>`).join('')}</ul>` : `<p class="muted small" style="margin-top:8px">${t('watch.quiet')}</p>`}
      ${w.note ? `<p class="small note" style="margin-top:8px">${esc(w.note)}</p>` : ''}
      <div class="row" style="margin-top:10px">${s?.at ? `<a class="btn small" href="#kaart" data-act="${w.kind === 'ally' ? 'map-focus' : 'goto'}" ${w.kind === 'ally' ? `data-aid="${s.aid}"` : `data-x="${s.at.x}" data-y="${s.at.y}"`}>${t('world.onMap')}</a>` : ''}
      ${canEdit('watch', w) ? `<button class="btn small quiet" type="button" data-act="w-unwatch" data-id="${w.id}">${t('watch.stop')}</button>` : ''}</div></article>`;
  }
  function watchHTML() {
    const ws = watched();
    return `<div class="panel" style="margin-bottom:16px"><form class="row" data-form="w-watch"><input class="search" name="q" list="dl-players" placeholder="${t('watch.ph')}" aria-label="${t('watch.ph')}" required><button class="btn primary" type="submit">${icon('plus')}${t('watch.add')}</button></form>
      <p class="muted small" style="margin-top:8px">${t('watch.lead')}</p></div>
      ${ws.length ? `<div class="grid2">${ws.map(watchCard).join('')}</div>` : `<div class="empty"><b>${t('watch.emptyH')}</b>${t('watch.emptyP')}</div>`}`;
  }
  async function follow(kind, id, label) {
    const data = kind === 'player' ? { kind, uid: Number(id), label: String(label).slice(0, 40) } : { kind, aid: Number(id), label: String(label).slice(0, 40) };
    await add('watch', data, null, true);
    toast(t('watch.added', { name: label }));
  }
  const isWatched = (kind, id) => list('watch').some(w => w.kind === kind && Number(kind === 'player' ? w.uid : w.aid) === Number(id));

  // ---------- statistieken ----------
  function spark(rows, key) {
    const pts = rows.filter(r => r[key] != null).slice(-14);
    if (pts.length < 2) return '';
    const vals = pts.map(r => r[key]), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
    const X = i => 2 + i * 116 / (pts.length - 1), Y = v => 26 - (v - lo) / span * 22;
    const d = pts.map((r, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(r[key]).toFixed(1)).join('');
    const last = pts.at(-1);
    return `<svg class="spark" viewBox="0 0 120 30" preserveAspectRatio="none" role="img" aria-label="${t('world.trendAria', { from: dateLabel(pts[0].day), to: dateLabel(last.day) })}">
      <path d="${d}"/><circle cx="${X(pts.length - 1)}" cy="${Y(last[key])}" r="2.4"/>
      ${pts.map((r, i) => `<rect x="${(X(i) - 116 / (pts.length - 1) / 2).toFixed(1)}" y="0" width="${(116 / (pts.length - 1)).toFixed(1)}" height="30"><title>${esc(dateLabel(r.day))}: ${N(r[key])}</title></rect>`).join('')}</svg>`;
  }
  function statsHTML() {
    const now = worldNow(S.idx), rows = worldTrend(S.world?.hist, today());
    const d1 = delta(now, rows, 1, today()), d7 = delta(now, rows, 7, today());
    const tile = (key, label) => `<div class="stat"><span class="stat-l">${label}</span><b class="stat-v num">${N(now[key])}</b>
      <span class="stat-d small">${d1 ? t('world.vsYesterday', { d: signed(d1[key]) }) : t('world.noHistory')}${d7 && d7.from !== d1?.from ? ' · ' + t('world.vsDay', { d: signed(d7[key]), day: dateLabel(d7.from) }) : ''}</span>${spark([...rows.filter(r => r.day < today()), { day: today(), ...now }], key)}</div>`;
    const allies = allyRows(S.idx, S.world?.hist?.allyHist), players = playerRows(S.idx, S.world?.growth);
    const growers = players.filter(p => p.d1 > 0).sort((a, b) => b.d1 - a.d1).slice(0, 5);
    const allyUp = allies.filter(a => a.d1 != null).sort((a, b) => b.d1 - a.d1).slice(0, 5);
    const ch = S.world?.changes || [];
    const todayCq = conquests().filter(c => c.day === today()).length;
    const idleNew = players.filter(p => p.still === 3).length;
    const weekFrom = S.world?.hist?.weekFrom;
    return `<div class="stats4">${tile('villages', t('world.villages'))}${tile('players', t('world.players'))}${tile('alliances', t('world.alliances'))}${tile('pop', t('world.pop'))}</div>
      <div class="grid2" style="margin-top:16px">
      <div class="panel"><h3>${t('world.today')}</h3><ul class="facts">
        <li><b class="num">${N(ch.filter(c => c.type === 'new').length)}</b> ${t('world.fNew')}</li>
        <li><b class="num">${N(todayCq)}</b> ${t('world.fConquest')}</li>
        <li><b class="num">${N(ch.filter(c => c.type === 'gone').length)}</b> ${t('world.fGone')}</li>
        <li><b class="num">${N(idleNew)}</b> ${t('world.fIdle')}</li></ul>
        ${growers.length ? `<p class="muted small" style="margin-top:10px">${t('world.topGrowers')}</p><ul class="facts">${growers.map(p => `<li>${esc(p.player)} ${p.aid ? tagBtn(p.aid, p.tag) : ''} <span class="num up">${signed(p.d1)}</span></li>`).join('')}</ul>` : ''}</div>
      <div class="panel"><h3>${t('world.allyGrowth')}</h3>${allyUp.length ? `<ul class="facts">${allyUp.map(a => `<li>${tagBtn(a.aid, a.tag)} ${relTag(a.aid)} <span class="num ${a.d1 > 0 ? 'up' : a.d1 < 0 ? 'down' : ''}">${signed(a.d1)}</span> <span class="muted small">${t('world.villagesN', { n: signed(a.v1) })}</span></li>`).join('')}</ul>` : `<p class="muted small">${t('world.noHistory')}</p>`}</div></div>
      <div class="panel" style="margin-top:16px"><h3>${t('world.topAllies')}</h3><div class="tbl"><table class="stack"><thead><tr><th>#</th><th>${t('world.ally')}</th><th class="r">${t('world.members')}</th><th class="r">${t('world.villages')}</th><th class="r">${t('world.pop')}</th><th class="r">${t('world.d1')}</th><th class="r">${weekFrom ? t('world.since', { day: dateLabel(weekFrom) }) : t('world.d7')}</th></tr></thead>
      <tbody>${allies.slice(0, 15).map((a, i) => `<tr class="${a.aid === own() ? 'mine' : ''}"><td class="num">${i + 1}</td><td>${tagBtn(a.aid, a.tag)} ${relTag(a.aid)}</td><td class="r num">${N(a.members)}</td><td class="r num">${N(a.villages)}</td><td class="r num">${N(a.pop)}</td><td class="r">${dtag(a.d1)}</td><td class="r">${dtag(a.d7)}${a.v7 ? ` <span class="muted small">(${signed(a.v7)})</span>` : ''}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="panel" style="margin-top:16px"><h3>${t('world.topPlayers')}</h3><div class="tbl"><table class="stack"><thead><tr><th>#</th><th>${t('common.player')}</th><th>${t('world.ally')}</th><th class="r">${t('world.villages')}</th><th class="r">${t('world.pop')}</th><th class="r">${t('world.d1')}</th><th class="r">${t('world.d3')}</th><th></th></tr></thead>
      <tbody>${players.slice(0, 15).map((p, i) => `<tr><td class="num">${i + 1}</td><td>${esc(p.player)}<br><span class="muted small">${esc(tribeLabel(p.tid))}</span></td><td>${tagBtn(p.aid, p.tag)}</td><td class="r num">${N(p.villages)}</td><td class="r num">${N(p.pop)}</td><td class="r">${dtag(p.d1)}</td><td class="r">${dtag(p.d3)}</td><td class="r">${isWatched('player', p.uid) || p.aid === own() ? '' : `<button class="btn small quiet" type="button" data-act="w-follow" data-kind="player" data-id="${p.uid}" data-label="${esc(p.player)}">${t('watch.follow')}</button>`}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  // ---------- veroveringen ----------
  function conquestHTML() {
    const days = W.period, since = daysAgo(days - 1), all = conquests().filter(c => c.day >= since);
    const totals = conquestTotals(all);
    const focus = W.aid ? Number(W.aid) : 0;
    const log = all.filter(c => !focus || c.aid === focus || c.fromAid === focus).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 60);
    return `<div class="row" style="margin-bottom:12px"><label class="mapopt">${t('world.period')} <select data-chg="w-period">${[1, 3, 7, 14].map(n => `<option value="${n}"${n === days ? ' selected' : ''}>${tn(n, 'world.dayOne', 'world.daysN')}</option>`).join('')}</select></label>
      ${focus ? `<span class="tag">${esc('[' + (S.idx?.byAid.get(focus)?.tag || '?') + ']')}</span><button class="btn small quiet" type="button" data-act="w-clear">${t('map.focusClear')}</button>` : ''}</div>
      ${all.length ? `<div class="grid-wide"><div class="panel"><h3>${t('world.cqByAlly')}</h3><div class="tbl"><table class="stack"><thead><tr><th>${t('world.ally')}</th><th class="r">${t('world.gained')}</th><th class="r">${t('world.lost')}</th><th class="r">${t('world.net')}</th></tr></thead>
        <tbody>${totals.slice(0, 20).map(r => `<tr class="${r.aid === own() ? 'mine' : ''}"><td><button type="button" class="link-button" data-act="w-cqfocus" data-aid="${r.aid}">${esc('[' + (r.tag || '?') + ']')}</button> ${relTag(r.aid)}</td><td class="r num up">${N(r.gained)}</td><td class="r num down">${N(r.lost)}</td><td class="r">${dtag(r.net)}</td></tr>`).join('')}</tbody></table></div></div>
        <div class="panel"><h3>${t('world.cqLog')}</h3><ul class="wevents">${log.map(c => `<li><span class="tag dim">${esc(c.day === today() ? t('watch.today') : dateLabel(c.day))}</span> ${t('world.cqLine', { village: esc(c.village), to: esc(c.name), toTag: c.tag ? esc('[' + c.tag + ']') : '', from: esc(c.fromName), fromTag: c.fromTag ? esc('[' + c.fromTag + ']') : '' })} ${mapGo(c.x, c.y)}</li>`).join('')}</ul></div></div>`
      : `<div class="empty"><b>${t('world.cqEmptyH')}</b>${t('world.cqEmptyP')}</div>`}`;
  }

  // ---------- allianties ----------
  function nearAllies() {
    const homes = allyVillages();
    if (!homes.length || !S.idx) return [];
    const out = [];
    for (const a of S.idx.byAid.values()) {
      if (!a.aid || a.aid === own() || a.villages.every(v => v.tid === 5)) continue;
      let best = Infinity;
      for (const v of a.villages) for (const h of homes) { const d = C.dist(h, v); if (d < best) best = d; }
      out.push({ a, d: best });
    }
    return out.sort((p, q) => p.d - q.d).slice(0, 12);
  }
  function allyHTML() {
    const form = `<div class="panel" style="margin-bottom:16px"><form class="row" data-form="w-find"><input class="search" name="q" list="dl-players" placeholder="${t('world.findPh')}" aria-label="${t('world.findPh')}" value="${esc(W.q)}" required><button class="btn" type="submit">${t('action.search')}</button></form></div>`;
    const p = W.aid ? allyProfile(S.idx, W.aid, { growth: S.world?.growth, ours: allyVillages() }) : null;
    if (!p) {
      const near = nearAllies();
      return form + (near.length ? `<div class="panel"><h3>${t('world.nearAllies')}</h3><div class="tbl"><table class="stack"><thead><tr><th>${t('world.ally')}</th><th class="r">${t('world.members')}</th><th class="r">${t('world.villages')}</th><th class="r">${t('world.pop')}</th><th class="r">${t('world.distance')}</th></tr></thead>
        <tbody>${near.map(({ a, d }) => `<tr><td>${tagBtn(a.aid, a.tag)} ${relTag(a.aid)}</td><td class="r num">${N(a.players.size)}</td><td class="r num">${N(a.villages.length)}</td><td class="r num">${N(a.pop)}</td><td class="r num">${C.fmtDec(d)}</td></tr>`).join('')}</tbody></table></div></div>` : '');
    }
    const h = S.world?.hist?.allyHist?.[p.aid] || [];
    const cq = conquestTotals(conquests().filter(c => c.aid === p.aid || c.fromAid === p.aid)).find(r => r.aid === p.aid);
    const kv = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
    return form + `<div class="panel"><div class="section-title"><h2>${esc('[' + p.tag + ']')} ${relTag(p.aid)}</h2>
      <div class="row">${isWatched('ally', p.aid) ? `<span class="tag grow">${t('watch.following')}</span>` : `<button class="btn small primary" type="button" data-act="w-follow" data-kind="ally" data-id="${p.aid}" data-label="${esc('[' + p.tag + ']')}">${t('watch.follow')}</button>`}
      <button class="btn small" type="button" data-act="map-focus" data-aid="${p.aid}">${t('world.onMap')}</button><button class="btn small quiet" type="button" data-act="w-clear">${t('action.close')}</button></div></div>
      <dl class="kv">${kv(t('world.members'), N(p.members.length))}${kv(t('world.villages'), N(p.villages))}${kv(t('world.pop'), N(p.pop))}
        ${kv(t('world.d1'), dtag(h[0] == null ? null : p.pop - h[0]))}${kv(t('world.d7'), dtag(h[2] == null ? null : p.pop - h[2]))}
        ${kv(t('world.center'), mapGo(p.center.x, p.center.y) + ' · ' + t('world.radius', { n: C.fmtDec(p.radius) }))}
        ${p.nearest ? kv(t('world.nearest'), t('world.nearestLine', { d: C.fmtDec(p.nearest.d), from: xy(p.nearest.from.x, p.nearest.from.y), to: mapGo(p.nearest.to.x, p.nearest.to.y) })) : ''}
        ${kv(t('world.idle'), N(p.idle))}
        ${cq ? kv(t('world.cq14'), t('world.cqShort', { g: N(cq.gained), l: N(cq.lost) })) : ''}
        ${kv(t('world.tribes'), Object.entries(p.tribes).sort((a, b) => b[1] - a[1]).map(([tid, n]) => esc(tribeLabel(Number(tid))) + ' ' + n).join(' · '))}</dl></div>
      <div class="panel" style="margin-top:16px"><h3>${t('world.memberList')}</h3><div class="tbl"><table class="stack"><thead><tr><th>${t('common.player')}</th><th>${t('map.tribe')}</th><th class="r">${t('world.villages')}</th><th class="r">${t('world.pop')}</th><th class="r">${t('world.d1')}</th><th>${t('map.activity')}</th><th></th></tr></thead>
      <tbody>${p.members.slice(0, MEMBERS_SHOWN).map(memberRow).join('')}</tbody></table></div>
      ${p.members.length > MEMBERS_SHOWN ? `<details style="margin-top:10px"><summary class="btn quiet">${t('world.allMembers', { n: p.members.length })}</summary><div class="tbl"><table class="stack"><tbody>${p.members.slice(MEMBERS_SHOWN).map(memberRow).join('')}</tbody></table></div></details>` : ''}</div>`;
  }
  const MEMBERS_SHOWN = 25;
  function memberRow(m) {
    return `<tr><td>${mapGo(m.cap.x, m.cap.y, m.player)}</td><td>${esc(tribeLabel(m.tid))}</td><td class="r num">${N(m.villages)}</td><td class="r num">${N(m.pop)}</td><td class="r">${dtag(m.d1)}</td><td>${activityTag(S.world?.growth?.[m.uid])}</td><td class="r">${isWatched('player', m.uid) ? '' : `<button class="btn small quiet" type="button" data-act="w-follow" data-kind="player" data-id="${m.uid}" data-label="${esc(m.player)}">${t('watch.follow')}</button>`}</td></tr>`;
  }

  // ---------- regio's ----------
  const hasRegions = () => !!S.idx && [...S.idx.byXY.values()].some(v => v.region);
  function regionHTML() {
    const rows = regionRows(S.idx, own());
    return `<p class="muted" style="margin-bottom:12px">${t('region.lead')}</p><div class="panel"><div class="tbl"><table class="stack"><thead><tr><th>${t('region.name')}</th><th class="r">${t('world.pop')}</th><th class="r">${t('world.villages')}</th><th class="r">${t('region.vp')}</th><th>${t('region.leader')}</th><th>${t('region.ours')}</th></tr></thead>
      <tbody>${rows.map(r => `<tr class="${r.rank === 1 ? 'mine' : ''}"><td>${mapGo(r.center.x, r.center.y, r.name)}</td><td class="r num">${N(r.pop)}</td><td class="r num">${N(r.villages)}</td><td class="r num">${N(r.vp)}</td>
        <td>${r.allies[0] ? `${tagBtn(r.allies[0].aid, r.allies[0].tag)} <span class="muted small">${Math.round(r.allies[0].share * 100)}%</span>` : '–'}</td>
        <td>${r.own ? `#${r.rank} · ${Math.round(r.own.share * 100)}%${r.gap ? ` <span class="muted small">${t('region.gap', { n: N(r.gap) })}</span>` : ''}` : r.gap ? `<span class="muted small">${t('region.gap', { n: N(r.gap) })}</span>` : '–'}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  // ---------- pagina ----------
  const TABS = () => [['stats', t('world.tab.stats')], ['conquests', t('world.tab.conquests')], ['allies', t('world.tab.allies')], ['watch', t('world.tab.watch') + (watched().length ? ` (${watched().length})` : '')], ...(hasRegions() ? [['regions', t('world.tab.regions')]] : [])];
  V.wereld = () => {
    if (!S.idx) return `<section class="band"><div class="wrap"><div class="head"><h1>${t('nav.world')}</h1><p>${t('world.lead')}</p></div><div class="empty"><b>${S.worldError ? t('map.localManual') : t('map.loadingData')}</b></div></div></section>`;
    if (W.tab === 'regions' && !hasRegions()) W.tab = 'stats';
    const body = { stats: statsHTML, conquests: conquestHTML, allies: allyHTML, watch: watchHTML, regions: regionHTML }[W.tab] || statsHTML;
    return `<section class="band"><div class="wrap"><div class="head"><h1>${t('nav.world')}</h1><p>${t('world.lead')} ${S.world?.fetchedAt ? t('world.fetched', { when: esc(when(S.world.fetchedAt)) }) : ''}</p></div>
      <div class="wtabs" role="tablist" aria-label="${t('nav.world')}">${TABS().map(([k, l]) => `<button type="button" role="tab" aria-selected="${W.tab === k}" data-act="w-tab" data-tab="${k}">${l}</button>`).join('')}</div>
      ${body()}</div></section>`;
  };

  // ---------- acties ----------
  A['w-tab'] = el => { W.tab = el.dataset.tab; render(); };
  A['w-ally'] = el => { W.aid = Number(el.dataset.aid); W.q = '[' + (S.idx?.byAid.get(W.aid)?.tag || '') + ']'; W.tab = 'allies'; location.hash = 'wereld'; render(); window.scrollTo(0, 0); };
  A['w-cqfocus'] = el => { W.aid = Number(el.dataset.aid); render(); };
  A['w-clear'] = () => { W.aid = null; W.q = ''; render(); };
  A['w-follow'] = el => follow(el.dataset.kind, el.dataset.id, el.dataset.label);
  A['w-unwatch'] = el => remove('watch', list('watch').find(w => w.id === el.dataset.id), t('watch.stopAsk'));
  CHG['w-period'] = el => { W.period = Number(el.value) || 7; render(); };
  const forms = {
    'w-find'(f) {
      const q = f.q.value.trim(), tag = q.replace(/^\[|\]$/g, '').toLowerCase();
      const a = S.idx && [...S.idx.byAid.values()].find(a => String(a.tag).toLowerCase() === tag);
      const p = !a && S.idx?.byName.get(q.toLowerCase());
      const hit = a || (p?.aid ? S.idx.byAid.get(p.aid) : null);
      if (!hit) return toast(t('err.notFound'), 'err');
      W.aid = hit.aid; W.q = '[' + hit.tag + ']'; render();
    },
    'w-watch'(f) {
      const q = f.q.value.trim(), tag = /^\[.*\]$/.test(q) ? q.slice(1, -1).toLowerCase() : null;
      const a = tag != null && S.idx ? [...S.idx.byAid.values()].find(a => String(a.tag).toLowerCase() === tag) : null;
      const p = !a && S.idx?.byName.get(q.toLowerCase());
      if (a) return follow('ally', a.aid, '[' + a.tag + ']').catch(e => toast(e.message, 'err'));
      if (p) return follow('player', p.uid, p.player).catch(e => toast(e.message, 'err'));
      toast(t('err.notFound'), 'err');
    }
  };

  // Knoppen in het kaartvak: speler of alliantie volgen.
  function tileAction(v) {
    if (!v || !canCreate('watch') || v.tid === 5) return '';
    const out = [];
    if (v.uid && !isWatched('player', v.uid)) out.push(`<button class="btn" type="button" data-act="w-follow" data-kind="player" data-id="${v.uid}" data-label="${esc(v.player)}">${t('watch.followPlayer')}</button>`);
    if (v.aid && v.aid !== own() && !isWatched('ally', v.aid)) out.push(`<button class="btn" type="button" data-act="w-follow" data-kind="ally" data-id="${v.aid}" data-label="${esc('[' + v.tag + ']')}">${t('watch.followAlly', { tag: v.tag })}</button>`);
    return out.join('');
  }
  // Meldingen van vandaag voor het overzicht en het getal in het menu.
  function todayEvents() {
    if (!S.world) return [];
    return watched().flatMap(w => eventsFor(w).filter(e => e.day === today()).map(e => ({ w, e })));
  }
  function feed() {
    return todayEvents().slice(0, 6).map(({ w, e }) => ({ ic: 'wereld', href: '#wereld', t: null, title: eventText(e), sub: t('watch.feedSub', { name: w.label }), small: e.x != null ? xy(e.x, e.y) : '' }));
  }
  const badge = () => todayEvents().length;
  const open = tab => { W.tab = tab; };
  return { forms, tileAction, feed, badge, open, isWatched };
}
