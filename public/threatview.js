import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, tn } from './i18n.js';
import { HERO_FIELDS, analyzeIncoming, heroHistory, isThreatText, matchesOrigin, parseHero, reportFilter, samePlayer } from './threats.js';

const PAGE = 20;
const recent = (a, b) => b.seen - a.seen;
const filters = () => ({ folder: null, kind: '', side: '', query: '', page: 0 });

export function installThreats(x) {
  const { S, A, CHG, $, esc, N, list, doc, add, patch, remove, canCreate, canEdit, mapGo, xy,
    when, tz, openForm, fld, opt, toast, render, mname, cd, icon, CO, helpValue, gapText, intelRow, intelSummary, intelForm } = x;
  let filter = filters(), scope, board, sort = 'priority';
  const button = (action, label, attrs = '', style = '') =>
    `<button type="button" class="btn small ${style}" data-act="th-${action}" ${attrs}>${esc(label)}</button>`;
  const idOf = row => `data-id="${esc(row.id)}"`;
  const tag = (label, style = '') => `<span class="tag ${style}">${esc(label)}</span>`;
  const table = (labels, rows) => `<div class="tbl"><table class="stack" style="overflow-wrap:anywhere"><thead><tr>${labels.map(k => `<th scope="col">${k ? t(k) : ''}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const fieldText = (key, value) => key === 'equipment' ? esc(value) : N(value);
  const values = h => HERO_FIELDS.filter(k => h[k] != null).map(k => `${t('th.' + k)}: ${fieldText(k, h[k])}`).join(' · ');
  const changes = h => h.changes.map(({ field, from, to, since }) =>
    `<b>${t('th.' + field)}: ${fieldText(field, from)} → ${fieldText(field, to)}</b> <small>(${esc(when(since))} → ${esc(when(h.seen))})</small>`).join('<br>');
  const observe = (person = {}) => canCreate('heroes') ? button('hero', t('th.observe'),
    `data-player="${esc(person.player)}" data-uid="${esc(person.uid)}"`) : '';
  const historyButton = h => button('history', t('th.timeline'), h ? idOf(h) : '', 'quiet');
  const moveButton = i => canEdit('intel', i) ? button('move', t('th.move'), idOf(i)) : '';
  const folderName = i => i.folder || t('th.unfiled');
  const folderLabel = i => `${i.personal ? tag(t('intel.private'), 'dim') + ' ' : ''}${esc(folderName(i))}`;
  const folderList = rows => [...new Set(rows.map(i => i.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  function pager(page, count, action, attrs = '') {
    return `<div class="row" style="margin:10px 0">
      ${page ? button(action, t('th.previous'), `data-page="${page - 1}" ${attrs}`) : ''}
      <span class="muted small" role="status" id="th-${action}-count" tabindex="-1">${t('th.range', { from: count ? page * PAGE + 1 : 0, to: Math.min(count, (page + 1) * PAGE), n: N(count) })}</span>
      ${(page + 1) * PAGE < count ? button(action, t('th.next'), `data-page="${page + 1}" ${attrs}`) : ''}</div>`;
  }

  // De ruwe plaktekst is alleen een tussenstap in de dialoog. De speler controleert de losse velden.
  A['th-read'] = el => {
    const f = el.form, input = f.elements.paste, parsed = parseHero(input.value);
    input.value = '';
    if (!parsed) {
      $('#th-read-result', f).textContent = t('th.badPaste');
      input.focus();
      return;
    }
    if (parsed.player) f.elements.player.value = parsed.player;
    for (const k of HERO_FIELDS) f.elements[k].value = parsed[k] ?? '';
    $('#th-read-result', f).textContent = t('th.review');
    f.elements.player.focus();
  };
  A['th-hero'] = el => {
    const { player = '', uid } = el.dataset, pre = el.pre || {};
    const num = (k, max) => fld('th-' + k, t('th.' + k), `<input id="th-${k}" name="${k}" type="number" min="0" max="${max}" step="1" inputmode="numeric" value="${esc(pre[k])}">`);
    openForm({
      title: t('th.observe'),
      body: `<p class="note small" id="th-hint">${t('th.hint')}</p>
        ${fld('th-paste', t('th.paste'), `<textarea id="th-paste" name="paste" rows="3" maxlength="4000" autocomplete="off" aria-describedby="th-hint th-read-result" placeholder="${esc(t('th.example'))}"></textarea>`)}
        <div class="row" style="margin-bottom:12px">${button('read', t('th.read'))}<span class="small" role="status" id="th-read-result"></span></div>
        <div class="fgrid">${fld('th-player', t('common.player'), `<input id="th-player" name="player" list="dl-players" maxlength="40" required autocomplete="off" value="${esc(player)}">`)}
        ${fld('th-seen', t('th.seen'), `<input id="th-seen" name="seen" type="datetime-local" step="1" required value="${C.toLocalInput(serverNow(), tz())}">`)}
        ${num('xp', 1e9)}${num('level', 100)}</div>
        ${fld('th-equipment', t('th.equipment'), `<input id="th-equipment" name="equipment" maxlength="180" autocomplete="off" value="${esc(pre.equipment)}">`)}`,
      async onSubmit(fd, form) {
        if (form && !form.reportValidity()) return false;
        if (fd.paste.trim()) throw new Error(t('th.readFirst'));
        const name = fd.player.trim(), equipment = fd.equipment.trim();
        if (!name || !isThreatText(name) || !isThreatText(equipment)) throw new Error(t('th.plain'));
        const seen = C.fromLocalInput(fd.seen, tz());
        if (!Number.isFinite(seen) || seen > serverNow() || seen <= 0) throw new Error(t('th.badTime'));
        const data = { player: name, seen };
        const id = uid && samePlayer({ player }, data) ? Number(uid) : S.idx?.byName?.get(name.toLowerCase())?.uid;
        if (id) data.uid = id;
        if (equipment) data.equipment = equipment;
        for (const k of ['level', 'xp']) if (fd[k] !== '') data[k] = Number(fd[k]);
        if (!HERO_FIELDS.some(k => data[k] != null)) throw new Error(t('th.needField'));
        if (list('heroes').some(h => h.seen === seen && samePlayer(h, data))) throw new Error(t('th.duplicate'));
        await add('heroes', data, null, true);
        toast(t('th.saved'));
      }
    });
    const paste = $('#th-paste');
    paste.closest('dialog').addEventListener('close', () => { paste.value = ''; }, { once: true });
  };

  function timeline(id, page = 0) {
    const history = heroHistory(list('heroes'));
    const person = id && doc('heroes', id);
    const events = person ? history.forPlayer(person) : history.events;
    const selected = person ? events[0] : null;
    const players = history.players.sort((a, b) => a.player.localeCompare(b.player));
    const reports = list('intel').sort(recent);
    const rows = events.slice(page * PAGE, (page + 1) * PAGE).map(h => {
      const report = reports.find(i => i.seen <= h.seen && samePlayer(i, h));
      return `<div class="note small" style="overflow-wrap:anywhere">
        <div class="row"><b>${esc(h.player)}</b>${h.changes.length ? tag(t('th.changed'), 'alarm') : ''} ${esc(when(h.seen))} · ${esc(mname(h.by))}</div>
        ${values(h)}${h.changes.length ? `<p>${changes(h)}</p>` : ''}
        ${report ? `<p class="muted">${t('th.prior')}: ${t('intel.kind.' + report.kind)} ${esc(xy(report.x, report.y))} · ${esc(when(report.seen))} · ${folderLabel(report)}</p>` : ''}
        ${canEdit('heroes', h) ? button('delete-hero', t('action.delete'), idOf(h), 'quiet') : ''}</div>`;
    }).join('');
    openForm({
      title: t('th.timeline'), submit: '',
      body: `${fld('th-person', t('common.player'), `<select id="th-person" data-chg="th-person">${opt('', t('th.all'), selected?.id)}${players.map(h => opt(h.id, h.player + (h.uid ? ' · ' + h.uid : ''), selected?.id)).join('')}</select>`)}
        ${observe(selected || {})}<p class="muted small">${t('th.historyHint')}</p>
        ${rows ? pager(page, events.length, 'history-page') + rows : `<p>${t('th.noHistory')}</p>`}`
    });
  }
  A['th-history'] = el => timeline(el.dataset.id);
  CHG['th-person'] = el => timeline(el.value);
  A['th-history-page'] = el => timeline($('#th-person').value, Number(el.dataset.page));
  A['th-delete-hero'] = async el => {
    const h = doc('heroes', el.dataset.id), selected = $('#th-person').value;
    if (!h || !canEdit('heroes', h)) return;
    await remove('heroes', h);
    if (!doc('heroes', h.id)) timeline(selected && heroHistory(list('heroes')).forPlayer(h)[0]?.id);
  };

  // Mappen zijn gedeelde namen op rapporten. Geen aparte lege mappen of ongeldige verwijzingen.
  A['th-move'] = el => {
    const i = doc('intel', el.dataset.id);
    if (!i || !canEdit('intel', i)) return;
    const folders = folderList(list('intel').filter(r => i.personal || !r.personal));
    openForm({
      title: t('th.move'),
      body: `<p class="muted">${esc(i.vName || i.player || '')} ${esc(xy(i.x, i.y))} · ${esc(when(i.seen))} · ${folderLabel(i)}</p>
        ${fld('th-folder', t('th.folder'), `<select id="th-folder" name="folder">${opt('', t('th.unfiled'), i.folder)}${folders.map(name => opt(name, name, i.folder)).join('')}</select>`)}
        ${fld('th-new-folder', t('th.newFolder'), '<input id="th-new-folder" name="newFolder" maxlength="40" autocomplete="off">')}`,
      async onSubmit(fd) {
        const name = fd.newFolder.trim().replace(/ +/g, ' ') || fd.folder;
        if (!isThreatText(name)) throw new Error(t('th.plain'));
        const folder = folders.find(s => s.toLowerCase() === name.toLowerCase()) || name;
        if (folder === (i.folder || '')) return;
        await patch('intel', i, { folder: folder || null }, true);
        toast(t('th.moved', { folder: folder || t('th.unfiled') }));
      }
    });
  };
  function refresh(id) {
    render();
    $('#' + id)?.focus();
  }
  function search() {
    filter.query = $('#th-query').value.trim();
    filter.page = 0;
  }
  CHG['th-filter'] = el => {
    search();
    const key = el.dataset.key;
    if (key === 'folder') filter.folder = el.value ? el.value.slice(1) : null;
    if (key === 'kind' || key === 'side') filter[key] = el.value;
    refresh(el.id);
  };
  A['th-search'] = () => { search(); refresh('th-query'); };
  A['th-clear'] = () => { filter = filters(); refresh('th-query'); };
  A['th-page'] = el => { filter.page = Number(el.dataset.page); refresh('th-page-count'); };
  function archive(rows, head) {
    const current = S.scope + ':' + S.me + ':' + S.dual;
    if (scope !== current) { scope = current; filter = filters(); }
    const history = heroHistory(list('heroes'));
    const title = `${head}<div class="row" style="margin:10px 0">${historyButton()}${observe()}</div>`;
    if (!rows.length) return title + `<p class="muted">${t('intel.empty')}</p>`;
    const folders = folderList(rows), counts = new Map();
    for (const i of rows) counts.set(i.folder || '', (counts.get(i.folder || '') || 0) + 1);
    if (filter.folder && !counts.has(filter.folder)) filter.folder = null;
    const select = (key, label, options) => fld('th-filter-' + key, t(label),
      `<select id="th-filter-${key}" data-chg="th-filter" data-key="${key}">${opt('', t('th.all'))}${options}</select>`);
    const controls = `<form class="fgrid" data-form="th-reports">
      ${select('folder', 'th.folder', ['', ...folders].map(s => opt(':' + s, `${s || t('th.unfiled')} (${counts.get(s) || 0})`, filter.folder == null ? '' : ':' + filter.folder)).join(''))}
      ${select('kind', 'intel.kind', ['battle', 'scout', 'manual'].map(k => opt(k, t('intel.kind.' + k), filter.kind)).join(''))}
      ${select('side', 'intel.side', ['army', 'home'].map(k => opt(k, t('intel.side.' + k), filter.side)).join(''))}
      ${fld('th-query', t('th.search'), `<input id="th-query" type="search" maxlength="100" value="${esc(filter.query)}" placeholder="x|y" autocomplete="off">`)}
      <div class="row"><button type="submit" class="btn small" data-act="th-search">${t('action.search')}</button>${button('clear', t('th.clear'), '', 'quiet')}</div></form>`;
    const found = reportFilter(rows, filter, i => {
      const v = S.idx?.byXY?.get(i.x + '|' + i.y);
      return [v?.name, v?.player, mname(i.by), intelSummary(i), when(i.seen), t('intel.kind.' + i.kind), t('intel.side.' + i.side)].join(' ');
    }).sort(recent);
    filter.page = Math.min(filter.page, Math.max(0, Math.ceil(found.length / PAGE) - 1));
    const shown = found.slice(filter.page * PAGE, (filter.page + 1) * PAGE);
    const body = shown.map(i => {
      const events = history.forPlayer(i), atReport = events.find(h => h.seen <= i.seen);
      const actions = `<td class="small"><b>${esc(folderName(i))}</b> ${moveButton(i)}
        ${atReport ? `<br>${atReport.changes.length ? changes(atReport) : esc(when(atReport.seen)) + ' · ' + values(atReport)}` : ''}
        <div class="row">${events.length ? historyButton(events[0]) : i.player ? observe(i) : ''}</div></td>`;
      // Laat de bestaande rapportdetails, kaart- en bewerkknoppen intact.
      return intelRow(i).replace(/<\/tr>\s*$/, () => actions + '</tr>');
    }).join('');
    return title + controls + pager(filter.page, found.length, 'page') + (shown.length ?
      table(['map.village', 'intel.kind', 'intel.seenShort', 'intel.what', '', 'th.folderHero'], body) : `<p>${t('th.noResults')}</p>`);
  }

  // Maak één momentopname voor de tabel en de bijbehorende kaarten van deze render.
  function snapshot(open) {
    const now = serverNow();
    const history = heroHistory(list('heroes'), now), intel = list('intel').filter(i => i.seen <= now).sort(recent);
    const options = { now, responses: list('defense_resp'), externalHelp: id => CO.externalHelp(id), helpValue, idx: S.idx };
    const rows = analyzeIncoming(open, options);
    const byId = new Map(), byXY = new Map();
    for (const i of intel) {
      const key = i.x + '|' + i.y;
      if (!byXY.has(key)) byXY.set(key, []);
      byXY.get(key).push(i);
    }
    function attach(row) {
      const { d, origin } = row, events = history.forPlayer(origin);
      row.latest = events.find(h => h.seen <= d.arrival);
      row.changed = events.find(h => h.seen <= d.arrival && h.changes.length);
      const candidates = origin.x == null ? intel : byXY.get(origin.x + '|' + origin.y) || [];
      row.reports = candidates.filter(i => matchesOrigin(i, origin));
      byId.set(d.id, row);
      return row;
    }
    rows.forEach(attach);
    return { rows, forCall: d => byId.get(d.id) || attach(analyzeIncoming([d], options)[0]) };
  }
  const priority = row => tag(t('th.priority.' + row.priority), ({ urgent: 'alarm', high: 'alarm', covered: 'grow', past: 'dim' })[row.priority]);
  function coverageText({ help, d }) {
    const labels = { points: d.vs === 'inf' || d.vs === 'cav' ? 'def.vs.' + d.vs : 'th.points', units: 'common.defenders', crop: 'need.graan' };
    return tag(t('th.status.' + help.status), help.status === 'short' ? 'alarm' : help.status === 'sent' ? 'grow' : 'dim') +
      help.targets.map(g => `<br>${t(labels[g.key])} ${N(g.total)} / ${N(g.target)}${g.missing ? ` · <b>${t('th.short', { n: N(g.missing) })}</b>` : ''}`).join('');
  }
  function waves({ cluster, d, gap }) {
    return tn(d.waves || 1, 'count.wave', 'count.waves') + (cluster.count > 1 ?
      `<br><span class="muted">${t('th.cluster', { calls: cluster.count, waves: cluster.waves })}${gap == null ? '' : ` · +${C.fmtDuration(gap / 1000)}`}</span>` : '');
  }
  const prepare = open => { board = snapshot(open); return board.rows; };
  // Op een telefoon één regel per aanval. Aantikken opent het dorp met de knop om te helpen.
  const line = ({ d, priority: level, help }) => `<a class="queue-item${['urgent', 'high'].includes(level) ? ' alarm' : ''}" href="#verdediging/${esc(d.id)}">
    <span class="symbol">${icon('verdediging')}</span><span><b>${esc(d.vName || t('common.village'))} ${xy(d.x, d.y)}</b><small>${esc(mname(d.memberId))} · ${gapText(d, help)}</small></span>
    <span class="queue-time">${cd(d.arrival, t('common.past'))}<small>${t('th.priority.' + level)}</small></span></a>`;
  function summary(open, compact) {
    prepare(open);
    if (sort === 'arrival') board.rows.sort((a, b) => a.d.arrival - b.d.arrival);
    if (compact) return board.rows.length ? `<div class="panel queue" style="margin-bottom:18px">${board.rows.map(line).join('')}</div>` : '';
    const body = board.rows.map(row => {
      const { d, origin, reports, changed } = row;
      return `<tr><td>${priority(row)}</td>
        <td><a href="#verdediging/${esc(d.id)}"><b>${esc(d.vName || t('common.village'))}</b></a> ${mapGo(d.x, d.y)}<br>${esc(mname(d.memberId))}</td>
        <td>${esc(origin.player || t('common.unknown'))}${origin.x == null ? '' : `<br>${mapGo(origin.x, origin.y)}`}</td>
        <td>${esc(when(d.arrival))}<br>${cd(d.arrival, t('common.past'))}</td>
        <td class="small">${waves(row)}</td><td class="small">${coverageText(row)}</td>
        <td class="small">${changed ? `${tag(t('th.changed'), 'alarm')}<br>${esc(when(changed.seen))}<br>` : ''}${button('focus', t('th.details', { n: reports.length }), idOf(d))}</td></tr>`;
    }).join('');
    return `<div class="panel" style="margin-bottom:18px">
      <div class="section-title"><h2>${t('th.title')}</h2><div class="row">
        ${body ? `<select id="th-sort" data-chg="th-sort" aria-label="${t('th.sort')}">${opt('priority', t('th.priority'), sort)}${opt('arrival', t('form.arrival'), sort)}</select>` : ''}
        ${historyButton()}${observe()}</div></div>
      ${body ? `<p class="muted small">${t('th.legend')}</p>` + table(['th.priority', 'tools.targetXY', 'form.attacker', 'common.time', 'form.waves', 'th.onTime', 'intel.title'], body) : `<p class="muted small">${t('th.historyHint')}</p>`}
      </div>`;
  }
  CHG['th-sort'] = el => { sort = el.value; refresh('th-sort'); };
  A['th-focus'] = el => {
    const details = $('#th-call-' + el.dataset.id);
    if (!details) return;
    details.open = true;
    $('summary', details).focus();
    details.scrollIntoView({ block: 'center' });
  };
  A['th-report'] = el => {
    const d = doc('defense', el.dataset.id);
    if (d && canCreate('intel') && Number.isInteger(d.ax) && Number.isInteger(d.ay)) {
      intelForm({ x: d.ax, y: d.ay, kind: 'battle', side: 'army', unknown: true });
    }
  };
  function relatedReport(i, inDialog = false) {
    const res = ['wood', 'clay', 'iron', 'crop'].filter(k => i[k] != null).map(k => `${t('res.' + k)} ${N(i[k])}`);
    return `<div class="note small"><b>${t('intel.kind.' + i.kind)}</b> · ${t('intel.side.' + i.side)} · ${esc(when(i.seen))}<br>
      ${esc(i.player || '')} ${inDialog ? esc(xy(i.x, i.y)) : mapGo(i.x, i.y)} · ${folderLabel(i)} ${moveButton(i)}
      <br>${[esc(intelSummary(i)), ...res, esc(i.note)].filter(Boolean).join(' · ')}</div>`;
  }
  // Alleen het nieuwste rapport per soort in de kaart; oudere rapporten pas op verzoek opbouwen.
  A['th-older'] = el => {
    const { id, kind } = el.dataset, d = doc('defense', id);
    if (!d) return;
    const older = board.forCall(d).reports.filter(i => i.kind === kind).slice(1);
    const page = Number(el.dataset.page) || 0;
    openForm({
      title: t('intel.kind.' + kind) + ' · ' + t('th.older', { n: older.length }), submit: '',
      body: pager(page, older.length, 'older', `${idOf(d)} data-kind="${esc(kind)}"`) +
        older.slice(page * PAGE, (page + 1) * PAGE).map(i => relatedReport(i, true)).join('')
    });
    $('#th-older-count').focus();
  };
  function call(d) {
    const row = (board ||= snapshot([])).forCall(d);
    const { origin, reports, latest, changed, help, cluster } = row;
    const key = 'th-call-' + esc(d.id);
    const groups = ['battle', 'scout', 'manual'].map(kind => reports.filter(i => i.kind === kind)).filter(rs => rs.length);
    return `<details class="small" data-key="${key}" id="${key}" style="margin:12px 0;overflow-wrap:anywhere">
      <summary>${t('th.details', { n: reports.length })} · ${t('th.status.' + help.status)} ${changed ? tag(t('th.changed'), 'alarm') : ''}</summary>
      <p>${priority(row)} ${waves(row)}${cluster.count > 1 ? ` · ${esc(when(cluster.first))} – ${esc(when(cluster.last))}` : ''}</p>
      ${Number.isFinite(help.next) ? `<p>${t('th.nextSend')}: ${esc(when(help.next))} · ${cd(help.next, t('common.now'))}</p>` : ''}
      ${help.late || help.missed ? `<p>${t('th.skipped', { late: help.late, missed: help.missed })}</p>` : ''}
      <p>${origin.x != null ? `${mapGo(origin.x, origin.y)} · ${t('tgt.fields', { n: C.fmtDec(C.dist(origin, d)) })} · ${t('th.byVillage')}` : t('th.byPlayer')}</p>
      ${origin.conflict ? `<p class="note">${t('th.conflict')}</p>` : ''}
      ${latest ? `<p><b>${t('unit.hero')} · ${esc(latest.player)}</b> · ${esc(when(latest.seen))}<br>${values(latest)}</p>` : ''}
      ${changed ? `<p>${changes(changed)}</p>` : ''}
      <div class="row">${latest ? historyButton(latest) : ''}${observe(origin)}
        ${origin.x != null && !origin.conflict && canCreate('intel') ? button('report', t('th.report'), idOf(d)) : ''}</div>
      ${groups.map(rs => relatedReport(rs[0]) + (rs.length > 1 ? button('older', t('th.older', { n: rs.length - 1 }), `${idOf(d)} data-kind="${esc(rs[0].kind)}"`, 'quiet') : '')).join('')}
    </details>`;
  }
  return { summary, prepare, call, archive };
}
