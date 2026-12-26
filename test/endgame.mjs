// Vijandprofielen, nachtwacht, eindspel, evaluaties, seizoensarchief en noodoproepen: de regels en het rekenwerk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOps, housekeep } from '../domain.mjs';
import { visible } from '../public/policy.js';
import { syncState } from '../cloud/workspace.mjs';
import { foeProfile, foeList, attackPattern, freshness, reportRole } from '../public/foe.js';
import { watchRows, onDuty, shiftSeries } from '../public/nightwatch.js';
import { opFacts, seasonStats, foeId } from '../public/season.js';
import { dayGrid, gapsOf, rotation, routeLoads, simulate, standing } from '../public/endgame.js';
import { archiveOf } from '../public/archive.js';
import { growth, recordHistory, worldHistory } from '../world.mjs';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, now = Date.now();
const no = (status, fn, why) => assert.throws(fn, e => e.status === status && (!why || why.test(e.message)), String(why));
const roles = { lea: 'leider', ida: 'verdedigingsleider', max: 'aanvalsleider', luna: 'lid', tor: 'lid' };
function base() {
  const db = { rev: 1, docs: { settings: { alliance: { v: 1, rev: 1, data: { name: 'Legio', worldSpeed: 1, tzOffset: 0, checklist: {} } } }, members: {} }, activity: [], auth: {}, secret: {} };
  for (const [id, role] of Object.entries(roles)) db.docs.members[id] = { v: 1, rev: 1, data: { name: id.toUpperCase(), role, approved: true, status: 'actief', tribe: 1, joined: now - 30 * DAY, by: id, at: now } };
  const me = id => ({ id, ...db.docs.members[id].data });
  const write = (who, ...ops) => applyOps(db, me(who), ops), list = col => Object.entries(db.docs[col] || {}).filter(([, r]) => !r.del).map(([id, r]) => ({ ...r.data, id }));
  const add = (who, col, data) => write(who, { op: 'set', col, data }).results?.[0]?.id ?? list(col).at(-1)?.id;
  const put = (col, id, data) => { (db.docs[col] ||= {})[id] = { v: 1, rev: ++db.rev, data: { by: 'lea', at: now, ...data } }; };
  return { db, me, write, list, add, put, set: (who, col, id, data) => write(who, { op: 'merge', col, id, data }), del: (who, col, id) => write(who, { op: 'delete', col, id }) };
}

// ---- vijandprofiel ----
const u = (...n) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['u' + (i + 1), n[i] || 0]));
const known = { uid: 900, player: 'Raven', tag: 'RAV', tid: 2, villages: [{ x: 18, y: -6, name: 'Toren', pop: 900 }, { x: 20, y: -6, name: 'Muur', pop: 600 }, { x: 22, y: -9, name: 'Stil', pop: 300 }, { x: 24, y: -9, name: 'Leeg', pop: 200 }] };
const intel = [
  { id: 'a', x: 18, y: -6, player: 'Raven', uid: 900, tribe: 2, side: 'army', seen: now - 5 * HOUR, ...u(2400, 0, 800, 0, 0, 120, 60) },
  { id: 'b', x: 18, y: -6, player: 'Raven', uid: 900, tribe: 2, side: 'home', seen: now - 40 * HOUR, wall: 12, extra: 300, ...u(100, 900) },
  { id: 'c', x: 20, y: -6, tribe: 2, side: 'home', seen: now - 9 * DAY, wall: 18, ...u(0, 4000, 0, 0, 300) },
  { id: 'd', x: 24, y: -9, player: 'Raven', uid: 900, tribe: 2, side: 'home', personal: true, by: 'x', seen: now - HOUR, ...u(9, 9) }
];
const calls = [1, 2, 3, 4].map(i => ({ id: 'd' + i, attacker: i < 4 ? ' raven' : 'Ander', ...(i < 3 ? { ax: 22, ay: -9 } : {}), x: 1, y: i === 3 ? 2 : 1, arrival: Date.parse('2026-01-0' + i + 'T03:10:00Z'), waves: i, memberId: 'luna' }));
test('een profiel scheidt wat een rapport bevestigt van wat uit aanvallen is afgeleid', () => {
  const p = foeProfile({ player: 'raven' }, { intel, calls, known, now });
  const of = name => p.villages.find(v => v.name === name);
  assert.deepEqual(['Toren', 'Muur', 'Stil', 'Leeg'].map(n => [of(n).role, of(n).sure]), [['off', true], ['def', true], ['off', false], ['', false]]);
  assert.deepEqual([of('Toren').wall.n, of('Toren').extra.n, of('Toren').army.id, of('Toren').home.id, of('Stil').from], [12, 300, 'a', 'b', 2]);
  assert.equal(p.reports.length, 3, 'een persoonlijk rapport telt nooit mee, een rapport zonder speler wel als het dorp van hem is');
  assert.deepEqual([p.player, p.tag, p.tribe, p.pop], ['Raven', 'RAV', 2, 2000]);
});
test('de score zakt met ouderdom en met wat er ontbreekt', () => {
  assert.deepEqual([HOUR, 13 * HOUR, 2 * DAY, 6 * DAY, 13 * DAY, 40 * DAY].map(ms => freshness(now - ms, now)), [100, 90, 70, 45, 25, 10]);
  assert.equal(freshness(null, now), 0);
  const p = foeProfile(known, { intel, calls, known, now });
  // Toren (900): troepen 100, muur en versterkingen 70. Muur (600): troepen en muur 25. De rest is onbekend.
  assert.deepEqual(p.parts, { troops: Math.round((900 * 100 + 600 * 25) / 2000), wall: Math.round((900 * 70 + 600 * 25) / 2000), extra: Math.round(900 * 70 / 2000), hero: 0 });
  assert.equal(p.score, Math.round((53 * 60 + 39 * 15 + 32 * 15) / 100));
  assert.equal(p.level, 'mid');
  const later = foeProfile(known, { intel, calls, known, now: now + 30 * DAY }), none = foeProfile({ player: 'Niemand' }, { intel, calls, now });
  assert.ok(later.score < p.score && later.level === 'low');
  assert.deepEqual([none.score, none.villages, none.reports.length, none.pattern.enough, none.last], [0, [], 0, false, null]);
});
test('een aanvalspatroon telt pas vanaf drie aanvallen, in servertijd en over middernacht', () => {
  const p = foeProfile(known, { intel, calls, known, now, offset: 60 }).pattern;
  assert.deepEqual([p.total, p.waves, p.enough, p.hours[4], p.targets, p.sources], [3, 6, true, 3, [{ x: 1, y: 1, n: 2 }, { x: 1, y: 2, n: 1 }], [{ x: 22, y: -9, n: 2 }]]);
  const night = attackPattern([23, 0, 1].map(h => ({ t: Date.parse('2026-01-05T' + String(h).padStart(2, '0') + ':00:00Z'), x: 1, y: 1 })));
  assert.deepEqual([night.peak.from, night.peak.to, night.peak.share], [22, 2, 100]);
  assert.equal(attackPattern([]).peak, null);
  // Opgeruimde oproepen tellen door via de bewaarde geschiedenis.
  const kept = foeProfile(known, { calls, known, now, foes: [{ player: 'RAVEN', hits: [{ t: now - 20 * DAY, x: 5, y: 5, w: 2 }] }] });
  assert.equal(kept.pattern.total, 4);
});
test('een dorp dat niet meer van de speler is, telt niet mee in de score maar blijft zichtbaar', () => {
  const lost = { ...known, villages: known.villages.slice(1) }, p = foeProfile(known, { intel, known: lost, now });
  const v = p.villages.find(r => r.x === 18);
  assert.equal(v.gone, true);
  assert.equal(p.parts.extra, 0);
  assert.equal(reportRole({ tribe: 2, side: 'home', ...u(1000, 200, 3000) }), 'off');
  assert.equal(reportRole({ tribe: 0, side: 'home', ...u(10) }), '');
});
test('de lijst voegt schrijfwijzen samen en laat eigen leden en persoonlijke rapporten weg', () => {
  const find = w => (w.uid === 900 || String(w.player).trim().toLowerCase() === 'raven') ? known : null;
  const rows = foeList({ intel: [...intel, { x: 1, y: 1, player: 'Eigen', uid: 5 }], calls, heroes: [{ player: 'RAVEN', seen: now }], foes: [{ player: 'Oud', hits: [] }] }, find, w => w.uid === 5);
  assert.deepEqual(rows.map(r => r.player), ['Raven', 'Ander', 'Oud']);
  assert.equal(rows[0].id, 'u900');
  assert.equal(foeId({ player: ' Oud ' }), foeId({ player: 'oud' }));
});
test('de dagkaart onthoudt een week groei en wie van alliantie wisselde', () => {
  const day = i => new Date(now - i * DAY).toISOString().slice(0, 10), dayAt = (ms = now) => new Date(ms).toISOString().slice(0, 10), row = (uid, pop) => [1, 1, 1, uid, 'D', uid, 'P' + uid, 7, 'A', pop];
  const hist = { days: { [day(7)]: { 1: 100 }, [day(1)]: { 1: 150 } } };
  assert.deepEqual([growth(hist, [row(1, 160)], dayAt).growth[1].d1, growth(hist, [row(1, 160)], dayAt).growth[1].d7], [10, 60]);
  const h = {}, change = { type: 'alliance', uid: 1, tag: 'B', otherTag: 'A' };
  recordHistory(h, [row(1, 160)], day(40), [change]); recordHistory(h, [row(1, 160)], day(2), [change]); recordHistory(h, [row(1, 160)], day(2), [change], false);
  const shown = worldHistory(h, day(0), n => day(n));
  assert.deepEqual(shown.moves, [[day(2), 1, 'A', 'B']], 'hoogstens dertig dagen terug, elke dag één keer');
  const p = foeProfile({ uid: 1, player: 'P1' }, { hist: { ...shown, conquests: [[day(1), 3, 3, 'Dorp', 1, 'P1', 7, 'A', 2, 'P2', 8, 'C'], [day(3), 4, 4, 'Kwijt', 2, 'P2', 8, 'C', 1, 'P1', 7, 'A']] }, now });
  assert.deepEqual(p.changes.map(c => c.type), ['took', 'moved', 'lost']);
});

// ---- nachtwacht ----
test('een reeks diensten loopt over middernacht en slaat bestaande en voorbije diensten over', () => {
  const at = Date.parse('2026-03-01T12:00:00Z'), plan = { day: '2026-03-01', nights: 2, from: '22:00', to: '07:00', hours: 3, seats: 2, offset: 60, now: at };
  const rows = shiftSeries(plan);
  assert.deepEqual(rows.map(s => new Date(s.start).toISOString().slice(8, 16)), ['01T21:00', '02T00:00', '02T03:00', '02T21:00', '03T00:00', '03T03:00']);
  assert.ok(rows.every(s => s.end - s.start === 3 * HOUR && s.seats === 2));
  assert.equal(shiftSeries({ ...plan, taken: rows.slice(0, 2) }).length, 4);
  assert.equal(shiftSeries({ ...plan, now: Date.parse('2026-03-02T01:00:00Z') }).length, 5, 'de lopende dienst blijft');
  assert.equal(shiftSeries({ ...plan, hours: 4 }).at(-1).end, Date.parse('2026-03-03T06:00:00Z'), 'de laatste dienst is korter');
  for (const bad of [{ from: '25:00' }, { nights: 0 }, { nights: 15 }, { hours: 0 }, { day: 'x' }]) assert.equal(shiftSeries({ ...plan, ...bad }), null);
});
test('leden geven zich op voor een dienst, een volle dienst weigert en alleen de leiding maakt of vult diensten', () => {
  const h = base(), data = { start: now - HOUR, end: now + 2 * HOUR, seats: 1 };
  no(403, () => h.add('luna', 'shifts', data));
  no(400, () => h.add('ida', 'shifts', { ...data, end: now + 30 * HOUR }), /24 uur/);
  no(400, () => h.add('ida', 'shifts', { start: now - 3 * HOUR, end: now - HOUR }), /voorbij/);
  h.add('ida', 'shifts', data);
  no(409, () => h.add('ida', 'shifts', data), /staat er al/);
  const [s] = h.list('shifts');
  no(403, () => h.add('luna', 'shift_in', { shiftId: s.id, memberId: 'tor' }));
  h.add('luna', 'shift_in', { shiftId: s.id });
  no(409, () => h.add('tor', 'shift_in', { shiftId: s.id }), /vol/);
  h.set('ida', 'shifts', s.id, { seats: 3 });
  no(409, () => h.add('luna', 'shift_in', { shiftId: s.id }), /al bij deze dienst/);
  h.add('ida', 'shift_in', { shiftId: s.id, memberId: 'tor' });
  const rows = watchRows(h.list('shifts'), h.list('shift_in'), now);
  assert.deepEqual([rows[0].state, rows[0].free, rows[0].who.map(r => r.memberId), onDuty(rows, 'tor'), onDuty(rows, 'max')], ['now', 1, ['luna', 'tor'], true, false]);
  no(403, () => h.del('luna', 'shift_in', h.list('shift_in').find(r => r.memberId === 'tor').id));
  h.del('luna', 'shift_in', h.list('shift_in').find(r => r.memberId === 'luna').id);
  h.del('ida', 'shifts', s.id);
  assert.equal(h.list('shift_in').length, 0, 'met de dienst verdwijnen de aanmeldingen');
});

// ---- noodoproep ----
test('een noodoproep heeft een wachttijd, en de leiding of wie nu waakt pakt ze op', () => {
  const h = base();
  h.add('luna', 'alarms', { text: 'Tien golven op mijn hoofddorp' });
  no(409, () => h.add('luna', 'alarms', { text: 'Nog een keer' }), /staat al open/);
  const [a] = h.list('alarms');
  no(403, () => h.set('tor', 'alarms', a.id, { status: 'opgepakt' }));
  no(403, () => h.del('luna', 'alarms', a.id));
  h.put('shifts', 'nu', { start: now - HOUR, end: now + HOUR, seats: 1 }); h.put('shift_in', 'tor', { shiftId: 'nu', memberId: 'tor' });
  h.set('tor', 'alarms', a.id, { status: 'opgepakt' });
  assert.equal(h.list('alarms')[0].takenBy, 'tor');
  no(409, () => h.set('ida', 'alarms', a.id, { status: 'opgepakt' }), /Iemand anders/);
  h.set('luna', 'alarms', a.id, { status: 'gesloten' });
  no(409, () => h.add('luna', 'alarms', { text: 'Meteen weer' }), /Wacht even/);
  no(400, () => h.add('tor', 'alarms', { text: ' ' }));
});

// ---- eindspel ----
test('vaste verdediging, overdrachten en verantwoordelijkheden volgen hun eigen rechten', () => {
  const h = base();
  h.add('ida', 'supply', { name: 'Wonder', x: 0, y: 1, vName: 'WW', kind: 'ww', status: 'actief', wood: 0, clay: 0, iron: 0, crop: 1000, level: 12, levelGoal: 50 });
  const [ww] = h.list('supply');
  assert.ok(ww.levelAt >= now);
  no(400, () => h.set('ida', 'supply', ww.id, { level: 101 }), /0 tot 100/);
  h.add('luna', 'garrison', { supplyId: ww.id, fromName: 'Dorp', units: 500, crop: 500, defInf: 20000, defCav: 15000 });
  assert.equal(h.list('garrison')[0].status, 'gepland');
  no(403, () => h.add('luna', 'garrison', { supplyId: ww.id, memberId: 'tor', units: 5 }));
  no(400, () => h.add('luna', 'garrison', { supplyId: ww.id, units: 0 }), /aantallen/);
  no(400, () => h.add('luna', 'garrison', { supplyId: ww.id, units: 5, from: now, until: now - 1 }));
  h.add('ida', 'garrison', { supplyId: ww.id, memberId: 'tor', units: 5 });
  h.add('max', 'artefacts', { name: 'Laarzen', size: 'klein', effect: 'snelheid', x: 5, y: 5, vName: '', player: 'MAX', status: 'veroverd', assignee: '', note: '' });
  const [art] = h.list('artefacts'), move = { artefactId: art.id, memberId: 'luna', fromWho: 'MAX', x: 3, y: 3, landing: now + DAY };
  no(403, () => h.add('luna', 'handovers', move));
  h.add('max', 'handovers', move);
  no(409, () => h.add('max', 'handovers', move), /al een overdracht/);
  const [o] = h.list('handovers');
  h.set('luna', 'handovers', o.id, { checks: ['treasury', 'space'] });
  no(403, () => h.set('luna', 'handovers', o.id, { landing: now + 2 * DAY }));
  no(403, () => h.set('tor', 'handovers', o.id, { checks: [] }));
  no(400, () => h.set('luna', 'handovers', o.id, { checks: ['treasury', 'treasury'] }));
  h.set('max', 'handovers', o.id, { memberId: 'tor' });
  no(403, () => h.add('luna', 'jobs', { area: 'graan', title: 'Graan regelen' }));
  h.add('lea', 'jobs', { area: 'graan', title: 'Graan regelen', memberId: 'tor' });
  h.set('ida', 'jobs', h.list('jobs')[0].id, { memberId: 'luna' });
  no(400, () => h.add('lea', 'jobs', { area: 'anders', title: 'X' }), /onderdeel/);
  // Wie vertrekt, laat geen verdediging of dienst achter; de taak blijft staan zonder naam.
  h.del('lea', 'members', 'luna');
  assert.deepEqual([h.list('garrison').map(g => g.memberId), h.list('jobs')[0].memberId, h.list('jobs')[0].title], [['tor'], undefined, 'Graan regelen']);
  h.del('ida', 'supply', ww.id);
  assert.equal(h.list('garrison').length, 0);
});

// ---- evaluatie, seizoen en archief ----
function season() {
  const h = base(), old = now - 25 * DAY;
  h.put('ops', 'een', { name: 'Storm', group: 'g', tx: 1, ty: 1, target: 'A', landing: old, kind: 'echt', out: [{ who: 'tor' }] });
  h.put('ops', 'twee', { name: 'Storm', group: 'g', tx: 2, ty: 1, target: 'B', landing: old + MIN, kind: 'nep' });
  h.put('ops', 'stil', { name: 'Nacht', tx: 3, ty: 1, target: 'C', landing: old, secret: true, crew: ['tor'] });
  h.put('ops_part', 'p1', { opId: 'een', memberId: 'max', sent: true, ready: true, drillSend: old - HOUR, drill: old - HOUR + 2000 });
  h.put('ops_part', 'p2', { opId: 'twee', memberId: 'luna', sent: false });
  h.put('ops_part', 'p3', { opId: 'stil', memberId: 'tor', sent: true, secret: true });
  h.put('defense', 'weg', { x: 1, y: 2, vName: 'D', arrival: old, attacker: 'Raven', ax: 9, ay: 9, waves: 3, memberId: 'luna', status: 'open' });
  h.put('defense_resp', 'r1', { callId: 'weg', memberId: 'tor', units: 400, crop: 100, sent: true }); h.put('defense_resp', 'r2', { callId: 'weg', memberId: 'max', units: 900, sent: false });
  h.put('resreq', 'q', { status: 'klaar', upd: now - 40 * DAY, at: now - 40 * DAY, memberId: 'luna' }); h.put('respledge', 'q1', { reqId: 'q', memberId: 'tor', wood: 100, crop: 50, sent: true });
  h.put('shifts', 'wacht', { start: old, end: old + 3 * HOUR, seats: 2 }); h.put('shift_in', 'w1', { shiftId: 'wacht', memberId: 'luna' });
  return h;
}
test('opruimen bewaart de stand per lid, de aanvalsgeschiedenis en de feiten van elke operatie', () => {
  const h = season(), before = seasonStats(h.list, now);
  assert.equal(housekeep(h.db, now), true);
  for (const col of ['ops', 'ops_part', 'defense', 'defense_resp', 'resreq', 'respledge', 'shifts', 'shift_in']) assert.equal(h.list(col).length, 0, col);
  const after = seasonStats(h.list, now);
  assert.deepEqual(after.members, before.members, 'de stand is voor en na het opruimen gelijk');
  assert.deepEqual(after.members, { max: { waves: 1 }, tor: { def: 1, units: 400, crop: 100, waves: 1, res: 150 }, luna: { hours: 3 } });
  assert.deepEqual([after.calls, after.attacked], [1, 3]);
  assert.deepEqual(h.list('foes').map(f => [f.player, f.hits.length, f.hits[0].ax, f.hits[0].w]), [['Raven', 1, 9, 3]]);
  const [storm, night] = ['Storm', 'Nacht'].map(n => h.list('reviews').find(r => r.facts.name === n));
  assert.deepEqual([storm.facts.targets.length, storm.facts.waves, storm.facts.sent, storm.facts.back, storm.facts.drilled, storm.facts.sharp, storm.facts.people], [2, 2, 1, 1, 1, 1, { max: [1, 1], luna: [1, 0] }]);
  assert.deepEqual(['luna', 'ida'].map(id => visible({ ...h.me(id), id }, 'reviews', night.id, night)), [false, true], 'een geheime evaluatie is alleen voor de aanvoerders');
  // Een tweede ronde telt niets dubbel.
  h.db.housekeptAt = 0; housekeep(h.db, now + 2 * HOUR);
  assert.deepEqual(seasonStats(h.list, now).members, after.members);
  assert.equal(h.list('reviews').length, 2);
  no(400, () => h.write('lea', { op: 'set', col: 'season', data: { members: {} } }), /Onbekende opdracht/);
});
test('een evaluatie legt de feiten vast na de landing, en een geheime wordt pas zichtbaar na vrijgave', () => {
  const h = season(); h.db.housekeptAt = now;
  h.put('ops', 'straks', { name: 'Later', tx: 9, ty: 9, target: 'Z', landing: now + HOUR });
  no(400, () => h.add('max', 'reviews', { key: 'straks', result: 'gelukt' }), /na de landing/);
  no(400, () => h.add('max', 'reviews', { key: 'niets' }), /bestaat niet meer/);
  no(403, () => h.add('luna', 'reviews', { key: 'g' }));
  h.add('max', 'reviews', { key: 'stil', result: 'deels', good: 'Op tijd', better: 'Meer rammen', lossOwn: 10, lossFoe: 200 });
  no(409, () => h.add('max', 'reviews', { key: 'stil' }), /al een evaluatie/);
  const [r] = h.list('reviews'), sync = since => syncState(h.db, h.me('luna') && { ...h.me('luna') }, new URLSearchParams({ since, scope: 'luna.true.lid' }));
  assert.deepEqual([r.facts.secret, r.facts.waves], [true, 1]);
  const rev = h.db.rev;
  h.set('max', 'reviews', r.id, { secret: false });
  assert.deepEqual(sync(rev).changes.filter(c => c.col === 'reviews').map(c => c.data?.facts.secret), [false]);
  const open = h.db.rev;
  h.set('max', 'reviews', r.id, { secret: true });
  assert.deepEqual(sync(open).changes.filter(c => c.col === 'reviews'), [{ col: 'reviews', id: r.id, deleted: true }], 'weer geheim verdwijnt bij het lid');
  assert.equal(h.list('reviews')[0].secret, undefined);
  assert.equal(opFacts('bestaat niet', [], []), null);
});
test('een seizoensarchief ligt vast, bevat geen geheime operatie en alleen de leider maakt het', () => {
  const h = season(); housekeep(h.db, now);
  no(403, () => h.add('ida', 'archives', { name: 'Ronde' }));
  h.add('lea', 'archives', { name: 'Ronde 12', world: 'ts1', pops: { max: [5000, 6] } });
  const [a] = h.list('archives');
  assert.deepEqual(a.data.reviews.map(r => [r.name, r.waves, r.best]), [['Storm', 2, [['MAX', 1]]]]);
  assert.deepEqual(a.data.members.find(m => m.name === 'MAX'), { name: 'MAX', role: 'aanvalsleider', tribe: 1, pop: 5000, villages: 6, def: 0, units: 0, crop: 0, waves: 1, res: 0, hours: 0 });
  assert.equal(a.pops, undefined);
  assert.ok(!JSON.stringify(a).includes('Nacht'));
  no(403, () => h.set('lea', 'archives', a.id, { name: 'Anders' }), /ligt vast/);
  no(400, () => h.add('lea', 'archives', { name: 'X', pops: { max: 'veel' } }));
  for (let i = 0; i < 4; i++) h.add('lea', 'archives', { name: 'A' + i });
  no(409, () => h.add('lea', 'archives', { name: 'Vol' }), /vijf archieven/);
  assert.ok(JSON.stringify(archiveOf(h.list)).length < 20000);
});

// ---- eindspel: de simulatie en het rooster ----
const T0 = Date.UTC(2026, 0, 10, 12), WW = { x: 0, y: 0 };
const measure = (more = {}) => ({ at: T0, stock: 100000, max: 400000, net: -10000, buffer: 20000, incoming: [], ...more });
const route = (more = {}) => ({ id: 'r1', memberId: 'max', fx: 10, fy: 0, crop: 60000, hour: 18, minute: 0, times: 1, every: 24, mode: 'deliver', active: true, ...more });
const sim = more => simulate({ p: measure(), to: WW, now: T0, hours: 24, tribeOf: () => 1, ...more });
test('simulatie: leegloop, reserve, tekort en een volle graanschuur kloppen tot op de seconde', () => {
  const r = sim();
  assert.deepEqual([r.emptyAt - T0, r.bufferAt - T0, r.short, r.perDay, r.stock], [10 * HOUR, 8 * HOUR, 140000, 140000, 0]);
  assert.deepEqual(r.points.map(q => [(q.at - T0) / HOUR, q.stock]), [[0, 100000], [10, 0], [24, 0]]);
  const fed = sim({ routes: [route()] });
  assert.deepEqual([fed.emptyAt - T0, fed.short, fed.arrived], [16 * HOUR, 80000, 60000], 'zes uur na de start komt er 60.000 bij');
  const full = sim({ p: measure({ net: 5000, stock: 380000 }), routes: [route({ hour: 14 })] });
  assert.deepEqual([full.emptyAt, full.short, full.stock, full.over], [null, 0, 400000, 380000 + 120000 + 60000 - 400000]);
  // Een vracht precies op het nulpunt voorkomt een tekort.
  assert.equal(sim({ routes: [route({ hour: 22, crop: 140000 })] }).short, 0);
});
test('simulatie: gemiste leveringen, een speler die wegvalt, extra verbruik en troepen die nog komen', () => {
  const routes = [route({ every: 6, crop: 30000 }), route({ id: 'r2', memberId: 'tor', hour: 20, crop: 90000 })];
  assert.deepEqual([sim({ routes }).loads.length, sim({ routes }).missed], [5, 0]);
  assert.deepEqual(sim({ routes, miss: 2 }).loads.map(l => l.missed), [true, false, true, false, true], 'de eerste van elke twee valt uit');
  assert.equal(sim({ routes, skip: 'tor' }).arrived, 120000);
  assert.equal(sim({ routes: [route({ active: false })], planned: false }).loads.length, 0);
  assert.equal(sim({ extra: 10000 }).emptyAt - T0, 5 * HOUR);
  const garrison = [{ status: 'aanwezig', crop: 4000, until: T0 + 5 * HOUR }, { status: 'gepland', crop: 5000, from: T0 + 2 * HOUR }, { status: 'gepland', crop: 5000, from: T0 + 90 * HOUR }, { status: 'weg', crop: 9000 }];
  const g = sim({ garrison });
  assert.equal(g.netEnd, -11000, 'er komt 5.000 bij en er gaat 4.000 weg');
  const since = [{ status: 'aanwezig', crop: 3000, arrivedAt: T0 + MIN }, { status: 'aanwezig', crop: 700, arrivedAt: T0 - MIN }, { status: 'weg', crop: 2000, arrivedAt: T0 - HOUR, leftAt: T0 + MIN }];
  assert.equal(sim({ now: T0 + 5 * MIN, garrison: since }).netEnd, -11000, 'na de meting kwam 3.000 erbij en ging 2.000 weg');
  assert.equal(g.emptyAt - T0, 5 * HOUR + Math.ceil(35000 / 11000 * HOUR), 'twee uur met 10.000, drie uur met 15.000, daarna 11.000');
});
test('simulatie: een vracht uit de meting die bij een route hoort, telt niet dubbel', () => {
  const p = measure({ incoming: [{ arrival: T0 + 6 * HOUR + 4 * MIN, crop: 60000, player: 'Max' }, { arrival: T0 + 7 * HOUR, crop: 5000, player: 'Gast' }] });
  const r = sim({ p, routes: [route()], nameOf: id => ({ max: 'Max' })[id] });
  assert.deepEqual(r.loads.map(l => [(l.at - T0) / MIN, l.crop, l.who]), [[364, 60000, 'max'], [420, 5000, null]]);
  assert.equal(sim({ p, routes: [route()], nameOf: () => 'Iemand anders' }).loads.length, 3);
});
test('routes: twee ritten en een vertrektijd zijn schattingen, zonder volk blijft de tijd onbekend', () => {
  const at = more => routeLoads(route(more), { to: WW, tribe: 1, from: T0, end: T0 + DAY })?.map(l => [(l.at - T0) / HOUR, l.guess]);
  // Tien velden met 16 velden per uur is 37,5 minuut.
  assert.deepEqual(at(), [[6, false]]);
  assert.deepEqual(at({ times: 2 }), [[6, false], [7.25, true]]);
  assert.deepEqual(at({ mode: 'send' }), [[6.625, true]]);
  assert.equal(routeLoads(route({ mode: 'send' }), { to: WW, tribe: 0, from: T0, end: T0 + DAY }), null);
  assert.equal(sim({ routes: [route({ mode: 'send' })], tribeOf: () => 0 }).unknown.length, 1);
});
test('rooster: de langste tussenpoos en een voorstel dat ze opvult', () => {
  const routes = [route({ hour: 0 }), route({ id: 'r2', hour: 6, active: false }), route({ id: 'r3', hour: 8, every: 12, crop: 1000 })], grid = dayGrid(routes, { to: WW, tribeOf: () => 1 });
  assert.deepEqual([grid.total, grid.hours[0].active, grid.hours[6].planned, grid.hours[20].active], [122000, 60000, 60000, 1000]);
  assert.deepEqual([grid.gap.from / HOUR, grid.gap.to / HOUR, grid.gap.len / HOUR], [8, 20, 12]);
  assert.equal(dayGrid(routes, { to: WW, tribeOf: () => 1, planned: false }).times.length, 3);
  assert.deepEqual([gapsOf([]), gapsOf([5 * HOUR])[0].len], [[], DAY]);
  assert.deepEqual(dayGrid([route({ hour: 1 })], { to: WW, tribeOf: () => 1, offset: 120 }).times, [HOUR], 'in servertijd');
  const people = ['a', 'b', 'c'].map(id => ({ id, tribe: 1, village: { x: 10, y: 0 } }));
  const fresh = rotation({ need: 100000, people, to: WW, start: 2 });
  assert.deepEqual(fresh.map(r => [r.hour, r.minute, r.crop]), [[2, 0, 33500], [10, 0, 33500], [18, 0, 33500]]);
  assert.ok(fresh.every(r => r.merchants === 67 && r.trip === 37.5 * MIN));
  const filled = rotation({ need: 100000, people, to: WW, times: grid.times });
  assert.deepEqual(filled.map(r => r.hour), [3, 12, 16], 'twee keer in het gat van twaalf uur, één keer in dat van zes');
  assert.deepEqual(rotation({ need: 0, people, to: WW }), []);
  assert.deepEqual(standing([{ status: 'aanwezig', units: 10, crop: 5, defInf: 7 }, { status: 'gepland', units: 3 }, { status: 'weg', units: 99 }]), { here: { units: 10, crop: 5, defInf: 7, defCav: 0, n: 1 }, coming: { units: 3, crop: 0, defInf: 0, defCav: 0, n: 1 } });
});
test('vijandprofiel: een dorp dat aanvalt is offensief, tenzij er thuis meer verdediging staat', () => {
  const who = { uid: 9, player: 'Raven' }, known = { ...who, tag: '', tid: 2, villages: [{ x: 1, y: 1, name: 'A', pop: 500 }] }, base = { x: 1, y: 1, player: 'Raven', uid: 9, tribe: 2 };
  const role = (...intel) => foeProfile(who, { intel: intel.map((r, i) => ({ ...base, id: 'i' + i, ...r })), known, now }).villages[0].role;
  const army = { side: 'army', u1: 2400, u3: 800, seen: now - 26 * HOUR };
  assert.equal(role(army, { side: 'home', u2: 1200, u5: 180, seen: now - HOUR }), 'off');
  assert.equal(role(army, { side: 'home', u2: 9000, seen: now - HOUR }), 'mix');
  assert.equal(role({ ...army, seen: now - 20 * DAY }, { side: 'home', u2: 1200, seen: now - HOUR }), 'def');
});
