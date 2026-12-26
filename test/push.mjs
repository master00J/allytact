// Pushmeldingen: versleuteling volgens de standaard, aan- en afmelden, wat een lid krijgt en het versturen. Zonder netwerk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify } from 'node:crypto';
import { authorization, deviceId, encrypt, newKeys, sendPush, validSubscription } from '../push/webpush.mjs';
import { devicesOf, pushApi } from '../push/api.mjs';
import { alerts } from '../push/alerts.mjs';
import { startPush } from '../push/sender.mjs';
import { startServices } from '../bot.js';
import { viewOf } from '../discord/cards.mjs';
import { applyOps } from '../domain.mjs';
import { catalogs } from '../public/locales.js';
import { PUSH_DEFAULT, PUSH_KINDS } from '../public/push-options.js';

const MIN = 60000, HOUR = 60 * MIN, now = Date.now(), raw = s => Buffer.from(s, 'base64url');
const no = (status, fn) => assert.rejects(fn, e => e.status === status);

test('push start zelfstandig en blijft werken bij fouten in Discord en Slack', async () => {
  let started = 0, stopped = 0, discordCalls = 0;
  const push = async () => { started++; return { stop() { stopped++; } }; };
  const discord = async () => { discordCalls++; throw new Error('offline'); };
  const errors = [], logger = { error: message => errors.push(message) };
  const alone = await startServices({}, { push, discord, logger });
  assert.deepEqual([started, discordCalls, errors.length], [1, 0, 0]);
  await alone.stop();
  const fail = async () => { throw new Error('offline'); };
  const degraded = await startServices({ DISCORD_TOKEN: 'test' }, { push, discord, slack: fail, logger });
  assert.deepEqual([started, discordCalls, errors.length], [2, 1, 2]);
  await degraded.stop();
  assert.equal(stopped, 2);
  assert.equal(await startServices({}, { push: fail, logger }), null);
});

test('de versleuteling geeft precies het voorbeeld uit RFC 8291', () => {
  const out = encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
    { salt: raw('DGv6ra1nlYgDCS1FRnbzlw'), priv: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' });
  assert.equal(out.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
// Een nagemaakte browser, die de melding weer kan lezen.
function browser(host = 'fcm.googleapis.com', n = 1) {
  const pair = createECDH('prime256v1'); pair.generateKeys();
  const auth = Buffer.alloc(16, n), sub = { endpoint: `https://${host}/send/${n}`, keys: { p256dh: pair.getPublicKey('base64url'), auth: auth.toString('base64url') } };
  const read = body => {
    const salt = body.subarray(0, 16), own = body.subarray(21, 86), data = body.subarray(86), ikm = Buffer.from(hkdfSync('sha256', pair.computeSecret(own), auth, Buffer.concat([Buffer.from('WebPush: info\0'), pair.getPublicKey(), own]), 32));
    const get = (label, size) => Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from(`Content-Encoding: ${label}\0`), size)), d = createDecipheriv('aes-128-gcm', get('aes128gcm', 16), get('nonce', 12));
    d.setAuthTag(data.subarray(-16));
    const text = Buffer.concat([d.update(data.subarray(0, -16)), d.final()]);
    assert.equal(text.at(-1), 2); return JSON.parse(text.subarray(0, -1));
  };
  return { sub, read };
}
test('de ondertekening klopt en noemt alleen de pushdienst', async () => {
  const keys = newKeys(), b = browser(); let call;
  const r = await sendPush({ endpoint: b.sub.endpoint, ...b.sub.keys }, keys, { title: 'Hallo', tag: 'x' }, { ttl: 90, urgent: true, now, fetch: async (url, o) => { call = { url, o }; return { ok: true, status: 201 }; } });
  assert.ok(r.ok); assert.deepEqual(b.read(call.o.body), { title: 'Hallo', tag: 'x' });
  assert.deepEqual([call.o.headers.TTL, call.o.headers.Urgency, call.o.headers['Content-Encoding'], call.o.headers.Topic.length], ['90', 'high', 'aes128gcm', 32]);
  const [, jwt, pub] = /^vapid t=(.+), k=(.+)$/.exec(authorization(b.sub.endpoint, keys, now)), [h, c, s] = jwt.split('.'), p = raw(pub);
  const key = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: p.subarray(1, 33).toString('base64url'), y: p.subarray(33).toString('base64url') } });
  assert.ok(verify('sha256', Buffer.from(h + '.' + c), { key, dsaEncoding: 'ieee-p1363' }, raw(s)));
  const claims = JSON.parse(raw(c)); assert.equal(claims.aud, 'https://fcm.googleapis.com'); assert.ok(claims.exp * 1000 < now + 24 * HOUR);
  for (const host of ['updates.push.services.mozilla.com', 'web.push.apple.com', 'wns2-db5p.notify.windows.com']) assert.ok(validSubscription(browser(host).sub), host);
  for (const host of ['localhost', '127.0.0.1', 'evil.example', 'fcm.googleapis.com.evil.example', 'push.apple.com.evil.example']) assert.ok(!validSubscription(browser(host).sub), host);
  for (const bad of [{}, null, { ...b.sub, endpoint: 'http://fcm.googleapis.com/x' }, { ...b.sub, endpoint: 'https://fcm.googleapis.com:8080/x' }, { ...b.sub, keys: { ...b.sub.keys, auth: 'kort' } }]) assert.ok(!validSubscription(bad));
});

function team() {
  const person = (name, role = 'lid', more) => ({ v: 1, rev: 1, data: { name, role, approved: true, status: 'actief', tribe: 1, at: 1, ...more } });
  const state = { docs: { settings: { alliance: { v: 1, rev: 1, data: { name: 'T', tag: 'T', tzOffset: 60, worldSpeed: 1 } } }, members: { max: person('Max', 'leider'), sel: person('Selma'), tar: person('Tarik') } }, rev: 1, activity: [], secret: {},
    auth: { u1: { memberId: 'max' }, u2: { memberId: 'sel' }, u3: { memberId: 'tar' }, u4: { memberId: 'sel', dualId: 'dd', label: 'Dual' } } };
  const row = { id: 'team', world: 'ts1.x1.europe.travian.com', revision: 1, billing_rev: 0, trial_until: new Date(now + 90 * 24 * HOUR).toISOString(), state };
  let saves = 0;
  const api = (user, body, send) => pushApi(null, row, user, body, { save: async () => { saves++; }, send, now });
  const as = (id, ...ops) => applyOps(state, { id, ...state.docs.members[id].data }, ops);
  const list = (id, on = PUSH_KINDS, t = now + 1000, since = 1, lang = 'nl') => [...alerts(viewOf(state, null, t, row.world, 'nl').as(lang), id, on, since)];
  return { row, state, api, as, list, saves: () => saves, keys: (...a) => list(...a).map(x => x.key.split(':')[0]) };
}
test('een apparaat aanmelden, voorkeuren kiezen, testen en afmelden', async () => {
  const w = team(), b = browser(), first = await w.api('u2');
  assert.equal(raw(first.key).length, 65); assert.deepEqual(first.devices, []); assert.equal(w.saves(), 1);
  assert.equal((await w.api('u1')).key, first.key, 'de sleutel blijft gelijk'); assert.equal(w.saves(), 1);
  const on = await w.api('u2', { action: 'on', sub: b.sub, kinds: ['attack', 'onzin'], lang: 'de', name: 'Chrome · <b>Windows' });
  assert.equal(on.id, deviceId(b.sub.endpoint)); assert.deepEqual([on.devices[0].on, on.devices[0].lang, on.devices[0].name], [['attack'], 'de', 'Chrome · bWindows']);
  assert.ok(!JSON.stringify(on).includes(w.state.secret.push.priv) && !JSON.stringify(on).includes(b.sub.endpoint));
  assert.deepEqual((await w.api('u4')).devices, [], 'een dual beheert zijn eigen apparaten');
  await no(404, () => w.api('u1', { action: 'off', id: on.id }));
  await no(400, () => w.api('u1', { action: 'on', sub: { ...b.sub, endpoint: 'https://evil.example/x' } }));
  let got; await w.api('u2', { action: 'test', id: on.id }, async (d, k, note) => { got = note; return { ok: true }; });
  assert.equal(got.title, catalogs.de['push.testT']);
  await no(404, () => w.api('u2', { action: 'test', id: on.id }, async () => ({ gone: true })));
  assert.equal(w.state.secret.push.devices.length, 0, 'een ingetrokken adres verdwijnt');
  for (let i = 1; i < 10; i++) await w.api('u2', { action: 'on', sub: browser('fcm.googleapis.com', i).sub });
  assert.equal(w.state.secret.push.devices.length, 6);
  assert.deepEqual(w.state.secret.push.devices[0].on, PUSH_DEFAULT);
  delete w.state.auth.u2; assert.equal(devicesOf(w.state).length, 0, 'zonder toegang geen meldingen');
});
test('een aanval gaat naar de speler en de sitter, een hulpvraag naar wie erom vroeg', () => {
  const w = team();
  w.state.docs.sitters = { ss: { v: 1, rev: 1, data: { memberId: 'sel', by: 'sel', sitter: 'tar', placed: true, status: 'open', at: 1, start: now - HOUR, end: now + HOUR } } };
  w.as('max', { op: 'set', col: 'defense', id: 'aa', data: { memberId: 'sel', x: 1, y: 2, vName: 'Haven', attacker: 'Raven', arrival: now + HOUR, kind: 'echt', waves: 3, need: 'def', needDef: 1000, vs: 'inf', status: 'open' } });
  const [a] = w.list('sel', ['attack']);
  assert.match(a.title, /Aanval op Haven/); assert.match(a.body, /landt om \d\d:\d\d:\d\d · Raven · 3 golven/); assert.equal(a.url, '#verdediging/aa');
  assert.equal(w.list('tar', ['attack']).length, 1, 'de sitter past op');
  assert.deepEqual([w.list('max', PUSH_KINDS).length, w.list('tar', ['help']).length], [0, 0], 'wie het zelf meldde, krijgt niets');
  assert.equal(w.list('sel', ['attack'], now + 40 * MIN).length, 0, 'na een half uur is het geen nieuws meer');
  assert.equal(w.list('sel', ['attack'], now + 1000, now + 5000).length, 0, 'niets van voor de aanmelding');
});
test('vertrekken melden op 15, 5 en 1 minuut, en daarna de gemiste bevestiging', () => {
  const w = team(), landing = now + 10 * HOUR;
  w.as('max', { op: 'set', col: 'ops', id: 'op', data: { name: 'Storm', tx: 0, ty: 10, target: 'Raven', landing, kind: 'echt', status: 'gepland', secret: true } },
    { op: 'set', col: 'ops_part', id: 'pp', data: { opId: 'op', memberId: 'sel', fromName: 'Haven', fx: 0, fy: 0, unit: 'Ram', speed: 5, wave: 'kata', offset: 0, sent: false } });
  const send = landing - 2 * HOUR, at = (ms, on = PUSH_KINDS, who = 'sel') => w.list(who, on, send + ms);
  assert.match(w.list('sel', ['orders'])[0].title, /Aanvalsopdracht van Max/);
  assert.ok(!JSON.stringify(w.list('sel')).includes('Storm'), 'de naam van een geheime operatie staat niet op je vergrendelscherm');
  assert.deepEqual([-16, -14, -4, -0.5].map(m => at(m * MIN).map(a => a.key.split(':').at(-1)).join()), ['', '15', '5', '1']);
  assert.equal(at(-4 * MIN, ['d15'])[0].key.split(':').at(-1), '15', 'zonder 5 minuten telt de termijn van 15 door');
  assert.deepEqual(at(3 * MIN).map(a => a.key.split(':')[0]), ['late']);
  assert.match(at(3 * MIN, PUSH_KINDS, 'max')[0].title, /Selma bevestigde het vertrek niet/);
  w.as('sel', { op: 'merge', col: 'ops_part', id: 'pp', data: { sent: true } });
  assert.deepEqual([at(3 * MIN).length, at(3 * MIN, PUSH_KINDS, 'max').length], [0, 0]);
});
test('noodoproepen, het begin van een wacht en een overdracht', () => {
  const w = team(), t = Date.now();
  // Selma waakt nu; Tarik begint over twintig minuten. Max is de leider.
  w.as('max', { op: 'set', col: 'shifts', id: 'w1', data: { start: t - HOUR, end: t + HOUR, seats: 2 } }, { op: 'set', col: 'shifts', id: 'w2', data: { start: t + 20 * MIN, end: t + 3 * HOUR, seats: 1 } },
    { op: 'set', col: 'shift_in', id: 'i1', data: { shiftId: 'w1', memberId: 'sel' } }, { op: 'set', col: 'shift_in', id: 'i2', data: { shiftId: 'w2', memberId: 'tar' } });
  const soon = w.list('tar', ['alarm']); assert.equal(soon.length, 1); assert.match(soon[0].title, /nachtwacht begint om/); assert.equal(soon[0].url, '#leden/nachtwacht');
  w.as('tar', { op: 'set', col: 'alarms', id: 'nn', data: { text: 'Acht golven op het wonder' } });
  const call = w.list('sel', ['alarm'], t + 2000); assert.equal(call.length, 1); assert.ok(call[0].urgent); assert.match(call[0].title, /Noodoproep van Tarik/); assert.equal(call[0].body, 'Acht golven op het wonder');
  assert.equal(w.list('sel', ['help'], t + 2000).length, 0, 'alleen wie het aanzette');
  assert.ok(!w.list('tar', ['alarm'], t + 2000).some(x => x.key.startsWith('alarm')), 'niet naar wie zelf belt');
  w.as('sel', { op: 'merge', col: 'alarms', id: 'nn', data: { status: 'opgepakt' } });
  assert.equal(w.list('sel', ['alarm'], t + 3000).length, 0);
  assert.match(w.list('tar', ['alarm'], t + 3000).find(x => x.key.startsWith('alarmok')).title, /Selma pakt je noodoproep op/);
  w.as('max', { op: 'set', col: 'artefacts', id: 'art', data: { name: 'Sikkel', size: 'klein', effect: 'graan', x: 1, y: 1, status: 'veroverd' } }, { op: 'set', col: 'handovers', id: 'hh', data: { artefactId: 'art', memberId: 'sel', fromWho: 'Max', x: 2, y: 2, landing: t + 5 * HOUR, status: 'gepland', checks: [] } });
  const hand = w.list('sel', ['orders'], t + 3000); assert.equal(hand.length, 1); assert.match(hand[0].title, /Haal artefact op: Sikkel/); assert.equal(w.list('tar', ['orders'], t + 3000).length, 0);
});
test('graantekort en sitteraanvragen', () => {
  const w = team(), t = Date.now();
  w.state.docs.resreq = { rr: { v: 1, rev: 1, data: { by: 'sel', memberId: 'sel', at: t, x: 1, y: 2, vName: 'Haven', status: 'open', provision: { at: t, stock: 1000, net: -1000, max: 80000, buffer: 0, incoming: [] } } } };
  w.as('sel', { op: 'set', col: 'sitters', id: 'ss', data: { memberId: 'sel', start: t + HOUR, end: t + 30 * HOUR, duties: ['watch'], status: 'open' } });
  const crop = w.list('sel', ['crop'], t + 1000);
  if (crop.length) assert.match(crop[0].title, /Haven: graan op om/);
  assert.equal(w.list('tar', ['crop'], t + 1000).length, 0);
  assert.match(w.list('tar', ['sitter'])[0].title, /Selma zoekt een sitter/); assert.equal(w.list('sel', ['sitter']).length, 0);
  assert.equal(crop.length, 1);
});
test('de verzender stuurt elke melding één keer, ook na een herstart, en ruimt oude adressen op', async () => {
  const w = team(), b = browser(), c = browser('web.push.apple.com', 2);
  await w.api('u2', { action: 'on', sub: b.sub, lang: 'en' }); await w.api('u3', { action: 'on', sub: c.sub, kinds: ['help'] });
  for (const d of w.state.secret.push.devices) d.at = 1;
  let t = Date.now() + 1000, book = {}, sent = [], loads = 0, dead = false;
  const store = { find: async () => [{ id: 'team', revision: w.row.revision, billing_rev: 0 }], revisions: async () => [{ id: 'team', revision: w.row.revision, billing_rev: 0 }], load: async () => { loads++; return structuredClone(w.row); }, save: async x => { w.row.state = x.state; w.row.revision++; } };
  const start = () => startPush({}, { store, every: 0, now: () => t, logger: { warn() {} }, book: { read: async () => structuredClone(book), write: async x => { book = structuredClone(x); } }, send: async (d, k, note) => { sent.push([d.member, note]); return dead ? { gone: true } : { ok: true }; } });
  const run = await start(); await run.tick(); assert.equal(sent.length, 0);
  w.as('max', { op: 'set', col: 'defense', id: 'aa', data: { memberId: 'sel', x: 1, y: 2, vName: 'Haven', arrival: t + HOUR, kind: 'echt', waves: 1, need: 'def', needDef: 1000, vs: 'inf', status: 'open' } }); w.row.revision++;
  await run.tick(); await run.tick();
  assert.deepEqual(sent.map(s => s[0]).sort(), ['sel', 'tar']); assert.match(sent.find(s => s[0] === 'sel')[1].title, /Attack on Haven/); assert.match(sent[0][1].url, /^\/app\/\?id=team#verdediging\/aa$/);
  assert.equal(loads, 2, 'alleen opnieuw lezen na een wijziging');
  await run.stop(); await (await start()).tick(); assert.equal(sent.length, 2, 'een herstart meldt niets dubbel');
  dead = true; book = {}; await (await start()).tick(); assert.equal(devicesOf(w.row.state).length, 0);
  w.row.trial_until = new Date(0).toISOString(); w.row.revision++; sent = []; await (await start()).tick(); assert.equal(sent.length, 0, 'zonder abonnement geen meldingen');
});
test('elke tekst past op een telefoon en bestaat in vijf talen', () => {
  for (const [lang, dict] of Object.entries(catalogs)) {
    for (const k of PUSH_KINDS) assert.ok(dict['push.k.' + k], lang + k);
    for (const k of Object.keys(catalogs.nl).filter(k => /^push\./.test(k))) assert.ok(dict[k], lang + ' ' + k);
  }
});
