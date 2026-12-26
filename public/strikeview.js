// Operaties met meerdere doelen: aanmaken, golven verdelen, de tijdlijn waarop je golven verschuift, persoonlijke
// opdrachten en de repetitie. Het rekenwerk staat in strike.js, de toegang in domain.mjs en policy.js.
import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, tn } from './i18n.js';
import { REACTION } from './war.js';
import { MAX_TARGETS, strikes, readTargets, fakeTargets, attackSources, divideStrike, drillPlan, waveSpan } from './strike.js';

const MIN = 60000, HOUR = 60 * MIN;
const newGroup = () => 's' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

export function installStrike(x) {
  const { S, A, $, $$, esc, icon, N, list, doc, members, mname, settings, relations, xy, mapGo, when, tz, cd, openForm, opt, fld, toast, write, patch, confirmBox, canCreate, partTimes, unitName, troopText, waves: WAVES, bookings, openOps, render, button, section } = x;
  const lead = () => canCreate('ops');
  const parts = o => list('ops_part').filter(p => p.opId === o.id).map(p => ({ ...p, ...partTimes(o, p) })).sort((a, b) => a.send - b.send);
  const all = g => g.ops.flatMap(o => parts(o).map(p => ({ ...p, o })));
  const group = key => strikes(list('ops')).find(g => g.key === key);
  const place = o => S.idx?.byXY.get(o.tx + '|' + o.ty);
  const nameOf = o => { const v = place(o); return v ? `${v.name} · ${v.player}` : o.target || ''; };
  const live = g => g.ops.some(o => o.status !== 'afgerond') && g.last > serverNow();
  const given = p => p.by !== p.memberId;

  // ---- aanmaken en aanpassen ----
  const describe = (p, rel) => {
    const v = S.idx?.byXY.get(p.x + '|' + p.y), own = v ? rel(v) : members().some(m => m.vills.some(q => q.x === p.x && q.y === p.y)) ? 'ours' : 'other';
    return { v, warn: ['ours', 'me'].includes(own) ? t('op.ownAlly') : own === 'ally' ? t('op.anAlly') : own === 'nap' ? t('op.aNap') : '' };
  };
  A['strike-new'] = el => {
    const from = el.dataset.id ? group(el.dataset.id) : null, lines = nep => (from?.ops || []).filter(o => (o.kind === 'nep') === nep).map(o => o.tx + '|' + o.ty).join('\n');
    openForm({
      title: t('sk.new'), submit: t('sk.create'),
      body: `${fld('f-name', t('op.name'), `<input id="f-name" name="name" required maxlength="40" value="${esc(from?.name)}" placeholder="${t('op.namePh')}">`)}
        ${fld('f-landing', t('op.landingAt'), '<input id="f-landing" name="landing" type="datetime-local" step="1" required>', t('sk.landingP'))}
        ${fld('f-reals', t('sk.reals'), `<textarea id="f-reals" name="reals" rows="3" required placeholder="12|-34&#10;15|-30">${esc(lines(false))}</textarea>`, t('sk.perLine'))}
        ${fld('f-fakes', t('sk.fakes'), `<textarea id="f-fakes" name="fakes" rows="3">${esc(lines(true))}</textarea>`)}
        <div class="row strike-suggest"><select name="many" aria-label="${t('sk.howMany')}">${[3, 5, 8, 12].map(n => opt(n, n, 5)).join('')}</select>${button('strike-fakes', t('sk.suggest'), 'small')}</div>
        <div id="f-targets" class="strike-preview" aria-live="polite"></div>
        <label class="check"><input type="checkbox" name="secret" ${from && !from.secret ? '' : 'checked'}><span>${t('sk.secret')}<small>${t('sk.secretP')}</small></span></label>
        ${fld('f-note', t('op.instr'), `<textarea id="f-note" name="note" maxlength="1000" placeholder="${t('op.instrPh')}">${esc(from?.ops[0].note)}</textarea>`)}`,
      onInput(fd, f) {
        const rel = relations(), row = kind => ({ found, bad }) => [...found.map(p => { const { v, warn } = describe(p, rel); return `<li><span class="tag ${kind === 'nep' ? 'dim' : 'alarm'}">${t('sk.k.' + kind)}</span> <b>${xy(p.x, p.y)}</b> ${v ? esc(v.name + ' · ' + v.player + (v.tag ? ' [' + v.tag + ']' : '')) : `<span class="muted">${t('sk.noVillage')}</span>`}${warn ? ` <span class="err">${esc(warn)}</span>` : ''}</li>`; }), ...bad.map(b => `<li><span class="err">${t('sk.bad', { line: esc(b) })}</span></li>`)].join('');
        const html = row('echt')(readTargets(fd.reals, C.parseXY)) + row('nep')(readTargets(fd.fakes, C.parseXY));
        $('#f-targets', f).innerHTML = html ? `<ul>${html}</ul>` : '';
      },
      async onSubmit(fd) {
        const reals = readTargets(fd.reals, C.parseXY), fakes = readTargets(fd.fakes, C.parseXY), bad = [...reals.bad, ...fakes.bad][0], landing = C.fromLocalInput(fd.landing, tz()), name = fd.name.trim();
        if (bad) throw new Error(t('sk.bad', { line: bad }));
        if (!reals.found.length) throw new Error(t('err.needTargetXY'));
        if (!name) throw new Error(t('err.needOpName'));
        if (!(landing > serverNow())) throw new Error(t('err.landingFuture'));
        const targets = [...reals.found.map(p => ({ ...p, kind: 'echt' })), ...fakes.found.filter(p => !reals.found.some(q => q.x === p.x && q.y === p.y)).map(p => ({ ...p, kind: 'nep' }))];
        if (targets.length > MAX_TARGETS) throw new Error(t('sk.tooMany', { n: MAX_TARGETS }));
        const rel = relations(), warn = targets.map(p => ({ p, ...describe(p, rel) })).find(d => d.warn);
        if (warn && !await confirmBox(t('op.checkTarget'), t('op.checkP', { who: warn.warn }) + ' ' + xy(warn.p.x, warn.p.y), t('op.include'))) return false;
        const id = newGroup(), note = fd.note.trim();
        await write(targets.map(p => { const { v } = describe(p, rel); return { op: 'set', col: 'ops', data: { name, tx: p.x, ty: p.y, target: v ? v.player + ' – ' + v.name : '', landing, kind: p.kind, note, status: 'gepland', group: id, ...(fd.secret ? { secret: true } : {}) } }; }), true);
        toast(t('sk.made', { n: targets.length }));
      }
    });
  };
  A['strike-fakes'] = () => {
    const f = $('#dlg-form'), reals = readTargets(f.reals.value, C.parseXY).found, skip = readTargets(f.fakes.value, C.parseXY).found;
    if (!reals.length) return toast(t('sk.firstReal'));
    if (!S.idx) return toast(t('common.loading'));
    const rows = fakeTargets({ villages: S.idx.byXY.values(), reals, skip, relation: relations(), count: Number(f.many.value) || 5 });
    if (!rows.length) return toast(t('sk.noFakes'));
    f.fakes.value = [f.fakes.value.trim(), ...rows.map(v => v.x + '|' + v.y)].filter(Boolean).join('\n');
    f.fakes.dispatchEvent(new Event('input', { bubbles: true }));
  };
  A['strike-add'] = el => {
    const g = group(el.dataset.id), base = g?.ops[0];
    if (base) openForm({
      title: t('sk.add'), submit: t('sk.add'),
      body: `${fld('f-txy', t('op.targetXY'), '<input id="f-txy" name="txy" required placeholder="12|-34">')}${fld('f-kind', t('form.kind'), `<select id="f-kind" name="kind">${['echt', 'nep', 'mix'].map(k => opt(k, t('op.kindForm.' + k), 'echt')).join('')}</select>`)}`,
      async onSubmit(fd) {
        const p = C.parseXY(fd.txy);
        if (!p) throw new Error(t('err.needTargetXY'));
        const { v, warn } = describe(p, relations());
        if (warn && !await confirmBox(t('op.checkTarget'), t('op.checkP', { who: warn }), t('op.include'))) return false;
        const id = base.group || newGroup();
        await write([...(base.group ? [] : [{ op: 'merge', col: 'ops', id: base.id, data: { group: id } }]),
          { op: 'set', col: 'ops', data: { name: base.name, tx: p.x, ty: p.y, target: v ? v.player + ' – ' + v.name : '', landing: base.landing, kind: fd.kind, note: base.note || '', status: 'gepland', group: id, ...(base.secret ? { secret: true } : {}) } }], true);
      }
    });
  };
  A['strike-edit'] = el => {
    const g = group(el.dataset.id);
    if (g) openForm({
      title: t('op.edit'),
      body: `${fld('f-name', t('op.name'), `<input id="f-name" name="name" required maxlength="40" value="${esc(g.name)}">`)}
        ${fld('f-landing', t('op.landingAt'), `<input id="f-landing" name="landing" type="datetime-local" step="1" required value="${C.toLocalInput(g.landing, tz())}">`, g.last > g.landing ? t('sk.shiftP') : t('op.landingHint'))}
        <label class="check"><input type="checkbox" name="secret" ${g.secret ? 'checked' : ''}><span>${t('sk.secret')}<small>${t('sk.secretP')}</small></span></label>
        ${fld('f-note', t('op.instr'), `<textarea id="f-note" name="note" maxlength="1000">${esc(g.ops[0].note)}</textarea>`)}`,
      async onSubmit(fd) {
        const shift = C.fromLocalInput(fd.landing, tz()) - g.landing, name = fd.name.trim();
        if (!Number.isFinite(shift)) throw new Error(t('err.needLanding'));
        if (!name) throw new Error(t('err.needOpName'));
        await write(g.ops.map(o => ({ op: 'merge', col: 'ops', id: o.id, data: { name, note: fd.note.trim(), secret: !!fd.secret, ...(shift ? { landing: o.landing + shift } : {}) } })), true);
        toast(t('toast.opSaved'));
      }
    });
  };
  A['strike-done'] = async el => { const g = group(el.dataset.id); if (g) await write(g.ops.map(o => ({ op: 'merge', col: 'ops', id: o.id, data: { status: 'afgerond' } })), true).catch(() => { }); };
  A['strike-del'] = async el => {
    const g = group(el.dataset.id);
    if (g && await confirmBox(t('action.confirmDel'), t('sk.delP', { n: g.ops.length }), t('action.delete'))) await write(g.ops.map(o => ({ op: 'delete', col: 'ops', id: o.id })), true).catch(() => { });
  };

  // ---- golven verdelen ----
  let plan = null;
  A['strike-plan'] = el => {
    const g = group(el.dataset.id), targets = g.ops.filter(o => o.status !== 'afgerond' && o.landing > serverNow());
    if (!targets.length) return toast(t('common.finished'));
    plan = { targets, key: '', result: null, off: new Set(), drop: new Set() };
    const has = (o, wave) => parts(o).some(p => p.wave === wave), pick = (name, label, max, value) => `<label class="strike-n"><span>${label}</span><select name="${name}">${[...Array(max + 1).keys()].map(n => opt(n, n, value)).join('')}</select></label>`;
    openForm({
      title: t('sk.planT'), submit: t('sk.assign', { n: 0 }),
      body: `<p class="muted small">${t('sk.planP')}</p>
        <fieldset class="plan-calls"><legend>${t('sk.targets')}</legend>${targets.map(o => `<div class="plan-call strike-call"><span><span class="tag ${o.kind === 'nep' ? 'dim' : 'alarm'}">${t('sk.k.' + (o.kind === 'nep' ? 'nep' : 'echt'))}</span> <b>${xy(o.tx, o.ty)}</b><small>${esc(nameOf(o))}</small></span><span class="strike-ns">${o.kind === 'nep' ? pick('f-' + o.id, t('sk.fakeN'), 5, has(o, 'nep') ? 0 : 1)
          : pick('c-' + o.id, t('wave.opruimen'), 3, has(o, 'opruimen') ? 0 : 1) + pick('k-' + o.id, t('wave.kata'), 8, has(o, 'kata') ? 0 : 3) + pick('v-' + o.id, t('wave.verovering'), 3, 0) + pick('f-' + o.id, t('sk.fakeN'), 5, 0)}</span></div>`).join('')}</fieldset>
        <div class="fgrid">${fld('plan-gap', t('sk.gap'), `<select id="plan-gap" name="gap">${[1, 2, 3, 5, 10].map(n => opt(n, tn(n, 'sk.sec', 'sk.secs'), 1)).join('')}</select>`)}
        ${fld('plan-react', t('plan.react'), `<select id="plan-react" name="react">${REACTION.map(n => opt(n, t('plan.minutes', { n }), 60)).join('')}</select>`)}</div>
        <label class="check"><input type="checkbox" name="asleep">${t('plan.asleep')}</label><div id="plan-out" aria-live="polite"></div>`,
      onInput(fd, f) {
        const key = JSON.stringify(Object.entries(fd).filter(([k]) => !k.startsWith('o-')));
        if (key !== plan.key) { plan.key = key; plan.fd = fd; plan.off.clear(); compute(); $('#plan-out', f).innerHTML = resultHTML(); }
        else plan.off = new Set(plan.result.waves.flatMap((_, i) => fd['o-' + i] ? [] : [i]));
        tally(f);
      },
      async onSubmit(fd) {
        const chosen = plan.result.waves.filter((_, i) => fd['o-' + i]), now = serverNow();
        if (!chosen.length) throw new Error(t('plan.nobody'));
        if (chosen.some(w => w.send < now + MIN)) { compute(); $('#plan-out').innerHTML = resultHTML(); throw new Error(t('plan.stale')); }
        await write(chosen.map(w => ({ op: 'set', col: 'ops_part', data: { opId: w.o.id, memberId: w.s.m.id, fromName: w.s.r.vName || '', fx: w.s.r.x, fy: w.s.r.y, unit: C.units(w.s.tribe)[w.slow][0], speed: w.speed, ts: Number(w.s.r.ts) || 0,
          wave: w.wave, offset: w.offset, troops: '', sent: false, hero: 0, ...Object.fromEntries(w.counts.map((n, i) => ['u' + (i + 1), n])) } })), true);
        toast(tn(chosen.length, 'sk.assignedOne', 'sk.assigned'));
      }
    });
  };
  function compute() {
    const { fd, targets, drop } = plan, now = serverNow(), n = k => Number(fd[k]) || 0;
    const sources = attackSources(list('troops'), { people: members(), bookings: bookings(now), now }).filter(s => !drop.has(s.m.id + ' ' + s.r.x + '|' + s.r.y));
    plan.result = divideStrike({ targets: targets.map(o => ({ o, clears: n('c-' + o.id), catas: n('k-' + o.id), chiefs: n('v-' + o.id), fakes: n('f-' + o.id) })), sources, now, worldSpeed: settings().worldSpeed || 1, offset: tz(), reaction: Number(fd.react) || 15, gap: Number(fd.gap) || 1, asleep: !!fd.asleep });
  }
  function resultHTML() {
    const { waves, short, skipped } = plan.result, why = new Map();
    for (const { s, why: k } of skipped) if (k !== 'empty') why.set(k, [...(why.get(k) || []), s.m.name]);
    const rows = plan.targets.map(o => {
      const own = waves.flatMap((w, i) => w.o === o ? [{ w, i }] : []).sort((a, b) => a.w.offset - b.w.offset || a.w.send - b.w.send), gaps = short.filter(s => s.o === o);
      if (!own.length && !gaps.length) return '';
      const lack = [...new Set(gaps.map(s => s.wave))].map(k => `${gaps.filter(s => s.wave === k).length}× ${WAVES[k]}`).join(', ');
      return `<div class="plan-target"><div class="plan-head"><b>${xy(o.tx, o.ty)} ${esc(nameOf(o))}</b>${lack ? `<span class="short">${t('sk.lack', { what: esc(lack) })}</span>` : `<b class="ok">${t('sk.full')}</b>`}</div>
        ${own.map(({ w, i }) => `<label class="plan-row"><input type="checkbox" name="o-${i}" checked><span><b>${esc(w.s.m.name)}</b> <span class="tag dim">${esc(WAVES[w.wave])} +${w.offset}s</span>
          <small>${esc(w.s.r.vName || t('common.village'))} ${xy(w.s.r.x, w.s.r.y)} · ${esc(C.describeTroops(w.s.tribe, w.counts))}</small>
          <small>${t('sk.leaves', { when: `<b>${esc(when(w.send))}</b>` })} · ${t('plan.trip', { dur: C.fmtDuration(w.sec) })}</small></span><span class="num">${N(w.power)}</span></label>`).join('')}</div>`;
    }).join('');
    return (rows || `<p class="note">${t('sk.nothing')}</p>`) + (why.size && rows ? `<details class="rules" ${short.length ? 'open' : ''}><summary>${t('plan.skipped', { n: [...why.values()].reduce((n, v) => n + v.length, 0) })}</summary>${[...why].map(([k, names]) => `<p class="small"><b>${t(k === 'detail' ? 'sk.why.detail' : 'war.why.' + k)}</b> · ${esc([...new Set(names)].join(', '))}</p>`).join('')}</details>` : '');
  }
  function tally(f) {
    const n = plan.result.waves.length - plan.off.size, btn = $('button[type=submit]', f);
    btn.textContent = tn(n, 'sk.assignOne', 'sk.assign'); btn.disabled = !n;
  }

  // Uitklappers die meestal open staan. Wat iemand zelf dichtklapt, blijft dicht.
  const folds = new Map();
  document.addEventListener('toggle', e => { const key = e.target.dataset?.fold; if (key) folds.set(key, e.target.open); }, true);
  const fold = (key, open) => `data-fold="${esc(key)}"${folds.get(key) ?? open ? ' open' : ''}`;

  // ---- persoonlijke opdrachten ----
  // Golven uit hetzelfde dorp naar hetzelfde doel zijn samen één opdracht: één keer bevestigen is genoeg.
  const picked = el => el.dataset.id.split(',').map(id => doc('ops_part', id)).filter(Boolean);
  A['wave-ready'] = el => write(picked(el).map(p => ({ op: 'merge', col: 'ops_part', id: p.id, data: { ready: true } })), true).then(() => toast(t('sk.readyOk'))).catch(() => { });
  A['wave-no'] = async el => {
    const rows = picked(el);
    if (rows.length && await confirmBox(t('sk.noT'), t('sk.noP'), t('ord.no'))) await write(rows.map(p => ({ op: 'delete', col: 'ops_part', id: p.id })), true).then(() => toast(t('sk.noOk'))).catch(() => { });
  };
  A['wave-drill'] = el => { el.disabled = true; return patch('ops_part', doc('ops_part', el.dataset.id), { drill: 1 }, true).catch(() => { el.disabled = false; }); };
  const offBy = p => Math.round((p.drill - p.drillSend) / 1000);
  const drillTag = p => { const s = offBy(p); return `<span class="tag ${Math.abs(s) <= 2 ? 'grow' : Math.abs(s) <= 10 ? 'nap' : 'alarm'}">${s === 0 ? t('sk.onTime') : t(s > 0 ? 'sk.lateBy' : 'sk.earlyBy', { n: Math.abs(s) })}</span>`; };
  function mine() {
    const now = serverNow(), rows = openOps().filter(o => o.landing > now).flatMap(o => parts(o).filter(p => p.memberId === S.me && !p.sent).map(p => ({ o, p })));
    const ask = rows.filter(({ p }) => given(p) && !p.ready && p.send > now), drills = rows.filter(({ p }) => p.drillSend && p.drillEta > now - 10 * MIN);
    const tasks = new Map();
    for (const r of ask) { const key = `${r.o.id} ${r.p.fx}|${r.p.fy}`; tasks.set(key, [...(tasks.get(key) || []), r]); }
    const block = (o, p, at, label, actions, more = [p]) => `<div class="order"><div class="order-what"><b>${esc(WAVES[p.wave] || '')} → ${esc(nameOf(o) || o.name)} ${mapGo(o.tx, o.ty)}</b><span>${esc(p.fromName || t('common.village'))} ${xy(p.fx, p.fy)}</span>${more.map(w => `<span class="order-wave">${more.length > 1 ? `${esc(WAVES[w.wave] || '')} +${w.offset || 0}s · <b>${esc(C.fmtClock(w.send, tz()))}</b> · ` : ''}${esc(troopText(w) || unitName(w.unit, w.memberId))}</span>`).join('')}${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}${given(p) ? `<small>${t('ord.from', { name: esc(mname(p.by)) })}</small>` : ''}</div>
      <div class="order-when"><small>${label}</small><b>${cd(at, t('ord.now'))}</b><small>${esc(when(at))}</small></div><div class="row">${actions}</div></div>`;
    return (tasks.size ? `<div class="panel orders-mine">${section(tn(tasks.size, 'sk.mineOne', 'sk.mine'))}${[...tasks.values()].map(rows => { const { o, p } = rows[0], ids = rows.map(r => r.p.id).join(','); return block(o, p, p.send, t('ord.leave'), button('wave-ready', t('sk.ready'), 'primary', ids) + ' ' + button('wave-no', t('ord.no'), 'quiet', ids), rows.map(r => r.p)); }).join('')}</div>` : '')
      + (drills.length ? `<div class="panel orders-mine drill">${section(t('sk.drill'))}<p class="muted small">${t('sk.drillMine')}</p>${drills.sort((a, b) => a.p.drillSend - b.p.drillSend).map(({ o, p }) => block(o, p, p.drillSend, t('sk.drillLeave'), p.drill ? drillTag(p) : button('wave-drill', t('sk.drillGo'), 'primary', p.id))).join('')}</div>` : '');
  }
  const tag = p => p.sent ? '' : p.ready ? `<br><span class="tag grow">${t('sk.isReady')}</span>` : given(p) && (lead() || p.memberId === S.me) ? `<br><span class="tag nap">${t('sk.waits')}</span>` : '';

  // ---- repetitie ----
  A['strike-drill'] = el => {
    const g = group(el.dataset.id), rows = all(g).filter(p => !p.sent);
    if (!rows.length) return toast(t('op.noParts'));
    openForm({
      title: t('sk.drill'), submit: t('sk.drillStart'),
      body: `<p>${t('sk.drillP')}</p><div class="fgrid">${fld('drill-in', t('sk.drillIn'), `<select id="drill-in" name="wait">${[2, 5, 10, 15, 30, 60].map(n => opt(n, t('plan.minutes', { n }), 5)).join('')}</select>`)}
        ${fld('drill-span', t('sk.drillSpan'), `<select id="drill-span" name="span">${[5, 10, 15, 30].map(n => opt(n, t('plan.minutes', { n }), 10)).join('')}</select>`)}</div>`,
      async onSubmit(fd) {
        const start = Math.ceil((serverNow() + Number(fd.wait) * MIN) / 1000) * 1000;
        await batch(drillPlan(rows.map(p => ({ id: p.id, send: p.send, land: p.landing })), start, Number(fd.span) * MIN).map(({ id, ...data }) => ({ op: 'merge', col: 'ops_part', id, data })));
        toast(t('sk.drillOk', { when: C.fmtClock(start, tz()) }));
      }
    });
  };
  A['strike-undrill'] = el => batch(all(group(el.dataset.id)).filter(p => p.drillSend).map(p => ({ op: 'merge', col: 'ops_part', id: p.id, data: { drillSend: null, drillEta: null } }))).catch(() => { });
  async function batch(ops) { for (let i = 0; i < ops.length; i += 100) await write(ops.slice(i, i + 100), true); }
  function drillHTML(g, rows) {
    const inside = rows.filter(p => p.drillSend && !p.sent).sort((a, b) => a.drillSend - b.drillSend);
    if (!inside.length) return '';
    const done = inside.filter(p => p.drill), now = serverNow();
    return `<details class="strike-drill" ${fold('drill-' + g.key, true)}><summary><b>${t('sk.drill')}</b> <span class="muted small">${t('sk.drillDone', { a: done.length, b: inside.length })}</span></summary>${inside.map(p => `<div class="report-row"><span><b>${esc(mname(p.memberId))}</b><small>${esc(WAVES[p.wave] || '')} → ${xy(p.o.tx, p.o.ty)} · ${esc(C.fmtClock(p.drillSend, tz()))}</small></span>${p.drill ? drillTag(p) : p.drillSend < now ? `<span class="tag alarm">${t('sk.missedDrill')}</span>` : `<span class="tag dim">${cd(p.drillSend)}</span>`}</div>`).join('')}
      ${button('strike-undrill', t('sk.drillClear'), 'small quiet', g.key)}</details>`;
  }

  // ---- tijdlijn ----
  // Elke golf is een knop op de baan van haar doel. Slepen of de pijltjes verschuiven de landing per seconde.
  function lines(g, rows) {
    const wide = waveSpan(rows.map(p => p.offset || 0)), step = wide / 5;
    return `<div class="strike-line" data-span="${wide}"><p class="muted small">${t('sk.lineP')}</p>
      <div class="strike-lane axis" aria-hidden="true"><span></span><div class="strike-track">${[0, 1, 2, 3, 4, 5].map(i => `<i style="left:${i * 20}%">+${step * i}s</i>`).join('')}</div></div>
      ${g.ops.map(o => {
        const own = rows.filter(p => p.opId === o.id).sort((a, b) => (a.offset || 0) - (b.offset || 0)), ends = [];
        if (!own.length) return '';
        const marks = own.map(p => {
          // Golven die vlak na elkaar landen, staan onder elkaar.
          const at = (p.offset || 0) * 100 / wide;
          let line = ends.findIndex(e => at >= e); if (line < 0) line = ends.length;
          ends[line] = at + (innerWidth < 600 ? 46 : 20);
          const fixed = p.sent || o.landing < serverNow();
          return `<button type="button" class="strike-mark ${esc(p.wave)}${p.sent ? ' sent' : ''}" style="left:${at}%;top:${line * 32}px" data-wave="${esc(p.id)}" ${fixed ? 'disabled' : ''} aria-label="${esc(`${mname(p.memberId)}, ${WAVES[p.wave] || ''}, +${p.offset || 0} s`)}"><b>+${p.offset || 0}</b> ${esc(mname(p.memberId))}</button>`;
        }).join('');
        return `<div class="strike-lane"><span><b>${xy(o.tx, o.ty)}</b><small>${esc(o.kind === 'nep' ? t('sk.k.nep') : nameOf(o))}${o.landing !== g.landing ? ' · ' + esc(C.fmtClock(o.landing, tz())) : ''}</small></span><div class="strike-track" style="height:${ends.length * 32 + 4}px">${marks}</div></div>`;
      }).join('')}<p class="strike-read small" role="status"></p></div>`;
  }
  const read = (el, offset) => {
    const p = doc('ops_part', el.dataset.wave), o = p && doc('ops', p.opId);
    if (!o) return;
    const go = partTimes(o, { ...p, offset });
    el.querySelector('b').textContent = '+' + offset;
    el.style.left = Math.min(100, offset * 100 / Number(el.closest('.strike-line').dataset.span)) + '%';
    el.closest('.strike-line').querySelector('.strike-read').innerHTML = t('sk.read', { name: `<b>${esc(mname(p.memberId))}</b>`, land: `<b>${esc(C.fmtClock(go.landing, tz()))}</b>`, send: `<b>${esc(C.fmtClock(go.send, tz()))}</b>` });
  };
  const save = async (el, offset) => {
    const p = doc('ops_part', el.dataset.wave);
    if (p && offset !== (p.offset || 0)) await patch('ops_part', p, { offset }, true).catch(() => { });
    render();
    $(`[data-wave="${p?.id}"]`)?.focus({ preventScroll: true });
  };
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest?.('[data-wave]:not(:disabled)');
    if (!el || e.button) return;
    e.preventDefault(); el.focus({ preventScroll: true });
    const track = el.parentElement.getBoundingClientRect(), span = Number(el.closest('.strike-line').dataset.span), from = doc('ops_part', el.dataset.wave)?.offset || 0;
    let offset = from;
    S.dragging = true; el.classList.add('moving'); el.setPointerCapture(e.pointerId);
    const move = m => { offset = Math.min(3600, span, Math.max(0, Math.round(from + (m.clientX - e.clientX) * span / track.width))); read(el, offset); };
    const stop = m => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', stop); el.removeEventListener('pointercancel', stop); S.dragging = false; el.classList.remove('moving'); save(el, m.type === 'pointerup' ? offset : from); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
  });
  let timer = 0, held = null;
  document.addEventListener('keydown', e => {
    const el = e.target.closest?.('[data-wave]'), step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!el || !step) return;
    e.preventDefault();
    if (held?.el !== el) held = { el, offset: doc('ops_part', el.dataset.wave)?.offset || 0 };
    held.offset = Math.min(3600, Math.max(0, held.offset + step * (e.shiftKey ? 10 : 1)));
    S.dragging = true; read(el, held.offset);
    clearTimeout(timer);
    timer = setTimeout(() => { const h = held; held = null; S.dragging = false; save(h.el, h.offset); }, 700);
  });

  // ---- weergave ----
  // Wat de aanvalsleider boven de doelen ziet: stand, teruggegeven golven, tijdlijn en de knoppen voor de hele operatie.
  function board(g) {
    if (!lead() || !live(g)) return '';
    const now = serverNow(), rows = all(g), out = g.ops.flatMap(o => (o.out || []).map(r => ({ ...r, o }))).filter(r => r.at > now - 48 * HOUR).sort((a, b) => b.at - a.at);
    const missed = rows.filter(p => !p.sent && p.send < now).length, wait = rows.filter(p => !p.sent && given(p) && !p.ready && p.send > now).length;
    return `<div class="strike-board">${rows.length ? `<div class="strike-count"><span>${tn(rows.length, 'count.wave', 'count.waves')}</span><span class="tag grow">${t('sk.nReady', { n: rows.filter(p => p.ready && !p.sent).length })}</span><span class="tag dim">${t('home.opSent', { n: rows.filter(p => p.sent).length })}</span>${wait ? `<span class="tag nap">${t('sk.nWait', { n: wait })}</span>` : ''}${missed ? `<span class="tag alarm">${t('sk.nMissed', { n: missed })}</span>` : ''}</div>` : ''}
      ${out.map(r => `<p class="note strike-out">${t('sk.gaveBack', { name: `<b>${esc(mname(r.who))}</b>`, wave: esc(WAVES[r.wave] || ''), from: esc(r.fromName || '') + ' ' + xy(r.fx, r.fy), to: xy(r.o.tx, r.o.ty) })}</p>`).join('')}
      ${drillHTML(g, rows)}
      ${rows.length ? `<details class="strike-times" ${fold('line-' + g.key, g.ops.length > 1)}><summary><b>${t('sk.line')}</b></summary>${lines(g, rows)}</details>` : ''}
      <div class="row">${button('strike-plan', icon('troepen') + t('sk.divide'), 'primary', g.key)}${button('strike-add', icon('plus') + t('sk.add'), '', g.key)}${rows.some(p => !p.sent) ? button('strike-drill', t('sk.rehearse'), '', g.key) : ''}</div></div>`;
  }
  // Een operatie met meerdere doelen in één kaart. body(o) geeft de golven en knoppen van één doel.
  function card(g, body) {
    const done = !live(g), mineIn = o => parts(o).some(p => p.memberId === S.me), fakes = g.ops.filter(o => o.kind === 'nep').length;
    return `<article class="call strike"><div class="call-head ${done ? 'calm' : 'op'}"><div><h3>${esc(g.name)}</h3><p>${tn(g.ops.length, 'sk.target', 'sk.nTargets')}${lead() && fakes ? ' · ' + t('sk.nFakes', { n: fakes }) : ''}${g.secret ? ` · ${t('sk.isSecret')}` : ''}</p></div>
      <div class="big">${done ? t('common.finished') : cd(g.landing, t('common.landed'))}<small>${t('op.landing', { when: esc(when(g.landing)) })}</small></div></div>
      <div class="call-body">${g.ops[0].note ? `<div class="note">${esc(g.ops[0].note)}</div>` : ''}${board(g)}
        ${g.ops.map(o => { const rows = parts(o); return `<details class="strike-target" ${fold('target-' + o.id, !done && (mineIn(o) || !lead()))}><summary><span class="tag ${o.kind === 'nep' ? 'dim' : 'alarm'}">${t('sk.k.' + (o.kind === 'nep' && lead() ? 'nep' : 'echt'))}</span> <b>${xy(o.tx, o.ty)}</b> ${esc(nameOf(o))}<span class="muted small">${tn(rows.length, 'count.wave', 'count.waves')} · ${t('home.opSent', { n: rows.filter(p => p.sent).length })}</span></summary>${body(o)}</details>`; }).join('')}
        ${lead() ? `<div class="row strike-all">${done ? '' : button('strike-edit', t('action.edit'), '', g.key) + button('strike-done', t('action.done'), 'quiet', g.key)}${button('strike-new', t('coord.repeat'), 'quiet', g.key)}${button('strike-del', t('action.delete'), 'quiet', g.key)}</div>` : ''}</div></article>`;
  }
  return { board, card, mine, tag, newButton: () => lead() ? button('strike-new', icon('plus') + t('sk.new')) : '' };
}
