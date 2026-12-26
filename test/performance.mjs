import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../public/calc.js';
import { memberStats, rankMembers, operationConflicts } from '../public/performance.js';
import { installPerformance } from '../public/performanceview.js';
import { registerPerformance } from '../public/locales-performance.js';
import { catalogs } from '../public/locales.js';
import { setLang, t } from '../public/i18n.js';

const now = Date.parse('2026-12-16T23:15Z'), hour = 3600000, day = 24 * hour;
const ada = { id: 'a', name: 'Ada', role: 'lid', approved: true, status: 'actief', tribe: 1,
  vills: [{ x: 0, y: -3 }, { x: 1, y: -3 }], lastSeen: now - 5000 };
const bob = { ...ada, id: 'b', name: 'Bob', role: 'leider', vills: [] };
const ctx = { viewer: bob, tz: 60, now };
const op = { id: 'o', name: 'Oost', tx: 2, ty: -3, landing: now + hour };
const wave = { opId: 'o', memberId: 'a', by: 'b', fx: 0, fy: -3, speed: 3, exact: 100, u1: 6, at: now };
const call = { id: 'd', vName: 'West', arrival: now + hour };
const help = { callId: 'd', by: 'a', fx: 0, fy: -3, sendAt: now + 1000, eta: call.arrival, units: 5, u1: 5, at: now };
const report = { memberId: 'a', x: 0, y: -3, available: true, at: now - day, ...C.troopFields(1, [10, 20]) };
const data = { members: [ada, bob], ops: [op], ops_part: [wave], defense: [call], defense_resp: [help], troops: [report] };
const ids = rows => rows.map(r => r.id);

test('registratiedag in servertijd; geen opvulling, toekomstige of afgeleide historie', () => {
  const at = Date.parse('2026-12-16T23:00Z');
  const rows = { ...data, defense_resp: [], ops_part: [
    { ...wave, at }, { ...wave, at: at - 1 }, { ...wave, at: now + 1 },
    { ...wave, at: at - 4 * day }, { ...wave, at: at - 7 * day, upd: now },
    { ...wave, at: undefined, upd: now }, { ...wave, opId: 'verwijderd' }, { ...wave, memberId: 'oud' }
  ] };
  const { team, rows: [a, b] } = memberStats(rows, ctx);
  assert.equal(team.participants, 1);
  assert.equal(a.waves, 3);
  assert.equal(a.operations, 1);
  assert.equal(a.last, at);
  assert.deepEqual(a.history.map(d => d.date), ['2026-12-17', '2026-12-16', '2026-12-13']);
  assert.deepEqual(team.history, a.history);
  assert.deepEqual(b.history, []); // delegeren is niet deelnemen
  assert.equal(memberStats(rows, { ...ctx, days: 1 }).team.count, 1);
  assert.equal(memberStats(rows, { ...ctx, tz: -120, days: 1 }).team.count, 2);
  assert.deepEqual(memberStats({ members: [ada], troops: [report] }, ctx).team.history, []);
});

test('tijdige golfinschrijving gebruikt geplande vertrektijd, niet upd of sent', () => {
  const timed = { ...op, landing: now + 98000 };
  const waves = [{ ...wave, offset: 2 }, { ...wave, offset: 1, sent: true, upd: now }, { ...wave, speed: 0, exact: 0 }];
  const { team } = memberStats({ ...data, ops: [timed], ops_part: waves }, ctx);
  assert.equal(team.waveTimed, 2);
  assert.equal(team.waveTimely, 1);
  assert.equal(team.waveSent, 1);
  assert.equal(team.operations, 1);
});

test('tijdige hulp telt alleen nog haalbare of bevestigde inzet; ETA gelijk is tijdig', () => {
  const replies = [help, { ...help, sendAt: now - 1 }, { ...help, sent: true, sendAt: now - 1 },
    { ...help, sent: true, eta: call.arrival + 1, crop: 11 }];
  const { team } = memberStats({ ...data, defense_resp: replies }, ctx);
  assert.equal(team.calls, 1);
  assert.equal(team.helps, 4);
  assert.equal(team.timely, 2);
  assert.equal(team.helpSent, 2);
  assert.equal(team.timelySent, 1);
  assert.equal(team.defenders, 20);
  assert.equal(team.crop, 11);
});

test('grondstoffen: ontvangen niet dubbel, donaties apart, ontbrekende ETA niet als te laat', () => {
  const p = { reqId: 'r', at: now, memberId: 'a', wood: 1, clay: 2, iron: 3, crop: 4 };
  const sent = { ...p, sent: true, sentAt: now, exact: 60 };
  const { team } = memberStats({ ...data, resreq: [{ id: 'r', deadline: now + 60000 }],
    respledge: [p, { ...p, received: true }, { ...sent, received: true }, { ...sent, exact: 61 }, { ...sent, sentAt: null }],
    donations: [{ by: 'b', amount: 99, at: now }] }, ctx);
  assert.equal(team.resources, 50);
  assert.equal(team.resSent, 40);
  assert.equal(team.received, 20);
  assert.equal(team.requests, 1);
  assert.equal(team.donated, 99);
  assert.equal(team.resTimed, 2);
  assert.equal(team.resTimely, 1);
  assert.equal(team.participants, 2);
});

test('alleen laatste opgave per dorp; sterkte alleen van inzetbare dorpen, punten alleen bij details', () => {
  const troops = [report, { ...report, at: now - 2 * day, u1: 900 },
    { ...report, x: 2, at: now - 2 * day - 1 }, { ...report, x: 3, available: false },
    { ...report, x: 4, detail: false, infantry: 2, attack: 1, at: now - 2 * day },
    { ...report, x: 5, memberId: 'b' }];
  const { rows: [a, b], team } = memberStats({ ...data, troops, members: [ada, { ...bob, status: 'vakantie' }] }, ctx);
  assert.equal(a.reports, 4);
  assert.equal(a.missing, 1);
  assert.equal(a.stale, 1);
  assert.equal(a.ready, 2);
  assert.equal(a.units, 33);
  assert.equal(a.detailed, 1);
  assert.equal(a.off, 1000);
  assert.equal(team.defInf, 1650);
  assert.equal(team.defCav, 1200);
  assert.equal(b.ready, 0);
  assert.equal(b.off, null);
});

test('rolgrens: geen verschil tussen verborgen of afwezige opgaven, ook niet bij sorteren en conflicten', () => {
  const empty = { ...data, troops: [] };
  for (const role of ['lid', 'diplomaat']) {
    const options = { ...ctx, viewer: { ...bob, role } };
    const stats = memberStats(data, options);
    assert.deepEqual(stats, memberStats(empty, options));
    assert.equal('reports' in stats.rows[0], false);
    assert.equal('off' in stats.team, false);
    assert.deepEqual(rankMembers(stats, { filter: 'update', sort: 'ready' }), rankMembers(stats));
    assert.deepEqual(operationConflicts(data, options), operationConflicts(empty, options));
  }
  assert.equal(memberStats(data, { ...ctx, viewer: ada }).rows[0].off, 1000);
  assert.equal(memberStats(data, { ...ctx, viewer: { ...bob, approved: false } }).rows.length, 0);
  for (const role of ['leider', 'aanvalsleider', 'verdedigingsleider']) {
    assert.equal(memberStats(data, { ...ctx, viewer: { ...bob, role } }).team.ready, 1);
  }
});

test('filteren, sorteren, onbekende waarden onderaan en invoer ongewijzigd', () => {
  const stats = memberStats(data, ctx);
  assert.deepEqual(ids(rankMembers(stats, { sort: 'count', asc: true })), ['b', 'a']);
  assert.deepEqual(ids(rankMembers(stats, { sort: 'name' })), ['b', 'a']);
  assert.deepEqual(ids(rankMembers(stats, { sort: 'off', asc: true })), ['a', 'b']);
  for (const filter of ['active', 'pending', 'ready']) assert.deepEqual(ids(rankMembers(stats, { filter })), ['a']);
  assert.deepEqual(ids(rankMembers(stats, { filter: 'empty' })), ['b']);
  assert.deepEqual(ids(rankMembers(stats, { filter: 'update' })), ['a', 'b']); // Ada mist haar tweede dorp
  assert.deepEqual(rankMembers(stats, { role: 'leider', filter: 'active' }), []);
  assert.deepEqual(ids(stats.rows), ['a', 'b']);
});

test('hulp blijft tot de aanval; alleen exacte, zichtbare en recente opgaven bewijzen een overschrijding', () => {
  const check = (r, p = help, viewer = bob) => operationConflicts({ ...data, troops: [r],
    defense_resp: [{ ...p, exact: 100, eta: now + 101000 }] }, { ...ctx, viewer }).get('o');
  const [w] = check(report);
  assert.equal(w.kind, 'shortage');
  assert.deepEqual(w.over, [{ slot: 0, need: 11, have: 10 }]);
  assert.equal(w.plans[0].end, call.arrival + 100000);
  assert.equal(check(report, help, ada)[0].kind, 'shortage');
  assert.equal(check({ ...report, u1: 0 })[0].over[0].have, 0);
  for (const patch of [{ at: now - 2 * day - 1 }, { detail: false }, { u1: null }, { x: 6 }, { memberId: 'b' }, { at: now + 1 }]) {
    assert.equal(check({ ...report, ...patch })[0].kind, 'overlap');
  }
  assert.equal(check(report, { ...help, u1: 0, troops: '100 Legionairs' })[0].kind, 'overlap');
  assert.equal(check(report, { ...help, u1: 0, units: 0, crop: 500 }), undefined);
  assert.equal(operationConflicts({ ...data, defense: [{ ...call, status: 'gesloten' }] }, ctx).size, 0);
  assert.equal(operationConflicts({ ...data, ops: [{ ...op, status: 'afgerond' }] }, ctx).size, 0);
});

test('exacte reistijd, offset en terugweg; twee operaties, aansluitende intervallen en held uit ander dorp', () => {
  const check = p => operationConflicts({ ...data, defense_resp: [], ops: [op, { ...op, id: 'q' }],
    ops_part: [{ ...wave, hero: 1 }, { ...wave, opId: 'q', ...p }] }, ctx);
  assert.equal(check({ offset: 200 }).size, 0); // terugkomst = volgend vertrek
  const both = check({ offset: 199 });
  assert.deepEqual([...both.keys()], ['o', 'q']);
  assert.equal(both.get('o')[0].kind, 'shortage');
  assert.equal(both.get('q')[0].plans[1].start, op.landing + 99000);
  assert.equal(check({ hero: 1, fx: 1 }).get('q')[0].kind, 'hero');
  assert.equal(check({ hero: 1, fx: 1, memberId: 'b' }).size, 0);
  const past = { ...op, landing: now - 100000 };
  assert.equal(operationConflicts({ ...data, ops: [past], ops_part: [{ ...wave, sent: true }, wave] }, ctx).size, 0);
});

test('drie gelijktijdige golven tellen samen, maar geen fictieve som van keten A-B-C', () => {
  const check = (delay, more) => operationConflicts({ ...data, defense_resp: [], ...more,
    ops_part: [0, 1, 2].map(n => ({ ...wave, offset: delay * n, u1: 4 })) }, ctx).get('o');
  assert.deepEqual(check(99)[0].over, [{ slot: 0, need: 12, have: 10 }]);
  // Twee golven van 4 passen in een opgave van 10: geen melding. Zonder die opgave blijft het een mogelijk conflict.
  assert.equal(check(100), undefined);
  assert.deepEqual(check(100, { troops: [] }).map(w => w.kind), ['overlap', 'overlap']);
});

test('zonder exacte tijd gelden kaartomloop en wereldsnelheid', () => {
  const movement = { ...wave, exact: 0, fx: -200, speed: 6 };
  const plan = { ops: [{ ...op, tx: 200 }], ops_part: [movement, { ...movement, offset: 600 }] };
  assert.equal(operationConflicts(plan, { ...ctx, worldSpeed: 3 }).size, 0);
  assert.equal(operationConflicts(plan, { ...ctx, worldSpeed: 1 }).get('o')[0].plans[0].start, op.landing - 600000);
});

test('alle talen, snelsortering, mobiel filter, doorklik, escaping en rolwissel binnen een render', async test => {
  test.mock.method(Date, 'now', () => now);
  const langs = ['nl', 'en', 'de', 'it', 'es'];
  const vars = s => s.match(/\{\w+\}/g)?.sort() || [];
  registerPerformance((key, ...texts) => {
    assert.equal(texts.length, langs.length);
    texts.forEach((text, i) => {
      assert.ok(text.trim());
      assert.deepEqual(vars(text), vars(texts[0]));
      assert.equal(catalogs[langs[i]][key], text);
    });
  });
  const A = {}, CHG = {}, S = { me: 'b' };
  const esc = value => String(value).replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  let role = 'leider';
  const view = installPerformance({ S, A, CHG, esc, N: String, render() {}, list: k => data[k] || [],
    me: () => bob, role: () => role, members: () => [{ ...ada, name: '<img>' }, bob],
    avatar: () => '', opt: (v, l) => `<option value="${v}">${l}</option>`,
    mname: () => '<img>', mapGo: () => '', tribeOfMember: () => 1, tz: () => 60, settings: () => ({}),
    when: ms => C.toLocalInput(ms, 60), openOps: () => [{ ...op, name: '<script>' }], openDefense: () => [call] });
  for (const lang of langs) {
    await setLang(lang, { persist: false });
    for (const key of ['overview', 'waves', 'help', 'resources', 'army', 'strength']) {
      A['perf-tab']({ dataset: { key } });
      const html = view.membersPanel();
      assert.ok(html.includes(t('perf.title')));
      assert.match(html, /data-act="member"/);
      assert.match(html, /&lt;img>/);
      assert.doesNotMatch(html + view.profile('a') + view.operation(op), /(?:perf|roles|unit|troops)\.\w+|<script>|<img>|undefined|NaN/);
    }
  }
  CHG['perf-days']({ value: '1' });
  CHG['perf-role']({ value: 'lid' });
  A['perf-sort']({ dataset: { key: 'name' } });
  assert.match(view.membersPanel(), /aria-sort="ascending"/);
  assert.doesNotMatch(view.membersPanel(), /data-id="b"/);
  assert.ok(view.operation(op).includes(t('perf.shortage')));
  role = 'diplomaat';
  assert.ok(view.operation(op).includes(t('perf.overlap')));
  assert.doesNotMatch(view.membersPanel(), /perf-tab-strength|perf-tab-army/);
  assert.ok(!view.profile('a').includes(t('perf.reports')));
  assert.equal(view.profile('oud'), '');
});
