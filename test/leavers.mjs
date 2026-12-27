// Vertrokken leden: wie telt als vertrokken, wat er dan stopt en wanneer Allytact juist niets doet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leavers } from '../public/insights.js';
import { applyOps, markLeavers } from '../domain.mjs';
import { emptyState, addPlayer, put, member, writeState } from '../cloud/workspace.mjs';
import { tidy } from '../cloud/discord.mjs';

const DAY = 86400000, NOW = Date.UTC(2026, 11, 20, 9);
// Dagkaartrijen: speler → alliantie.
const TAGS = { 0: '', 7: 'LEG', 8: 'WING', 9: 'FOE' };
const map = (players, at = NOW, moves) => ({ fetchedAt: at, hist: moves ? { moves } : undefined,
  villages: Object.entries(players).map(([uid, aid], i) => [i, 0, 1, 1000 + i, 'Dorp', Number(uid), 'Speler ' + uid, aid, TAGS[aid], 200, 1]) });
const S7 = { aid: 7, tzOffset: 0 };
const person = (uid, extra = {}) => ({ id: 'm' + uid, uid, approved: true, joined: NOW - 40 * DAY, ...extra });

// Een alliantie met een eigenaar (speler 1) en leden 2 tot en met n.
function team(n = 6, settings = {}) {
  const db = emptyState(), owner = addPlayer(db, 'u1', 'Speler 1', true);
  put(db, 'settings', 'alliance', { name: 'Legio', tag: 'LEG', aid: 7, by: owner, at: NOW, tzOffset: 0, worldSpeed: 1, embassy: 0, checklist: {}, ...settings });
  const ids = [null, owner];
  for (let i = 2; i <= n; i++) ids.push(addPlayer(db, 'u' + i, 'Speler ' + i));
  writeState(db, member(db, owner), ids.slice(1).map((id, i) => ({ op: 'merge', col: 'members', id, data: { uid: i + 1, ...(i ? { approved: true } : {}) } })), 'u1');
  return { db, ids, doc: i => db.docs.members[ids[i]].data, lead: () => member(db, owner),
    sweep: (players, at = NOW, dry) => markLeavers(db, map(players, at), member(db, owner), owner, dry, at),
    write: (...ops) => writeState(db, member(db, owner), ops, 'u1') };
}
const all = (n, aid = 7) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, aid]));

test('alleen wie eerst in de alliantie stond en er nu buiten staat, telt als vertrokken', () => {
  const people = [person(1), person(2), person(3), person(4), person(5, { approved: false }), { id: 'x', approved: true }];
  const first = leavers(map({ 1: 7, 2: 7, 3: 9, 4: 0, 5: 7 }), S7, people, null, 'm1');
  assert.deepEqual([first.uids, first.out, first.hold], [[1, 2], [], ''], 'wie bij toelating elders zat, valt erbuiten');
  const next = leavers(map({ 1: 7, 2: 9, 3: 9, 4: 7, 5: 7 }), S7, people, first, 'm1');
  assert.deepEqual(next.out, [{ id: 'm2', uid: 2, aid: 9, tag: 'FOE' }]);
  assert.deepEqual(next.uids, [1, 4]);
  // Zonder alliantie telt ook als vertrokken.
  assert.deepEqual(leavers(map({ 1: 7, 2: 0, 4: 7 }), S7, people, next, 'm1').out, [], 'niet nog eens');
  assert.deepEqual(leavers(map({ 1: 7, 4: 0 }), S7, people, next, 'm1').out, [{ id: 'm4', uid: 4, aid: 0, tag: '' }]);
});
test('wie van de kaart verdween, blijft staan en telt later alsnog', () => {
  const people = [person(1), person(2)], seen = { of: '7', uids: [1, 2] };
  const away = leavers(map({ 1: 7 }), S7, people, seen, 'm1');
  assert.deepEqual([away.out, away.uids, away.hold], [[], [1, 2], '']);
  assert.equal(leavers(map({ 1: 7, 2: 9 }), S7, people, away, 'm1').out.length, 1);
});
test('een vleugel is ook de eigen alliantie, en een andere keuze begint opnieuw', () => {
  const people = [person(1), person(2)], seen = { of: '7', uids: [1, 2] }, wings = { ...S7, wings: [8] };
  assert.equal(leavers(map({ 1: 7, 2: 8 }), S7, people, seen, 'm1').out.length, 1);
  const w = leavers(map({ 1: 7, 2: 8 }), wings, people, { of: '7,8', uids: [1, 2] }, 'm1');
  assert.deepEqual([w.out, w.uids], [[], [1, 2]]);
  const other = leavers(map({ 1: 7, 2: 7, 3: 9 }), { aid: 9, tzOffset: 0 }, people, seen, 'm1');
  assert.deepEqual([other.out, other.uids], [[], []], 'een andere alliantie kiezen verwijdert niemand');
});
test('de eerste keer telt de wereldgeschiedenis mee, maar alleen wie toen al lid was', () => {
  const people = [person(1), person(2), person(3, { joined: NOW }), person(4)];
  const world = map({ 1: 7, 2: 9, 3: 9, 4: 9 }, NOW, [['2026-12-15', 2, 'LEG', 'FOE'], ['2026-12-15', 3, 'LEG', 'FOE'], ['2026-12-15', 4, 'WING', 'FOE']]);
  assert.deepEqual(leavers(world, S7, people, null, 'm1').out.map(r => r.uid), [2]);
  assert.deepEqual(leavers(world, S7, people, { of: '7', uids: [1] }, 'm1').out, [], 'daarna niet meer');
});
test('beveiliging: alliantie weg, eigenaar weg of veel tegelijk', () => {
  const people = Array.from({ length: 30 }, (_, i) => person(i + 1)), seen = { of: '7', uids: people.map(m => m.uid) };
  const go = moved => leavers(map({ ...all(30), ...Object.fromEntries(moved.map(u => [u, 9])) }), S7, people, seen, 'm1');
  assert.equal(go([2, 3, 4, 5, 6, 7]).hold, '', '6 van 30 is precies de grens');
  assert.equal(go([2, 3, 4, 5, 6, 7, 8]).hold, 'many');
  assert.deepEqual([go([1, 2]).hold, go([1, 2]).out.map(r => r.uid)], ['owner', [2]], 'de eigenaar zelf telt nooit');
  assert.equal(leavers(map(all(30, 9)), S7, people, seen, 'm1').hold, 'ally');
});

test('zonder de instelling krijgt een vertrokken lid alleen een merk', () => {
  const T = team();
  assert.equal(T.sweep(all(6)), true);
  assert.equal(T.sweep(all(6), NOW + DAY, true), false, 'niets veranderd, dus niets te bewaren');
  assert.equal(T.sweep({ ...all(6), 3: 9 }, NOW + DAY, true), true);
  assert.equal(T.doc(3).left, undefined, 'nagaan verandert niets');
  T.sweep({ ...all(6), 3: 9 }, NOW + DAY);
  assert.deepEqual([T.doc(3).approved, T.doc(3).left], [true, { at: NOW + DAY, aid: 9, tag: 'FOE' }]);
  assert.deepEqual([T.db.activity[0].who, T.db.activity[0].action, T.db.activity[0].label], ['Dagkaart', 'niet meer in de alliantie', 'Speler 3']);
  // De leider mag het merk wissen; dan komt het niet vanzelf terug.
  T.write({ op: 'merge', col: 'members', id: T.ids[3], data: { left: null } });
  assert.equal(T.doc(3).left ?? null, null);
  T.sweep({ ...all(6), 3: 9 }, NOW + 2 * DAY);
  assert.equal(T.doc(3).left ?? null, null);
});
test('met de instelling stopt de toegang, en weer toelaten wist het vertrek', () => {
  const T = team(6, { autoLeave: true });
  T.sweep(all(6));
  T.sweep({ ...all(6), 3: 9 }, NOW + DAY);
  assert.deepEqual([T.doc(3).approved, T.doc(3).left.tag, T.doc(3).name], [false, 'FOE', 'Speler 3']);
  assert.throws(() => writeState(T.db, member(T.db, T.ids[3]), [{ op: 'set', col: 'messages', data: { channel: 'alliantie', body: 'hoi' } }], 'u1'), { status: 403 });
  T.write({ op: 'merge', col: 'members', id: T.ids[3], data: { approved: true } });
  assert.equal(T.doc(3).left, undefined);
  T.sweep({ ...all(6), 3: 9 }, NOW + 2 * DAY);
  assert.equal(T.doc(3).approved, true, 'wie bewust weer is toegelaten, wordt niet nog eens verwijderd');
  // Terug in de alliantie en later opnieuw weg: dat is een nieuw vertrek.
  T.sweep(all(6), NOW + 3 * DAY); T.sweep({ ...all(6), 3: 0 }, NOW + 4 * DAY);
  assert.deepEqual([T.doc(3).approved, T.doc(3).left.tag], [false, '']);
});
test('terug voordat de leider besliste: het merk verdwijnt vanzelf', () => {
  const T = team();
  T.sweep(all(6)); T.sweep({ ...all(6), 4: 0 }, NOW + DAY);
  assert.ok(T.doc(4).left);
  T.sweep(all(6), NOW + 2 * DAY);
  assert.equal(T.doc(4).left ?? null, null);
});
test('bij twijfel houdt iedereen toegang, en de eigenaar altijd', () => {
  const T = team(8, { autoLeave: true });
  T.sweep(all(8));
  T.sweep({ 1: 9, 2: 9, 3: 9, 4: 7, 5: 7, 6: 7, 7: 7, 8: 7 }, NOW + DAY);
  assert.deepEqual([T.doc(1).left, T.doc(2).approved, T.doc(2).left.hold], [undefined, true, 'owner']);
  const U = team(8, { autoLeave: true });
  U.sweep(all(8)); U.sweep({ ...all(8), 2: 9, 3: 9, 4: 9, 5: 9 }, NOW + DAY);
  assert.deepEqual([2, 3, 4, 5].map(i => [U.doc(i).approved, U.doc(i).left.hold]), Array(4).fill([true, 'many']));
});
test('een tweede leider verliest wel toegang, de laatste leider nooit', () => {
  const T = team(4, { autoLeave: true });
  T.write({ op: 'merge', col: 'members', id: T.ids[2], data: { role: 'leider' } });
  T.sweep(all(4)); T.sweep({ ...all(4), 2: 9 }, NOW + DAY);
  assert.equal(T.doc(2).approved, false);
  // Lokale versie: er is geen eigenaar.
  const L = team(3, { autoLeave: true }), go = (players, at) => markLeavers(L.db, map(players, at), L.lead(), '', false, at);
  go(all(3), NOW); go({ ...all(3), 1: 9 }, NOW + DAY);
  assert.deepEqual([L.doc(1).approved, L.doc(1).left.tag], [true, 'FOE']);
});
test('een oudere dagkaart, een lege kaart of geen alliantie doet niets', () => {
  const T = team(6, { autoLeave: true });
  T.sweep(all(6), NOW + DAY);
  assert.equal(T.sweep({ ...all(6), 3: 9 }, NOW), false);
  assert.equal(markLeavers(T.db, { fetchedAt: NOW + 2 * DAY, villages: [] }, T.lead(), T.ids[1]), false);
  assert.equal(markLeavers(T.db, null, T.lead(), T.ids[1]), false);
  const U = team(3, { aid: undefined });
  assert.equal(U.sweep(all(3)), false);
});
test('niemand kan left zelf zetten, en de instellingen worden gecontroleerd', () => {
  const T = team();
  for (const id of [T.ids[2], T.ids[1]]) assert.throws(() => T.write({ op: 'merge', col: 'members', id, data: { left: { at: 1, aid: 9, tag: 'X' } } }), { status: 403 });
  assert.throws(() => writeState(T.db, member(T.db, T.ids[2]), [{ op: 'merge', col: 'members', id: T.ids[2], data: { left: null, approved: true } }], 'u1'));
  T.write({ op: 'merge', col: 'settings', id: 'alliance', data: { autoLeave: true, kickLeft: true, wings: [8, 8, 7] } });
  assert.deepEqual(T.db.docs.settings.alliance.data.wings, [8]);
  assert.throws(() => T.write({ op: 'merge', col: 'settings', id: 'alliance', data: { wings: Array.from({ length: 11 }, (_, i) => i + 1) } }), /tien vleugels/);
  assert.throws(() => T.write({ op: 'merge', col: 'settings', id: 'alliance', data: { wings: ['x'] } }), /tien vleugels/);
  const U = team(2, { aid: undefined });
  assert.throws(() => U.write({ op: 'merge', col: 'settings', id: 'alliance', data: { autoLeave: true } }), /Kies eerst je alliantie/);
});
test('Discord: alleen een vertrokken, gekoppeld lid komt op de lijst, en weer toelaten haalt het eraf', () => {
  const T = team(6, { autoLeave: true, kickLeft: true }), link = i => ({ memberId: T.ids[i], name: 'x' });
  T.db.discord = { enabled: true, links: { 901: link(3), 902: link(4), 903: link(5) }, pending: {} };
  T.sweep(all(6)); T.sweep({ ...all(6), 3: 9 }, NOW + DAY);
  // Gepauzeerd door de leider, niet vertrokken: wel de koppeling kwijt, niet van de server.
  T.write({ op: 'merge', col: 'members', id: T.ids[4], data: { approved: false } });
  assert.equal(tidy(T.db, NOW + DAY, true), true);
  assert.deepEqual([Object.keys(T.db.discord.links), T.db.discord.kicks], [['901', '902', '903'], undefined]);
  tidy(T.db, NOW + DAY);
  assert.deepEqual([Object.keys(T.db.discord.links), T.db.discord.kicks], [['903'], { 901: { memberId: T.ids[3], name: 'Speler 3', at: NOW + DAY } }]);
  assert.equal(tidy(T.db, NOW + DAY, true), false);
  T.write({ op: 'merge', col: 'members', id: T.ids[3], data: { approved: true } });
  tidy(T.db, NOW + DAY);
  assert.deepEqual(T.db.discord.kicks, {});
  // Instelling uit: niemand op de lijst. En na dertig dagen vervalt een oude opdracht.
  T.write({ op: 'merge', col: 'settings', id: 'alliance', data: { kickLeft: false } });
  T.sweep({ ...all(6), 5: 9 }, NOW + 2 * DAY); tidy(T.db, NOW + 2 * DAY);
  assert.deepEqual([T.db.discord.links, T.db.discord.kicks], [{}, {}]);
  T.write({ op: 'merge', col: 'settings', id: 'alliance', data: { kickLeft: true } });
  T.db.discord.kicks = { 903: { memberId: T.ids[5], name: 'Speler 5', at: NOW } };
  assert.equal(tidy(T.db, NOW + 29 * DAY, true), false);
  assert.equal(tidy(T.db, NOW + 31 * DAY, true), true);
});
test('applyOps blijft streng voor wie geen leider is', () => {
  const T = team();
  assert.throws(() => applyOps(T.db, member(T.db, T.ids[2]), [{ op: 'merge', col: 'settings', id: 'alliance', data: { autoLeave: false } }]), { status: 403 });
});
