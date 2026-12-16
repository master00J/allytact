import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FARM_LIMITS, farmCoords, farmStats, parseFarmText, validFarmRows } from '../public/farms.js';
import { findTargets } from '../public/insights.js';
import { RULES, editable, visible } from '../public/policy.js';
import { emptyState, put, member, syncState, writeState } from '../cloud/workspace.mjs';
import { installFarms } from '../public/farmview.js';
import { registerFarms } from '../public/locales-farms.js';
import { setLang, t } from '../public/i18n.js';

const now = Date.parse('2025-03-01T02:00:00Z'), hour = 3600000;
const win = [12, -3, 800, 1000, 50, now - 3 * hour, 'win'];
const loss = [2, 8, 0, 100, 200, now - 4 * hour, 'loss'];
const a = { id: 'north', name: 'Noord', rows: [win, loss, [7, -7]] };
const b = { id: 'west', name: 'West', rows: [win, [12, -3, 40, 100, 20, now - 2 * hour, 'draw']] };

test('Tekst, tabel en coördinaten: normalisatie naar compacte UTC-rijen en exacte deduplicatie', () => {
  const text = [
    'x|y\tbuit\tcapaciteit\tverliezen\ttijd\tresultaat',
    '(\u200e12 | −3) 800 1000 50 2025-03-01 00:00:00 winst',
    '12\t-3\t800\t1000\t50\t2025-02-28T23:00Z\tWIN',
    '2|8;0;100;200;2025-02-28 23:00;loss',
    '7,-7', '7|-7', '(-200 | +200)', '0|-0\t\t\t\t\t'
  ].join('\r\n');
  const p = parseFarmText(text, { offset: 60, now });
  assert.deepEqual(p.errors, []);
  assert.deepEqual(p.rows, [...a.rows, [-200, 200], [0, 0]]);
  assert.deepEqual([p.targets, p.reports, p.duplicates], [5, 2, 2]);
  const repeat = parseFarmText(text, { offset: 60, now, rows: p.rows });
  assert.deepEqual(repeat.rows, p.rows);
  assert.deepEqual([repeat.added.length, repeat.duplicates], [0, 7]);
  const append = parseFarmText('7|-7 0 100 0 2025-03-01 00:12 draw\n7|-7\n7|-7 0 100 0 2025-03-01 00:13 draw', { rows: p.rows, now });
  assert.deepEqual([append.targets, append.reports, append.rows.length], [0, 2, p.rows.length + 1]);
  assert.ok(validFarmRows(append.rows, now));
  assert.deepEqual(p.rows[2], [7, -7], 'preview wijzigt de bestaande lijst niet');
});

test('Import wijst onvolledige velden, onmogelijke datums en vreemde tekst per regel af', () => {
  const base = '1|-2 10 20 0 2025-02-28 12:30 win';
  const invalid = [
    ['201|2', 'coords'], ['-1200|1', 'coords'], ['1(2|3)', 'coords'], ['<a>1|2</a>', 'coords'],
    ['1|2 10', 'shape'], [base + ' extra', 'shape'], [base.replace('10', '1e1'), 'numbers'],
    ['1|2\t\t50\t0\t2025-02-28 12:00\twin', 'numbers'], [base.replace('10', '-1'), 'numbers'],
    [base.replace('10', '1.5'), 'numbers'], [base.replace('20 ', '0 '), 'capacity'],
    [base.replace('10', '30'), 'capacity'], [base.replace('02-28', '02-29'), 'time'],
    [base.replace('12:30', '24:00'), 'time'], [base.replace('12:30', '12:60'), 'time'],
    [base.replace('12:30', '12:30XYZ'), 'time'], [base.replace('2025', '2035'), 'time'],
    [base.replace('win', 'constructor'), 'result'], [base.replace('win', '<b>'), 'result']
  ];
  const p = parseFarmText([base, '', ...invalid.map(([line]) => line)].join('\n'), { now });
  assert.deepEqual(p.errors, invalid.map(([, issue], i) => ({ line: i + 3, issue })));
  assert.equal(p.rows.length, 1);
  assert.ok(!JSON.stringify(p).includes('<'));
  assert.equal(parseFarmText('x'.repeat(FARM_LIMITS.text + 1)).errors[0].issue, 'long');
  assert.equal(parseFarmText(Array.from({ length: FARM_LIMITS.rows + 1 }, (_, i) => `${i - 200}|0`).join('\n')).errors[0].issue, 'limit');
});

test('Gezamenlijk, per lijst en per doel: gewogen bezetting, netto, uitslagen en echte zwakke doelen', () => {
  const stats = farmStats([a, b], { now });
  const c = stats.total;
  assert.deepEqual([c.count, c.loot, c.cost, c.net, c.win, c.loss, c.draw], [3, 840, 270, 570, 1, 1, 1]);
  assert.equal(c.fill, 840 / 1200);
  assert.deepEqual(stats.byList.map(l => [l.name, l.count, l.net, l.targets]), [['Noord', 2, 550, 3], ['West', 2, 770, 1]]);
  assert.deepEqual(stats.weak.map(p => p.key), ['2|8']);
  assert.deepEqual(stats.targets.map(p => [p.key, p.net]), [['12|-3', 770], ['7|-7', 0], ['2|8', -200]]);
  const only = farmStats([a, b], { now, target: '12|-3' });
  assert.deepEqual([only.total.net, only.total.count, only.targets.length], [770, 2, 1]);
  const blank = farmStats([a], { now, target: '7|-7' });
  assert.deepEqual([blank.total.fill, blank.total.average, blank.hours.length, blank.weak.length], [null, null, 0, 0]);
  const low = farmStats([{ rows: [[1, 1, 1, 5, 0, now, 'win'], [2, 1, 5, 5, 0, now, 'loss'], [3, 1, 5, 20, 0, now, 'win']] }]);
  assert.deepEqual(low.weak.map(p => p.key), ['1|1', '2|1']);
  assert.deepEqual(low.distribution,[0,2,0,0,1]);
  assert.equal(farmStats([{rows:[[1,1,2,5,0,now,'win']]}],{minFill:50}).weak.length,1);
});

test('Datums, beste uur en kalenderperiode gebruiken servertijd, ook rond middernacht', () => {
  const stats = farmStats([a, b], { offset: 60, now });
  assert.deepEqual(stats.dates.map(d => [d.date, d.count, d.net]), [['2025-03-01', 2, 770], ['2025-02-28', 1, -200]]);
  assert.deepEqual(stats.hours.map(h => [h.hour, h.average]), [['00', 750], ['01', 20], ['23', -200]]);
  assert.equal(farmStats([a, b], { offset: 60, days: 1, now }).total.net, 770);
  assert.equal(farmStats([a, b], { offset: 0, days: 1, now }).total.net, 20);
  assert.equal(farmStats([a, b], { offset: -210, days: 1, now }).total.net, 570);
  const ranked = farmStats([{ rows: [[1, 1, 100, 100, 0, now, 'win'], [1, 2, 100, 100, 0, now, 'win'], [1, 3, 150, 200, 0, now - hour, 'win']] }]);
  assert.equal(ranked.hours[0].average, 150, 'gemiddelde, niet de som');
});

function workspace() {
  const db = emptyState();
  put(db, 'members', 'lead', { name: 'L', role: 'leider', approved: true });
  put(db, 'members', 'user', { name: 'U', role: 'lid', approved: true });
  return { db, owner: member(db, 'user'), lead: member(db, 'lead') };
}
const set = (id, data) => ({ op: 'set', col: 'farms', id, data });
const edit = (id, data, ifV) => ({ op: 'merge', col: 'farms', id, data, ifV });
const del = id => ({ op: 'delete', col: 'farms', id });
test('Privé: eigendom van server, geen leiding of dual, geen log, versiecontrole en cascade', () => {
  const { db, owner, lead } = workspace(), dual = { ...owner, dualId: 'alias' };
  assert.deepEqual(RULES.farms.manage, []);
  writeState(db, owner, [set(a.id, { ...a, by: lead.id }), set(b.id, b)]);
  const data = db.docs.farms[a.id].data;
  assert.equal(data.by, owner.id);
  assert.ok(editable('farms', owner.role, owner.id, data));
  assert.ok(!editable('farms', lead.role, lead.id, data));
  assert.ok(visible(owner, 'farms', a.id, data));
  for (const other of [lead, dual, { ...owner, approved: false }]) {
    assert.ok(!visible(other, 'farms', a.id, data));
    assert.ok(!syncState(db, other, new URLSearchParams()).changes.some(r => r.col === 'farms'));
    for (const op of [edit(a.id, { rows: [] }), del(a.id)]) {
      assert.throws(() => writeState(db, other, [op]), { status: 403 });
    }
  }
  assert.throws(() => writeState(db, dual, [set('xx', a)]), { status: 403 });
  const s = syncState(db, lead, new URLSearchParams());
  writeState(db, owner, [edit(a.id, { name: 'Alleen ik', by: lead.id }, 1)]);
  assert.equal(db.docs.farms[a.id].data.by, owner.id);
  assert.throws(() => writeState(db, owner, [edit(a.id, { rows: [] }, 1)]), { status: 409 });
  const changes = syncState(db, lead, new URLSearchParams({ since: s.rev, scope: s.scope }));
  assert.ok(!JSON.stringify(changes).includes('Alleen ik'));
  assert.equal(syncState(db, owner, new URLSearchParams()).changes.filter(r => r.col === 'farms').length, 2);
  assert.throws(() => writeState(db, owner, [set('more', { name: 'wEst', rows: [] })]), { status: 409 });
  writeState(db, lead, [set('mine', b)]);
  writeState(db, owner, [del(b.id)]);
  assert.equal(db.activity.length, 0);
  writeState(db, lead, [{ op: 'delete', col: 'members', id: owner.id }]);
  assert.ok(db.docs.farms[a.id].del && !db.docs.farms[a.id].data && db.docs.farms[b.id].del);
  assert.equal(db.docs.farms.mine.data.by, lead.id);
});

test('Server verwerpt ongeldige vormen, dubbelen, extra velden, HTML en te grote lijsten atomair', () => {
  const { db, owner } = workspace();
  const badRows = [null, '1|2', [[0]], [[0, '1']], [[-201, 1]], [[1.5, 1]], [[1, 1, 'extra']], [win, win], [win, [12, -3]], [[12, -3], win],
    [[0, 0, 0, 0, 0, now, 'loss']], [[0, 0, 5, 4, 0, now, 'win']], [[0, 0, 0, 2, -1, now, 'loss']],
    [[0, 0, 0, 2, 0, Date.now() + 86400000, 'draw']], [[0, 0, 0, 2, 0, now, '<img>']],
    [[0, 0, 0, 2, 0, now, 'constructor']], [[...win, { raw: 'text' }]], Array.from({ length: FARM_LIMITS.rows + 1 }, (_, i) => [0, i - 200])];
  for (const data of [...badRows.map(rows => ({ name: 'Nieuw', rows })), { name: 'Leeg' }, { ...a, text: 'plak' }, { ...a, name: 'https://example.org' }, { ...a, name: '<img>' }, { ...a, name: 'A'.repeat(41) }]) {
    assert.throws(() => writeState(db, owner, [set(a.id, a), set('bad', data)]), { status: 400 });
    assert.ok(!db.docs.farms);
  }
  const full = Array.from({ length: FARM_LIMITS.rows }, (_, i) => [-200, -200, 1e9, 1e9, 1e9, now - i, 'draw']);
  for (let i = 0; i < FARM_LIMITS.profile / FARM_LIMITS.rows; i++) writeState(db, owner, [set('li' + i, { name: 'Lijst ' + i, rows: full })]);
  assert.throws(() => writeState(db, owner, [set('full', a)]), { status: 413 });
  for (let i = Object.keys(db.docs.farms).length; i < FARM_LIMITS.lists; i++) writeState(db, owner, [set('li' + i, { name: 'Lijst ' + i, rows: [] })]);
  assert.throws(() => writeState(db, owner, [set('max', { name: 'Meer', rows: [] })]), { status: 413 });
});

test('Zoeker filtert vóór telling en limiet en behoudt diplomatie, onbekende groei en kaartranden', () => {
  const villages = Array.from({ length: 40 }, (_, i) => ({ x: i + 1, y: 0, uid: i + 1, tid: i < 30 ? 1 : 3, pop: 200 }));
  const rel = v => ({ 32: 'ally', 33: 'nap', 34: 'ours', 35: 'enemy' }[v.uid] || 'other');
  const growth = { 31: { d1: 0, still: 3 }, 32: { d1: 0, still: 9 }, 35: { d1: 0, still: 7 }, 36: { d1: 8 }, 37: { d1: -1 }, 38: { d1: null } };
  const coords = farmCoords([{ rows: [[31, 0], [35, 0], [36, 0]] }]);
  const search = options => findTargets(villages, { rel, growth, kind: 'open', ours: [{ x: 0, y: 0 }], maxDist: 45, farmCoords: coords, ...options });
  const ids = options => search(options).rows.map(r => r.v.uid);
  const inside = search({ farm: 'in', limit: 1 });
  assert.deepEqual([inside.total, inside.rows[0].v.uid], [3, 31]);
  assert.deepEqual(ids({ farm: 'out', tribe: 3 }), [37, 38, 39, 40]);
  assert.deepEqual(ids({ kind: 'inactive', minStill: 1 }), [31, 35]);
  assert.deepEqual(ids({ minStill: 7, farm: 'in' }), [35]);
  assert.deepEqual(ids({ change: 'grow' }), [36]);
  assert.deepEqual(ids({ change: 'shrink' }), [37]);
  assert.deepEqual(ids({ change: 'flat' }), [31, 35]);
  assert.deepEqual(ids({ change: 'unknown', tribe: 3 }), [38, 39, 40]);
  const origin = { x: 39, y: 0, name: 'Thuis' };
  assert.deepEqual(ids({ origin, maxDist: 1 }), [39, 38, 40]);
  assert.equal(search({ origin }).rows[0].home, origin);
  const edge = findTargets([{ x: -200, y: 0 }], { rel, kind: 'open', origin: { x: 200, y: 0 }, maxDist: 2 });
  assert.equal(edge.rows[0].d, 1);
});

test('Vijf talen: alle catalogusregels met dezelfde invulvelden; scherm, doorklik en doelwitfilter per profiel', async () => {
  const vars = s => s.match(/\{\w+\}/g)?.sort() || [];
  const keys = new Set();
  registerFarms((key, ...labels) => {
    assert.ok(!keys.has(key)); keys.add(key);
    assert.equal(labels.length, 5);
    for (const s of labels) { assert.ok(s.trim()); assert.deepEqual(vars(s), vars(labels[0]), key); }
  });
  const esc = v => String(v).replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const S = { me: 'user', targets: { kind: 'open' }, idx: { byXY: new Map([['12|-3', { name: '<test>', uid: 1 }]]) } };
  const V = {}, A = {}, CHG = {}, docs = [{ ...a, by: 'user', _v: 1 }, { ...b, by: 'lead', _v: 1 }];
  let form, saved;
  const control = { focus() {}, setAttribute() {}, removeAttribute() {}, hasAttribute: () => false, classList: { toggle() {} } };
  const { filters, options } = installFarms({
    exportsButton: () => '<button data-act="hq-csv">CSV</button>', store: { get: () => null, set() {} },
    S, V, A, CHG, $: () => control, esc, icon: () => '', N: String, list: () => docs, doc: (_, id) => docs.find(l => id === l.id),
    canCreate: () => true, canEdit: () => true, mapGo: (x, y) => `<a href="#kaart">${x}|${y}</a>`, xy: (x, y) => x + '|' + y,
    when: String, tz: () => 60, openForm: cfg => { form = cfg; }, fld: (_, label, input) => label + input, opt: (_, name) => esc(name),
    add: async (col, data) => { assert.equal(col, 'farms'); saved = data; return { results: [{ id: 'fresh' }] }; },
    confirmBox: async () => true, patch: async (_, l, data) => { saved = { ...l, ...data }; }, toast() {}, render() {},
    meInfo: () => ({ name: 'Me', vills: [{ x: 12, y: 4, name: '<test>' }] }), activityTag: () => ''
  });
  for (const lang of ['nl', 'de', 'it', 'es', 'en']) {
    await setLang(lang, { persist: false });
    for (const key of keys) assert.notEqual(t(key), key);
    for (const tab of ['targets', 'lists', 'hours', 'dates', 'weak', 'reports']) {
      A['farm-show']({ dataset: { tab } });
      const html = V.farmlijsten() + filters();
      assert.doesNotMatch(html, /<test>|West|\bfarm\.\w+|\{\w+\}/);
      assert.match(html, /&lt;test&gt;/);
      assert.match(html, /href="#kaart">2\|8/);
    }
  }
  const select = (k, value) => CHG['farm-search']({ dataset: { k }, value });
  select('farm', 'in'); select('origin', '12|4'); select('trend', '7'); select('tribe', '3');
  assert.deepEqual(options().farmCoords, farmCoords([a]));
  assert.deepEqual([options().origin.owner, options().tribe, options().minStill], ['Me', 3, 7]);
  A['farm-target']({ dataset: { x: '4', y: '7' } });
  assert.match(form.body, /4\|7<\/textarea>/);
  form.onInput({ dest: a.id, text: '4|7\n<test>' }, { closest: () => null });
  assert.match(control.innerHTML, /Line 2/);
  assert.doesNotMatch(control.innerHTML, /<test>/);
  await assert.rejects(form.onSubmit({ dest: a.id, text: '4|7\n<test>' }, {}));
  await assert.rejects(form.onSubmit({ dest: a.id, text: '12|-3' }, {}));
  assert.equal(saved, undefined);
  await form.onSubmit({ dest: a.id, text: '4|7' }, {});
  assert.deepEqual(saved.rows, [...a.rows, [4, 7]]);
  await A['farm-drop']({ dataset: { id: a.id, v: '1', target: '12|-3', index: '0' } });
  assert.deepEqual(saved.rows, [loss, [7, -7], [12, -3]]);
  await A['farm-drop']({ dataset: { id: a.id, v: '1', target: '12|-3' } });
  assert.deepEqual(saved.rows, [loss, [7, -7]]);
  A['farm-new']();
  await assert.rejects(form.onSubmit({ name: 'noord', text: '5|6' }, {}));
  await form.onSubmit({ name: ' Oost ', text: '5|6 10 30 5 2025-03-01 00:00 win' }, {});
  assert.deepEqual(saved, { name: 'Oost', rows: [[5, 6, 10, 30, 5, win[5], 'win']] });
  S.me = 'lead';
  assert.equal(options().farm, 'any');
  assert.doesNotMatch(V.farmlijsten(), /Noord/);
  S.dual = 'Second';
  assert.doesNotMatch(V.farmlijsten() + filters(), /West|data-act="farm-|href="#farmlijsten"/);
});
