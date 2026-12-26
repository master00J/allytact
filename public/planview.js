// De verdedigingsverdeler: een voorstel voor wie wat naar welk dorp stuurt, dat de verdedigingsleider nakijkt en goedkeurt.
// Elke goedgekeurde regel wordt een persoonlijke opdracht. Een opdracht telt pas mee als het lid ze aanvaardt.
import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, tn } from './i18n.js';
import { defenceSources, awayInOps, distribute, KEEP_HOME, REACTION, SAFETY } from './war.js';

const HOUR = 3600000, MAX_ORDERS = 60;
export const orderTrip = o => o.eta - o.sendAt;
// Open zolang er nog op tijd vertrokken kan worden. Daarna is er geen antwoord gekomen.
export const orderState = (o, call, now = serverNow()) => o.status !== 'open' ? o.status : call && call.status !== 'gesloten' && now + orderTrip(o) <= call.arrival ? 'open' : 'expired';

export function installPlanner(x) {
  const { S, A, $, $$, esc, icon, N, list, doc, members, mname, settings, xy, when, tz, cd, openDefense, openForm, opt, fld, toast, write, patch, remove, canCreate, canEdit, helpFor, helpValue, targetLabel, troopText, unitName, sendBtn, booked, render, button, empty, section } = x;
  const spot = p => p.x + '|' + p.y;
  const orders = () => { const now = serverNow(); return list('orders').map(o => ({ o, d: doc('defense', o.callId) })).filter(r => r.d).map(r => ({ ...r, state: orderState(r.o, r.d, now) })); };
  const waiting = id => orders().filter(r => r.state === 'open' && (!id || r.o.callId === id));
  const toMe = id => waiting(id).filter(r => r.o.to === S.me).sort((a, b) => a.o.sendAt - b.o.sendAt);
  const amount = o => troopText(o) || (o.units ? `${N(o.units)} ${t('common.defenders')}` : '');

  // Alle verdediging in de alliantie, met wat nog vrij is. Ook wat al gevraagd werd, is niet nog eens vrij.
  function pool({ keep = 0, calls = openDefense(), now = serverNow() } = {}) {
    const bookings = [...booked(), ...waiting().map(r => ({ ...r.o, by: r.o.memberId })), ...awayInOps(list('ops'), list('ops_part'), { worldSpeed: settings().worldSpeed || 1, now })];
    const no = new Set(orders().filter(r => ['declined', 'expired'].includes(r.state) && now - (r.o.upd || r.o.at) < 12 * HOUR).map(r => r.o.memberId + ' ' + r.o.fx + '|' + r.o.fy));
    return defenceSources(list('troops'), { people: members(), bookings, calls, sitters: list('sitters'), keep, now })
      .map(s => !s.reason && no.has(s.m.id + ' ' + spot(s.r)) ? { ...s, reason: 'refused' } : s);
  }
  // Wat er na de toezeggingen en de open opdrachten nog ontbreekt. null: niemand vulde een behoefte in.
  function gap(d) {
    const goal = helpFor(d).targets.find(g => g.key !== 'crop'), points = !goal || goal.key === 'points';
    const asked = waiting(d.id).reduce((n, r) => n + (points ? helpValue(r.o, d.vs || 'mix') : r.o.units || 0), 0);
    return { points, need: goal ? Math.max(0, goal.missing - asked) : null, asked };
  }
  const usable = d => d.need !== 'graan' && d.arrival > serverNow();
  const lacking = calls => calls.filter(d => usable(d) && gap(d).need !== 0);
  const may = () => canCreate('orders');

  // ---- het voorstel ----
  let plan = null;
  A['plan-open'] = el => {
    const ids = (el.dataset.id || '').split(',').filter(Boolean), calls = openDefense().filter(usable), chosen = lacking(ids.length ? calls.filter(d => ids.includes(d.id)) : calls);
    if (!calls.length) return toast(t('def.emptyH'));
    plan = { calls, off: new Set(), drop: new Set(), key: '', result: null };
    openForm({
      title: t('plan.title'), submit: t('plan.send', { n: 0 }),
      body: `<p class="muted small">${t('plan.lead')}</p>
        <fieldset class="plan-calls"><legend>${t('plan.which')}</legend>${calls.map(d => {
          const g = gap(d);
          return `<div class="plan-call"><label class="check"><input type="checkbox" name="c-${d.id}" ${chosen.includes(d) ? 'checked' : ''}><span><b>${esc(d.vName || t('common.village'))} ${xy(d.x, d.y)}</b><small>${esc(when(d.arrival))} · ${esc(mname(d.memberId))}</small></span></label>
            <label class="plan-need"><span>${g.points ? targetLabel(d, 'points') : t('common.defenders')}</span><input name="n-${d.id}" type="number" min="0" max="1000000000" step="1" inputmode="numeric" value="${g.need ?? ''}" placeholder="${t('plan.fill')}"></label></div>`;
        }).join('')}</fieldset>
        <div class="fgrid">${fld('plan-keep', t('plan.keep'), `<select id="plan-keep" name="keep">${KEEP_HOME.map(n => opt(n, n ? t('plan.keepN', { n }) : t('plan.keepNone'), 25)).join('')}</select>`)}
        ${fld('plan-react', t('plan.react'), `<select id="plan-react" name="react">${REACTION.map(n => opt(n, t('plan.minutes', { n }), 15)).join('')}</select>`)}</div>
        <label class="check"><input type="checkbox" name="asleep">${t('plan.asleep')}</label>
        <div id="plan-out" aria-live="polite"></div>
        ${fld('plan-note', t('plan.note'), '<input id="plan-note" name="note" maxlength="300">', t('plan.noteP'))}`,
      onInput: (fd, f) => {
        // Alleen een andere keuze geeft een nieuw voorstel. Een vinkje bij een opdracht verandert enkel de telling.
        const key = JSON.stringify([...calls.map(d => [!!fd['c-' + d.id], fd['n-' + d.id]]), fd.keep, fd.react, !!fd.asleep]);
        if (key !== plan.key) { plan.key = key; plan.fd = fd; compute(); }
        plan.off = new Set(plan.result.orders.flatMap((o, i) => fd['o-' + i] ? [] : [i]));
        if (!$('#plan-out', f).childElementCount || plan.fresh) { plan.off.clear(); $('#plan-out', f).innerHTML = resultHTML(); plan.fresh = false; }
        tally(f);
      },
      onSubmit: send
    });
  };
  function compute() {
    const { fd, calls, drop } = plan, now = serverNow(), all = pool({ keep: Number(fd.keep) || 0, calls: openDefense(), now });
    const wants = calls.filter(d => fd['c-' + d.id]).map(d => { const n = Math.max(0, Math.round(Number(fd['n-' + d.id]) || 0)); return gap(d).points ? { d, points: n } : { d, units: n }; }).filter(w => w.points || w.units);
    plan.result = distribute({ calls: wants, sources: all.filter(s => !drop.has(s.m.id + ' ' + spot(s.r))), now, worldSpeed: settings().worldSpeed || 1, offset: tz(), reaction: Number(fd.react) || 15, asleep: !!fd.asleep });
    plan.result.orders = plan.result.orders.slice(0, MAX_ORDERS);
    plan.fresh = true;
  }
  function resultHTML() {
    const { orders: rows, calls, skipped } = plan.result, why = new Map();
    for (const { s, why: k } of skipped) if (k !== 'empty') why.set(k, [...(why.get(k) || []), s.m.name]);
    if (!calls.length) return `<p class="note">${t('plan.nothing')}</p>`;
    return calls.map((c, k) => {
      const own = rows.flatMap((o, i) => o.d.id === c.d.id ? [{ o, i }] : []);
      return `<div class="plan-target"><div class="plan-head"><b>${esc(c.d.vName || t('common.village'))} ${xy(c.d.x, c.d.y)}</b><span data-sum="${k}"></span><div class="meter"><i data-bar="${k}"></i></div></div>
        ${own.map(({ o, i }) => `<label class="plan-row"><input type="checkbox" name="o-${i}" checked><span><b>${esc(o.s.m.name)}</b>${o.s.sitter ? ` <span class="tag nap">${t('war.viaSitter', { name: esc(mname(o.s.sitter)) })}</span>` : ''}
          <small>${esc(o.s.r.vName || t('common.village'))} ${xy(o.s.r.x, o.s.r.y)} · ${esc(o.counts ? C.describeTroops(o.s.tribe, o.counts) : N(o.units) + ' ' + t('common.defenders'))}</small>
          <small>${t('plan.leave', { when: `<b>${esc(when(o.leaveBy))}</b>` })} · ${t('plan.trip', { dur: C.fmtDuration(o.sec) })} · ${t('plan.eats', { n: N(o.upkeep) })}</small></span>
          <span class="num">${N(o.value)}</span></label>`).join('') || `<p class="muted small">${t('plan.nobody')}</p>`}</div>`;
    }).join('') + `<div class="row plan-redo" hidden>${button('plan-redo', t('plan.redo'), 'small')}</div>
      ${why.size ? `<details class="rules" ${calls.some(c => c.short) ? 'open' : ''}><summary>${t('plan.skipped', { n: [...why.values()].reduce((n, v) => n + v.length, 0) })}</summary>${[...why].map(([k, names]) => `<p class="small"><b>${t('war.why.' + k)}</b> · ${esc([...new Set(names)].join(', '))}</p>`).join('')}</details>` : ''}`;
  }
  function tally(f) {
    const { orders: rows, calls } = plan.result, on = rows.filter((_, i) => !plan.off.has(i));
    calls.forEach((c, k) => {
      const got = on.filter(o => o.d.id === c.d.id).reduce((n, o) => n + o.value, 0), left = Math.max(0, c.need - got), sum = $(`[data-sum="${k}"]`, f), bar = $(`[data-bar="${k}"]`, f);
      if (!sum) return;
      sum.innerHTML = left ? t('plan.left', { n: `<b class="short">${N(left)}</b>` }) : `<b class="ok">${t('plan.full')}</b>`;
      bar.style.width = Math.min(100, got * 100 / c.need) + '%';
    });
    const redo = $('.plan-redo', f), btn = $('button[type=submit]', f);
    if (redo) redo.hidden = !plan.off.size;
    btn.textContent = tn(on.length, 'plan.sendOne', 'plan.send');
    btn.disabled = !on.length;
  }
  // De uitgevinkte dorpen doen niet meer mee; het voorstel zoekt vervanging.
  A['plan-redo'] = () => {
    for (const i of plan.off) { const { s } = plan.result.orders[i]; plan.drop.add(s.m.id + ' ' + spot(s.r)); }
    compute();
    const f = $('#dlg-form');
    plan.off.clear(); plan.fresh = false;
    $('#plan-out', f).innerHTML = resultHTML();
    tally(f);
  };
  async function send(fd) {
    const now = serverNow(), chosen = plan.result.orders.filter((_, i) => fd['o-' + i]), note = (fd.note || '').trim();
    if (!chosen.length) throw new Error(t('plan.nobody'));
    if (chosen.some(o => o.leaveBy < now + 60000)) { compute(); $('#plan-out').innerHTML = resultHTML(); plan.fresh = false; throw new Error(t('plan.stale')); }
    // Vulde de leider hier pas een behoefte in, dan staat die voortaan ook in de oproep.
    const needs = plan.calls.filter(d => fd['c-' + d.id] && gap(d).need == null && Number(fd['n-' + d.id]) > 0).map(d => ({ op: 'merge', col: 'defense', id: d.id, data: { needDef: Math.round(Number(fd['n-' + d.id])) } }));
    await write([...needs, ...chosen.map(o => {
      const slow = o.counts ? o.counts.flatMap((n, i) => n ? [{ i, v: C.units(o.s.tribe)[i][1] }] : []).sort((a, b) => a.v - b.v)[0].i : -1;
      return { op: 'set', col: 'orders', data: { callId: o.d.id, memberId: o.s.m.id, to: o.s.sitter || o.s.m.id, fromName: o.s.r.vName || '', fx: o.s.r.x, fy: o.s.r.y, unit: slow < 0 ? 'Eigen snelheid' : C.units(o.s.tribe)[slow][0], speed: o.speed, ts: Number(o.s.r.ts) || 0,
        sendAt: Math.round(o.leaveBy), eta: Math.round(o.leaveBy + o.sec * 1000), units: o.units, defInf: Math.round(o.defInf), defCav: Math.round(o.defCav), ...(o.counts ? Object.fromEntries(o.counts.map((n, i) => ['u' + (i + 1), n])) : {}), ...(note ? { note } : {}) } };
    })], true);
    toast(tn(chosen.length, 'plan.sentOne', 'plan.sent'));
  }

  // ---- opdrachten ----
  A['order-yes'] = async el => {
    const o = doc('orders', el.dataset.id);
    if (!o) return;
    el.disabled = true;
    try { await patch('orders', o, { status: 'accepted' }); } catch { el.disabled = false; return; }
    const r = doc('defense_resp', doc('orders', o.id)?.resp);
    if (r) toast(t('ord.yesOk', { clock: C.fmtClock(r.sendAt, tz()) }));
    location.hash = 'verdediging/' + o.callId;
  };
  A['order-no'] = el => {
    const o = doc('orders', el.dataset.id);
    if (o) openForm({ title: t('ord.noT'), submit: t('ord.no'), body: `<p>${t('ord.noP')}</p>${fld('ord-why', t('ord.why'), '<input id="ord-why" name="reason" maxlength="200">')}`,
      async onSubmit(fd) { await patch('orders', o, { status: 'declined', ...(fd.reason.trim() ? { reason: fd.reason.trim() } : {}) }, true); toast(t('ord.noOk')); } });
  };
  A['order-del'] = el => remove('orders', doc('orders', el.dataset.id), t('ord.del'));
  // Wat iemand zelf nog moet beantwoorden, op het startscherm en bij de aanval.
  function mine(id) {
    const rows = toMe(id);
    return rows.length ? `<div class="panel orders-mine">${section(tn(rows.length, 'ord.mineOne', 'ord.mine'))}${rows.map(({ o, d }) => `<div class="order">
      <div class="order-what"><b>${esc(amount(o))}</b><span>${esc(o.fromName || t('common.village'))} ${xy(o.fx, o.fy)} → ${esc(d.vName || t('common.village'))} ${xy(d.x, d.y)}</span>
        ${o.memberId !== S.me ? `<span class="tag nap">${t('ord.forSit', { name: esc(mname(o.memberId)) })}</span>` : ''}${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}<small>${t('ord.from', { name: esc(mname(o.by)) })}</small></div>
      <div class="order-when"><small>${t('ord.leave')}</small><b>${cd(o.sendAt, t('ord.now'))}</b><small>${esc(when(o.sendAt))}</small></div>
      <div class="row">${button('order-yes', t('ord.yes'), 'primary', o.id)}${button('order-no', t('ord.no'), 'quiet', o.id)}</div></div>`).join('')}</div>` : '';
  }
  const TONE = { open: 'nap', accepted: 'ally', declined: 'alarm', expired: 'alarm' }, RANK = ['declined', 'expired', 'open', 'accepted'];
  function ordersHTML() {
    const now = serverNow(), rows = orders().filter(r => r.d.arrival > now && r.d.status !== 'gesloten').sort((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state) || a.o.sendAt - b.o.sendAt);
    if (!rows.length) return '';
    const count = s => rows.filter(r => r.state === s).length;
    return `<div class="panel war-orders">${section(t('ord.title'), `<span class="muted small">${t('ord.count', { yes: count('accepted'), open: count('open'), no: count('declined') + count('expired') })}</span>`)}${rows.map(({ o, d, state }) => `<div class="report-row"><span><b>${esc(mname(o.to))}</b> → <a href="#verdediging/${esc(d.id)}">${esc(d.vName || xy(d.x, d.y))}</a>
      <small>${esc(amount(o))} · ${esc(o.fromName || xy(o.fx, o.fy))}${o.reason ? ` · “${esc(o.reason)}”` : ''}</small></span><span class="r"><span class="tag ${TONE[state]}">${t('ord.s.' + state)}</span>
      <small>${state === 'open' ? t('plan.leave', { when: cd(o.sendAt, t('ord.now')) }) : esc(when(o.answered || o.sendAt))}</small>${state === 'open' && canEdit('orders', o) ? button('order-del', t('ord.withdraw'), 'small quiet', o.id) : ''}</span></div>`).join('')}</div>`;
  }
  const label = calls => icon('troepen') + t(calls.length > 1 ? 'plan.all' : 'plan.one');
  return {
    pool, mine, ordersHTML, toMe,
    asked: calls => { const n = calls.reduce((s, d) => s + waiting(d.id).length, 0); return n ? ` · ${tn(n, 'war.askedOne', 'war.asked')}` : ''; },
    button: calls => may() && lacking(calls).length ? button('plan-open', icon('troepen') + t('plan.btn'), 'small primary', calls.map(d => d.id).join(',')) : '',
    bar(calls) {
      const open = lacking(calls);
      return may() && open.length > 1 ? `<div class="panel war-bar"><p><b>${t('plan.barT', { n: open.length })}</b><small>${t('plan.barP')}</small></p>${button('plan-open', label(open), 'primary', open.map(d => d.id).join(','))}</div>` : '';
    }
  };
}
