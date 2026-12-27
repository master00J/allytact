// Handmatige, privé bijgehouden lijsten. De kaart levert alleen actuele dorpsnamen en activiteit.
import { serverNow } from './clock.js';
import { PLAYABLE, fmtDec, toLocalInput } from './calc.js';
import { t, tribeLabel } from './i18n.js';
import { FARM_LIMITS, farmCoords, farmKey, farmStats, parseFarmText, validFarmName } from './farms.js';

export function installFarms(x) {
  const { S, V, A, CHG, $, esc, N, icon, list, doc, add, patch, remove, canCreate, canEdit, mapGo, xy,
    when, tz, openForm, fld, opt, confirmBox, toast, render, meInfo, activityTag } = x;
  const tr = (key, vars) => t('farm.' + key, vars);
  const enabled = () => canCreate('farms') && !S.dual;
  const mine = () => enabled() ? list('farms').filter(l => l.by === S.me).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const page = 15;
  let ui;
  function state() {
    if (!ui || ui.owner !== S.me || ui.dual !== S.dual) {
      ui = { owner:S.me,dual:S.dual,id:'',target:'',days:'',minFill:25,tab:'targets',size:page,search:{},ignored:new Set() };
      try {
        const saved = JSON.parse(x.store.get('ignore.'+S.me) || '[]');
        if (Array.isArray(saved) && !S.dual) ui.ignored = new Set(saved.filter(k=>typeof k==='string' && /^(?:p:\d+|-?\d+\|-?\d+)$/.test(k)));
      } catch { /* Ongeldige lokale voorkeuren overslaan. */ }
    }
    return ui;
  }
  const label = (key, rows, value, change = 'farm-view') =>
    `<label style="max-width:100%">${esc(key)}<select id="${change}-${value.key}" data-chg="${change}" data-k="${value.key}" style="max-width:100%">${rows.map(([v, name]) => opt(v, name, value.selected)).join('')}</select></label>`;
  const button = (act, text, attrs = '', style = 'small') =>
    `<button type="button" class="btn ${style}" style="max-width:100%;white-space:normal" data-act="farm-${act}" ${attrs}>${esc(text)}</button>`;
  const link = (act, text, attrs) =>
    `<button type="button" class="link-button" style="overflow-wrap:anywhere" data-act="farm-${act}" ${attrs}>${esc(text)}</button>`;
  const pct = n => n == null ? '–' : fmtDec(n * 100) + '%';
  const signed = n => `<span class="num ${n < 0 ? 'down' : n > 0 ? 'up' : ''}" style="white-space:normal">${n > 0 ? '+' : ''}${N(n)}</span>`;
  const village = key => S.idx?.byXY.get(key);
  const targetName = key => [key, village(key)?.name].filter(Boolean).join(' · ');
  const outcome = c => tr('record', { w: N(c.win), l: N(c.loss), d: N(c.draw) });
  const hour = h => `${h}:00–${h}:59`;
  const listOpts = lists => lists.map(l => [l.id, l.name]);
  const refresh = id => { render(); if (id) $('#' + id)?.focus({ preventScroll: true }); };
  function ignoreButton(v) {
    return enabled() ? `<button type="button" class="btn small quiet" data-act="farm-hide" data-key="${v.x}|${v.y}" data-uid="${Number(v.uid)}">${tr('hide')}</button>` : '';
  }
  function saveIgnored() {
    x.store.set('ignore.'+S.me,JSON.stringify([...state().ignored]));
    refresh('farm-search-origin');
  }
  A['farm-hide'] = el => {
    const {key,uid} = el.dataset;
    const v = village(key);
    if (!enabled() || !v || Number(uid) !== v.uid) return;
    openForm({title:tr('hide'),submit:tr('hide'),body:fld('farm-ignore',tr('local'),
      `<select id="farm-ignore" name="which">${opt(key,targetName(key),key)}${v.tid !== 5 ? opt('p:'+uid,`${t('common.player')} · ${v.player}`) : ''}</select>`),
      onSubmit(fd) { state().ignored.add(fd.which); saveIgnored(); }});
  };
  A['farm-restore'] = () => {
    const set = state().ignored;
    const name = k => k.startsWith('p:') ? (S.idx?.byUid.get(Number(k.slice(2)))?.player || k) : targetName(k);
    openForm({title:tr('restore'),submit:tr('restore'),body:fld('farm-restore',tr('local'),
      `<select id="farm-restore" name="which">${[...set].map(k=>opt(k,name(k))).join('')}${opt('',t('th.all'))}</select>`),
      onSubmit(fd) { if (fd.which) set.delete(fd.which); else set.clear(); saveIgnored(); }});
  };

  // Extra opties voor findTargets, dus ook de telling en de dichtstbijzijnde 25 zijn gefilterd.
  const homes = () => {
    const m = meInfo();
    return m.vills.map(v => ({ ...v, owner: m.name }));
  };
  function filters() {
    const f = state().search, lists = mine(), kind = S.targets.kind, any = ['', t('tgt.pop.any')];
    const filter = (key, title, rows) => label(title, rows, { key, selected: f[key] || '' }, 'farm-search');
    const trend = kind === 'inactive' ? [] : [any, ...['grow', 'flat', 'shrink', 'unknown'].map(k => [k, tr(k)])];
    for (const n of [3, 7, 14, 21]) trend.push([n, tr('still', { n })]);
    return `<div class="row" style="align-items:end;gap:10px 16px;margin-bottom:10px">
      ${filter('origin', tr('origin'), [['', tr('nearest')], ...homes().map(v => [v.x + '|' + v.y, `${v.name || ''} ${xy(v.x, v.y)}`])])}
      ${kind === 'natar' ? '' : filter('tribe', t('form.tribe'), [any, ...PLAYABLE.map(n => [n, tribeLabel(n)])]) +
        filter('trend', tr('growth'), trend)}
      ${enabled() ? filter('farm', tr('list'), [any, ['in', tr('in')], ['out', tr('out')]]) +
        (lists.length > 1 && f.farm ? filter('id', tr('scope'), [['', tr('all')], ...listOpts(lists)]) : '') +
        `<a class="btn small" href="#farmlijsten">${t('nav.farms')}</a>` : ''}
      ${state().ignored.size ? button('restore',tr('restore')+' · '+state().ignored.size) : ''}
    </div>${kind !== 'natar' ? `<p class="muted small">${tr('growthHint')}</p>` : ''}`;
  }
  function options() {
    const f = state().search, kind = S.targets.kind;
    const one = f.id && mine().find(l => l.id === f.id);
    const trend = kind === 'natar' ? '' : f.trend;
    const change = kind !== 'inactive' && ['grow', 'flat', 'shrink', 'unknown'].includes(trend) ? trend : 'any';
    return {
      ignored: state().ignored,
      origin: f.origin ? homes().find(v => v.x + '|' + v.y === f.origin) : undefined,
      tribe: kind === 'natar' ? 0 : Number(f.tribe) || 0, change, minStill: Number(trend) || 0,
      farm: enabled() && f.farm || 'any', farmCoords: enabled() && f.farm ? farmCoords(one ? [one] : mine()) : undefined
    };
  }
  CHG['farm-search'] = el => {
    const f = state().search;
    f[el.dataset.k] = el.value;
    if (el.dataset.k === 'farm' && !el.value) f.id = '';
    refresh(el.id);
  };
  A['farm-find'] = () => {
    S.targets.kind = 'inactive';
    state().search = { farm: 'out' };
    window.addEventListener('hashchange', () => {
      $('.targets')?.scrollIntoView({ block: 'start' });
      $('#farm-search-origin')?.focus({ preventScroll: true });
    }, { once: true });
    location.hash = 'aanvallen/doelwitten';
  };

  // Een rapport verwijderen laat het doel op de lijst. Een doel verwijderen wist ook zijn rapporten.
  function editableList(el) {
    const l = doc('farms', el.dataset.id);
    return enabled() && l?.by === S.me && canEdit('farms', l) ? l : null;
  }
  A['farm-delete'] = el => {
    const l = editableList(el);
    if (l) return remove('farms', l, tr('deleteList', { name: l.name }));
  };
  A['farm-drop'] = async el => {
    const l = editableList(el);
    if (!l || l._v !== Number(el.dataset.v)) return toast(tr('stale'), 'err');
    const i = el.dataset.index == null ? null : Number(el.dataset.index);
    const key = el.dataset.target, entries = l.rows.filter(r => farmKey(r) === key);
    if (!entries.length || i != null && !entries.includes(l.rows[i])) return;
    const msg = tr(i == null ? 'deleteTarget' : 'deleteReport', { name: l.name, xy: key, time: i == null ? '' : when(l.rows[i][5]) });
    if (!await confirmBox(t('action.confirmDel'), msg, t('action.delete'))) return;
    const rows = l.rows.filter((r, j) => i == null ? farmKey(r) !== key : j !== i);
    if (i != null && entries.length === 1) rows.push(l.rows[i].slice(0, 2));
    await patch('farms', l, { rows }, true);
    toast(t('action.deleted'));
  };
  const nameField = name => fld('farm-name', tr('name'),
    `<input id="farm-name" name="name" maxlength="40" autocomplete="off" value="${esc(name)}" required aria-describedby="f-err">`);
  function checkedName(name, id, form) {
    const value = name.trim();
    const issue = !validFarmName(value) ? 'badName' : mine().some(l => l.id !== id && l.name.toLowerCase() === value.toLowerCase()) ? 'taken' : '';
    if (issue) {
      const input = $('#farm-name', form);
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      throw new Error(tr(issue));
    }
    return value;
  }
  A['farm-rename'] = el => {
    const l = editableList(el);
    if (l) openForm({ title: tr('rename'), body: nameField(l.name),
      async onSubmit(fd, f) { await patch('farms', l, { name: checkedName(fd.name, l.id, f) }, true); }
    });
  };
  function example() {
    const time = hours => toLocalInput(serverNow() - hours * 3600000, tz()).replace('T', ' ');
    return `18|-6 860 1000 0 ${time(3)} win\n18|-6 0 1000 250 ${time(8)} loss\n25|-3`;
  }
  const sample = () => `<p class="small">${tr('format')}</p><pre dir="ltr" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(example())}</pre>`;
  function importForm(id = '', seed = '') {
    if (!enabled()) return;
    const lists = mine(), offset = tz();
    const choose = lists.length ? fld('farm-dest', tr('list'),
      `<select name="dest" id="farm-dest">${opt('', tr('new'), id)}${lists.map(l => opt(l.id, l.name, id)).join('')}</select>`) : '';
    function plan(fd, submit = false) {
      const l = lists.find(l => l.id === fd.dest);
      const p = parseFarmText(fd.text, { offset, rows: l?.rows });
      const used = lists.reduce((n, other) => n + (other.id === l?.id ? 0 : other.rows.length), p.rows.length);
      if (used > FARM_LIMITS.profile || (!l && lists.length >= FARM_LIMITS.lists)) p.errors.push({ line: 0, issue: 'profile' });
      if (!p.errors.length && !p.added.length && (l && submit || fd.text.trim())) p.errors.push({ line: 0, issue: 'nothing' });
      return { l, p };
    }
    const message = e => {
      const reason = tr('error.' + e.issue, FARM_LIMITS);
      return e.line ? tr('line', { line: e.line, reason }) : reason;
    };
    openForm({
      title: seed ? tr('addTarget') : id ? tr('append') : tr('new'),
      body: `${choose}<div id="farm-new-name">${nameField('')}</div>
        <div class="note small" id="farm-hint">${sample()}<p>${tr('syntax')}</p><p>${tr('limits', FARM_LIMITS)}</p></div>
        ${fld('farm-text', tr('paste'), `<textarea id="farm-text" name="text" dir="ltr" rows="5" autocomplete="off" spellcheck="false" aria-describedby="farm-hint farm-preview f-err">${esc(seed)}</textarea>`)}
        <div class="calc small" id="farm-preview" role="status"></div>`,
      onInput(fd, f) {
        const { l, p } = plan(fd), input = $('#farm-text', f), output = $('#farm-preview', f);
        if (!input.hasAttribute('aria-invalid')) {
          f.closest('dialog')?.addEventListener('close', () => { if (f.contains(input)) f.replaceChildren(); }, { once: true });
        }
        $('#farm-new-name', f).hidden = !!l;
        $('#farm-name', f).disabled = !!l;
        $('#farm-name', f).removeAttribute('aria-invalid');
        $('#f-err', f).setAttribute('role', 'alert');
        input.setAttribute('aria-invalid', String(!!p.errors.length && !!fd.text));
        output.classList.toggle('late', !!p.errors.length);
        const preview = p.added.slice(0, 3).map(r => r.length === 2 ? farmKey(r) :
          `${farmKey(r)} · ${N(r[2])}/${N(r[3])} · ${tr('cost')} ${N(r[4])} · ${when(r[5])} · ${tr(r[6])}`);
        output.innerHTML = `<b>${esc(tr('preview', p))}</b>${p.errors.length ? `<p>${esc(tr('issues', { n: p.errors.length }))}</p>` : ''}` +
          [...p.errors.slice(0, 5).map(message), ...preview].map(s => `<div>${esc(s)}</div>`).join('');
      },
      async onSubmit(fd, f) {
        const { l, p } = plan(fd, true);
        if (p.errors.length) {
          $('#farm-text', f).setAttribute('aria-invalid', 'true');
          $('#farm-text', f).focus();
          throw new Error(message(p.errors[0]));
        }
        const result = l ? await patch('farms', l, { rows: p.rows }, true)
          : await add('farms', { name: checkedName(fd.name, '', f), rows: p.rows }, null, true);
        Object.assign(state(), { id: l?.id || result.results[0].id, target: '', days: '', tab: 'targets', size: page });
        $('#farm-text', f).value = '';
        if (S.view === 'farmlijsten') render();
        toast(tr('saved', p));
      }
    });
  }
  A['farm-new'] = () => importForm();
  A['farm-append'] = el => importForm(el.dataset.id || state().id || mine()[0]?.id);
  A['farm-target'] = el => {
    const key = el.dataset.x + '|' + el.dataset.y;
    const lists = mine(), dest = lists.find(l => l.id === state().search.id) || lists.find(l => !l.rows.some(r => farmKey(r) === key));
    importForm(dest?.id || '', key);
  };

  // Eén selectie geldt voor de kengetallen, uurvakken, probleemdoelen én onderliggende rapporten.
  CHG['farm-view'] = el => {
    const f = state();
    f[el.dataset.k] = el.value;
    if (el.dataset.k === 'id') { f.target = ''; f.tab = 'targets'; }
    if (el.dataset.k === 'target') f.tab = f.target ? 'reports' : 'targets';
    f.size = page;
    refresh(el.id);
  };
  A['farm-show'] = el => {
    const f = state();
    if (el.dataset.id) { f.id = el.dataset.id; f.target = ''; }
    if (el.dataset.target) f.target = el.dataset.target;
    f.tab = el.dataset.tab;
    f.size = page;
    refresh(el.id);
    if (!el.id) $('#farm-summary')?.focus();
  };
  A['farm-more'] = () => { state().size += page; refresh('farm-more'); };
  function summary(stats) {
    const c = stats.total, best = stats.hours[0], worst = stats.weak[0];
    const tile = (key, value, detail) => `<div class="stat"><span class="stat-l">${tr(key)}</span><b class="stat-v num" style="white-space:normal;overflow-wrap:anywhere">${value}</b><span class="stat-d small">${detail}</span></div>`;
    if (!c.count) return `<div class="empty" tabindex="-1" id="farm-summary"><b>${tr('noReports')}</b>${tr('noReportsP')}</div>`;
    return `<div id="farm-summary" tabindex="-1" class="stats4">
      ${tile('net', signed(c.net), `${tr('average')} · ${signed(Math.round(c.average))}`)}
      ${tile('loot', N(c.loot), `${tr('cost')} · ${N(c.cost)}`)}
      ${tile('fill', pct(c.fill), `${tr('capacity')} · ${N(c.capacity)}`)}
      ${tile('reports', N(c.count), outcome(c))}
    </div><div class="panel stack-sm">
      <p><b>${tr('best')} · ${hour(best.hour)}</b> ${signed(Math.round(best.average))} · ${tr('nReports', { n: best.count })}
        ${link('show', tr('hours'), 'data-tab="hours"')}</p>
      ${worst ? `<p><b>${tr('weak')} (${stats.weak.length})</b> · ${mapGo(worst.x, worst.y)} · ${signed(worst.net)} · ${pct(worst.fill)}
        ${link('show', tr('review'), 'data-tab="weak"')}</p>` : ''}
      <p class="muted small">${tr('method')}</p>
      <details data-key="farm-distribution"><summary>${tr('distribution')}</summary>
        ${stats.distribution.map((n,i)=>`<div class="bar"><span>${20*i}–${i===4 ? 100 : 20*(i+1)}%</span>
          <span class="tr"><i class="s" style="width:${100*n/c.count}%"></i></span><span class="num">${N(n)}</span></div>`).join('')}
      </details></div>`;
  }
  function analytics(lists, stats, f) {
    const tabs = ['targets', 'weak', 'lists', 'dates', 'hours', 'reports'];
    const one = f.id && lists[0], reports = f.tab === 'reports';
    const data = reports ? lists.flatMap(l => l.rows.map((row, index) => ({ l, row, index }))
      .filter(({ row }) => row.length === 7 && row[5] >= stats.from && (!f.target || farmKey(row) === f.target)))
      .sort((a, b) => b.row[5] - a.row[5]) : stats[f.tab === 'lists' ? 'byList' : f.tab];
    const first = r => {
      if (f.tab === 'hours') return hour(r.hour);
      if (f.tab === 'dates') return r.date;
      if (f.tab === 'lists') return `${link('show', r.name, `data-id="${esc(r.id)}" data-tab="targets"`)}<br>${tr('targets')} · ${r.targets}`;
      const v = village(r.key);
      return `${mapGo(r.x, r.y)} ${esc(v?.name || '')}<br>${v ? activityTag(S.world?.growth?.[v.uid]) : ''}`;
    };
    const drop = (l, key, index) => button('drop', t('action.delete'),
      `aria-label="${esc(`${t('action.delete')} · ${l.name} · ${key}${index == null ? '' : ' · ' + when(l.rows[index][5])}`)}" data-id="${esc(l.id)}" data-v="${l._v}" data-target="${esc(key)}" ${index == null ? '' : `data-index="${index}"`}`, 'small quiet');
    const rowHTML = r => {
      if (reports) {
        const { l, row, index } = r, [x, y, loot, capacity, cost, at, result] = row;
        return `<tr><td>${esc(when(at))}<br>${mapGo(x, y)} · ${esc(l.name)}</td><td>${tr(result)}</td>
          <td class="r num">${N(loot)} / ${N(capacity)}</td><td class="r num">${N(cost)}</td><td class="r">${signed(loot - cost)}</td>
          <td class="r">${drop(l, farmKey(row), index)}</td></tr>`;
      }
      return `<tr><td>${first(r)}</td><td>${r.count ? `${N(r.count)}<br><span class="muted small">${outcome(r)}</span>` : '–'}</td>
        <td class="r num">${r.count ? N(r.loot) : '–'}</td><td class="r num">${r.count ? N(r.cost) : '–'}</td>
        <td class="r">${r.count ? signed(r.net) : '–'}</td><td class="r">${r.count ? signed(Math.round(r.average)) : '–'}</td>
        <td class="r num">${pct(r.fill)}</td>
        ${r.key ? `<td>${r.last ? esc(when(r.last)) : '–'}<div class="row">${link('show', tr('detail'), `data-tab="reports" data-target="${esc(r.key)}"`)}${one ? drop(one, r.key) : ''}</div></td>` : ''}</tr>`;
    };
    const titles = reports ? ['time', 'result', 'load', 'cost', 'net', ''] :
      [f.tab, 'reports', 'loot', 'cost', 'net', 'average', 'fill', ...(['targets', 'weak'].includes(f.tab) ? ['last'] : [])];
    return `<div class="panel stack-sm">
      <div class="row">${tabs.map(k => button('show', tr(k), `id="farm-tab-${k}" data-tab="${k}" aria-pressed="${k === f.tab}"`, k === f.tab ? 'small primary' : 'small')).join('')}</div>
      <p class="muted small">${tr(f.tab + 'Hint',{n:f.minFill})}</p>
      ${data.length ? `<div class="tbl"><table class="stack" aria-label="${esc(tr(f.tab))}"><thead><tr>${titles.map((k, i) => `<th scope="col"${i >= 2 && k !== 'last' ? ' class="r"' : ''}>${k ? tr(k) : ''}</th>`).join('')}</tr></thead>
        <tbody>${data.slice(0, f.size).map(rowHTML).join('')}</tbody></table></div>` : `<p>${tr(f.tab === 'weak' ? 'noWeak' : 'noData')}</p>`}
      ${data.length > f.size ? button('more', tr('more', { n: data.length - f.size }), 'id="farm-more"') : ''}
    </div>`;
  }
  V.farmlijsten = () => {
    const lists = mine(), f = state(), one = lists.find(l => l.id === f.id);
    if (!one) f.id = '';
    const selected = one ? [one] : lists, coords = farmCoords(selected);
    if (!coords.has(f.target)) f.target = '';
    const stats = farmStats(selected, { offset: tz(), days: Number(f.days), target: f.target, minFill:Number(f.minFill) });
    const pick = (key, title, rows) => label(tr(title), rows, { key, selected: f[key] });
    const attrs = one ? `data-id="${esc(one.id)}"` : '';
    return `<section class="band"><div class="wrap stack-sm">
      <div class="head"><h1>${t('nav.farms')}</h1>${enabled() ? `${button('find', tr('find'), '', 'quiet')}
        <button type="button" class="btn ${lists.length ? '' : 'primary'}" data-act="farm-new">${icon('plus')}${tr('new')}</button>
        ${lists.length ? button('append', tr('append'), attrs, 'primary') + x.exportsButton() : ''}` : ''}<p>${tr('lead')}</p></div>
      <p class="small"><a href="#rekenhulp/oasis">${t('oasis.farmLink')}</a></p>
      ${!enabled() ? `<p class="note">${tr('private')}</p>` : !lists.length ?
        `<div class="panel stack-sm"><h2>${tr('start')}</h2>${sample()}<p class="muted small">${tr('syntax')}</p></div>` :
        `<div class="row" style="align-items:end">
          ${pick('id', 'list', [['', tr('all')], ...listOpts(lists)])}
          ${pick('target', 'target', [['', tr('allTargets', { n: coords.size })], ...[...coords].sort().map(k => [k, targetName(k)])])}
          ${pick('days', 'period', [['', tr('always')], [1, t('time.today')], ...[2,3,7,14,30].map(n => [n, tr('days', { n })])])}
          ${pick('minFill','threshold',[10,25,40,50,75,90].map(n=>[n,n+'%']))}
          ${one ? `<div class="row">${button('rename', tr('rename'), attrs)}${button('delete', tr('delete'), attrs, 'small quiet')}</div>` : ''}
        </div>${summary(stats)}${analytics(selected, stats, f)}`}
    </div></section>`;
  };
  return { filters, options, ignoreButton };
}
