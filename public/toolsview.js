// Rekenhulp: reistijden, tegenaanvallen, cultuurpunten, graanplanner en bouwkosten.
// Rekent in de browser; niets wordt opgeslagen en niets gaat naar het spel.
import * as C from './calc.js';
import { t, tribeLabel } from './i18n.js';
import { BUILDINGS, RES4, upgradeCost, resSum, cpPlan, cropPlan, counterPlan } from './tools.js';

const TABS = ['travel', 'counter', 'cp', 'crop', 'build'];

export function installTools(x) {
  const { S, V, A, $, esc, N, settings, me, meInfo, tz, when, cd, xy, mapGo, unitArt, openDefense, opForm, canCreate, render } = x;
  const T = S.tools = { tab: 'travel', vals: {} };
  const speed = () => Number(settings().worldSpeed) || 1;
  const myTribe = () => Number(me().tribe) || meInfo().tribe || 1;
  const opt = (v, l, sel) => `<option value="${esc(v)}"${String(sel) === String(v) ? ' selected' : ''}>${esc(l)}</option>`;
  const val = (tab, k, def = '') => T.vals[tab]?.[k] ?? def;
  const field = (label, input, hint = '') => `<label class="tfield"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ''}</label>`;
  const num = (tab, k, def, min, max, step = 1) => `<input name="${k}" type="number" inputmode="numeric" min="${min}" max="${max}" step="${step}" value="${esc(val(tab, k, def))}">`;
  const villageOpts = (tab, k) => {
    const vs = meInfo().vills;
    return `<select name="${k}">${opt('', t('tools.otherXY'), val(tab, k))}${vs.map(v => opt(v.x + '|' + v.y, (v.name || t('common.village')) + ' ' + xy(v.x, v.y), val(tab, k, vs[0] ? vs[0].x + '|' + vs[0].y : ''))).join('')}</select>`;
  };
  const tribeOpts = (tab, k, def) => `<select name="${k}">${C.PLAYABLE.map(id => opt(id, tribeLabel(id), val(tab, k, def))).join('')}</select>`;
  const unitOpts = (tribe, sel) => C.units(tribe).map((u, i) => opt(i, C.unitSpec(tribe, i).name + ' · ' + u[1], sel)).join('');
  const pick = (fd, sel, xyKey) => C.parseXY(fd[xyKey] || '') || C.parseXY(fd[sel] || '');
  const timeIn = (tab, k) => `<input name="${k}" type="datetime-local" step="1" value="${esc(val(tab, k))}">`;
  const unitCell = (tribe, i) => `<span class="unit-inline">${unitArt(tribe, i, 'unit-art unit-art-xs')}<span>${esc(C.unitSpec(tribe, i).name)}</span></span>`;

  // ---------- formulieren ----------
  const FORMS = {
    travel: () => `<div class="tgrid">${field(t('tools.from'), villageOpts('travel', 'from'))}${field(t('tools.fromXY'), `<input name="fromXY" placeholder="x|y" value="${esc(val('travel', 'fromXY'))}">`)}
      ${field(t('tools.to'), `<input name="to" placeholder="x|y" required value="${esc(val('travel', 'to'))}">`)}${field(t('form.tribe'), tribeOpts('travel', 'tribe', myTribe()))}
      ${field(t('tools.ts'), num('travel', 'ts', me().ts || 0, 0, 20))}${field(t('tools.boots'), `<select name="boots">${[0, 25, 50, 75].map(n => opt(n, n + '%', val('travel', 'boots', 0))).join('')}</select>`)}
      ${field(t('tools.artefact'), `<select name="artefact">${[[1, '×1'], [1.5, '×1,5'], [2, '×2']].map(([v, l]) => opt(v, l, val('travel', 'artefact', 1))).join('')}</select>`)}${field(t('tools.arrive'), timeIn('travel', 'arrive'), t('tools.serverTime'))}</div>`,
    counter: () => {
      const calls = openDefense().filter(d => d.ax !== '' && d.ax != null);
      const et = Number(val('counter', 'etribe', 2));
      return `${calls.length ? field(t('tools.fromCall'), `<select name="call">${opt('', t('tools.pickCall'), val('counter', 'call'))}${calls.map(d => opt(d.id, (d.vName || xy(d.x, d.y)) + ' ← ' + xy(d.ax, d.ay) + ' · ' + when(d.arrival), val('counter', 'call'))).join('')}</select>`) : ''}
      <div class="tgrid">${field(t('tools.enemyXY'), `<input name="enemy" placeholder="x|y" required value="${esc(val('counter', 'enemy'))}">`)}${field(t('tools.targetXY'), `<input name="target" placeholder="x|y" required value="${esc(val('counter', 'target'))}">`)}
      ${field(t('tools.landing'), timeIn('counter', 'landing'), t('tools.serverTime'))}${field(t('tools.enemyTribe'), tribeOpts('counter', 'etribe', 2))}
      ${field(t('tools.enemyUnit'), `<select name="eunit">${unitOpts(et, val('counter', 'eunit', 6))}</select>`, t('tools.enemyUnitHint'))}${field(t('tools.enemyTs'), num('counter', 'ets', 0, 0, 20))}
      ${field(t('tools.myVillage'), villageOpts('counter', 'mine'))}${field(t('tools.fromXY'), `<input name="mineXY" placeholder="x|y" value="${esc(val('counter', 'mineXY'))}">`)}
      ${field(t('tools.myTs'), num('counter', 'ts', me().ts || 0, 0, 20))}${field(t('tools.offset'), num('counter', 'offset', 2, 0, 600), t('tools.offsetHint'))}</div>`;
    },
    cp: () => `<div class="tgrid">${field(t('tools.villagesNow'), num('cp', 'villages', Math.max(1, meInfo().vills.length), 1, 500))}${field(t('tools.cpNow'), num('cp', 'current', 0, 0, 1e9))}
      ${field(t('tools.cpDay'), num('cp', 'perDay', 0, 0, 1e7), t('tools.cpDayHint'))}${field(t('tools.speed'), `<select name="speed">${[1, 2, 3, 5, 10].map(n => opt(n, n + '×', val('cp', 'speed', speed()))).join('')}</select>`)}</div>`,
    crop: () => `<div class="tgrid">${field(t('tools.cropLevels'), `<input name="levels" placeholder="5 5 5 4 4 3" value="${esc(val('crop', 'levels', '5 5 5 5 5 5'))}">`, t('tools.cropLevelsHint'))}
      ${field(t('bld.grainmill'), num('crop', 'mill', 0, 0, 5))}${field(t('bld.bakery'), num('crop', 'bakery', 0, 0, 5))}
      ${field(t('tools.oasis'), `<select name="oasis">${[0, 25, 50, 75, 100, 125, 150].map(n => opt(n, '+' + n + '%', val('crop', 'oasis', 0))).join('')}</select>`)}
      ${field(t('tools.speed'), `<select name="speed">${[1, 2, 3, 5, 10].map(n => opt(n, n + '×', val('crop', 'speed', speed()))).join('')}</select>`)}
      <label class="tfield tcheck"><input type="checkbox" name="capital"${val('crop', 'capital') ? ' checked' : ''}><span>${t('tools.capital')}</span></label></div>`,
    build: () => `<div class="brows">${[0, 1, 2, 3, 4, 5].map(i => `<div class="brow">${field(t('tools.building'), `<select name="b${i}">${opt('', '–', val('build', 'b' + i))}${Object.keys(BUILDINGS).map(k => opt(k, t('bld.' + k), val('build', 'b' + i, i === 0 ? 'main' : ''))).join('')}</select>`)}
      ${field(t('tools.fromLevel'), num('build', 'f' + i, 0, 0, 100))}${field(t('tools.toLevel'), num('build', 't' + i, i === 0 ? 10 : '', 0, 100))}</div>`).join('')}</div>`
  };

  // ---------- uitkomsten ----------
  const resLine = r => `<span class="res-line">${RES4.map((k, i) => `<span class="res-n" title="${esc(t('res.' + k))}"><i class="res-dot ${k}" aria-hidden="true"></i><span class="sr">${esc(t('res.' + k))} </span>${N(r[i])}</span>`).join('')}</span>`;
  const OUT = {
    travel(fd) {
      const from = pick(fd, 'from', 'fromXY'), to = C.parseXY(fd.to || '');
      if (!from || !to) return `<p class="muted">${t('tools.needXY')}</p>`;
      const d = C.dist(from, to), tribe = Number(fd.tribe) || 1, ts = Number(fd.ts) || 0;
      const arrive = fd.arrive ? C.fromLocalInput(fd.arrive, tz()) : null;
      const rows = C.units(tribe).map((u, i) => {
        const sec = C.travelSec(d, u[1], ts, speed(), { boots: Number(fd.boots) || 0, artefact: Number(fd.artefact) || 1 });
        const go = arrive && Number.isFinite(arrive) ? arrive - sec * 1000 : null;
        return `<tr><td>${unitCell(tribe, i)}</td><td class="r num">${u[1]}</td><td class="r num">${C.fmtDuration(sec)}</td>${arrive ? `<td class="r num"><b>${esc(when(go))}</b><br><span class="muted small">${cd(go, t('common.late'))}</span></td>` : ''}</tr>`;
      }).join('');
      return `<p>${t('tools.distLine', { from: mapGo(from.x, from.y), to: mapGo(to.x, to.y), d: '<b class="num">' + C.fmtDec(d, 2) + '</b>' })}</p>
        <div class="tbl"><table class="stack"><thead><tr><th>${t('tools.unit')}</th><th class="r">${t('tools.fieldsH')}</th><th class="r">${t('common.travel')}</th>${arrive ? `<th class="r">${t('common.depart')}</th>` : ''}</tr></thead><tbody>${rows}</tbody></table></div>`;
    },
    counter(fd) {
      const enemy = C.parseXY(fd.enemy || ''), target = C.parseXY(fd.target || ''), mine = pick(fd, 'mine', 'mineXY');
      const landing = fd.landing ? C.fromLocalInput(fd.landing, tz()) : NaN;
      if (!enemy || !target || !Number.isFinite(landing)) return `<p class="muted">${t('tools.counterNeed')}</p>`;
      const etribe = Number(fd.etribe) || 2, eu = C.units(etribe)[Number(fd.eunit) || 0];
      const enemySec = C.travelSec(C.dist(enemy, target), eu ? eu[1] : 0, Number(fd.ets) || 0, speed());
      const tribe = myTribe(), d = mine ? C.dist(mine, enemy) : null;
      const trips = mine ? C.units(tribe).map((u, i) => ({ i, sec: C.travelSec(d, u[1], Number(fd.ts) || 0, speed()) })).filter((r, i) => ![9].includes(i)) : [];
      const plan = counterPlan({ landing, enemySec, trips, offset: Number(fd.offset) || 0 });
      if (!plan) return `<p class="muted">${t('tools.counterNeed')}</p>`;
      T.counter = { x: enemy.x, y: enemy.y, landing: plan.hit };
      return `<div class="calc">${t('tools.counterHome', { unit: esc(C.unitSpec(etribe, Number(fd.eunit) || 0).name), trip: C.fmtDuration(enemySec), sent: esc(when(plan.sentAt)), home: '<b>' + esc(when(plan.home)) + '</b>', xy: mapGo(enemy.x, enemy.y) })}</div>
        ${mine ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('tools.unit')}</th><th class="r">${t('common.travel')}</th><th class="r">${t('common.depart')}</th></tr></thead><tbody>${plan.rows.map(r => `<tr class="${r.late ? 'late' : ''}"><td>${unitCell(tribe, r.i)}</td><td class="r num">${C.fmtDuration(r.sec)}</td><td class="r num"><b>${esc(when(r.send))}</b><br><span class="muted small">${cd(r.send, t('common.late'))}</span></td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">${t('tools.pickMine')}</p>`}
        <p class="muted small" style="margin-top:8px">${t('tools.counterNote')}</p>
        ${canCreate('ops') ? `<div class="row" style="margin-top:10px"><button class="btn primary" type="button" data-act="tool-counter-op">${t('tools.counterOp')}</button></div>` : ''}`;
    },
    cp(fd) {
      const rows = cpPlan({ villages: Number(fd.villages) || 1, current: Number(fd.current) || 0, perDay: Number(fd.perDay) || 0, speed: Number(fd.speed) || 1 });
      return `<div class="tbl"><table class="stack"><thead><tr><th>${t('tools.village')}</th><th class="r">${t('tools.cpNeeded')}</th><th class="r">${t('tools.cpLeft')}</th><th class="r">${t('tools.cpWhen')}</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td>${t('tools.villageN', { n: r.village })}</td><td class="r num">${N(r.cp)}${r.exact ? '' : ' *'}</td><td class="r num">${r.left ? N(r.left) : `<span class="tag grow">${t('tools.cpReady')}</span>`}</td><td class="r num">${r.left === 0 ? '–' : r.at ? esc(when(r.at)) + `<br><span class="muted small">${t('tools.inDays', { n: C.fmtDec(r.days) })}</span>` : `<span class="muted">${t('tools.cpNoProd')}</span>`}</td></tr>`).join('')}</tbody></table></div>
        ${rows.some(r => !r.exact) ? `<p class="muted small" style="margin-top:8px">${t('tools.cpEstimate')}</p>` : ''}<p class="muted small" style="margin-top:8px">${t('tools.cpNote')}</p>`;
    },
    crop(fd) {
      const fields = String(fd.levels || '').split(/[\s,;]+/).filter(Boolean).map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 21).slice(0, 18);
      if (!fields.length) return `<p class="muted">${t('tools.cropNeed')}</p>`;
      const plan = cropPlan({ fields, mill: Number(fd.mill) || 0, bakery: Number(fd.bakery) || 0, oasis: Number(fd.oasis) || 0, speed: Number(fd.speed) || 1, capital: !!fd.capital, steps: 12 });
      return `<p>${t('tools.cropNow', { n: '<b class="num">' + N(plan.now.total) + '</b>', base: N(plan.now.base), bonus: plan.now.bonus })}</p>
        ${plan.steps.length ? `<div class="tbl"><table class="stack"><thead><tr><th>#</th><th>${t('tools.building')}</th><th>${t('tools.cost')}</th><th class="r">${t('tools.gain')}</th><th class="r">${t('tools.payback')}</th><th class="r">${t('tools.after')}</th></tr></thead>
        <tbody>${plan.steps.map((s, i) => `<tr><td class="num">${i + 1}</td><td>${esc(t('bld.' + s.kind))} ${t('tools.levelN', { n: s.level })}</td><td><b class="num">${N(resSum(s.cost))}</b>${resLine(s.cost)}</td><td class="r num">+${N(Math.round(s.gain))}</td><td class="r num">${C.fmtDuration(s.payback * 3600)}</td><td class="r num">${N(s.after)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">${t('tools.cropDone')}</p>`}
        <p class="muted small" style="margin-top:8px">${t('tools.cropNote')}</p>`;
    },
    build(fd) {
      const rows = [];
      for (let i = 0; i < 6; i++) {
        const id = fd['b' + i];
        if (!id || !BUILDINGS[id]) continue;
        const from = Math.max(0, Number(fd['f' + i]) || 0), to = Math.min(BUILDINGS[id].max, Number(fd['t' + i]) || 0);
        if (to <= from) continue;
        rows.push({ id, from, to, cost: upgradeCost(id, from, to) });
      }
      if (!rows.length) return `<p class="muted">${t('tools.buildNeed')}</p>`;
      const total = [0, 1, 2, 3].map(k => rows.reduce((n, r) => n + r.cost[k], 0));
      return `<div class="tbl"><table class="stack"><thead><tr><th>${t('tools.building')}</th><th>${t('tools.levels')}</th><th>${t('tools.cost')}</th><th class="r">${t('tools.npc')}</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td>${esc(t('bld.' + r.id))}</td><td class="num">${r.from} → ${r.to}</td><td class="small">${resLine(r.cost)}</td><td class="r num">${N(resSum(r.cost))}</td></tr>`).join('')}
        <tr class="total"><td><b>${t('tools.total')}</b></td><td></td><td class="small"><b>${resLine(total)}</b></td><td class="r num"><b>${N(resSum(total))}</b></td></tr></tbody></table></div>
        <p class="muted small" style="margin-top:8px">${t('tools.buildNote')}</p>`;
    }
  };

  function update(form) {
    const tab = form.dataset.tool;
    const fd = Object.fromEntries(new FormData(form));
    // Bij een gekozen verdedigingsoproep: vul aanvaller, doel en aankomst in.
    if (tab === 'counter' && fd.call && fd.call !== T.vals.counter?.call) {
      const d = openDefense().find(c => c.id === fd.call);
      if (d) {
        form.enemy.value = fd.enemy = d.ax + '|' + d.ay;
        form.target.value = fd.target = d.x + '|' + d.y;
        form.landing.value = fd.landing = C.toLocalInput(d.arrival, tz());
      }
    }
    // Andere eenheden bij een ander volk.
    if (tab === 'counter' && form.eunit && String(fd.etribe) !== form.eunit.dataset.tribe) {
      const keep = fd.etribe === form.eunit.dataset.tribe ? fd.eunit : 6;
      form.eunit.innerHTML = unitOpts(Number(fd.etribe) || 2, keep);
      form.eunit.dataset.tribe = fd.etribe;
      fd.eunit = form.eunit.value;
    }
    T.vals[tab] = fd;
    const out = $('#tool-out');
    if (!out) return;
    out.innerHTML = OUT[tab](fd);
    // Op smalle schermen staan de kolomnamen naast elke waarde, net als in de andere tabellen.
    for (const tbl of out.querySelectorAll('table.stack')) {
      const labels = [...(tbl.tHead?.rows[0]?.cells || [])].map(th => th.textContent);
      for (const row of tbl.tBodies[0]?.rows || []) [...row.cells].forEach((c, i) => { c.dataset.l = labels[i] || ''; });
    }
  }
  document.addEventListener('input', e => { const f = e.target.closest?.('form[data-tool]'); if (f) update(f); });
  document.addEventListener('change', e => { const f = e.target.closest?.('form[data-tool]'); if (f) update(f); });

  V.rekenhulp = () => `<section class="band"><div class="wrap"><div class="head"><h1>${t('nav.tools')}</h1><p>${t('tools.lead')}</p></div>
    <div class="wtabs" role="tablist" aria-label="${t('nav.tools')}">${TABS.map(k => `<button type="button" role="tab" aria-selected="${T.tab === k}" data-act="tool-tab" data-tab="${k}">${t('tools.tab.' + k)}</button>`).join('')}</div>
    <div class="grid-tool"><form class="panel toolform" data-tool="${T.tab}" data-form="tool"><h3>${t('tools.h.' + T.tab)}</h3><p class="muted small" style="margin-bottom:12px">${t('tools.p.' + T.tab)}</p>${FORMS[T.tab]()}</form>
    <div class="panel tool-out" id="tool-out" aria-live="polite"></div></div></div></section>`;

  A['tool-tab'] = el => { T.tab = el.dataset.tab; render(); };
  A['tool-counter-op'] = () => { const c = T.counter; if (c) opForm(null, { x: c.x, y: c.y, landing: c.landing, name: t('tools.counterName') }); };
  // Na het tekenen: eerste uitkomst berekenen.
  function mounted() {
    const f = document.querySelector('form[data-tool]');
    if (!f) return;
    if (f.eunit) f.eunit.dataset.tribe = f.etribe.value;
    update(f);
  }
  return { mounted, open: tab => { if (TABS.includes(tab)) T.tab = tab; } };
}
