// Rekenhulp: reistijden, tegenaanvallen, cultuurpunten, graanplanner en bouwkosten.
// Rekent in de browser; niets wordt opgeslagen en niets gaat naar het spel.
import * as C from './calc.js';
import { t, tn, tribeLabel } from './i18n.js';
import { labelCells } from './tables.js';
import { BUILDINGS, RES4, upgradeCost, resSum, cpPlan, cropPlan, counterPlan } from './tools.js';
import * as O from './oasis.js';

const TABS = ['travel', 'counter', 'oasis', 'rainbow', 'cp', 'crop', 'build'];

export function installTools(x) {
  const { S, V, A, $, esc, N, settings, me, meInfo, tz, when, cd, xy, mapGo, unitArt, openDefense, opForm, canCreate, render, list, booked, sendBtn } = x;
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

  // ---------- oases ----------
  // Eigen troepenopgaven, per dorp de nieuwste. Alleen troepen die nog niet zijn toegezegd tellen mee.
  function ownReports() {
    const best = new Map();
    for (const r of list('troops')) {
      if (r.memberId !== S.me || !C.hasTroopDetail(r)) continue;
      const k = r.x + '|' + r.y, old = best.get(k);
      if (!old || (r.upd || r.at) > (old.upd || old.at)) best.set(k, r);
    }
    return [...best.values()];
  }
  const fromReport = k => ownReports().find(r => r.x + '|' + r.y === k);
  function reportUnits(r) {
    const free = C.freeTroops(r, myTribe(), booked()).available || C.troopUnits(r);
    return Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ['u' + i, free[i] || '']));
  }
  function oasisStart() {
    const r = ownReports()[0];
    return { tribe: myTribe(), level: 0, from: r ? r.x + '|' + r.y : '', ...(r ? reportUnits(r) : {}) };
  }
  const troopInputs = (tribe, vals) => O.fighters(tribe).map(i => `<label class="tfield"><span>${unitArt(tribe, i, 'unit-art unit-art-xs')} ${esc(C.unitSpec(tribe, i).name)}</span><input name="u${i}" type="number" inputmode="numeric" min="0" max="100000" value="${esc(vals['u' + i] ?? '')}"></label>`).join('');
  const oasisInput = fd => ({
    tribe: Number(fd.tribe) || myTribe(), level: Number(fd.level) || 0, hero: Number(fd.hero) || 0, mounted: !!fd.mounted,
    units: [0, 1, 2, 3, 4, 5].map(i => Number(fd['u' + i]) || 0), animals: O.ANIMALS.map((_, i) => Number(fd['a' + i]) || 0)
  });
  const troopList = (tribe, units) => units.map((n, i) => n ? `<b class="num">${N(n)}×</b> ${esc(C.unitSpec(tribe, i).name)}` : '').filter(Boolean).join(' + ');
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + N(Math.abs(n));

  const animalList = counts => counts.map((n, i) => n ? `${N(n)}× ${t('animal.' + i)}` : '').filter(Boolean).join(', ');
  const rainbowStart = tribe => ({ tribe, level: 0, ...Object.fromEntries(O.rainbowUnits(tribe).map((n, i) => ['u' + i, n || ''])) });

  // ---------- formulieren ----------
  const FORMS = {
    rainbow: () => {
      if (!T.vals.rainbow) T.vals.rainbow = rainbowStart(myTribe());
      const vals = T.vals.rainbow, tribe = Number(vals.tribe) || myTribe();
      return `<fieldset class="oa-set"><legend>${t('rainbow.group')}</legend>
        <div class="tgrid">${field(t('form.tribe'), tribeOpts('rainbow', 'tribe', myTribe()))}${field(t('oasis.level'), num('rainbow', 'level', 0, 0, 20), t('oasis.levelHint'))}</div>
        <div class="tgrid oa-units">${troopInputs(tribe, vals)}</div></fieldset>
      <fieldset class="oa-set"><legend>${t('rainbow.pace')}</legend>
        <div class="tgrid">${field(t('rainbow.oases'), num('rainbow', 'oases', 20, 1, 2000))}${field(t('rainbow.distance'), num('rainbow', 'distance', 10, 1, 200))}
        ${field(t('rainbow.every'), num('rainbow', 'every', 60, 1, 1440))}</div></fieldset>
      <fieldset class="oa-set"><legend>${t('rainbow.measure')}</legend>
        ${field(t('rainbow.seen'), `<textarea name="seen" rows="2" placeholder="${esc(t('oasis.pasteEx'))}">${esc(vals.seen || '')}</textarea>`, t('rainbow.seenHint'))}
        ${field(t('rainbow.after'), num('rainbow', 'after', '', 1, 10080), t('rainbow.afterHint'))}</fieldset>`;
    },
    oasis: () => {
      if (!T.vals.oasis) T.vals.oasis = oasisStart();
      const vals = T.vals.oasis, reports = ownReports();
      return `<fieldset class="oa-set"><legend>${t('oasis.animals')}</legend>
        ${field(t('oasis.paste'), `<textarea name="paste" rows="2" placeholder="${esc(t('oasis.pasteEx'))}">${esc(vals.paste || '')}</textarea>`, `<span id="oa-read">${t('oasis.pasteHint')}</span>`)}
        <div class="oa-grid">${O.ANIMALS.map((_, i) => `<label class="tfield"><span>${t('animal.' + i)}</span><input name="a${i}" type="number" inputmode="numeric" min="0" max="9999" value="${esc(vals['a' + i] ?? '')}"></label>`).join('')}</div></fieldset>
      <fieldset class="oa-set"><legend>${t('oasis.troops')}</legend>
        ${reports.length ? field(t('oasis.from'), `<select name="from">${opt('', t('oasis.typed'), vals.from)}${reports.map(r => opt(r.x + '|' + r.y, (r.vName || t('common.village')) + ' ' + xy(r.x, r.y), vals.from)).join('')}</select>`, t('oasis.fromHint')) : ''}
        <div class="tgrid">${field(t('form.tribe'), tribeOpts('oasis', 'tribe', myTribe()))}${field(t('oasis.level'), num('oasis', 'level', 0, 0, 20), t('oasis.levelHint'))}</div>
        <div class="tgrid oa-units">${troopInputs(Number(vals.tribe) || myTribe(), vals)}</div>
        <div class="tgrid">${field(t('oasis.hero'), num('oasis', 'hero', '', 0, 100000), t('oasis.heroHint'))}
        <label class="tfield tcheck"><input type="checkbox" name="mounted"${vals.mounted ? ' checked' : ''}><span>${t('oasis.mounted')}</span></label></div>
        ${field(t('oasis.target'), `<input name="to" placeholder="x|y" value="${esc(vals.to || '')}">`, t('oasis.targetHint'))}</fieldset>`;
    },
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

  // Rainbow: tot hoeveel dieren een kleine groep veilig is, en hoeveel groepen het ritme vraagt.
  function rainbowOut(fd) {
    const o = { tribe: Number(fd.tribe) || myTribe(), level: Number(fd.level) || 0, units: [0, 1, 2, 3, 4, 5].map(i => Number(fd['u' + i]) || 0) };
    const s = O.safe(o);
    if (!s) return `<p class="muted">${t('rainbow.need')}</p>`;
    const cost = u => u.reduce((n, k, i) => n + k * O.costOf(o.tribe, i), 0), speedOf = u => O.slowest(o.tribe, u);
    const worst = kind => Math.min(...O.SPAWNS[kind].map(a => s.each[a]));
    const types = Object.keys(O.SPAWNS).map(kind => `<tr><td>${t('rainbow.' + kind)}</td><td class="small">${O.SPAWNS[kind].map(a => `${t('animal.' + a)} <b class="num">${N(s.each[a])}</b>`).join(' · ')}</td><td class="r num"><b class="${worst(kind) ? 'num up' : 'num down'}">${worst(kind) ? N(worst(kind)) : t('rainbow.skip')}</b></td></tr>`).join('');
    // Vergelijken: meer van hetzelfde, of er een soort bij.
    const more = O.fighters(o.tribe).filter(i => !o.units[i]).map(i => { const u = [...o.units]; u[i] = 1; return { u, name: t('rainbow.plus', { unit: esc(C.unitSpec(o.tribe, i).name) }) }; });
    const rows = [{ u: o.units, name: t('rainbow.yours') }, ...more, ...[2, 5].map(k => ({ u: o.units.map(n => n * k), name: t('rainbow.times', { n: k }) }))].map(r => ({ ...r, s: O.safe({ ...o, units: r.u }) }));
    const every = Number(fd.every) || 60, paceOf = min => O.rhythm({ tribe: o.tribe, units: o.units, oases: Number(fd.oases) || 1, distance: Number(fd.distance) || 1, every: min, worldSpeed: speed() }), pace = paceOf(every);
    const seen = String(fd.seen || '').trim(), found = seen ? O.parseAnimals(seen) : null, visit = found ? O.visitEvery(o, fd.after, found) : null;
    const measured = !seen ? '' : `<p>${!found ? t('oasis.unread') : !visit ? t('rainbow.afterNeed') : t(visit.enough ? 'rainbow.enough' : 'rainbow.visit', { animals: animalList(found), after: N(Number(fd.after)), grown: N(Math.round(visit.grown)), limit: N(Math.floor(s.limit)), every: `<b class="num">${N(visit.every)}</b>`, groups: `<b class="num">${N(paceOf(visit.every)?.groups || 0)}</b>` })}</p>`;
    return `<div class="oa-verdict ${s.limit > 0 ? 'good' : 'bad'}"><strong>${t(s.limit > 0 ? 'rainbow.head' : 'rainbow.never', { n: N(Math.floor(s.limit)) })}</strong>
        <p>${t('rainbow.headP', { troops: troopList(o.tribe, o.units), cost: N(cost(o.units)), n: N(Math.ceil(cost(o.units) / O.BOUNTY)) })}</p></div>
      <h4>${t('rainbow.types')}</h4><p class="muted small">${t('rainbow.typesP')}</p>
      <div class="tbl"><table class="stack"><thead><tr><th>${t('rainbow.oasis')}</th><th>${t('rainbow.usual')}</th><th class="r">${t('rainbow.mix')}</th></tr></thead><tbody>${types}</tbody></table></div>
      <h4>${t('rainbow.pace')}</h4>${pace ? `<p>${t('rainbow.trip', { trip: C.fmtDuration(pace.trip), oases: N(Number(fd.oases) || 1), every: N(every), groups: `<b class="num">${N(pace.groups)}</b>` })}</p>
        <p>${troopList(o.tribe, o.units.map(n => n * pace.groups))} · ${t('rainbow.costs', { n: N(cost(o.units) * pace.groups) })}</p>` : `<p class="muted">${t('rainbow.paceNeed')}</p>`}${measured}
      <h4>${t('rainbow.compare')}</h4><p class="muted small">${t('rainbow.compareP')}</p>
      <div class="tbl"><table class="stack"><thead><tr><th>${t('rainbow.group')}</th><th class="r">${t('rainbow.safe')}</th><th class="r">${t('tools.fieldsH')}</th><th class="r">${t('tools.cost')}</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${r.name}</td><td class="r num"><b>${N(Math.floor(r.s.limit))}</b></td><td class="r num">${speedOf(r.u)}</td><td class="r num">${N(cost(r.u))}</td></tr>`).join('')}</tbody></table></div>
      <details class="rules" data-key="rainbow-tips"><summary>${t('rainbow.how')}</summary><ol>${[1, 2, 3, 4, 5].map(i => `<li>${t('rainbow.step' + i)}</li>`).join('')}</ol></details><p class="muted small">${t('rainbow.note')}</p>`;
  }

  // Uitkomst voor een oase: een duidelijk ja of nee, de vergelijking en wat er wél nodig is.
  function oasisOut(fd) {
    const o = oasisInput(fd), total = O.fullBounty(o.animals), hasTroops = o.units.some(n => n > 0);
    const limitTable = () => {
      if (!hasTroops && !o.hero) return '';
      const max = O.limits(o);
      return `<h4>${t('oasis.limits')}</h4><p class="muted small">${t('oasis.limitsP', { troops: troopList(o.tribe, o.units) || t('role.hero') })}</p>
        <ul class="oa-limits">${max.map((n, i) => `<li${n ? '' : ' class="none"'}><span>${t('animal.' + i)}</span><b class="num">${n >= 200 ? '200+' : N(n)}</b></li>`).join('')}</ul>`;
    };
    const tips = `<details class="rules" data-key="oasis-tips"><summary>${t('oasis.tips')}</summary><ul>${[1, 2, 3, 4, 5].map(i => `<li>${t('oasis.tip' + i)}</li>`).join('')}</ul></details><p class="muted small">${t('oasis.note')}</p>`;
    if (!total) return `<p class="muted">${t('oasis.need')}</p>${limitTable()}${tips}`;
    const best = O.bestGroup(o), kind = O.verdict(best), clean = !!best && kind === 'good' && !best.deadCount;
    const left = best ? best.killed.reduce((n, k, i) => n + (o.animals[i] || 0) - k, 0) : 0, ideal = clean ? null : O.cleanGroup(o, false);
    const all = hasTroops || o.hero ? ['raid', 'attack'].map(move => O.fight({ ...o, move })) : [];
    let head = '';
    if (best) {
      const report = fd.from && fromReport(fd.from), to = C.parseXY(fd.to || '');
      const send = kind !== 'bad' && report && to ? sendBtn({ memberId: S.me, fx: report.x, fy: report.y, fromName: report.vName, ...Object.fromEntries(best.units.map((n, i) => ['u' + (i + 1), n])), hero: o.hero ? 1 : 0 }, to.x, to.y, best.move) : '';
      head = `<div class="oa-verdict ${kind}"><strong>${t(clean ? 'oasis.clean' : 'oasis.' + kind)}</strong>
        ${kind === 'bad' ? `<p>${t('oasis.badP')}</p>` : `<p>${t('oasis.send', { troops: troopList(o.tribe, best.units) + (o.hero ? ' + ' + t('role.hero') : ''), move: t('oasis.' + best.move) })}</p>
        <p>${t('oasis.result', { dead: N(best.deadCount), cost: N(best.cost), bounty: N(best.bounty), net: signed(best.net) })}</p>${left ? `<p>${tn(left, 'oasis.leftOne', 'oasis.left')}</p>` : ''}`}${send ? `<div class="row">${send}</div>` : ''}</div>`;
    }
    const row = (name, f) => `<tr><td>${name}<br><span class="muted small">${troopList(o.tribe, f.units)}</span></td><td class="r num">${N(f.deadCount)}<br><span class="muted small">${N(f.cost)}</span></td><td class="r num">${N(f.bounty)}</td><td class="r num"><b class="${f.net < 0 ? 'num down' : 'num up'}">${signed(f.net)}</b></td></tr>`;
    const compare = all.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('oasis.option')}</th><th class="r">${t('oasis.lost')}</th><th class="r">${t('oasis.bounty')}</th><th class="r">${t('oasis.net')}</th></tr></thead><tbody>
      ${best && kind !== 'bad' ? row(t('oasis.advice') + ' · ' + t('oasis.' + best.move), best) : ''}${all.map(f => row(t('oasis.all') + ' · ' + t('oasis.' + f.move), f)).join('')}</tbody></table></div>` : '';
    const needs = O.needed(o), cell = f => f ? `${N(f.n)}<br><span class="muted small">${t('oasis.dies', { n: N(f.deadCount) })}</span>` : '–';
    return `${head}${compare}<h4>${t('oasis.needs')}</h4>${ideal ? `<p>${t('oasis.ideal', { troops: troopList(o.tribe, ideal.units), move: t('oasis.' + ideal.move) })}</p>` : ''}<p class="muted small">${t('oasis.needsP', { bounty: N(total) })}</p>
      <div class="tbl"><table class="stack"><thead><tr><th>${t('tools.unit')}</th><th class="r">${t('oasis.profitFrom')}</th><th class="r">${t('oasis.goodFrom')}</th></tr></thead>
      <tbody>${needs.map(r => `<tr><td>${unitCell(o.tribe, r.i)}</td><td class="r num">${cell(r.profit)}</td><td class="r num">${cell(r.good)}</td></tr>`).join('')}</tbody></table></div>${limitTable()}${tips}`;
  }

  // ---------- uitkomsten ----------
  const resLine = r => `<span class="res-line">${RES4.map((k, i) => `<span class="res-n" title="${esc(t('res.' + k))}"><i class="res-dot ${k}" aria-hidden="true"></i><span class="sr">${esc(t('res.' + k))} </span>${N(r[i])}</span>`).join('')}</span>`;
  const OUT = {
    oasis: oasisOut,
    rainbow: rainbowOut,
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

  // Vult de velden bij na plakken, een ander dorp of een ander volk.
  function oasisSync(form, fd) {
    const old = T.vals.oasis || {}, read = $('#oa-read');
    if ((fd.paste || '') !== (old.paste || '')) {
      const page = O.parseOasis(fd.paste), all = list => list.reduce((a, b) => a + b, 0);
      if (page) page.animals.forEach((n, i) => { form['a' + i].value = fd['a' + i] = n || ''; });
      if (page?.xy) form.to.value = fd.to = page.xy.x + '|' + page.xy.y;
      if (read) read.textContent = !String(fd.paste).trim() ? t('oasis.pasteHint') : !page ? t('oasis.unread') : page.killed ? t('oasis.readReport', { n: N(all(page.animals)), dead: N(all(page.killed)) }) : t('oasis.read', { n: N(all(page.animals)) });
    }
    const moved = fd.from !== undefined && fd.from !== old.from, r = moved && fd.from ? fromReport(fd.from) : null;
    if (r) form.tribe.value = fd.tribe = String(myTribe());
    if (r || String(fd.tribe) !== String(old.tribe)) {
      const units = r ? reportUnits(r) : Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ['u' + i, '']));
      Object.assign(fd, units);
      if (!r && form.from) form.from.value = fd.from = '';
      form.querySelector('.oa-units').innerHTML = troopInputs(Number(fd.tribe) || myTribe(), units);
    }
  }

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
    if (tab === 'oasis') oasisSync(form, fd);
    // Een ander volk krijgt meteen zijn eigen rainbow.
    if (tab === 'rainbow' && T.vals.rainbow && String(fd.tribe) !== String(T.vals.rainbow.tribe)) {
      const start = rainbowStart(Number(fd.tribe) || myTribe());
      Object.assign(fd, { ...start, level: fd.level });
      form.querySelector('.oa-units').innerHTML = troopInputs(start.tribe, start);
    }
    T.vals[tab] = fd;
    const out = $('#tool-out');
    if (!out) return;
    out.innerHTML = OUT[tab](fd);
    // Op smalle schermen staan de kolomnamen naast elke waarde, net als in de andere tabellen.
    labelCells(out);
  }
  document.addEventListener('input', e => { const f = e.target.closest?.('form[data-tool]'); if (f) update(f); });
  document.addEventListener('change', e => { const f = e.target.closest?.('form[data-tool]'); if (f) update(f); });

  V.rekenhulp = () => { if (TABS.includes(S.tab)) T.tab = S.tab; return page(); };
  const page = () => `<section class="band"><div class="wrap"><div class="head"><h1>${t('nav.tools')}</h1><p>${t('tools.lead')}</p></div>
    <div class="wtabs" role="tablist" aria-label="${t('nav.tools')}">${TABS.map(k => `<button type="button" role="tab" aria-selected="${T.tab === k}" data-act="tool-tab" data-tab="${k}">${t('tools.tab.' + k)}</button>`).join('')}</div>
    <div class="grid-tool"><form class="panel toolform" data-tool="${T.tab}" data-form="tool"><h3>${t('tools.h.' + T.tab)}</h3><p class="muted small" style="margin-bottom:12px">${t('tools.p.' + T.tab)}</p>${FORMS[T.tab]()}</form>
    <div class="panel tool-out" id="tool-out" aria-live="polite"></div></div></div></section>`;

  // Het adres volgt de tab, zodat een link als #rekenhulp/oasis daarna niet terugspringt.
  A['tool-tab'] = el => { T.tab = S.tab = el.dataset.tab; history.replaceState(null, '', '#rekenhulp/' + T.tab); render(); };
  A['tool-counter-op'] = () => { const c = T.counter; if (c) opForm(null, { x: c.x, y: c.y, landing: c.landing, name: t('tools.counterName') }); };
  // Na het tekenen: eerste uitkomst berekenen.
  function mounted() {
    const f = document.querySelector('form[data-tool]');
    if (!f) return;
    if (f.eunit) f.eunit.dataset.tribe = f.etribe.value;
    update(f);
  }
  return { mounted, tabs: () => TABS.map(k => [k, t('tools.tab.' + k)]), open: tab => { if (TABS.includes(tab)) T.tab = tab; } };
}
