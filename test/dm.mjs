// Privéberichten: wie ze ziet, wie ze mag sturen, wat er bewaard blijft en welke melding eruit volgt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOps, housekeep } from '../domain.mjs';
import { syncState } from '../cloud/workspace.mjs';
import { dashboard } from '../cloud/teams.mjs';
import { visible, DM, RULES, PRIVATE } from '../public/policy.js';
import { blocks, pieces, threads } from '../public/dm.js';
import { archiveOf } from '../public/archive.js';
import { viewOf } from '../discord/cards.mjs';
import { alerts } from '../push/alerts.mjs';
import { pushApi } from '../push/api.mjs';
import { newKeys } from '../push/webpush.mjs';
import { catalogs } from '../public/locales.js';
import { PUSH_DEFAULT } from '../public/push-options.js';

const MIN = 60000, DAY = 86400000, SECRET = 'Zeemeeuw om middernacht';
const roles = { lea: 'leider', ida: 'verdedigingsleider', luna: 'lid', tor: 'lid' };
const no = (status, fn) => assert.throws(fn, e => e.status === status, `verwacht ${status}`);
function base() {
  const now = Date.now(), db = { rev: 1, docs: { settings: { alliance: { v: 1, rev: 1, data: { name: 'Legio', worldSpeed: 1, tzOffset: 0, checklist: {} } } }, members: {} }, activity: [], auth: {}, secret: {} };
  for (const [id, role] of Object.entries(roles)) db.docs.members[id] = { v: 1, rev: 1, data: { name: id.toUpperCase(), role, approved: true, status: 'actief', tribe: 1, joined: now - 30 * DAY, by: id, at: now - 30 * DAY } };
  db.docs.members.leeg = { v: 1, rev: 1, data: { name: 'LEEG', role: 'lid', approved: true, managed: true, status: 'actief', by: 'leeg', at: now } };
  db.docs.members.wacht = { v: 1, rev: 1, data: { name: 'WACHT', role: 'lid', approved: false, status: 'actief', by: 'wacht', at: now } };
  const me = (id, extra) => ({ id, ...db.docs.members[id].data, ...extra }), write = (who, op, extra) => applyOps(db, me(who, extra), [op]);
  const say = (who, to, body = SECRET, extra) => write(who, { op: 'set', col: 'dms', data: { to, body } }, extra).results[0].id;
  const put = (col, id, data) => { (db.docs[col] ||= {})[id] = { v: 1, rev: ++db.rev, data: { at: now, ...data } }; };
  const list = col => Object.entries(db.docs[col] || {}).filter(([, r]) => !r.del).map(([id, r]) => ({ ...r.data, id }));
  const sees = (who, extra) => JSON.stringify(syncState(db, me(who, extra), new URLSearchParams()));
  return { db, now, me, write, say, put, list, sees };
}

test('alleen de afzender en de ontvanger krijgen een privébericht, ook de leider niet', () => {
  const w = base(); w.say('luna', 'tor');
  assert.ok(w.sees('luna').includes(SECRET)); assert.ok(w.sees('tor').includes(SECRET));
  for (const who of ['lea', 'ida', 'wacht']) assert.ok(!w.sees(who).includes(SECRET), who);
  // Een dual speelt mee op het account, maar leest geen privéberichten en stuurt ze ook niet.
  const dual = { dualId: 'd1', role: 'lid' };
  assert.ok(!w.sees('luna', dual).includes(SECRET)); assert.ok(!w.sees('tor', dual).includes(SECRET));
  no(403, () => w.say('luna', 'tor', 'hoi', dual));
  // Ook een gewone vervolgronde verraadt niets: geen inhoud, geen gesprekspartner.
  const since = w.db.rev; w.say('tor', 'luna', SECRET + '!');
  const step = syncState(w.db, w.me('lea'), new URLSearchParams({ since: String(since), scope: 'lea.true.leider' }));
  assert.equal(step.reset, false); assert.deepEqual(step.changes, []);
});

test('logboek, back-up, archief en de Discord-weergave houden privéberichten buiten', async () => {
  const w = base(), id = w.say('luna', 'tor');
  w.write('tor', { op: 'set', col: 'dm_seen', data: { peer: 'luna', upto: Date.now() } });
  w.write('luna', { op: 'delete', col: 'dms', id }); w.say('luna', 'tor');
  assert.deepEqual(w.db.activity, []);
  const state = { ...w.db, auth: { u1: { memberId: 'lea' }, u2: { memberId: 'luna' } } };
  const team = { id: 't', world: 'x', revision: 1, owner_id: 'u1', trial_until: new Date(Date.now() + DAY).toISOString(), state };
  const copy = JSON.stringify(await dashboard({}, team, 'u1', 'backup', new URLSearchParams(), {}));
  assert.ok(copy.includes('LUNA')); assert.ok(!copy.includes(SECRET)); assert.ok(!copy.includes('"upto"'));
  const listed = col => Object.entries(w.db.docs[col] || {}).filter(([, r]) => !r.del).map(([k, r]) => ({ ...r.data, id: k }));
  assert.ok(!JSON.stringify(archiveOf(listed)).includes(SECRET));
});

test('je stuurt alleen als jezelf, naar een ander lid met een account', () => {
  const w = base();
  for (const to of ['luna', 'leeg', 'wacht', 'niemand', '']) assert.throws(() => w.say('luna', to), e => [400, 403].includes(e.status), to);
  no(400, () => w.say('luna', 'tor', '   ')); no(400, () => w.say('luna', 'tor', 'x'.repeat(DM.length + 1)));
  no(400, () => w.write('luna', { op: 'set', col: 'dms', data: { to: 'tor', body: 'hoi', by: 'lea', memberId: 'lea' } }));
  no(403, () => w.say('wacht', 'luna'));
  const id = w.say('luna', 'tor');
  assert.equal(w.list('dms')[0].by, 'luna');
  // Aanpassen kan niemand. Verwijderen kan alleen de afzender, ook de leider niet.
  no(403, () => w.write('luna', { op: 'merge', col: 'dms', id, data: { body: 'anders' } }));
  for (const who of ['tor', 'lea']) no(403, () => w.write(who, { op: 'delete', col: 'dms', id }));
  w.write('luna', { op: 'delete', col: 'dms', id });
  assert.equal(w.list('dms').length, 0); assert.ok(!JSON.stringify(w.db.docs.dms).includes(SECRET));
  assert.deepEqual(RULES.dms.manage, []); assert.ok(PRIVATE.includes('dms') && PRIVATE.includes('dm_seen'));
});

test('de leesmarkering loopt alleen vooruit en blijft tussen die twee', () => {
  const w = base(); w.say('luna', 'tor');
  const seen = w.write('tor', { op: 'set', col: 'dm_seen', data: { peer: 'luna', upto: Date.now() + DAY } }).results[0].id;
  const at = w.list('dm_seen')[0].upto;
  assert.ok(at <= Date.now(), 'niet in de toekomst');
  w.write('tor', { op: 'merge', col: 'dm_seen', id: seen, data: { upto: at - DAY } });
  assert.equal(w.list('dm_seen')[0].upto, at);
  no(409, () => w.write('tor', { op: 'set', col: 'dm_seen', data: { peer: 'luna', upto: at } }));
  no(403, () => w.write('luna', { op: 'merge', col: 'dm_seen', id: seen, data: { upto: at } }));
  no(403, () => w.write('tor', { op: 'merge', col: 'dm_seen', id: seen, data: { peer: 'lea' } }));
  const mark = w.list('dm_seen')[0];
  assert.deepEqual(['tor', 'luna', 'lea', 'ida'].map(who => visible(w.me(who), 'dm_seen', seen, mark)), [true, true, false, false]);
});

test('er is een grens per minuut, per gesprek en per afzender', () => {
  const w = base();
  for (let i = 0; i < DM.perMinute; i++) w.say('luna', 'tor', 'bericht ' + i);
  no(429, () => w.say('luna', 'tor')); w.say('tor', 'luna', 'ik mag nog wel');
  const v = base();
  for (let i = 0; i < DM.thread; i++) v.put('dms', 'oud' + i, { by: i % 2 ? 'luna' : 'tor', to: i % 2 ? 'tor' : 'luna', body: 'oud', at: v.now - DAY + i });
  for (let i = 0; i < 5; i++) v.put('dms', 'los' + i, { by: 'lea', to: 'ida', body: 'los', at: v.now - 2 * DAY });
  v.say('luna', 'tor', 'nieuw');
  const pair = v.list('dms').filter(m => m.body !== 'los');
  assert.equal(pair.length, DM.thread); assert.ok(!pair.some(m => m.id === 'oud0')); assert.ok(pair.some(m => m.body === 'nieuw'));
  assert.equal(v.list('dms').filter(m => m.body === 'los').length, 5, 'andere gesprekken blijven heel');
});

test('oude berichten en die van een verwijderd lid verdwijnen', () => {
  const w = base();
  w.put('dms', 'oud', { by: 'luna', to: 'tor', body: SECRET, at: w.now - (DM.days + 1) * DAY });
  w.put('dms', 'vers', { by: 'luna', to: 'lea', body: SECRET, at: w.now - DAY });
  w.put('dm_seen', 's1', { by: 'tor', peer: 'luna', upto: w.now }); w.put('dm_seen', 's2', { by: 'lea', peer: 'luna', upto: w.now });
  housekeep(w.db, w.now);
  assert.deepEqual([w.list('dms').map(m => m.id), w.list('dm_seen').map(m => m.id)], [['vers'], ['s2']]);
  w.write('lea', { op: 'delete', col: 'members', id: 'luna' });
  assert.deepEqual([w.list('dms'), w.list('dm_seen')], [[], []]);
});

test('gesprekken, ongelezen en gezien', () => {
  const rows = [{ id: 'a', by: 'x', to: 'me', body: '1', at: 10 }, { id: 'b', by: 'me', to: 'x', body: '2', at: 20 }, { id: 'c', by: 'x', to: 'me', body: '3', at: 30 }, { id: 'd', by: 'me', to: 'y', body: '4', at: 40 }, { id: 'e', by: 'p', to: 'q', body: 'vreemd', at: 50 }];
  const [y, x, ...rest] = threads(rows, [{ by: 'me', peer: 'x', upto: 10 }, { by: 'x', peer: 'me', upto: 25 }], 'me');
  assert.deepEqual([y.peer, y.unread, y.readId, x.peer, x.unread, x.readId, x.last.id, rest.length], ['y', 0, '', 'x', 1, 'b', 'c', 0]);
  const t0 = Date.parse('2026-03-01T23:58:00Z'), b = blocks([{ by: 'x', at: t0 }, { by: 'x', at: t0 + MIN }, { by: 'x', at: t0 + 3 * MIN }, { by: 'me', at: t0 + 4 * MIN }]);
  assert.deepEqual(b.map(k => [k.first, k.rows.length]), [[true, 2], [true, 1], [false, 1]]);
});

test('webadressen en coördinaten worden een link, de rest blijft tekst', () => {
  assert.deepEqual(pieces('Kijk op https://ts1.travian.com/a?b=1&c=2. Of (12|-7), en 999|3'), [{ text: 'Kijk op ' }, { link: 'https://ts1.travian.com/a?b=1&c=2' }, { text: '. Of ' }, { x: 12, y: -7, text: '(12|-7)' }, { text: ', en 999|3' }]);
  assert.deepEqual(pieces('javascript:alert(1) <b>'), [{ text: 'javascript:alert(1) <b>' }]);
  assert.ok(!pieces('https://x.nl/"onclick="a').some(p => p.link?.includes('"')));
});

test('een pushmelding noemt wie, nooit wat, en komt niet als je al las', async () => {
  const w = base(), at = w.now - 5 * MIN, on = [...PUSH_DEFAULT];
  const get = (id, lang = 'nl', kinds = on) => [...alerts(viewOf(w.db, null, w.now, 'x', 'nl').as(lang), id, kinds, w.now - 60 * MIN)].filter(a => a.kind === 'dm' || a.key.startsWith('dm:'));
  w.put('dms', 'm1', { by: 'luna', to: 'tor', body: SECRET, at }); w.put('dms', 'm2', { by: 'luna', to: 'tor', body: SECRET, at: at + 1000 });
  const [a, ...more] = get('tor');
  assert.equal(more.length, 0); assert.match(a.title, /LUNA/); assert.match(a.body, /2/); assert.equal(a.url, '#berichten/luna');
  for (const lang of ['nl', 'en', 'de', 'it', 'es']) { const text = JSON.stringify(get('tor', lang)); assert.ok(!text.includes(SECRET)); assert.ok(!/push\.|\{n/.test(text), lang); }
  for (const id of ['luna', 'lea', 'ida']) assert.equal(get(id).length, 0, id);
  assert.equal(get('tor', 'nl', ['attack']).length, 0, 'uitgezet');
  w.put('dm_seen', 's', { by: 'tor', peer: 'luna', upto: at + 1000 }); assert.equal(get('tor').length, 0, 'gelezen');
  w.put('dms', 'm3', { by: 'luna', to: 'tor', body: SECRET, at: w.now - 5000 }); assert.equal(get('tor').length, 0, 'eerst even wachten');
});

test('het apparaat van een dual krijgt geen meldingen over privéberichten', async () => {
  const w = base(), sub = { endpoint: 'https://fcm.googleapis.com/send/1', keys: { p256dh: newKeys().pub, auth: Buffer.alloc(16, 1).toString('base64url') } };
  const state = { ...w.db, secret: {}, auth: { u1: { memberId: 'luna' }, u2: { memberId: 'luna', dualId: 'd1', label: 'Max' } } };
  const team = { id: 't', revision: 1, trial_until: new Date(Date.now() + DAY).toISOString(), state }, opt = { save: async () => {} };
  const own = await pushApi({}, team, 'u1', { action: 'on', sub }, opt), dual = await pushApi({}, team, 'u2', { action: 'on', sub: { ...sub, endpoint: sub.endpoint + '2' }, kinds: ['dm', 'attack'] }, opt);
  assert.ok(own.devices[0].on.includes('dm')); assert.deepEqual(dual.devices[0].on, ['attack']);
});

test('alle teksten bestaan in vijf talen', () => {
  const keys = Object.keys(catalogs.nl).filter(k => /^dm\.|^push\.(dm|k\.dm)/.test(k));
  assert.ok(keys.length > 25);
  for (const lang of ['en', 'de', 'it', 'es']) for (const k of keys) assert.ok(catalogs[lang][k]?.trim(), lang + ' ' + k);
});
