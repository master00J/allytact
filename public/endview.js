// Het eindspel: de Wereldwonderplanner met graansimulatie en rooster, wie waarvoor verantwoordelijk is, artefacten
// overdragen, operaties evalueren en het seizoensarchief. Ook de nachtwacht (bij Leden) en de noodoproepen staan hier.
// Rekenen doet endgame.js, nightwatch.js en season.js; troepen en graan stuurt iedereen zelf in Travian.
import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, tn, getLang } from './i18n.js';
import { JOB_AREAS, HANDOVER_CHECKS, LEADS } from './policy.js';
import { WINDOW } from './provision.js';
import { SPANS, MISSES, simulate, dayGrid, rotation, standing } from './endgame.js';
import { watchRows, onDuty, shiftSeries } from './nightwatch.js';
import { RESULTS, strikeKey, opFacts } from './season.js';
import { download } from './export.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, PEOPLE = 20;
const ALARM_SHOWN = 12 * HOUR;
const two = n => String(n).padStart(2, '0');
// Een ronde bovengrens voor de as: 1, 2, 2,5 of 5 keer een macht van tien.
export function niceTop(n) {
  if (!(n > 0)) return 1;
  const base = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 2.5, 5, 10].find(k => k * base >= n) * base;
}
// De voorraad op één moment, uit de knikpunten van de simulatie.
export function stockAt(points, at) {
  let i = points.findLastIndex(p => p.at <= at);
  if (i < 0) return points[0].stock;
  const a = points[i], b = points[i + 1];
  return b && b.at > a.at ? a.stock + (b.stock - a.stock) * (at - a.at) / (b.at - a.at) : a.stock;
}

export function installEndgame(x) {
  const { S, A, CHG, $, esc, icon, N, list, doc, write, add, patch, remove, canCreate, canEdit, settings, members, mname, role, xy, mapGo, when, tz, cd, ago, dateLabel, openForm, fld, opt, toast, render, copyText, game, CO,
    button, section, empty, link, helpUnitField, helpPick, unitFields, villageSelect, pickVillage, annForm, firstRows } = x;
  S.eg = { span: 48, miss: 0, skip: '', extra: 0, planned: false };
  // Bij een noodoproep telt elke minuut; ago zegt de eerste tien minuten alleen 'nu'.
  const past = ms => { const n = Math.floor((serverNow() - ms) / MIN); return n < 1 ? t('common.now') : t('foe.ago', { n: n < 60 ? n + ' ' + t('time.min') : ago(ms) }); };
  const pc = n => Math.max(0, Math.min(100, n)).toFixed(1), clock = ms => C.fmtClock(ms, tz()).slice(0, 5), dayTime = ms => two(Math.floor(ms / HOUR) % 24) + ':' + two(Math.floor(ms / MIN) % 60);
  const minute = ms => when(ms).replace(/(\d\d:\d\d):\d\d$/, '$1');
  const span = ms => C.fmtDuration(Math.round(ms / MIN) * 60).replace(/^(\d+:\d\d):00$/, '$1');
  const tribeOf = id => { const m = members().find(r => r.id === id); return Number(m?.tribe) || 0; };
  const speed = () => settings().worldSpeed || 1;
  const stat = (label, value, small = '', cls = '') => `<div class="${cls}"><small>${label}</small><b>${value}</b><span>${small}</span></div>`;
  const head = (title, slot = '', lead = '') => `${section(title, slot)}${lead ? `<p class="muted">${lead}</p>` : ''}`;
  const area = (id, label, name, value, max, hint) => fld(id, label, `<textarea id="${id}" name="${name}" rows="3" maxlength="${max}">${esc(value || '')}</textarea>`, hint);
  const localTime = (id, label, name, value, required, hint) => fld(id, label, `<input id="${id}" name="${name}" type="datetime-local"${required ? ' required' : ''} value="${value ? C.toLocalInput(value, tz()).slice(0, 16) : ''}">`, hint);
  const memberSelect = (id, name, value, none) => `<select id="${id}" name="${name}">${none ? opt('', none, value || '') : ''}${members().map(m => opt(m.id, m.name, value || '')).join('')}</select>`;

  // ---------- Wereldwonder- en artefactdorpen ----------
  const places = () => list('supply').filter(s => s.status !== 'gestopt').sort((a, b) => (b.kind === 'ww') - (a.kind === 'ww') || a.at - b.at);
  const routesOf = s => list('supply_route').filter(r => r.supplyId === s.id);
  const guards = s => list('garrison').filter(g => g.supplyId === s.id);
  let shown = null;
  function run(s, more = {}) {
    const p = s.provision, now = serverNow();
    if (!p || now < p.at || now - p.at > WINDOW) return null;
    return simulate({ p, routes: routesOf(s), garrison: guards(s), to: s, tribeOf, nameOf: mname, worldSpeed: speed(), offset: tz(), now, hours: S.eg.span, planned: S.eg.planned, miss: S.eg.miss, skip: S.eg.skip, extra: S.eg.extra, ...more });
  }
  function chart(s, sim) {
    const top = niceTop(Math.max(s.provision.buffer, ...sim.points.map(p => p.stock))), from = sim.points[0].at, len = sim.end - from;
    const px = at => ((at - from) / len * 1000).toFixed(1), py = n => (200 - n / top * 200).toFixed(1);
    const line = sim.points.map((p, i) => (i ? 'L' : 'M') + px(p.at) + ' ' + py(p.stock)).join('');
    // Stukken zonder graan: twee opeenvolgende punten op nul.
    const dry = sim.points.slice(1).map((p, i) => [sim.points[i], p]).filter(([a, b]) => !a.stock && !b.stock && b.at > a.at).map(([a, b]) => `<rect class="dry" x="${px(a.at)}" y="0" width="${(px(b.at) - px(a.at)).toFixed(1)}" height="200"/>`).join('');
    const step = S.eg.span === 24 ? 6 : 12, first = Math.ceil((from + tz() * MIN) / (step * HOUR)) * step * HOUR - tz() * MIN, ticks = [];
    for (let at = first; at < sim.end; at += step * HOUR) if (px(at) > 30 && px(at) < 975) ticks.push(`<i style="left:${pc(px(at) / 10)}%">${clock(at) === '00:00' ? esc(dateLabel(new Date(at + tz() * MIN).toISOString().slice(0, 10))) : clock(at)}</i>`);
    const verdict = sim.emptyAt != null ? t('eg.dry', { when: when(sim.emptyAt) }) : t('eg.fine', { n: N(sim.low.stock), when: when(sim.low.at) });
    return `<div class="eg-chart"><div class="eg-y"><span>${N(top)}</span><span>${N(top / 2)}</span><span>0</span></div>
      <div class="eg-plot" data-eg-plot role="img" aria-label="${esc(verdict)}"><svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">${dry}<line class="grid" x1="0" y1="100" x2="1000" y2="100"/>
        ${s.provision.buffer ? `<line class="buffer" x1="0" y1="${py(s.provision.buffer)}" x2="1000" y2="${py(s.provision.buffer)}"/>` : ''}<path class="fill" d="${line}L1000 200L0 200Z"/><path class="line" d="${line}"/></svg>
        <div class="eg-cross" hidden><b></b><span></span></div></div>
      <div class="eg-x">${ticks.join('')}</div></div>
      <p class="eg-key">${s.provision.buffer ? `<span><i class="k-buffer"></i>${t('eg.kBuffer', { n: N(s.provision.buffer) })}</span>` : ''}${dry ? `<span><i class="k-dry"></i>${t('eg.kDry')}</span>` : ''}</p>`;
  }
  function simHTML(s) {
    const e = S.eg, sim = run(s), routes = routesOf(s), people = [...new Set(routes.map(r => r.memberId))];
    shown = sim && { points: sim.points, from: sim.points[0].at, end: sim.end };
    const measure = canEdit('supply', s) ? `<button class="btn" type="button" data-act="prov-new" data-col="supply" data-id="${esc(s.id)}">${t('prov.new')}</button>` : '';
    if (!sim) return `<div class="panel">${head(t('eg.sim'))}<div class="empty"><b>${t(s.provision ? 'prov.stale' : 'eg.noMeasure')}</b>${t('eg.noMeasureP')}</div><div class="row">${measure}</div></div>`;
    const age = serverNow() - s.provision.at, sel = (name, options) => `<select id="eg-${name}" data-chg="eg-sim" data-k="${name}">${options}</select>`;
    const loads = sim.loads, { rows, more } = firstRows(loads, 'eg-loads-' + s.id, 24, 12);
    const state = l => l.missed ? `<span class="tag alarm">${t('eg.missedTag')}</span>` : l.planned ? `<span class="tag dim">${t('sup.todo')}</span>` : l.guess ? `<span class="tag dim">${t('eg.guess')}</span>` : `<span class="tag grow">${t('sup.active')}</span>`;
    const lines = [sim.emptyAt != null ? `<b>${t('eg.dry', { when: esc(when(sim.emptyAt)) })}</b> ${t('eg.short', { n: N(sim.short), d: N(sim.perDay) })}` : `<b>${t('eg.fine', { n: N(sim.low.stock), when: esc(when(sim.low.at)) })}</b>`,
      sim.bufferAt != null && sim.emptyAt == null ? t('eg.buffer', { when: esc(when(sim.bufferAt)), n: N(s.provision.buffer) }) : '', sim.missed ? tn(sim.missed, 'eg.missedOne', 'eg.missedN') : '', sim.over >= 1 ? t('eg.over', { n: N(sim.over) }) : '',
      sim.unknown.length ? t('eg.unknown', { names: esc([...new Set(sim.unknown.map(r => mname(r.memberId)))].join(', ')) }) : ''].filter(Boolean);
    return `<div class="panel eg-sim">${head(t('eg.sim'), `<div class="row">${measure}</div>`, t('eg.simP'))}
      <div class="eg-controls"><label>${t('eg.span')}${sel('span', SPANS.map(h => opt(h, h + ' ' + t('time.h'), e.span)).join(''))}</label>
        <label>${t('eg.miss')}${sel('miss', MISSES.map(n => opt(n, n ? t('eg.missN', { n }) : t('eg.miss0'), e.miss)).join(''))}</label>
        <label>${t('eg.skip')}${sel('skip', opt('', t('eg.skip0'), e.skip) + people.map(id => opt(id, mname(id), e.skip)).join(''))}</label>
        <label>${t('eg.extra')}<input id="eg-extra" data-chg="eg-sim" data-k="extra" type="number" min="0" max="10000000" step="100" inputmode="numeric" value="${e.extra || ''}" placeholder="0"></label>
        ${routes.some(r => !r.active) ? `<label class="check"><input id="eg-planned" type="checkbox" data-chg="eg-sim" data-k="planned"${e.planned ? ' checked' : ''}>${t('eg.planned')}</label>` : ''}</div>
      ${chart(s, sim)}
      <div class="calc${sim.emptyAt != null ? ' late' : ''}">${lines.join('<br>')}</div>
      ${age > 2 * HOUR ? `<p class="note small">${t('eg.old', { n: past(s.provision.at) })}</p>` : ''}
      <details data-key="eg-loads-${s.id}"><summary class="btn quiet small">${t('eg.loads', { n: loads.length })}</summary>
        ${loads.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('eg.arrives')}</th><th>${t('common.player')}</th><th class="r">${t('res.crop')}</th><th class="r">${t('eg.after')}</th><th>${t('form.stand')}</th></tr></thead><tbody>${rows.map(l =>
          `<tr><td>${esc(minute(l.at))}</td><td>${esc(l.who ? mname(l.who) : l.player || t('common.unknown'))}</td><td class="r">${N(l.crop)}</td><td class="r">${N(stockAt(sim.points, l.at))}</td><td>${state(l)}</td></tr>`).join('')}</tbody></table></div>${more}` : `<p class="muted">${t('eg.noLoads')}</p>`}
        <p class="muted small">${t('eg.model')}</p></details></div>`;
  }
  function gridHTML(s) {
    const routes = routesOf(s), g = dayGrid(routes, { to: s, tribeOf, worldSpeed: speed(), offset: tz() }), most = Math.max(1, ...g.hours.map(h => h.active + h.planned)), plan = g.hours.some(h => h.planned);
    const bars = g.hours.map((h, i) => { const n = h.active + h.planned, tip = t('foe.hourTip', { from: two(i), to: two(i + 1), n: N(n) }); return `<span${n ? ` data-tip="${tip}"` : ''}>${h.planned ? `<i class="plan" style="height:${pc(h.planned / most * 100)}%"></i>` : ''}${h.active ? `<i class="busy" style="height:${pc(h.active / most * 100)}%"></i>` : ''}</span>`; }).join('');
    const goal = Number(s.crop) || 0;
    return `<div class="panel">${head(t('eg.grid'), canCreate('supply') ? `<div class="row">${button('eg-rotate', icon('plus') + t('eg.propose'), 'primary', s.id)}</div>` : '', t('eg.gridP'))}
      ${g.times.length ? `<p><b>${t('eg.perDay', { n: N(g.total) })}</b>${goal ? ' ' + t('eg.goal', { n: N(goal) }) : ''}${g.gap && g.gap.len > HOUR ? `<br>${t('eg.gap', { n: span(g.gap.len), from: dayTime(g.gap.from), to: dayTime(g.gap.to) })}` : ''}</p>
        <div class="hours stack" role="img" aria-label="${esc(t('eg.perDay', { n: N(g.total) }))}">${bars}</div><div class="hours-axis" aria-hidden="true">${[0, 6, 12, 18, 24].map(h => `<i style="left:${pc(h / 24 * 100)}%">${two(h)}</i>`).join('')}</div>
        ${plan ? `<p class="eg-key"><span><i class="k-busy"></i>${t('sup.active')}</span><span><i class="k-plan"></i>${t('sup.todo')}</span></p>` : ''}
        <details data-key="eg-grid-${s.id}"><summary class="btn quiet small">${t('foe.table')}</summary><div class="tbl"><table><thead><tr><th>${t('foe.hour')}</th><th class="r">${t('sup.active')}</th><th class="r">${t('sup.todo')}</th></tr></thead><tbody>${g.hours.map((h, i) => h.active || h.planned ? `<tr><td>${two(i)}:00</td><td class="r">${N(h.active)}</td><td class="r">${N(h.planned)}</td></tr>` : '').join('')}</tbody></table></div></details>`
      : `<p class="muted">${t('eg.noGrid')}</p>`}
      <div class="row">${button('route-new', t('sup.join'), '', s.id)}${link('grondstoffen', t('eg.routes'))}</div></div>`;
  }
  const GTAG = { gepland: 'dim', aanwezig: 'grow', weg: 'dim' };
  function guardHTML(s) {
    const rows = guards(s).filter(g => g.status !== 'weg').sort((a, b) => (b.status === 'aanwezig') - (a.status === 'aanwezig') || (a.from || 0) - (b.from || 0)), sum = standing(rows), late = g => g.status === 'gepland' && g.from && g.from < serverNow();
    const body = rows.map(g => `<tr class="${g.memberId === S.me ? 'mine' : ''}"><td><b>${esc(mname(g.memberId))}</b>${g.fromName || g.fx != null ? `<br><small class="muted">${esc(g.fromName || '')} ${g.fx != null ? mapGo(g.fx, g.fy) : ''}</small>` : ''}</td>
      <td class="r">${N(g.units)}<br><small class="muted">${t('eg.upkeep', { n: N(g.crop) })}</small></td><td class="r">${N(g.defInf)} / ${N(g.defCav)}</td>
      <td><span class="tag ${late(g) ? 'alarm' : GTAG[g.status]}">${t(late(g) ? 'eg.g.late' : 'eg.g.' + g.status)}</span>${g.status === 'gepland' && g.from ? `<br><small>${esc(minute(g.from))}</small>` : ''}${g.until ? `<br><small>${t('eg.g.until', { when: esc(minute(g.until)) })}</small>` : ''}${g.note ? `<br><small class="muted">${esc(g.note)}</small>` : ''}</td>
      <td class="r">${canEdit('garrison', g) ? `${button(g.status === 'gepland' ? 'eg-here' : 'eg-gone', t(g.status === 'gepland' ? 'eg.g.here' : 'eg.g.back'), 'small', g.id)} ${button('eg-guard-edit', t('action.edit'), 'small quiet', g.id)}` : ''}</td></tr>`).join('');
    return `<div class="panel">${head(t('eg.guard'), `<div class="row">${button('eg-guard', icon('plus') + t('eg.guardAdd'), '', s.id)}</div>`, t('eg.guardP'))}
      ${rows.length ? `<p>${t('eg.guardSum', { n: N(sum.here.units), i: N(sum.here.defInf), c: N(sum.here.defCav), u: N(sum.here.crop) })}${sum.coming.n ? '<br>' + t('eg.guardMore', { n: N(sum.coming.units), u: N(sum.coming.crop) }) : ''}</p>
        <div class="tbl"><table class="stack"><thead><tr><th>${t('common.player')}</th><th class="r">${t('common.defenders')}</th><th class="r">${t('eg.points')}</th><th>${t('form.stand')}</th><th></th></tr></thead><tbody>${body}</tbody></table></div>` : `<p class="muted">${t('eg.guardNone')}</p>`}</div>`;
  }
  function wonderHTML() {
    const all = places(), s = all.find(r => r.id === S.sub) || all[0], start = canCreate('supply') ? `<button class="btn primary" type="button" data-act="sup-new">${icon('plus')}${t('sup.new')}</button>` : '';
    if (!s) { shown = null; return `<div class="empty"><b>${t('eg.emptyH')}</b>${t('eg.emptyP')}</div><div class="row">${start}</div>`; }
    const v = S.idx?.byXY.get(s.x + '|' + s.y), sim = run(s, { miss: 0, skip: '', extra: 0, planned: false }), here = standing(guards(s)).here, day = dayGrid(routesOf(s), { to: s, tribeOf, worldSpeed: speed(), offset: tz(), planned: false });
    const goal = Number(s.levelGoal) || 100, pick = all.length > 1 ? `<div class="switcher">${all.map(r => `<a class="btn small" href="#eindspel/wonder/${esc(r.id)}"${r === s ? ' aria-current="true"' : ''}>${esc(r.name)}</a>`).join('')}</div>` : '';
    return `${pick}<div class="panel eg-top"><div class="section-title"><div><h2>${esc(s.name)}</h2><p class="muted">${t('sup.kind.' + s.kind)} · ${esc(v?.name || s.vName || '')} ${mapGo(s.x, s.y)}${v?.player ? ' · ' + esc(v.player) : ''}</p></div>
        <div class="row">${game('tile', s.x, s.y)}${canEdit('supply', s) ? button('sup-edit', t('action.edit'), 'quiet', s.id) : ''}</div></div>
      ${s.kind === 'ww' ? `<div class="eg-level"><div><b>${s.level != null ? t('eg.level', { n: s.level }) : t('eg.levelNone')}</b><span class="muted small">${t('eg.levelGoal', { n: goal })}${s.levelAt ? ' · ' + esc(past(s.levelAt)) : ''}</span></div><span class="meter"><i style="width:${pc((s.level || 0) / goal * 100)}%"></i></span>${canEdit('supply', s) ? button('eg-level', t('eg.levelSet'), 'small', s.id) : ''}</div>` : ''}
      <div class="war-stats eg-stats">${stat(t('eg.sNow'), sim ? N(sim.start) : '–', sim ? t('eg.sNet', { n: (sim.net > 0 ? '+' : '') + N(sim.net) }) : t('eg.noMeasure'))}
        ${stat(t('eg.sEmpty'), sim ? sim.emptyAt != null ? cd(sim.emptyAt, t('common.now')) : t('eg.sSafe') : '–', sim ? sim.emptyAt != null ? esc(when(sim.emptyAt)) : t('eg.sSpan', { n: S.eg.span }) : '', sim?.emptyAt != null ? 'hot' : sim ? 'good' : '')}
        ${stat(t('eg.sDay'), N(day.total), Number(s.crop) ? t('eg.goal', { n: N(s.crop) }) : t('eg.sRoutes'))}
        ${stat(t('eg.sGuard'), N(here.units), t('eg.upkeep', { n: N(here.crop) }))}</div>${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}</div>
      ${simHTML(s)}${gridHTML(s)}${guardHTML(s)}${all.length ? `<div class="row">${start.replace(' primary', '')}</div>` : ''}`;
  }
  CHG['eg-sim'] = el => {
    const k = el.dataset.k, id = el.id;
    S.eg[k] = k === 'planned' ? el.checked : k === 'skip' ? el.value : Math.max(0, Math.round(Number(el.value) || 0));
    render();
    document.getElementById(id)?.focus({ preventScroll: true });
  };
  // Kruisdraad: tijd en voorraad onder de muis of vinger.
  $('#main').addEventListener('pointermove', e => {
    const plot = e.target.closest?.('[data-eg-plot]'), cross = $('.eg-cross');
    if (!cross) return;
    cross.hidden = !plot || !shown;
    if (cross.hidden) return;
    const box = plot.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)), at = shown.from + f * (shown.end - shown.from);
    cross.style.left = pc(f * 100) + '%'; cross.classList.toggle('flip', f > .6);
    $('b', cross).textContent = N(stockAt(shown.points, at)); $('span', cross).textContent = minute(at);
  });
  $('#main').addEventListener('pointerleave', () => { const cross = $('.eg-cross'); if (cross) cross.hidden = true; });

  A['eg-level'] = el => {
    const s = doc('supply', el.dataset.id);
    if (s) openForm({
      title: t('eg.levelSet'),
      body: `<div class="fgrid">${fld('f-level', t('eg.levelNow'), `<input id="f-level" name="level" type="number" min="0" max="100" step="1" required inputmode="numeric" value="${s.level ?? ''}">`)}${fld('f-goal', t('eg.levelTo'), `<input id="f-goal" name="goal" type="number" min="1" max="100" step="1" required inputmode="numeric" value="${s.levelGoal || 100}">`)}</div>`,
      async onSubmit(fd) { await patch('supply', s, { level: Number(fd.level), levelGoal: Number(fd.goal) }, true); toast(t('eg.saved')); }
    });
  };
  // Een voorstel: wie wanneer hoeveel graan laat aankomen. Het lid maakt de route daarna zelf aan in de marktplaats.
  A['eg-rotate'] = el => {
    const s = doc('supply', el.dataset.id);
    if (!s) return;
    const routes = routesOf(s), g = dayGrid(routes, { to: s, tribeOf, worldSpeed: speed(), offset: tz() }), sim = run(s, { miss: 0, skip: '', extra: 0, planned: true }), busy = new Set(routes.map(r => r.memberId));
    const people = members().filter(m => m.vills.length && Number(m.tribe)).map(m => { const village = [...m.vills].filter(v => v.x !== s.x || v.y !== s.y).sort((a, b) => C.dist(a, s) - C.dist(b, s))[0]; return village && { id: m.id, name: m.name, tribe: m.tribe, village, d: C.dist(village, s) }; }).filter(Boolean)
      .sort((a, b) => busy.has(a.id) - busy.has(b.id) || a.d - b.d).slice(0, PEOPLE);
    if (!people.length) return toast(t('eg.noPeople'), 'err');
    const need = Math.max(sim?.perDay || 0, (Number(s.crop) || 0) - g.total, 0);
    const plan = fd => rotation({ need: Number(fd.need) || 0, people: people.filter(m => fd['p-' + m.id]), times: g.times, to: s, worldSpeed: speed(), start: 0 });
    openForm({
      title: t('eg.propose'), submit: t('eg.proposeGo'),
      body: `<p class="note small">${t('eg.proposeP')}</p>${fld('f-need', t('eg.need'), `<input id="f-need" name="need" type="number" min="500" max="100000000" step="1" required inputmode="numeric" value="${need ? Math.ceil(need / 500) * 500 : ''}">`, t('eg.needP'))}
        <fieldset class="duties-pick"><legend>${t('eg.who')}</legend>${people.map((m, i) => `<label class="check"><input type="checkbox" name="p-${esc(m.id)}" value="1"${i < 4 && !busy.has(m.id) ? ' checked' : ''}><span>${esc(m.name)}<small>${t('eg.whoP', { n: C.fmtDec(m.d) })}${busy.has(m.id) ? ' · ' + t('eg.busy') : ''}</small></span></label>`).join('')}</fieldset>
        <div id="f-plan" aria-live="polite"></div>`,
      onInput(fd, f) {
        const rows = plan(fd);
        $('#f-plan', f).innerHTML = rows.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('common.player')}</th><th>${t('eg.arrives')}</th><th>${t('common.depart')}</th><th class="r">${t('res.crop')}</th><th class="r">${t('eg.merchants')}</th></tr></thead><tbody>${rows.map(r =>
          `<tr><td data-l="${t('common.player')}">${esc(r.name)}<br><small class="muted">${esc(r.village.name || '')} ${xy(r.village.x, r.village.y)}</small></td><td data-l="${t('eg.arrives')}">${two(r.hour)}:${two(r.minute)}</td><td data-l="${t('common.depart')}">${r.trip != null ? dayTime((r.at - r.trip % DAY + DAY) % DAY) : '–'}</td><td class="r" data-l="${t('res.crop')}">${N(r.crop)}</td><td class="r" data-l="${t('eg.merchants')}">${r.merchants || '–'}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted small">${t('eg.pickWho')}</p>`;
      },
      async onSubmit(fd) {
        const rows = plan(fd);
        if (!rows.length) throw new Error(t('eg.pickWho'));
        await write(rows.map(r => ({ op: 'set', col: 'supply_route', data: { supplyId: s.id, memberId: r.id, fromName: r.village.name || '', fx: r.village.x, fy: r.village.y, wood: 0, clay: 0, iron: 0, crop: r.crop, hour: r.hour, minute: r.minute, times: 1, every: 24, mode: 'deliver', active: false } })), true);
        toast(tn(rows.length, 'eg.proposedOne', 'eg.proposedN'));
      }
    });
  };
  function guardForm(s, g, memberId = g?.memberId || S.me) {
    if (!s) return;
    const m = members().find(r => r.id === memberId) || {}, tribe = C.PLAYABLE.includes(Number(m.tribe)) ? Number(m.tribe) : 0, vills = (m.vills || []).filter(v => v.x !== s.x || v.y !== s.y), lead = !g && canCreate('supply');
    const at = g?.fx != null ? g.fx + '|' + g.fy + '|' + (g.fromName || '') : vills[0] ? vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || '') : '';
    openForm({
      title: g ? t('eg.guardEdit') : t('eg.guardAdd'),
      body: `<p class="note small">${t('eg.guardHint')}</p>${lead ? fld('f-member', t('common.player'), memberSelect('f-member', 'memberId', memberId)) : ''}
        ${vills.length ? fld('f-from', t('op.from'), villageSelect('from', vills, at)) : ''}${fld('f-fromXY', t('res.otherFrom'), '<input id="f-fromXY" name="fromXY" placeholder="x|y">')}
        ${tribe ? `<div class="fgrid unit-fields">${[0, 1, 2, 3, 4, 5].map(i => helpUnitField(tribe, i, g?.['u' + (i + 1)])).join('')}</div>` : `<div class="fgrid">${fld('f-units', t('def.unitCount'), `<input id="f-units" name="units" type="number" min="1" required inputmode="numeric" value="${g?.units || ''}">`)}${fld('f-crop', t('eg.upkeepF'), `<input id="f-crop" name="crop" type="number" min="0" inputmode="numeric" value="${g?.crop || ''}">`)}</div>`}
        <div class="fgrid">${localTime('f-since', t('eg.g.from'), 'since', g ? g.from : null)}${localTime('f-until', t('eg.g.to'), 'until', g?.until, false, t('eg.g.toP'))}</div>${area('f-note', t('form.note'), 'note', g?.note, 300)}<div class="calc" id="f-calc" aria-live="polite"></div>`,
      onInput(fd, f) {
        if (lead && fd.memberId !== memberId) return guardForm(s, null, fd.memberId);
        const pick = helpPick(fd, tribe), all = pick && C.troopCombat(tribe, pick.counts);
        $('#f-calc', f).innerHTML = pick?.units ? t('eg.guardCalc', { n: N(pick.units), u: N(all.upkeep), i: N(pick.defInf), c: N(pick.defCav) }) : t('def.fillThenCalc');
      },
      async onSubmit(fd) {
        const pick = helpPick(fd, tribe), from = pickVillage(fd, 'from'), units = pick ? pick.units : Math.round(Number(fd.units) || 0);
        if (!(units > 0)) throw new Error(t('err.needCounts'));
        const clean = Object.fromEntries([1, 2, 3, 4, 5, 6].map(i => ['u' + i, null]));
        const data = { ...clean, ...(pick ? unitFields(pick.counts, 0) : {}), units, crop: pick ? C.troopCombat(tribe, pick.counts).upkeep : Math.round(Number(fd.crop) || 0), defInf: pick?.defInf || 0, defCav: pick?.defCav || 0, fromName: from?.name || '', fx: from ? from.x : null, fy: from ? from.y : null, from: fd.since ? C.fromLocalInput(fd.since, tz()) : null, until: fd.until ? C.fromLocalInput(fd.until, tz()) : null, note: fd.note.trim() };
        if (g) await patch('garrison', g, data, true); else await add('garrison', { ...data, supplyId: s.id, memberId, status: 'gepland' }, null, true);
        toast(t('eg.saved'));
      }
    });
  }
  A['eg-guard'] = el => guardForm(doc('supply', el.dataset.id));
  A['eg-guard-edit'] = el => { const g = doc('garrison', el.dataset.id); if (g) guardForm(doc('supply', g.supplyId), g); };
  const guardTo = status => async el => { const g = doc('garrison', el.dataset.id); if (g) await patch('garrison', g, { status }).then(() => toast(t('eg.saved')), () => {}); };
  A['eg-here'] = guardTo('aanwezig');
  A['eg-gone'] = guardTo('weg');

  // ---------- verantwoordelijkheden ----------
  function jobsHTML() {
    const rows = list('jobs'), lead = canCreate('jobs');
    const line = j => `<li><div><b>${esc(j.title)}</b><span>${j.memberId ? esc(mname(j.memberId)) : j.who ? esc(j.who) : `<span class="tag alarm">${t('eg.nobody')}</span>`}${j.backup ? ` <small class="muted">${t('eg.backup', { name: esc(j.backup) })}</small>` : ''}</span>${j.note ? `<small class="muted">${esc(j.note)}</small>` : ''}</div>
      ${canEdit('jobs', j) ? `<div class="row">${button('eg-job-edit', t('action.edit'), 'small quiet', j.id)}${button('eg-job-del', t('action.delete'), 'small quiet', j.id)}</div>` : ''}</li>`;
    return `<div class="panel">${head(t('eg.jobs'), lead ? `<div class="row">${button('eg-job', icon('plus') + t('eg.jobNew'), 'primary')}</div>` : '', t('eg.jobsP'))}
      <div class="eg-jobs">${JOB_AREAS.map(k => { const own = rows.filter(j => j.area === k).sort((a, b) => a.at - b.at); return own.length || lead ? `<section><h4>${t('eg.a.' + k)}</h4>${own.length ? `<ul>${own.map(line).join('')}</ul>` : `<p class="muted small">${t('eg.areaNone')} ${button('eg-job', t('eg.jobAdd'), 'small quiet', '', `data-area="${k}"`)}</p>`}</section>` : ''; }).join('') || `<p class="muted">${t('eg.jobsNone')}</p>`}</div></div>
      ${CO.jobs()}`;
  }
  function jobForm(j, areaKey = 'leiding') {
    openForm({
      title: t(j ? 'eg.jobEdit' : 'eg.jobNew'),
      body: `${fld('f-title', t('eg.jobTitle'), `<input id="f-title" name="title" required maxlength="80" value="${esc(j?.title || '')}" placeholder="${esc(t('eg.jobPh'))}">`)}
        <div class="fgrid">${fld('f-area', t('eg.area'), `<select id="f-area" name="area">${JOB_AREAS.map(k => opt(k, t('eg.a.' + k), j?.area || areaKey)).join('')}</select>`)}${fld('f-member', t('eg.jobWho'), memberSelect('f-member', 'memberId', j?.memberId, t('eg.nobody')))}
        ${fld('f-backup', t('eg.jobBackup'), `<input id="f-backup" name="backup" maxlength="40" value="${esc(j?.backup || '')}">`)}</div>${area('f-note', t('form.note'), 'note', j?.note, 300)}`,
      async onSubmit(fd) {
        const data = { title: fd.title.trim(), area: fd.area, memberId: fd.memberId || null, backup: fd.backup.trim(), note: fd.note.trim() };
        if (j) await patch('jobs', j, data, true); else await add('jobs', data, null, true);
        toast(t('eg.saved'));
      }
    });
  }
  A['eg-job'] = el => jobForm(null, el.dataset.area);
  A['eg-job-edit'] = el => { const j = doc('jobs', el.dataset.id); if (j) jobForm(j); };
  A['eg-job-del'] = el => remove('jobs', doc('jobs', el.dataset.id));

  // ---------- artefacten overdragen ----------
  const openHand = h => ['gepland', 'klaar'].includes(h.status), HTAG = { gepland: '', klaar: 'grow', gedaan: 'ally', gestopt: 'dim' };
  const artName = h => { const a = doc('artefacts', h.artefactId); return a?.name || t('art.one'); };
  function handHTML(h) {
    const v = S.idx?.byXY.get(h.x + '|' + h.y), on = openHand(h), may = on && (canEdit('handovers', h) || h.memberId === S.me), lead = canCreate('handovers');
    return `<article class="call"><div class="call-head ${on ? 'op' : 'calm'}"><div><h3>${esc(artName(h))}</h3><p>${t('eg.h.line', { from: esc(h.fromWho || t('common.unknown')), to: esc(mname(h.memberId)) })}</p></div>
      <div class="big">${on ? cd(h.landing, t('common.past')) : ''}<small>${esc(minute(h.landing))}</small></div></div>
      <div class="call-body"><p>${t('eg.h.to')} ${esc(v?.name || '')} ${mapGo(h.x, h.y)} <span class="tag ${HTAG[h.status]}">${t('eg.h.' + h.status)}</span></p>
      <fieldset class="eg-checks"><legend>${t('eg.h.checks')}</legend>${HANDOVER_CHECKS.map(k => `<label class="check"><input type="checkbox" data-chg="eg-check" data-id="${esc(h.id)}" data-k="${k}"${h.checks?.includes(k) ? ' checked' : ''}${may ? '' : ' disabled'}><span>${t('eg.c.' + k)}</span></label>`).join('')}</fieldset>
      ${h.note ? `<p class="note">${esc(h.note)}</p>` : ''}${may || lead ? `<div class="row">${may ? button('eg-hand-done', t('eg.h.doneBtn'), h.status === 'klaar' ? 'primary' : '', h.id) : ''}${lead ? (on ? button('eg-hand-edit', t('action.edit'), '', h.id) + button('eg-hand-stop', t('eg.h.stop'), 'quiet', h.id) : button('eg-hand-del', t('action.delete'), 'quiet', h.id)) : ''}</div>` : ''}</div></article>`;
  }
  function handsHTML() {
    const rows = list('handovers'), on = rows.filter(openHand).sort((a, b) => a.landing - b.landing), past = rows.filter(h => !openHand(h)).sort((a, b) => b.landing - a.landing).slice(0, 12);
    return `<div class="head"><h2>${t('eg.hands')}</h2>${canCreate('handovers') ? button('eg-hand', icon('plus') + t('eg.h.new'), 'primary') : ''}<p>${t('eg.handsP')}</p></div><p class="note">${t('eg.h.rule')}</p>
      ${on.length ? `<div class="grid2">${on.map(handHTML).join('')}</div>` : empty(t('eg.h.none'), t('eg.h.noneP'))}
      ${past.length ? `<details data-key="eg-past"><summary class="btn quiet">${t('eg.h.past', { n: past.length })}</summary><div class="grid2">${past.map(handHTML).join('')}</div></details>` : ''}`;
  }
  function handForm(h) {
    const arts = list('artefacts').sort((a, b) => (b.status === 'veroverd') - (a.status === 'veroverd') || String(a.name).localeCompare(String(b.name)));
    if (!arts.length) return toast(t('eg.h.needArt'), 'err', { label: t('art.title'), run: () => { location.hash = 'aanvallen/artefacten'; } });
    let filled = '';
    openForm({
      title: t(h ? 'eg.h.edit' : 'eg.h.new'),
      body: `${fld('f-art', t('art.one'), `<select id="f-art" name="art">${arts.map(a => opt(a.id, a.name + ' ' + xy(a.x, a.y), h?.artefactId)).join('')}</select>`)}
        <div class="fgrid">${fld('f-give', t('eg.h.from'), `<input id="f-give" name="give" required maxlength="40" list="dl-players" autocomplete="off" value="${esc(h?.fromWho || '')}">`)}${fld('f-member', t('eg.h.taker'), memberSelect('f-member', 'memberId', h?.memberId))}
        ${fld('f-xy', t('eg.h.village'), `<input id="f-xy" name="xy" required placeholder="x|y" value="${h ? h.x + '|' + h.y : ''}">`, '<span id="f-near"></span>')}${localTime('f-landing', t('eg.h.landing'), 'landing', h?.landing, true)}</div>
        ${area('f-note', t('form.note'), 'note', h?.note, 300)}`,
      onInput(fd, f) {
        const m = members().find(r => r.id === fd.memberId), art = arts.find(a => a.id === fd.art), give = $('#f-give', f);
        // Wie het artefact nu heeft, staat in de artefactplanner. Wat iemand zelf typt, blijft staan.
        if (!h && art && (!give.value || give.value === filled)) give.value = filled = art.player || '';
        $('#f-near', f).textContent = m?.vills.length ? t('eg.h.own') + ' ' + m.vills.slice(0, 4).map(v => `${v.name || ''} ${xy(v.x, v.y)}`).join(' · ') : '';
      },
      async onSubmit(fd) {
        const to = C.parseXY(fd.xy), landing = C.fromLocalInput(fd.landing, tz());
        if (!to) throw new Error(t('intel.needXY'));
        if (!h && !(landing > serverNow())) throw new Error(t('err.landingFuture'));
        const data = { artefactId: fd.art, memberId: fd.memberId, fromWho: fd.give.trim(), x: to.x, y: to.y, landing, note: fd.note.trim() };
        if (h) await patch('handovers', h, data, true); else await add('handovers', { ...data, status: 'gepland', checks: [] }, null, true);
        toast(t('eg.saved'));
      }
    });
  }
  CHG['eg-check'] = async el => {
    const h = doc('handovers', el.dataset.id);
    if (!h) return;
    const checks = HANDOVER_CHECKS.filter(k => k === el.dataset.k ? el.checked : h.checks?.includes(k));
    el.blur();
    await patch('handovers', h, { checks, status: checks.length === HANDOVER_CHECKS.length ? 'klaar' : 'gepland' }).catch(() => {});
    render();
    document.querySelector(`[data-chg="eg-check"][data-id="${h.id}"][data-k="${el.dataset.k}"]`)?.focus({ preventScroll: true });
  };
  A['eg-hand'] = () => handForm();
  A['eg-hand-edit'] = el => { const h = doc('handovers', el.dataset.id); if (h) handForm(h); };
  A['eg-hand-del'] = el => remove('handovers', doc('handovers', el.dataset.id));
  A['eg-hand-stop'] = el => { const h = doc('handovers', el.dataset.id); if (h) patch('handovers', h, { status: 'gestopt' }).catch(() => {}); };
  A['eg-hand-done'] = async el => {
    const h = doc('handovers', el.dataset.id), a = h && doc('artefacts', h.artefactId);
    if (!h) return;
    const ops = [{ op: 'merge', col: 'handovers', id: h.id, data: { status: 'gedaan' }, ifV: h._v }], free = !list('artefacts').some(r => r.id !== a?.id && r.x === h.x && r.y === h.y);
    // De artefactplanner wijst daarna het nieuwe dorp aan.
    if (a && canEdit('artefacts', a) && free) ops.push({ op: 'merge', col: 'artefacts', id: a.id, data: { x: h.x, y: h.y, vName: S.idx?.byXY.get(h.x + '|' + h.y)?.name || '', player: mname(h.memberId).slice(0, 40), status: 'veroverd', assignee: h.memberId }, ifV: a._v });
    await write(ops).then(() => toast(t('eg.h.doneOk')), () => {});
  };

  // ---------- evaluaties ----------
  const RTAG = { gelukt: 'grow', deels: '', mislukt: 'alarm' };
  const senders = f => Object.entries(f.people || {}).sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0]);
  const facts = f => [tn(f.targets.length, 'eg.r.targetOne', 'eg.r.targetN'), t('eg.r.waves', { s: N(f.sent), n: N(f.waves) }), f.drilled ? t('eg.r.drill', { s: f.sharp, n: f.drilled }) : ''].filter(Boolean).join(' · ');
  const losses = r => [r.lossOwn != null ? t('eg.r.own', { n: N(r.lossOwn) }) : '', r.lossFoe != null ? t('eg.r.foe', { n: N(r.lossFoe) }) : ''].filter(Boolean).join(' · ');
  const reviewText = r => [`${r.facts.name} · ${minute(r.facts.landing)}`, r.result ? t('eg.r.' + r.result) : '', facts(r.facts), losses(r), r.good ? t('eg.r.good') + ': ' + r.good : '', r.better ? t('eg.r.better') + ': ' + r.better : '', senders(r.facts).length ? t('eg.r.people') + ': ' + senders(r.facts).map(([id, n]) => `${mname(id)} ${n[1]}/${n[0]}`).join(', ') : ''].filter(Boolean).join('\n');
  function pendingReviews() {
    const done = new Set(list('reviews').map(r => r.key)), ops = list('ops'), parts = list('ops_part'), keys = [...new Set(ops.filter(o => o.landing < serverNow()).map(strikeKey))].filter(k => !done.has(k));
    return keys.map(key => ({ key, facts: opFacts(key, ops, parts) })).filter(r => r.facts && r.facts.waves && r.facts.landing < serverNow()).sort((a, b) => b.facts.landing - a.facts.landing);
  }
  function reviewsHTML() {
    const lead = canCreate('reviews'), wait = lead ? pendingReviews() : [], rows = list('reviews').filter(r => r.facts).sort((a, b) => b.facts.landing - a.facts.landing), page = firstRows(rows, 'eg-reviews', 12, 6);
    const card = r => { const f = r.facts, filled = r.result || r.good || r.better; return `<article class="panel eg-review"><div class="section-title"><div><h3>${esc(f.name)}</h3><p class="muted small">${esc(minute(f.landing))}</p></div><div>${f.secret ? `<span class="tag dim">${t('eg.r.secret')}</span> ` : ''}${r.result ? `<span class="tag ${RTAG[r.result]}">${t('eg.r.' + r.result)}</span>` : `<span class="tag dim">${t('eg.r.open')}</span>`}</div></div>
      <p>${facts(f)}${losses(r) ? '<br>' + losses(r) : ''}</p><p class="small">${f.targets.slice(0, 8).map(([x, y]) => mapGo(x, y)).join(' ')}${f.targets.length > 8 ? ' …' : ''}</p>
      ${r.good ? `<h4>${t('eg.r.good')}</h4><p class="pre">${esc(r.good)}</p>` : ''}${r.better ? `<h4>${t('eg.r.better')}</h4><p class="pre">${esc(r.better)}</p>` : ''}
      ${senders(f).length ? `<details data-key="eg-r-${esc(r.id)}"><summary class="btn quiet small">${t('eg.r.people')}</summary><ul class="eg-people">${senders(f).map(([id, n]) => `<li><span>${esc(mname(id))}</span><b>${n[1]} / ${n[0]}</b></li>`).join('')}</ul></details>` : ''}
      <div class="row">${canEdit('reviews', r) ? button('eg-review', t(filled ? 'action.edit' : 'eg.r.fill'), filled ? '' : 'primary', r.key) : ''}${button('eg-share', icon('kopie') + t('eg.r.copy'), 'quiet', r.id)}${canCreate('announcements') && !f.secret ? button('eg-post', t('eg.r.post'), 'quiet', r.id) : ''}${canEdit('reviews', r) && f.secret ? button('eg-release', t('eg.r.release'), 'quiet', r.id) : ''}</div></article>`; };
    return `<div class="head"><h2>${t('eg.reviews')}</h2><p>${t('eg.reviewsP')}</p></div>
      ${wait.length ? `<div class="panel">${head(t('eg.r.wait'))}${wait.slice(0, 8).map(r => `<div class="task"><span>${icon('aanvallen')}</span><span><b>${esc(r.facts.name)}</b><small>${esc(minute(r.facts.landing))} · ${facts(r.facts)}</small></span>${button('eg-review', t('eg.r.fill'), 'small primary', r.key)}</div>`).join('')}</div>` : ''}
      ${rows.length ? `<div class="grid2">${page.rows.map(card).join('')}</div>${page.more}` : wait.length ? '' : empty(t('eg.r.none'), t('eg.r.noneP'))}`;
  }
  A['eg-review'] = el => {
    const key = el.dataset.id, r = list('reviews').find(q => q.key === key), f = r?.facts || pendingReviews().find(q => q.key === key)?.facts;
    if (!f) return;
    const num = (id, label, value) => fld(id, label, `<input id="${id}" name="${id.slice(2)}" type="number" min="0" max="1000000000" step="1" inputmode="numeric" value="${value ?? ''}">`);
    openForm({
      title: t('eg.r.title', { name: f.name }),
      body: `<p class="note small">${facts(f)}</p><div class="seg" role="radiogroup" aria-label="${t('eg.r.result')}">${RESULTS.map(k => `<label><input type="radio" name="result" value="${k}" required${r?.result === k ? ' checked' : ''}>${t('eg.r.' + k)}</label>`).join('')}</div>
        ${area('f-good', t('eg.r.good'), 'good', r?.good, 1000)}${area('f-better', t('eg.r.better'), 'better', r?.better, 1000)}<div class="fgrid">${num('f-own', t('eg.r.ownF'), r?.lossOwn)}${num('f-foe', t('eg.r.foeF'), r?.lossFoe)}</div>
        ${f.secret ? `<label class="check"><input type="checkbox" name="secret" value="1" checked><span>${t('eg.r.keep')}<small>${t('eg.r.keepP')}</small></span></label>` : ''}`,
      async onSubmit(fd) {
        const n = v => v === '' ? null : Math.round(Number(v)), data = { result: fd.result, good: fd.good.trim(), better: fd.better.trim(), lossOwn: n(fd.own), lossFoe: n(fd.foe), ...(f.secret ? { secret: !!fd.secret } : {}) };
        if (r) await patch('reviews', r, data, true); else await add('reviews', { key, ...data }, null, true);
        toast(t('eg.saved'));
      }
    });
  };
  const review = fn => el => { const r = doc('reviews', el.dataset.id); if (r) return fn(r); };
  A['eg-share'] = review(r => copyText(reviewText(r)));
  A['eg-post'] = review(r => annForm(null, { title: t('eg.r.title', { name: r.facts.name }).slice(0, 80), body: reviewText(r) }));
  A['eg-release'] = review(r => patch('reviews', r, { secret: false }).then(() => toast(t('eg.r.released')), () => {}));

  // ---------- seizoensarchief ----------
  const RANKS = [['def', 'eg.k.def'], ['units', 'eg.k.units'], ['waves', 'eg.k.waves'], ['res', 'eg.k.res'], ['hours', 'eg.k.hours']];
  // Eén opbouw voor het scherm en voor het bestand.
  function archiveBody(a) {
    const d = a.data, table = (keys, rows) => `<div class="tbl"><table class="stack"><thead><tr>${keys.map((k, i) => `<th${i && rows.some(r => typeof r[i] === 'number') ? ' class="r"' : ''}>${k}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i && rows.some(o => typeof o[i] === 'number') ? ' class="r"' : ''} data-l="${esc(keys[i])}">${typeof c === 'number' ? N(c) : esc(c ?? '–')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const people = [...d.members].sort((p, q) => (q.pop || 0) - (p.pop || 0) || p.name.localeCompare(q.name)), sum = k => people.reduce((n, m) => n + (m[k] || 0), 0);
    const top = RANKS.map(([k, key]) => ({ k, label: t(key), best: [...people].filter(m => m[k] > 0).sort((p, q) => q[k] - p[k]).slice(0, 3) })).filter(r => r.best.length), field = (label, value) => `<div><small>${label}</small><b>${value}</b><span></span></div>`;
    const box = (title, html) => html ? `<div class="panel"><h3>${title}</h3>${html}</div>` : '';
    return `<div class="war-stats eg-stats">${field(t('eg.x.members'), N(people.length))}${field(t('eg.x.attacked'), N(d.attacked))}${field(t('eg.x.calls'), N(d.calls))}${field(t('eg.k.units'), N(sum('units')))}${field(t('eg.k.waves'), N(sum('waves')))}${field(t('eg.k.res'), N(sum('res')))}</div>
      ${box(t('eg.x.top'), top.length ? `<div class="eg-top3">${top.map(r => `<div><h4>${r.label}</h4><ol>${r.best.map(m => `<li><span>${esc(m.name)}</span> <b>${N(m[r.k])}</b></li>`).join('')}</ol></div>`).join('')}</div>` : '')}
      ${box(t('eg.x.roster'), table([t('common.player'), t('form.role'), t('form.pop'), t('mem.csvVillages'), ...RANKS.map(([, key]) => t(key))], people.map(m => [m.name, t('roles.' + m.role), m.pop ?? '–', m.villages ?? '–', ...RANKS.map(([k]) => m[k] || 0)])))}
      ${box(t('eg.reviews'), d.reviews.length ? d.reviews.map(r => `<section class="eg-rev"><h4>${esc(r.name)} <small>${esc(minute(r.landing))}${r.result ? ' · ' + t('eg.r.' + r.result) : ''}</small></h4><p>${tn(r.targets, 'eg.r.targetOne', 'eg.r.targetN')} · ${t('eg.r.waves', { s: N(r.sent), n: N(r.waves) })}${losses(r) ? ' · ' + losses(r) : ''}</p>${r.good ? `<p class="pre"><b>${t('eg.r.good')}:</b> ${esc(r.good)}</p>` : ''}${r.better ? `<p class="pre"><b>${t('eg.r.better')}:</b> ${esc(r.better)}</p>` : ''}${r.best?.length ? `<p class="small">${r.best.map(([n, w]) => esc(n) + ' ' + w).join(' · ')}</p>` : ''}</section>`).join('') : '')}
      ${box(t('eg.x.places'), d.supply.length ? table([t('sup.name'), t('sup.kind'), t('eg.x.level')], d.supply.map(s => [s.name + (s.x != null ? ' ' + xy(s.x, s.y) : ''), t('sup.kind.' + s.kind), s.level ?? '–'])) : '')}
      ${box(t('art.title'), d.artefacts.length ? table([t('art.one'), t('art.size'), t('form.status'), t('common.player')], d.artefacts.map(q => [q.name, t('artsize.' + q.size), t('artstat.' + q.status), q.player || '–'])) : '')}
      ${box(t('nav.diplo'), d.diplo.length ? table([t('common.alliance'), t('form.status')], d.diplo.map(q => [[q.tag && '[' + q.tag + ']', q.name].filter(Boolean).join(' '), t('diplo.' + q.status)])) : '')}`;
  }
  const period = a => `${dateLabel(new Date(a.data.since + tz() * MIN).toISOString().slice(0, 10))} – ${dateLabel(new Date(a.data.until + tz() * MIN).toISOString().slice(0, 10))}`;
  // Eén bestand zonder verbinding met deze site: openen, bewaren of doorsturen.
  const archivePage = a => `<!doctype html><html lang="${getLang()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(a.name)}</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:32px auto;padding:0 18px;color:#1c2430;background:#fff}h1{margin:0}h3{margin:28px 0 8px}h4{margin:14px 0 4px}.sub{color:#5a6675}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 10px;border-bottom:1px solid #d9dfe7;vertical-align:top}.r{text-align:right;font-variant-numeric:tabular-nums}.tbl{overflow-x:auto}.war-stats{display:flex;flex-wrap:wrap;gap:12px 32px;margin:18px 0}.war-stats small{display:block;color:#5a6675}.war-stats b{font-size:22px}.eg-top3{display:flex;flex-wrap:wrap;gap:8px 40px}.pre{white-space:pre-wrap}small{font-weight:400;color:#5a6675}</style><h1>${esc(a.name)}</h1><p class="sub">${esc([a.world, period(a)].filter(Boolean).join(' · '))}</p>${a.note ? `<p class="pre">${esc(a.note)}</p>` : ''}${archiveBody(a)}</html>`;
  function archiveHTML() {
    const rows = list('archives').sort((a, b) => b.at - a.at), one = rows.find(a => a.id === S.sub), lead = canCreate('archives');
    if (one) return `<p><a href="#eindspel/archief">← ${t('eg.x.all')}</a></p><div class="head"><h2>${esc(one.name)}</h2>${button('eg-arch-file', icon('download') + t('eg.x.file'), 'primary', one.id)}${canEdit('archives', one) ? button('eg-arch-del', t('action.delete'), 'quiet', one.id) : ''}<p>${esc([one.world, period(one)].filter(Boolean).join(' · '))}</p></div>${one.note ? `<p class="note pre">${esc(one.note)}</p>` : ''}<div class="eg-arch">${archiveBody(one)}</div>`;
    return `<div class="head"><h2>${t('eg.archive')}</h2>${lead ? button('eg-arch', icon('plus') + t('eg.x.new'), 'primary') : ''}<p>${t('eg.archiveP')}</p></div>
      ${rows.length ? `<div class="panel">${rows.map(a => `<div class="task"><span>${icon('ster')}</span><span><a href="#eindspel/archief/${esc(a.id)}"><b>${esc(a.name)}</b></a><small>${esc([a.world, period(a), tn(a.data.members.length, 'eg.x.memberOne', 'eg.x.memberN')].filter(Boolean).join(' · '))}</small></span>${button('eg-arch-file', icon('download') + t('eg.x.file'), 'small quiet', a.id)}</div>`).join('')}</div>` : empty(t('eg.x.none'), t(lead ? 'eg.x.noneLead' : 'eg.x.noneP'))}`;
  }
  A['eg-arch'] = () => openForm({
    title: t('eg.x.new'), submit: t('eg.x.make'),
    body: `<p class="note small">${t('eg.x.newP')}</p>${fld('f-name', t('eg.x.name'), `<input id="f-name" name="name" required maxlength="60" value="${esc([settings().name, S.world?.source].filter(Boolean).join(' · ').slice(0, 60))}">`)}${area('f-note', t('eg.x.note'), 'note', '', 500)}`,
    async onSubmit(fd) {
      await add('archives', { name: fd.name.trim(), note: fd.note.trim(), world: String(S.world?.source || '').slice(0, 100), pops: Object.fromEntries(members().map(m => [m.id, [m.pop || 0, m.vills.length]])) }, null, true);
      toast(t('eg.x.made'));
    }
  });
  A['eg-arch-del'] = async el => { await remove('archives', doc('archives', el.dataset.id), t('eg.x.del')); };
  A['eg-arch-file'] = el => { const a = doc('archives', el.dataset.id); if (a) download('allytact-' + a.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) + '.html', archivePage(a), 'text/html'); };

  // ---------- nachtwacht ----------
  const watches = () => watchRows(list('shifts'), list('shift_in'));
  const watching = () => onDuty(watches(), S.me);
  function nightHTML() {
    const rows = watches(), live = rows.filter(r => r.state !== 'past'), now = live.filter(r => r.state === 'now'), lead = canCreate('shifts'), days = new Map();
    // Een dienst tussen de avond en de ochtend hoort bij de nacht ervoor. Overdag telt de datum zelf.
    for (const r of live) {
      const local = r.start + tz() * MIN, hour = new Date(local).getUTCHours(), night = hour >= 18 || hour < 9, key = (night ? 'n' : 'd') + new Date(local - (night ? 9 * HOUR : 0)).toISOString().slice(0, 10);
      days.set(key, [...days.get(key) || [], r]);
    }
    const row = r => { const mine = r.who.find(w => w.memberId === S.me); return `<li class="${r.state === 'now' ? 'now' : ''}"><div class="eg-time"><b>${clock(r.start)} – ${clock(r.end)}</b>${r.state === 'now' ? `<span class="tag grow">${t('common.now')}</span>` : ''}</div>
      <div>${r.who.map(w => `<span class="tag ${w.memberId === S.me ? 'ally' : ''}">${esc(mname(w.memberId))}${lead && w.memberId !== S.me ? ` <button type="button" class="x" data-act="eg-off" data-id="${esc(w.id)}" aria-label="${esc(t('eg.w.remove', { name: mname(w.memberId) }))}">×</button>` : ''}</span>`).join(' ')}${r.free ? ` <span class="${r.who.length ? 'muted small' : 'tag alarm'}">${tn(r.free, 'eg.w.freeOne', 'eg.w.freeN')}</span>` : ''}${r.note ? `<br><small class="muted">${esc(r.note)}</small>` : ''}</div>
      <div class="row">${mine ? button('eg-off', t('eg.w.drop'), 'small', mine.id) : r.free ? button('eg-on', t('eg.w.take'), 'small primary', r.id) : ''}${lead && r.free ? button('eg-put', t('eg.w.put'), 'small quiet', r.id) : ''}${lead ? button('eg-shift-del', icon('dicht'), 'small quiet', r.id, `aria-label="${esc(t('action.delete'))}"`) : ''}</div></li>`; };
    const title = key => key[0] === 'n' ? t('eg.w.night', { day: esc(dateLabel(key.slice(1))) }) : esc(dateLabel(key.slice(1)));
    return `<div class="head"><h2>${t('eg.watch')}</h2>${lead ? button('eg-shift', icon('plus') + t('eg.w.new'), 'primary') : ''}<p>${t('eg.watchP')}</p></div>
      <div class="calc">${now.some(r => r.who.length) ? t('eg.w.now', { names: `<b>${esc([...new Set(now.flatMap(r => r.who.map(w => mname(w.memberId))))].join(', '))}</b>` }) : t('eg.w.nobody')}</div>
      ${days.size ? [...days].map(([day, l]) => `<div class="panel eg-night"><h3>${title(day)}</h3><ul>${l.map(row).join('')}</ul></div>`).join('') : empty(t('eg.w.none'), t(lead ? 'eg.w.noneLead' : 'eg.w.noneP'))}`;
  }
  A['eg-on'] = async el => { await add('shift_in', { shiftId: el.dataset.id, memberId: S.me }).then(() => toast(t('eg.w.taken')), () => {}); };
  A['eg-off'] = async el => { const r = doc('shift_in', el.dataset.id); if (r) await write([{ op: 'delete', col: 'shift_in', id: r.id, ifV: r._v }]).then(() => toast(t('eg.w.dropped')), () => {}); };
  A['eg-shift-del'] = el => remove('shifts', doc('shifts', el.dataset.id), t('eg.w.del'));
  A['eg-put'] = el => {
    const s = doc('shifts', el.dataset.id), there = new Set(list('shift_in').filter(r => r.shiftId === s?.id).map(r => r.memberId));
    if (s) openForm({ title: t('eg.w.put'), body: `<p class="muted">${esc(minute(s.start))} – ${clock(s.end)}</p>${fld('f-member', t('common.player'), `<select id="f-member" name="memberId">${members().filter(m => !there.has(m.id)).map(m => opt(m.id, m.name)).join('')}</select>`)}`,
      async onSubmit(fd) { await add('shift_in', { shiftId: s.id, memberId: fd.memberId }, null, true); toast(t('eg.saved')); } });
  };
  A['eg-shift'] = () => {
    const today = C.toLocalInput(serverNow(), tz()).slice(0, 10), series = fd => shiftSeries({ day: fd.day, nights: Number(fd.nights), from: fd.from, to: fd.to, hours: Number(fd.hours), seats: Number(fd.seats), offset: tz(), taken: list('shifts') });
    const pick = (id, label, name, values, sel, text = String) => fld(id, label, `<select id="${id}" name="${name}">${values.map(n => opt(n, text(n), sel)).join('')}</select>`);
    openForm({
      title: t('eg.w.new'),
      body: `<div class="fgrid">${fld('f-day', t('eg.w.day'), `<input id="f-day" name="day" type="date" required min="${today}" value="${today}">`)}${pick('f-nights', t('eg.w.nights'), 'nights', [1, 2, 3, 5, 7, 14], 7)}
        ${fld('f-start', t('eg.w.from'), '<input id="f-start" name="from" type="time" required value="22:00">')}${fld('f-to', t('eg.w.to'), '<input id="f-to" name="to" type="time" required value="07:00">')}
        ${pick('f-hours', t('eg.w.hours'), 'hours', [1, 2, 3, 4, 6, 8, 12], 3, n => n + ' ' + t('time.h'))}${pick('f-seats', t('eg.w.seats'), 'seats', [1, 2, 3, 4, 5], 1)}</div><div class="calc" id="f-calc" aria-live="polite"></div>`,
      onInput(fd, f) { const l = series(fd); $('#f-calc', f).textContent = l ? tn(l.length, 'eg.w.makeOne', 'eg.w.makeN') + (l.length ? ' ' + t('eg.w.first', { when: minute(l[0].start), to: clock(l[0].end) }) : '') : ''; },
      async onSubmit(fd) {
        const l = series(fd);
        if (!l?.length) throw new Error(t('eg.w.noNew'));
        if (l.length > 90) throw new Error(t('eg.w.tooMany', { n: 90 }));
        await write(l.map(data => ({ op: 'set', col: 'shifts', data })), true);
        toast(tn(l.length, 'eg.w.madeOne', 'eg.w.madeN'));
      }
    });
  };

  // ---------- noodoproepen ----------
  const liveAlarms = () => list('alarms').filter(a => a.status !== 'gesloten' && serverNow() - a.at < ALARM_SHOWN).sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.at - a.at);
  function alarmsHTML() {
    const may = LEADS.includes(role()) || watching();
    return liveAlarms().map(a => `<div class="eg-alarm ${a.status}" role="${a.status === 'open' ? 'alert' : 'status'}">${icon('verdediging')}<div><b>${t('eg.n.from', { name: esc(mname(a.by)) })}</b> <small>${esc(past(a.at))}</small><p>${esc(a.text)}</p>${a.takenBy ? `<small>${t('eg.n.taken', { name: esc(mname(a.takenBy)) })}</small>` : ''}</div>
      <div class="row">${a.status === 'open' && may ? button('eg-alarm-take', t('eg.n.take'), 'primary', a.id) : ''}${may || a.by === S.me ? button('eg-alarm-close', t('eg.n.close'), '', a.id) : ''}</div></div>`).join('');
  }
  A['eg-alarm'] = () => {
    const now = watches().filter(r => r.state === 'now').flatMap(r => r.who.map(w => mname(w.memberId)));
    openForm({
      title: t('eg.n.new'), submit: t('eg.n.send'), danger: true,
      body: `<p class="note small">${t('eg.n.p')}${now.length ? ' ' + t('eg.w.now', { names: esc([...new Set(now)].join(', ')) }) : ''}</p>${fld('f-text', t('eg.n.text'), `<textarea id="f-text" name="text" rows="3" required maxlength="300" placeholder="${esc(t('eg.n.ph'))}"></textarea>`)}`,
      async onSubmit(fd) { await add('alarms', { text: fd.text.trim() }, null, true); toast(t('eg.n.sent')); }
    });
  };
  const alarmTo = status => async el => { const a = doc('alarms', el.dataset.id); if (a) await patch('alarms', a, { status }).catch(() => {}); };
  A['eg-alarm-take'] = alarmTo('opgepakt');
  A['eg-alarm-close'] = alarmTo('gesloten');

  // ---------- pagina, tellers en wat er voor jou op het overzicht staat ----------
  const TABS = { wonder: wonderHTML, taken: jobsHTML, overdrachten: handsHTML, evaluaties: reviewsHTML, archief: archiveHTML };
  const mineHands = () => list('handovers').filter(h => h.memberId === S.me && openHand(h));
  return {
    html: tab => TABS[tab](), night: nightHTML, alarms: alarmsHTML, alarmButton: () => button('eg-alarm', icon('bericht') + t('eg.n.new'), 'eg-sos'),
    tabs: () => [['wonder', t('eg.tab.ww')], ['taken', t('eg.jobs')], ['overdrachten', t('eg.hands'), mineHands().length], ['evaluaties', t('eg.reviews'), canCreate('reviews') ? pendingReviews().length : 0], ['archief', t('eg.archive')]],
    freeShifts: () => watches().filter(r => r.state !== 'past' && !r.who.length && r.start < serverNow() + DAY).length, badge: () => mineHands().length,
    feed: () => [...watches().filter(r => r.state !== 'past' && r.start < serverNow() + DAY && r.who.some(w => w.memberId === S.me)).map(r => ({ ic: 'klok', t: r.start, href: '#leden/nachtwacht', title: t('eg.f.watch'), sub: `${clock(r.start)} – ${clock(r.end)}`, small: r.state === 'now' ? t('common.now') : when(r.start) })),
      ...mineHands().map(h => ({ ic: 'ster', t: h.landing, href: '#eindspel/overdrachten', title: t('eg.f.hand', { name: artName(h) }), sub: t('eg.f.checks', { n: h.checks?.length || 0, m: HANDOVER_CHECKS.length }), small: when(h.landing) })),
      ...list('garrison').filter(g => g.memberId === S.me && g.status === 'gepland').map(g => ({ ic: 'troepen', t: g.from || undefined, href: '#eindspel/wonder/' + g.supplyId, title: t('eg.f.guard', { name: doc('supply', g.supplyId)?.name || '' }), sub: t('eg.f.units', { n: N(g.units) }), small: g.from ? when(g.from) : t('eg.g.gepland') }))]
  };
}
