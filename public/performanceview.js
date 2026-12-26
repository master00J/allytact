import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, numberLocale, roleLabel, unitLabel } from './i18n.js';
import { ROLES } from './policy.js';
import { memberStats, rankMembers, operationConflicts } from './performance.js';

const tabs = {
  overview: ['count', 'operations', 'calls', 'requests', 'last', 'lastSeen'],
  waves: ['operations', 'waves', 'waveTimely', 'waveSent'],
  help: ['helps', 'timely', 'helpSent', 'timelySent', 'defenders', 'crop'],
  resources: ['shipments', 'resources', 'resSent', 'received', 'resTimely', 'donated'],
  army: ['reports', 'missing', 'stale', 'ready', 'lastReport'],
  strength: ['units', 'detailed', 'off', 'defInf', 'defCav']
};
const keys = {
  name: 'common.player', overview: 'nav.overview', resources: 'nav.resources', lastSeen: 'form.inTool',
  defenders: 'common.defenders', crop: 'need.graan', army: 'nav.troops', ready: 'troops.ready',
  stale: 'troops.filterStale', off: 'stat.attack', defInf: 'troops.defInfShort', defCav: 'troops.defCavShort',
  waveSent: 'perf.sent', helpSent: 'perf.sent', resSent: 'perf.sent', all: 'troops.filterAll'
};
const label = key => t(keys[key] || 'perf.' + key);
const periods = [1, 3, 7, 14];
const period = days => days === 1 ? t('time.today') : t('perf.days', { n: days });
const pageSize = 8;

export function installPerformance(x) {
  const { S, A, CHG, $, esc, N, list, members, mname, me, role, settings, tz, when, partTimes,
    openOps, openDefense, tribeOfMember, mapGo, avatar, opt, render } = x;
  const ui = { tab: 'overview', days: 7, filter: 'all', role: '', sort: 'count', asc: false, expand: false };
  const context = () => ({ viewer: { id: S.me, approved: me().approved, role: role() },
    now: serverNow(), tz: tz(), days: ui.days, worldSpeed: settings().worldSpeed || 1, partTimes });
  const plans = () => ({ ops_part: list('ops_part'), defense_resp: list('defense_resp'), troops: list('troops') });
  const stats = () => memberStats({ ...plans(), members: members(), ops: list('ops'), defense: list('defense'),
    resreq: list('resreq'), respledge: list('respledge'), donations: list('donations') }, context());
  const ratio = (n, total) => total ? `${N(n)} / ${N(total)}` : '–';
  function value(row, k) {
    if (row[k] == null) return '–';
    if (['last', 'lastSeen', 'lastReport'].includes(k)) return esc(when(row[k]));
    if (k === 'waveTimely') return ratio(row[k], row.waveTimed);
    if (k === 'resTimely') return ratio(row[k], row.resTimed);
    if (k === 'detailed') return ratio(row[k], row.ready);
    return N(row[k]);
  }
  function history(row, key) {
    if (!row.history.length) return `<p class="muted small">${t('perf.noHistory')}</p>`;
    const peak = Math.max(...row.history.map(d => d.count));
    const date = new Intl.DateTimeFormat(numberLocale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
    return `<details data-key="perf-${key}"><summary class="btn small quiet">${t('perf.history')} ▾</summary>
      ${row.history.map(d => `<div class="goal">
        <div class="gt"><b><time datetime="${d.date}">${esc(date.format(Date.parse(d.date)))}</time> · ${N(d.count)}</b>
        <small>${['waves', 'helps', 'shipments', 'gifts'].filter(k => d[k]).map(k => `${label(k)}: ${N(d[k])}`).join(' · ')}</small></div>
        <div class="meter" aria-hidden="true" style="height:6px"><i style="width:${100 * d.count / peak}%"></i></div>
      </div>`).join('')}</details>`;
  }
  function breakdown(row, key) {
    const line = (heading, fields) => {
      const total = fields.includes(heading) ? ': ' + value(row, heading) : '';
      const details = fields.filter(k => k !== heading).map(k => `${label(k)}: ${value(row, k)}`);
      return `<li><strong>${label(heading)}${total}</strong> · ${details.join(' · ')}</li>`;
    };
    return `<ul class="facts">
      ${row.waves ? line('waves', tabs.waves) : ''}
      ${row.helps ? line('help', tabs.help) : ''}
      ${row.shipments ? line('resources', ['shipments', 'resources', 'resSent', 'received', 'resTimely']) : ''}
      ${row.gifts ? line('gifts', ['gifts', 'donated']) : ''}
      ${row.reports != null ? line('army', tabs.army) : ''}
      ${row.ready ? line('strength', tabs.strength) : ''}
      </ul>${history(row, key)}`;
  }
  function profile(id) {
    const row = stats().rows.find(r => r.id === id);
    if (!row) return '';
    return `<div style="margin:14px 0"><h3>${t('perf.count')} · ${period(ui.days)} · ${N(row.count)}</h3>
      ${breakdown(row, 'profile')}<p class="small muted">${t('perf.retention')}</p></div>`;
  }

  function select(key, title, choices) {
    return `<label class="tfield">${title}<select id="perf-${key}" data-chg="perf-${key}">
      ${choices.map(([id, text]) => opt(id, text, ui[key])).join('')}</select></label>`;
  }
  function table(rows, columns) {
    if (!rows.length) return `<p class="empty">${t('perf.noMatches')}</p>`;
    const header = columns.map(k => {
      const chosen = ui.sort === k;
      return `<th scope="col" class="${k === 'name' ? '' : 'r'}"${chosen ? ` aria-sort="${ui.asc ? 'ascending' : 'descending'}"` : ''}>
        <button type="button" class="btn small quiet" style="padding-inline:3px;white-space:normal" data-act="perf-sort" id="perf-col-${k}" data-key="${k}">${label(k)}${chosen ? `<span aria-hidden="true">${ui.asc ? '↑' : '↓'}</span>` : ''}</button></th>`;
    }).join('');
    const body = rows.slice(0, ui.expand ? rows.length : pageSize).map(row =>
      `<tr${row.id === S.me ? ' class="mine"' : ''}>
        <td><button type="button" class="btn small quiet" style="white-space:normal;overflow-wrap:anywhere;max-width:100%" data-act="member" aria-haspopup="dialog" data-id="${esc(row.id)}">
          <span aria-hidden="true">${avatar(row.name)}</span><span>${esc(row.name)}</span></button></td>
        ${columns.slice(1).map(k => `<td class="r" style="font-variant-numeric:tabular-nums">${value(row, k)}</td>`).join('')}
      </tr>`).join('');
    return `<div class="tbl"><table class="stack" aria-label="${esc(label(ui.tab))}"><thead><tr>${header}</tr></thead><tbody id="perf-rows">${body}</tbody></table></div>
      ${rows.length > pageSize ? `<button type="button" class="btn small quiet" id="perf-more" data-act="perf-more" aria-expanded="${ui.expand}" aria-controls="perf-rows">${ui.expand ? t('perf.less') : t('mem.all', { n: rows.length })}</button>` : ''}`;
  }
  function teamScore({ team, command, rows }) {
    const score = (text, n) => `<div><small>${text}</small><b>${n}</b></div>`;
    if (ui.tab !== 'overview') return tabs[ui.tab].filter(k => k !== 'lastReport')
      .map(k => score(label(k), value(team, k))).join('');
    return score(t('perf.participants'), ratio(team.participants, rows.length))
      + score(label('waves'), N(team.waves)) + score(label('helps'), N(team.helps))
      + score(label('resSent') + ' · ' + t('nav.resources'), N(team.resSent))
      + (command ? score(t('perf.readyReports'), ratio(team.ready, team.reports)) : '');
  }
  function membersPanel() {
    const data = stats(), { team, command, rows } = data;
    const mine = rows.find(r => r.id === S.me);
    const available = Object.keys(tabs).filter(k => command || !['army', 'strength'].includes(k));
    const filters = ['all', 'active', 'empty', 'pending', ...(command ? ['ready', 'update'] : [])];
    if (!available.includes(ui.tab)) ui.tab = 'overview';
    if (!filters.includes(ui.filter)) ui.filter = 'all';
    const columns = ['name', ...tabs[ui.tab]];
    if (!columns.includes(ui.sort)) ui.sort = columns[1];
    const ranked = rankMembers(data, { ...ui, locale: numberLocale() });
    const options = items => items.map(k => [k, label(k)]);
    return `<section aria-labelledby="perf-title" style="margin:22px 0">
      <div class="section-title"><h2 id="perf-title">${t('perf.title')}</h2>
        ${select('days', t('world.period'), periods.map(d => [d, period(d)]))}</div>
      <p class="muted small">${t('perf.retention')}</p>
      <div class="scoreline report-summary" role="group" aria-label="${t('perf.team')}" style="overflow-wrap:anywhere">${teamScore(data)}</div>
      <div class="panel stack-sm">
        ${history(team, 'team')}
        ${mine ? `<details data-key="perf-mine"><summary class="btn small quiet">${t('perf.mine')} · ${N(mine.count)} ▾</summary>${breakdown(mine, 'own')}</details>` : ''}
        <div class="switcher" role="group" aria-label="${t('perf.title')}">
          ${available.map(k => `<button type="button" id="perf-tab-${k}" class="btn small" data-act="perf-tab" data-key="${k}" aria-pressed="${ui.tab === k}">${label(k)}</button>`).join('')}
        </div>
        <div class="tgrid">
          ${select('filter', t('perf.filter'), options(filters))}
          ${select('role', t('form.role'), [['', label('all')], ...Object.keys(ROLES).map(r => [r, roleLabel(r)])])}
          ${select('sort', t('perf.sort'), options(columns))}
          <button type="button" class="btn small" id="perf-order" style="align-self:end" data-act="perf-order">${ui.asc ? '↑ ' + t('perf.asc') : '↓ ' + t('perf.desc')}</button>
        </div>
        <p class="small muted" role="status">${t('perf.results', { n: ranked.length, total: rows.length })} · ${t('perf.hint.' + ui.tab)}</p>
        ${table(ranked, columns)}
      </div>
    </section>`;
  }
  function refresh(el) {
    render();
    if (el.id) $('#' + el.id)?.focus({ preventScroll: true });
  }
  for (const k of ['days', 'filter', 'role', 'sort']) CHG['perf-' + k] = el => {
    ui[k] = k === 'days' ? Number(el.value) : el.value;
    if (k === 'sort') ui.asc = ui.sort === 'name';
    refresh(el);
  };
  A['perf-tab'] = el => {
    ui.tab = el.dataset.key;
    ui.sort = tabs[ui.tab][0]; ui.asc = false;
    refresh(el);
  };
  A['perf-sort'] = el => {
    const k = el.dataset.key;
    ui.asc = k === ui.sort ? !ui.asc : k === 'name';
    ui.sort = k;
    refresh(el);
  };
  A['perf-order'] = el => { ui.asc = !ui.asc; refresh(el); };
  A['perf-more'] = el => { ui.expand = !ui.expand; refresh(el); };

  function planLine(p) {
    const title = p.opId ? p.name : `${label('help')} · ${p.name || t('common.village')}`;
    const travel = C.fmtDuration((p.landing - p.start) / 1000);
    return `<li><strong>${esc(mname(p.member))}</strong> ${mapGo(p.x, p.y)} · ${esc(title)}
      ${p.offset ? ` (+${N(p.offset)} s)` : ''}<br>
      ${t('common.depart')} ${esc(when(p.start))} → ${esc(when(p.landing))} · ${p.exact ? t('perf.exact') : t('common.travel')} ${travel}</li>`;
  }
  function warning({ kind, plans, over }) {
    const tribe = over.length ? tribeOfMember(plans[0].member) : 0;
    const need = over.map(({ slot, need, have }) => t('perf.short', {
      unit: esc(C.PLAYABLE.includes(tribe) ? unitLabel(tribe, slot) : t('unit.generic', { n: slot + 1 })),
      need: N(need), have: N(have), n: N(need - have)
    })).join(' · ');
    return `<div class="calc${kind === 'overlap' ? '' : ' late'}" style="overflow-wrap:anywhere">
      <b>${t('perf.' + kind)}</b>${need ? `<p>${need}</p>` : ''}
      <ul class="wevents small">${plans.map(planLine).join('')}</ul>
      <p class="small" style="margin-top:8px">${t('perf.fix.' + kind)}
        ${plans.length > 1 ? t('perf.return', { when: esc(when(Math.max(...plans.map(p => p.end)))) }) : ''}
        ${plans.some(p => !p.opId) ? `<a href="#verdediging">${t('nav.defense')}</a>` : ''}
        ${over.length || plans.some(p => p.member === S.me) ? `<a href="#troepen">${t('nav.troops')}</a>` : ''}</p></div>`;
  }
  // opHTML wordt voor elke kaart in dezelfde render aangeroepen. Deel alleen
  // binnen die render en nooit tussen verschillende leden of rollen.
  let batch;
  function operation(o) {
    if (o.status === 'afgerond' || !me().approved) return '';
    const scope = `${S.me}:${role()}:${S.rev}`;
    if (!batch || batch.scope !== scope || batch.docs !== S.docs) {
      batch = { scope, docs: S.docs, conflicts: operationConflicts({ ...plans(), ops: openOps(), defense: openDefense() }, context()) };
      queueMicrotask(() => { batch = null; });
    }
    return (batch.conflicts.get(o.id) || []).map(warning).join('');
  }
  return { membersPanel, operation, profile };
}
