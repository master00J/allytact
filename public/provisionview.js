import { serverNow } from './clock.js';
import { t } from './i18n.js';
import { toLocalInput } from './calc.js';
import {
  HOUR, WINDOW, MAX_LOADS, RESOURCES, serverTime, provisionError, parseIncoming,
  forecast, timedPlan, contributions
} from './provision.js';

export function installProvision(x) {
  const { A, CHG, $, esc, N, list, doc, patch, canEdit, when, tz, cd, openForm, fld, opt, confirmBox, toast, render, mname } = x;
  const hours = [1, 3, 6, 12, 24, 48];
  const choices = new Map();
  const closed = r => r.status === 'gestopt' || r.status === 'klaar';
  const stamp = ms => esc(when(ms));
  const local = ms => toLocalInput(ms, tz());
  const amount = n => n > 0 && n < 1 ? '&lt;1' : N(n);
  const cargo = r => RESOURCES.filter(k => r[k] > 0).map(k => `${t('res.' + k)} ${N(r[k])}`).join(' · ');
  const title = r => r.name || r.vName || mname(r.memberId || r.by);
  const key = (col, r) => `prov-${col}-${r.id}`;
  const attr = (col, r) => `data-col="${col}" data-id="${esc(r.id)}"`;
  const action = (col, r, act, label) => `<button class="btn small" type="button" data-act="prov-${act}" ${attr(col, r)}>${t(label)}</button>`;
  // Een voorbeeld in het dialoogvenster valt buiten de normale mobiele tabellayout.
  function table(keys, rows) {
    const labels = keys.map(k => t(k));
    const body = rows.map(cells => `<tr>${cells.map((cell, i) => `<td data-l="${esc(labels[i])}">${cell}</td>`).join('')}</tr>`).join('');
    return `<div class="tbl"><table class="stack"><thead><tr>${labels.map(l => `<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function horizon(col, r, now) {
    const deadline = r.deadline > now && r.deadline <= now + WINDOW;
    const choice = choices.get(key(col, r));
    const value = hours.includes(choice) ? choice : deadline ? 0 : 24;
    const end = value ? now + value * HOUR : r.deadline;
    const options = (deadline ? opt(0, t('prov.deadline'), value) : '') + hours.map(h => opt(h, `${h} ${t('time.h')}`, value)).join('');
    return { end, options };
  }

  function summary(result, end) {
    const { final, shortage, overflow, bufferAt, extra } = result;
    const first = bufferAt == null ? '' : bufferAt <= serverNow() ? t('common.now') : t('prov.first', { at: stamp(bufferAt) });
    return `<p class="small">${t('prov.until', { at: stamp(end), n: N(final) })}<br>
      ${t('prov.shortage')} ${amount(shortage)} · ${t('prov.overflow')} ${amount(overflow)}<br>
      <strong>${t('prov.extra', { n: N(extra) })}</strong>${first ? ' · ' + first : ''}</p>`;
  }

  function timeline(p, result, now, end, deadline) {
    const rows = result.timeline.map(e => {
      const warnings = [];
      if (e.dry != null) warnings.push(t('prov.gap', { at: stamp(e.dry), n: amount(e.shortage) }));
      if (e.overflow) warnings.push(`${t('prov.overflow')} ${amount(e.overflow)}`);
      if (e.late) warnings.push(t('common.late'));
      if (e.afterDeadline) warnings.push(t('prov.after'));
      const label = e.at === now ? t('common.now') : e.at === end ? t('prov.end') : '';
      return [
        stamp(e.at) + (label ? `<br><b>${label}</b>` : ''),
        e.loads.map(r => `${esc(r.player || t('common.unknown'))} · ${cargo(r)}`).join('<br>') || '–',
        `${e.loads.length ? `${N(e.before)} → ` : ''}${N(e.stock)}${warnings.length ? `<br><strong>${warnings.join(' · ')}</strong>` : ''}`
      ];
    });
    for (const r of p.incoming.filter(row => row.arrival > end).sort((a, b) => a.arrival - b.arrival)) {
      rows.push([stamp(r.arrival), `${esc(r.player || t('common.unknown'))} · ${cargo(r)}`, deadline && r.arrival > deadline ? t('prov.after') : t('prov.outside')]);
    }
    return table(['tools.serverTime', 'prov.cargo', 'res.crop'], rows);
  }

  function totals(col, rows, loads, id) {
    const groups = contributions(col, rows, loads);
    if (!groups.length) return '';
    const states = { active: 'sup.active', planned: 'sup.todo', received: 'common.inside', sent: 'common.enroute', pledged: 'common.pledged', reported: 'prov.reported' };
    const player = g => g.state === 'reported' ? g.player || t('common.unknown') : mname(g.player);
    groups.sort((a, b) => player(a).localeCompare(player(b)));
    return `<details data-key="${id}-totals"><summary class="btn small quiet">${t('prov.totals')} ▾</summary>
      <p class="muted small">${t(col === 'supply' ? 'prov.routes' : 'prov.pledges')}</p>
      ${table(['common.player', 'form.stand', 'prov.cargo'], groups.map(g => [esc(player(g)), t(states[g.state]), cargo(g)]))}</details>`;
  }

  function plan(col, rows, p, now, end, result) {
    if (!rows.some(r => r.crop > 0)) return '';
    const scheduled = timedPlan(col, rows, now, end, tz());
    const help = t(col === 'supply' ? 'prov.routeRule' : 'prov.pledgeRule');
    const intro = `<strong>${t('prov.plan')}</strong><br>${help}<br>`;
    if (!scheduled.length) return `<div class="note small">${intro}${t('prov.none')}</div>`;
    const trial = forecast({ ...p, at: now, stock: result.present, incoming: scheduled }, now, end);
    const totals = t('prov.expected', { n: N(scheduled.reduce((s, r) => s + r.crop, 0)), count: N(scheduled.length) });
    const dry = trial.emptyAt != null && trial.emptyAt <= end ? ' · ' + t('prov.emptyAt', { at: stamp(trial.emptyAt) }) : '';
    return `<div class="note small">${intro}${totals}${dry}${summary(trial, end)}</div>`;
  }

  function card(col, r) {
    const rows = col === 'supply' ? list('supply_route').filter(l => l.supplyId === r.id) : list('respledge').filter(l => l.reqId === r.id);
    const p = r.provision, id = esc(key(col, r)), editable = !closed(r) && canEdit(col, r);
    const ledger = totals(col, rows, p?.incoming, id);
    const measure = editable ? action(col, r, 'new', 'prov.new') : '';
    if (!p) return measure + ledger;
    const now = serverNow();
    const measured = `<p class="muted small">${t('prov.measured', { at: stamp(p.at), by: esc(mname(r.provisionBy || r.by)) })}<br>
      ${t('res.crop')} ${N(p.stock)} / ${N(p.max)} · ${t('prov.net')} ${N(p.net)} · ${t('prov.buffer')} ${N(p.buffer)}</p>`;
    if (closed(r)) return measured + ledger;
    const edit = editable ? `${action(col, r, 'edit', 'prov.edit')}${action(col, r, 'clear', 'prov.clear')}` : '';
    if (now < p.at || now - p.at > WINDOW) return `${measured}<p class="note">${t('prov.stale')}</p><div class="row">${measure}${edit}</div>${ledger}`;
    const { end, options } = horizon(col, r, now), result = forecast(p, now, end, r.deadline);
    const { emptyAt, present, pastShortage, pastOverflow } = result;
    const risk = emptyAt != null && emptyAt <= end;
    const empty = emptyAt == null ? t('prov.steady') : emptyAt <= now ? t('prov.empty')
      : t('prov.emptyAt', { at: stamp(emptyAt) }) + ' · ' + cd(emptyAt, t('prov.refresh'));
    return `<div class="calc${risk ? ' late' : ''}"><b>${t('prov.stock', { n: N(present) })}</b> · ${empty}
      ${now - p.at > 2 * HOUR || pastShortage || pastOverflow ? `<br><strong>${t('prov.stale')}</strong>` : ''}
      ${summary(result, end)}</div>
      <div class="row">${measure}${action(col, r, 'try', 'prov.try')}</div>
      <details data-key="${id}"><summary class="btn small quiet">${t('prov.timeline')} ▾</summary>
        ${measured}<p class="small">${t('prov.model')}</p>
        <div class="row">${edit}</div>
        <label>${t('prov.horizon')}<select id="${id}-hours" data-chg="prov-hours" ${attr(col, r)}>${options}</select></label>
        ${timeline(p, result, now, end, r.deadline)}
        ${plan(col, rows, p, now, end, result)}
      </details>${ledger}`;
  }

  // Invoer met volledig gedateerde regels bij heropenen: de datum van een reeds
  // verstreken vracht mag niet stilzwijgend naar morgen springen.
  function line(row) {
    const amounts = RESOURCES.map(k => row[k] || 0).join(' ');
    return `${local(row.arrival).replace('T', ' ')} ${amounts}${row.player ? ' ; ' + row.player : ''}`;
  }
  const numeric = (k, label, value = '', required = true) => fld(`pv-${k}`, t(label),
    `<input id="pv-${k}" name="${k}" type="number" min="${k === 'net' ? -1e9 : k === 'max' || k === 'extra' ? 1 : 0}" max="1000000000" step="1" ${required ? 'required' : ''} aria-describedby="pv-msg" value="${esc(value)}">`);
  const date = (k, label, value, required) => fld(`pv-${k}`, `${t(label)} · ${t('tools.serverTime')}`,
    `<input id="pv-${k}" name="${k}" type="datetime-local" step="1" value="${esc(value)}" ${required ? 'required' : ''} aria-describedby="pv-msg">`);
  const msg = '<p id="pv-msg" class="small" role="status"></p>';
  const manualFields = ['arrival', 'player', ...RESOURCES];
  const readings = ['stock', 'max', 'net', 'buffer'];
  function read(fd) {
    const at = serverTime(fd.at, tz());
    const p = { at, incoming: [] };
    for (const k of readings) p[k] = fd[k] === '' ? NaN : Number(fd[k]);
    const error = provisionError(p);
    if (error === 'time') return { error, field: 'at' };
    if (error) {
      const field = readings.find(k => !Number.isInteger(p[k]) || Math.abs(p[k]) > 1e9 || (k !== 'net' && p[k] < 0));
      return { error, field: field || (!p.max ? 'max' : p.buffer > p.max ? 'buffer' : 'stock') };
    }
    const parsed = parseIncoming(fd.incoming, at, tz());
    if (parsed.error) return { ...parsed, field: 'incoming' };
    p.incoming = parsed.incoming;
    let manual;
    if (manualFields.some(k => fd[k])) {
      manual = { arrival: serverTime(fd.arrival, tz()), player: fd.player.trim() };
      for (const k of RESOURCES) manual[k] = Number(fd[k] || 0);
      p.incoming.push(manual);
      const problem = provisionError(p);
      if (problem) return { error: problem, field: problem === 'format' ? 'player' : problem === 'cargo' ? 'crop' : 'arrival' };
    }
    return { p, manual };
  }

  function message(form, result, submit = false) {
    const box = $('#pv-msg', form);
    for (const field of form.querySelectorAll('[aria-invalid]')) field.removeAttribute('aria-invalid');
    if (result.error) {
      const target = $('#pv-' + result.field, form);
      box.textContent = (result.line ? t('prov.line', { n: result.line }) + ' ' : '') + t('prov.error.' + result.error, { n: MAX_LOADS });
      target.setAttribute('aria-invalid', 'true');
      if (submit) {
        const details = target.closest('details');
        if (details) details.open = true;
        target.focus();
      }
    } else box.textContent = '';
  }

  // seed: vrachten en voorraad die de speler zojuist uit het spel heeft geplakt.
  function editor(col, r, fresh, seed = {}) {
    if (!r || closed(r) || !canEdit(col, r) || (!fresh && !r.provision)) return;
    const old = r.provision, now = serverNow();
    const keep = (old?.incoming || []).filter(row => !fresh || row.arrival > now);
    const twin = (a, b) => Math.abs(a.arrival - b.arrival) <= 5000 && RESOURCES.every(k => (a[k] || 0) === (b[k] || 0));
    const extra = (seed.incoming || []).filter(row => !keep.some(k => twin(k, row)));
    const lines = [...keep, ...extra].sort((a, b) => a.arrival - b.arrival).map(line).join('\n');
    openForm({
      title: `${t(fresh ? 'prov.new' : 'prov.edit')} · ${title(r)}`,
      body: `<p class="note small">${t(fresh && old ? 'prov.replace' : 'prov.share')}</p>
        ${date('at', 'prov.time', local(fresh ? now : old.at), true)}
        <div class="fgrid">${numeric('stock', 'res.crop', fresh ? seed.stock : old.stock)}${numeric('max', 'prov.max', seed.max ?? old?.max)}
          ${numeric('net', 'prov.net', old?.net)}${numeric('buffer', 'prov.buffer', old?.buffer ?? 0)}</div>
        <p class="small">${t('prov.bufferHelp')}</p>
        ${fld('pv-incoming', t('prov.incoming'), `<textarea id="pv-incoming" name="incoming" rows="4" maxlength="12000" aria-describedby="pv-help pv-msg" placeholder="23:45:20 1200 ; Max&#10;00:15 100 0 50 2500 ; Luna">${esc(lines)}</textarea>`, `<span id="pv-help">${t('prov.format', { n: MAX_LOADS })}</span>`)}
        <details><summary class="btn small">${t('prov.manual')} ▾</summary>
          <div class="fgrid">${date('arrival', 'prov.arrival', '', false)}
          ${fld('pv-player', t('common.player'), '<input id="pv-player" name="player" maxlength="40" aria-describedby="pv-msg">')}
          ${RESOURCES.map(k => numeric(k, 'res.' + k, '', false)).join('')}</div>
          <button type="button" class="btn small" data-act="prov-line">${t('prov.append')}</button></details>
        ${msg}<div id="pv-preview"></div>`,
      onInput(fd, form) {
        const result = read(fd), preview = $('#pv-preview', form);
        preview.replaceChildren();
        if (result.error === 'amounts' && [fd.stock, fd.max, fd.net].includes('')) return message(form, {});
        message(form, result);
        if (!result.p) return;
        const current = serverNow(), end = horizon(col, r, current).end;
        const model = forecast(result.p, current, end, r.deadline);
        preview.innerHTML = `<div class="calc">${t('prov.preview', { n: result.p.incoming.length })}${summary(model, end)}</div>${timeline(result.p, model, current, end, r.deadline)}`;
      },
      async onSubmit(fd, form) {
        const result = read(fd);
        if (result.error) { message(form, result, true); return false; }
        await patch(col, r, { provision: result.p }, true);
        toast(t('prov.saved'));
      }
    });
  }

  function simulate(col, r) {
    if (!r?.provision || closed(r)) return;
    const p = r.provision, now = serverNow(), { end } = horizon(col, r, now);
    if (now < p.at || now - p.at > WINDOW) return toast(t('prov.stale'));
    const base = forecast(p, now, end);
    openForm({
      title: `${t('prov.try')} · ${title(r)}`, submit: '',
      body: `<p class="note small">${t('prov.local')}</p><div class="fgrid">
        ${date('arrival', 'prov.arrival', local(now + Math.min(HOUR, (end - now) / 2)), true)}
        ${numeric('extra', 'res.crop', base.extra || '')}</div>${msg}<div id="pv-test" aria-live="polite"></div>`,
      onInput(fd, form) {
        const out = $('#pv-test', form), arrival = serverTime(fd.arrival, tz()), crop = Number(fd.extra);
        out.replaceChildren();
        const duplicate = p.incoming.some(row => Math.floor(row.arrival / 1000) === Math.floor(arrival / 1000) && row.crop === crop);
        const error = !(arrival > now && arrival <= end) ? 'range' : duplicate ? 'duplicate' : !Number.isInteger(crop) || crop <= 0 || crop > 1e9 ? 'cargo' : '';
        message(form, { error: !fd.extra && error === 'cargo' ? '' : error, field: error === 'cargo' ? 'extra' : 'arrival' });
        if (error) return;
        const test = forecast({ ...p, incoming: [...p.incoming, { arrival, crop }] }, now, end);
        const scenario = (label, result) => `<div class="calc">${t(label)} · ${result.emptyAt == null ? t('prov.steady') : t('prov.emptyAt', { at: stamp(result.emptyAt) })}${summary(result, end)}</div>`;
        out.innerHTML = scenario('prov.reported', base) + scenario('prov.plus', test);
      }
    });
  }

  A['prov-line'] = el => {
    const form = el.form, result = read(Object.fromEntries(new FormData(form)));
    if (!result.manual) return message(form, result.error ? result : { error: 'arrival', field: 'arrival' }, true);
    const area = $('#pv-incoming', form);
    area.value = [area.value.trim(), line(result.manual)].filter(Boolean).join('\n');
    for (const k of manualFields) $('#pv-' + k, form).value = '';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    $('#pv-arrival', form).focus();
  };
  const withRow = fn => el => {
    const { col, id } = el.dataset;
    if (col !== 'supply' && col !== 'resreq') return;
    const r = doc(col, id);
    if (r && !closed(r)) return fn(col, r);
  };
  A['prov-new'] = withRow((col, r) => editor(col, r, true));
  A['prov-edit'] = withRow((col, r) => editor(col, r, false));
  A['prov-try'] = withRow(simulate);
  A['prov-clear'] = withRow(async (col, r) => {
    if (canEdit(col, r) && await confirmBox(t('prov.clear'), t('prov.confirm'), t('action.delete'))) await patch(col, r, { provision: null }, true);
  });
  CHG['prov-hours'] = el => {
    const id = key(el.dataset.col, el.dataset);
    choices.set(id, Number(el.value));
    render();
    document.getElementById(id + '-hours')?.focus({ preventScroll: true });
  };
  // Met een nieuwe voorraad of een verouderde meting begint een nieuwe meting, anders komen de vrachten erbij.
  const paste = (col, r, seed) => editor(col, r, !r.provision || seed.stock != null || serverNow() - r.provision.at > 2 * HOUR, seed);
  return { supply: r => card('supply', r), request: r => card('resreq', r), paste };
}
