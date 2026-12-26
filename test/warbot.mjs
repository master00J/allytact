// /oorlog in Discord: situatie, planning, vrije verdediging, nachtwacht, vijandprofiel, gereed, tekorten en noodoproep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOps } from '../domain.mjs';
import { viewOf } from '../discord/cards.mjs';
import { deliveries } from '../discord/plan.mjs';
import { fresh, respond } from '../discord/respond.mjs';
import { BOT_LANGS } from '../discord/text.mjs';
import { WAR_TEXT } from '../discord/text-war.mjs';
import { responders } from '../discord/warroom.mjs';
import { WAR_COMMANDS } from '../public/discord-options.js';
import { troopFields } from '../public/calc.js';
import { troopBookings, defenceSources } from '../public/war.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, now = Date.now();
const roles = { lea: 'leider', ida: 'verdedigingsleider', max: 'aanvalsleider', finn: 'diplomaat', luna: 'lid', tor: 'lid' };
const village = (x, y, id, name, uid, player, tag, pop, region) => [x, y, 2, id, name, uid, player, 7, tag, pop, false, ...(region ? [region] : [])];
const world = { day: '2026-01-01', villages: [village(18, -6, 1, 'Toren', 900, 'Raven', 'RAV', 900), village(20, -6, 2, 'Muur', 900, 'Raven', 'RAV', 600), village(3, 3, 3, 'Stad', 50, 'Ander', '', 100)], growth: { 900: { pop: 1500, d1: 10, d7: 120 } } };
function make(more = {}) {
  const c = { ...fresh(), enabled: true, guildId: 'g', lang: 'nl', links: {} };
  const db = { rev: 1, docs: { settings: { alliance: { v: 1, rev: 1, data: { name: 'Legio', tzOffset: 0, worldSpeed: 1, checklist: {} } } }, members: {} }, activity: [], auth: {}, secret: {}, discord: c };
  for (const [id, role] of Object.entries(roles)) {
    db.docs.members[id] = { v: 1, rev: 1, data: { name: id[0].toUpperCase() + id.slice(1), role, approved: true, status: 'actief', tribe: 1, by: id, at: now - DAY, villages: [{ x: roles[id] === 'lid' ? -5 : 5, y: 2, name: 'Dorp' }] } };
    c.links['u-' + id] = { memberId: id, name: id, at: 1, dm: now - DAY };
  }
  const put = (col, id, data) => { (db.docs[col] ||= {})[id] = { v: 1, rev: ++db.rev, data: { by: 'ida', at: now - HOUR, ...data } }; };
  const view = (at = now, lang = 'nl') => viewOf(db, world, at, 'ts1.x1.example.com', lang);
  const call = (id, cmd, args = {}, lang = 'nl', extra = {}) => respond({ id: 'i' + Math.random(), guildId: 'g', userId: 'u-' + id, name: id, locale: lang, roles: [], cmd, args, ...extra },
    { db, c, v: view(now, lang), now, codes: new Map(), limited: new Map(), once: () => true, save() {}, changed() {}, wrote() {} });
  const press = (id, key, lang) => call(id, undefined, {}, lang, { key });
  const text = r => r.embeds[0].title + '\n' + r.embeds[0].description, buttons = r => r.components.flatMap(row => row.components);
  const jobs = (at = now, extra = {}) => [...deliveries(view(at), { ...c, ...extra })];
  Object.assign(c, more);
  return { db, c, put, view, call, press, text, buttons, jobs, list: col => Object.entries(db.docs[col] || {}).filter(([, r]) => !r.del).map(([id, r]) => ({ ...r.data, id })), write: (id, ...ops) => applyOps(db, { id, ...db.docs.members[id].data }, ops) };
}
const attack = { memberId: 'luna', by: 'luna', x: -5, y: 2, vName: 'Dorp', arrival: now + 3 * HOUR, status: 'open', needDef: 60000, vs: 'inf', waves: 4, attacker: 'Raven', ax: 18, ay: -6 };

test('de situatie toont oproepen, tekort, graan, wacht en operaties, maar een geheime operatie alleen aan de aanvoerders', () => {
  const w = make();
  assert.match(w.text(w.call('luna', 'nu')), /Er zijn geen open oproepen\.[\s\S]*Nu houdt niemand de wacht/);
  w.put('defense', 'd1', attack);
  w.put('defense_resp', 'r1', { callId: 'd1', memberId: 'tor', sent: false, sendAt: now - HOUR, eta: now + HOUR, units: 5, fx: 1, fy: 1 });
  w.put('supply', 's1', { name: 'Wonder', vName: 'WW', x: 0, y: 1, kind: 'ww', status: 'actief', provision: { at: now, stock: 1000, max: 9000, net: -500, buffer: 0, incoming: [] } });
  w.put('ops', 'o1', { name: 'Storm', tx: 9, ty: 9, target: 'Doel', landing: now + 5 * HOUR, secret: true, crew: [] });
  w.put('shifts', 'nu', { start: now - HOUR, end: now + HOUR, seats: 2 }); w.put('shift_in', 'a', { shiftId: 'nu', memberId: 'tor' });
  const lid = w.text(w.call('luna', 'nu')), chief = w.text(w.call('max', 'nu'));
  assert.match(lid, /Open oproepen: \*\*1\*\* · golven: \*\*4\*\*/);
  assert.match(lid, /Nog 60\.000 verdediging tegen infanterie/);
  assert.match(lid, /WW \(0\|1\): graan op/);
  assert.match(lid, /Niet bevestigde vertrekken: \*\*1\*\*/);
  assert.match(lid, /Nu op wacht: Tor/);
  assert.ok(!/Operaties/.test(lid) && /Operaties: \*\*1\*\*/.test(chief) && !/Storm|Doel/.test(chief));
});
test('de planning zet alle persoonlijke opdrachten op volgorde', () => {
  const w = make();
  assert.match(w.text(w.call('tor', 'planning')), /staat niets voor je klaar/);
  w.put('defense', 'd1', attack);
  w.put('defense_resp', 'r1', { callId: 'd1', memberId: 'tor', sent: false, sendAt: now + 2 * HOUR, eta: now + 3 * HOUR, units: 5, fx: 1, fy: 1 });
  w.put('orders', 'o1', { callId: 'd1', memberId: 'tor', to: 'tor', fromName: 'Haven', fx: 2, fy: 2, sendAt: now + HOUR, eta: now + 2 * HOUR, status: 'open' });
  w.put('shifts', 's1', { start: now + 4 * HOUR, end: now + 7 * HOUR, seats: 1 }); w.put('shift_in', 'a', { shiftId: 's1', memberId: 'tor' });
  w.put('sitters', 'z1', { memberId: 'luna', sitter: 'tor', start: now + 5 * HOUR, end: now + DAY, status: 'open' });
  w.put('artefacts', 'art', { name: 'Laarzen' }); w.put('handovers', 'h1', { artefactId: 'art', memberId: 'tor', x: 4, y: 4, landing: now + 6 * HOUR, status: 'gepland' });
  w.put('tasks', 't1', { title: 'Muur bouwen', assignee: 'tor' }); w.put('tasks', 't2', { title: 'Van een ander', assignee: 'luna' });
  const reply = w.call('tor', 'planning'), text = w.text(reply), order = ['Opdracht van Ida', 'Dorp (-5|2)', 'Nachtwacht tot', 'Sitter voor Luna', 'Laarzen', 'Muur bouwen'].map(s => text.indexOf(s));
  assert.ok(order.every((n, i) => n > (order[i - 1] ?? -1)), order.join());
  assert.ok(!text.includes('Van een ander'));
  assert.deepEqual(w.buttons(reply).map(b => b.custom_id), ['ah:pagina:verdediging:0', 'ah:pagina:taken:0']);
});
test('vrije verdediging per regio is voor de aanvoerders, een lid ziet alleen de eigen troepen', () => {
  const w = make(), u = n => troopFields(1, [0, n, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.match(w.text(w.call('ida', 'versterkingen')), /geen vrije verdediging/);
  w.put('troops', 't1', { memberId: 'max', by: 'max', x: 5, y: 2, vName: 'Dorp', available: true, ...u(1000) });
  w.put('troops', 't2', { memberId: 'tor', by: 'tor', x: -5, y: 2, vName: 'Dorp', available: true, ...u(400) });
  w.put('troops', 't3', { memberId: 'luna', by: 'luna', x: -6, y: 2, vName: 'Oud', available: true, at: now - 5 * DAY, ...u(900) });
  const chief = w.text(w.call('ida', 'versterkingen')), lid = w.text(w.call('tor', 'versterkingen'));
  assert.match(chief, /\*\*Noordoost\*\* · 1\.000 verdedigers in 1 dorpen[\s\S]*65\.000 tegen infanterie[\s\S]*Max 1\.000[\s\S]*Noordwest[\s\S]*Tor 400[\s\S]*Niet meegeteld: 1/);
  assert.ok(lid.includes('400 verdedigers') && !lid.includes('1.000') && !/Max|Luna/.test(lid));
  // Wat al naar een wereldwonderdorp is beloofd, staat niet nog eens klaar.
  w.put('supply', 's1', { name: 'WW', x: 0, y: 1, kind: 'ww', status: 'actief' }); w.put('garrison', 'g1', { supplyId: 's1', memberId: 'max', fx: 5, fy: 2, units: 300, status: 'gepland', at: now });
  assert.match(w.text(w.call('ida', 'versterkingen')), /Noordoost\*\* · 700 verdedigers/);
});
test('de verdeler en Discord reserveren dezelfde wereldwonderverdediging na een verse opgave', () => {
  const w = make();
  w.put('supply', 'ww', { kind: 'ww', status: 'actief', x: 0, y: 1 });
  w.put('troops', 't', { memberId: 'max', x: 5, y: 2, available: true, upd: now - MIN, ...troopFields(1, [0, 1000]) });
  const check = (expected, extra) => {
    w.put('garrison', 'g', { supplyId: 'ww', memberId: 'max', fx: 5, fy: 2, units: 800, status: 'gepland', ...extra });
    const bookings = troopBookings(w.list, { now });
    const [s] = defenceSources(w.list('troops'), { people: w.view().people, bookings, now });
    assert.equal(s.amount, expected);
    assert.ok(w.text(w.call('ida', 'versterkingen')).includes('Max ' + expected.toLocaleString('nl-NL')));
  };
  check(200, { u2: 800 });
  check(200, {});
  check(200, { status: 'aanwezig', arrivedAt: now });
  check(1000, { status: 'aanwezig', arrivedAt: now - HOUR });
  check(1000, { status: 'weg' });
  check(1000, { until: now - MIN });
});
test('de nachtwacht: opgeven en afmelden met een knop, een volle dienst heeft geen knop', () => {
  const w = make();
  assert.match(w.text(w.call('luna', 'nachtwacht')), /Er staan geen diensten klaar/);
  w.put('shifts', 'een', { start: now + 2 * HOUR, end: now + 5 * HOUR, seats: 2 }); w.put('shifts', 'twee', { start: now + 5 * HOUR, end: now + 8 * HOUR, seats: 1 }); w.put('shift_in', 'a', { shiftId: 'twee', memberId: 'tor' });
  const ids = r => w.buttons(r).map(b => b.custom_id);
  assert.deepEqual(ids(w.call('luna', 'nachtwacht')), ['ah:shift:een:0:take']);
  assert.match(w.text(w.press('luna', 'ah:shift:een:0:take')), /Je staat op wacht/);
  assert.deepEqual(w.list('shift_in').map(r => r.memberId), ['tor', 'luna']);
  w.press('luna', 'ah:shift:een:0:take');
  assert.equal(w.list('shift_in').length, 2, 'twee keer klikken telt één keer');
  assert.deepEqual(ids(w.call('luna', 'nachtwacht')), ['ah:shift:een:0:drop']);
  assert.throws(() => w.press('luna', 'ah:shift:twee:0:take'), /al vol/);
  assert.match(w.text(w.press('luna', 'ah:shift:een:0:drop')), /afgemeld/);
  assert.equal(w.list('shift_in').length, 1);
  // Vlak voor de dienst krijgt wie waakt een bericht.
  const soon = w.jobs(now + 4 * HOUR + 40 * MIN).filter(j => j.key.includes(':shift:'));
  assert.deepEqual(soon.map(j => j.uid), ['u-tor']);
});
test('het vijandprofiel scheidt bevestigd van schatting en toont nooit een persoonlijk rapport', () => {
  const w = make(), army = { u1: 2400, u3: 900 };
  w.put('intel', 'i1', { x: 18, y: -6, vName: 'Toren', player: 'Raven', uid: 900, tribe: 2, side: 'army', kind: 'battle', seen: now - HOUR, ...army });
  w.put('intel', 'i2', { x: 20, y: -6, vName: 'Muur', player: 'Raven', uid: 900, tribe: 2, side: 'home', kind: 'scout', personal: true, by: 'luna', seen: now - HOUR, wall: 17, u2: 5000 });
  for (const i of [1, 2, 3]) w.put('defense', 'd' + i, { ...attack, ax: 20, ay: -6, arrival: Date.parse('2026-01-0' + i + 'T03:00:00Z') });
  const text = w.text(w.call('finn', 'vijand', { speler: 'raven' }));
  assert.match(text, /^Raven · RAV\n/);
  assert.match(text, /Inwoners: \*\*1\.500\*\* · week: \+120/);
  assert.match(text, /Toren \(18\|-6\)\*\* · ⚔️ offensief · bevestigd/);
  assert.match(text, /Muur \(20\|-6\)\*\* · ⚔️ offensief · schatting/);
  assert.match(text, /Aanvallen op ons: \*\*3\*\* · meestal 00–04 uur \(100%\) · schatting/);
  assert.ok(!text.includes('muur 17'));
  assert.equal(w.text(w.call('finn', 'vijand', { speler: '(18|-6)' })), text);
  assert.match(w.text(w.call('finn', 'vijand', { speler: 'Ander' })), /nog niets genoteerd/);
  assert.match(w.text(w.call('finn', 'vijand', { speler: 'Bestaat niet' })), /niet op de dagkaart/);
  const pick = q => respond({ userId: 'u-luna', guildId: 'g', cmd: 'vijand', autocomplete: { field: 'speler', input: q } }, { db: w.db, c: w.c, v: w.view(), now });
  assert.deepEqual([pick('rav'), pick('zzz')], [[{ name: 'Raven · RAV', value: 'Raven' }], []]);
});
test('gereed bevestigt alleen de eigen golven, ook van een geheime operatie', () => {
  const w = make(), part = { fx: 1, fy: 1, fromName: 'Dorp', speed: 6, exact: 3600, wave: 'opruimen', secret: true, by: 'max' };
  assert.match(w.text(w.call('tor', 'gereed')), /geen golf/);
  w.put('ops', 'o1', { name: 'Storm', group: 'grp', tx: 9, ty: 9, target: 'A', landing: now + 5 * HOUR, secret: true, crew: ['tor'], by: 'max' }); w.put('ops', 'o2', { name: 'Storm', group: 'grp', tx: 8, ty: 9, target: 'B', landing: now + 6 * HOUR, by: 'max' });
  w.put('ops_part', 'p1', { ...part, opId: 'o1', memberId: 'tor' }); w.put('ops_part', 'p2', { ...part, opId: 'o2', memberId: 'tor' }); w.put('ops_part', 'p3', { ...part, opId: 'o1', memberId: 'luna' });
  const list = w.call('tor', 'gereed');
  assert.deepEqual(w.buttons(list).map(b => b.custom_id), ['ah:waves:p1:0:yes', 'ah:waves:p2:0:yes']);
  const pick = respond({ userId: 'u-tor', guildId: 'g', cmd: 'gereed', autocomplete: { field: 'code', input: '' } }, { db: w.db, c: w.c, v: w.view(), now });
  assert.deepEqual(pick, [{ name: 'Storm', value: 'grp' }]);
  w.call('tor', 'gereed', { code: 'grp' });
  assert.deepEqual(w.list('ops_part').map(p => !!p.ready), [true, true, false]);
  assert.match(w.text(w.call('tor', 'gereed', { code: 'grp' })), /geen golf/);
});
test('tekorten noemt verdediging, graan, grondstoffen en vrije diensten', () => {
  const w = make();
  assert.match(w.text(w.call('luna', 'tekorten')), /ontbreekt nu niets/);
  w.put('defense', 'd1', attack); w.put('defense', 'd2', { ...attack, vName: 'Zonder doel', needDef: 0 });
  w.put('resreq', 'r1', { memberId: 'tor', x: 1, y: 2, vName: 'Bouw', wood: 5000, crop: 100, status: 'open' }); w.put('respledge', 'p1', { reqId: 'r1', memberId: 'luna', wood: 2000, crop: 100 });
  w.put('shifts', 's1', { start: now + HOUR, end: now + 2 * HOUR, seats: 3 }); w.put('shifts', 's2', { start: now + 3 * DAY, end: now + 3 * DAY + HOUR, seats: 3 });
  const text = w.text(w.call('luna', 'tekorten'));
  assert.match(text, /Nog 60\.000 verdediging/); assert.match(text, /Bouw \(1\|2\)\*\* · 3\.000 hout\n/); assert.match(text, /3 vrij/);
  assert.ok(!text.includes('Zonder doel') && text.match(/Nachtwacht/g).length === 1);
});
test('een noodoproep gaat naar wie waakt en de beschikbare aanvoerders, en na vijf minuten naar de hele leiding', () => {
  const w = make();
  w.db.docs.members.lea.data.status = 'vakantie'; w.c.links['u-ida'].dm = 0;
  w.put('shifts', 'nu', { start: now - HOUR, end: now + HOUR, seats: 1 }); w.put('shift_in', 'a', { shiftId: 'nu', memberId: 'tor' });
  const sent = w.call('luna', 'nood', { tekst: 'Tien golven @everyone' });
  assert.match(w.text(sent), /Tien golven ＠everyone[\s\S]*Max, Tor|Tor, Max/);
  assert.ok(/hele leiding/.test(w.text(sent)) && /op de website/.test(w.text(sent)));
  const [a] = w.list('alarms'), key = 'ah:alarm:' + a.id + ':0:', who = (at, extra) => w.jobs(at, extra).filter(j => /alarm(ok)?:/.test(j.key)).map(j => j.uid || j.channel).sort();
  assert.deepEqual(who(now), ['u-max', 'u-tor']);
  assert.deepEqual(who(a.at + 6 * MIN), ['u-finn', 'u-lea', 'u-max', 'u-tor']);
  assert.deepEqual(who(now, { rooms: { leaders: 'k1' }, reach: new Set(['k1']) }), ['k1', 'u-max', 'u-tor'], 'ook in het kanaal van de leiding');
  assert.throws(() => w.press('finn', key + 'x'), /Onbekende actie/);
  assert.match(w.text(w.press('tor', key + 'take')), /Tor pakt het op/);
  assert.match(w.text(w.press('max', key + 'take')), /Tor pakt het op/, 'wie later klikt, ziet wie het al doet');
  assert.deepEqual(who(now), ['u-luna'], 'nu hoort alleen de vrager wie het oppakt');
  assert.match(w.text(w.press('luna', key + 'close')), /afgesloten/);
  assert.deepEqual(who(now), []);
  assert.throws(() => w.call('luna', 'nood', { tekst: 'Nog een' }), /Wacht even/);
  // Heeft niemand privéberichten aan, dan zegt de bot dat eerlijk.
  for (const l of Object.values(w.c.links)) l.dm = 0;
  assert.match(w.text(w.call('tor', 'nood', { tekst: 'Help' })), /Niemand van de leiding heeft privéberichten aan/);
  assert.deepEqual(responders(w.view(), 'tor', new Set()), []);
});
test('wie een artefact krijgt, hoort dat één keer', () => {
  const w = make();
  w.put('artefacts', 'art', { name: 'Laarzen' }); w.put('handovers', 'h1', { artefactId: 'art', memberId: 'tor', by: 'max', fromWho: 'Max', x: 4, y: 4, landing: now + DAY, status: 'gepland' });
  const [job, ...rest] = w.jobs().filter(j => j.key.includes(':handover:'));
  assert.deepEqual([job.uid, rest.length], ['u-tor', 0]);
  assert.match(w.text(job.payload), /Laarzen\*\* van Max[\s\S]*\(4\|4\)/);
  assert.equal(w.jobs(now, { receipts: { [job.key]: { at: now } } }).filter(j => j.key.includes(':handover:')).length, 0);
});
test('elk onderdeel werkt in zeven talen binnen de grenzen van Discord', () => {
  const vars = s => (s.match(/\{\w+\}/g) || []).sort().join(), marks = s => (s.match(/\*\*/g) || []).length;
  for (const [key, row] of Object.entries(WAR_TEXT)) {
    assert.equal(row.length, 7, key);
    for (const text of row) { assert.equal(vars(text), vars(row[0]), key); assert.equal(marks(text), marks(row[0]), key); }
  }
  const w = make();
  for (let i = 0; i < 30; i++) {
    w.put('defense', 'd' + i, { ...attack, vName: 'Dorp met een lange naam ' + i, x: i, arrival: now + (i + 1) * HOUR });
    w.put('shifts', 's' + i, { start: now + i * HOUR, end: now + (i + 1) * HOUR, seats: 2, note: 'x'.repeat(200) });
    w.put('intel', 'i' + i, { x: 18, y: i, vName: 'V'.repeat(40), player: 'Raven', uid: 900, tribe: 2, side: 'army', seen: now - i * HOUR, u1: 500, wall: 3, extra: 4 });
    w.put('tasks', 't' + i, { title: 'T'.repeat(120), assignee: 'tor' });
  }
  for (const lang of BOT_LANGS) for (const [cmd] of WAR_COMMANDS) {
    if (cmd === 'nood') continue;
    const r = w.call('tor', cmd, cmd === 'vijand' ? { speler: 'Raven' } : {}, lang), all = JSON.stringify(r);
    assert.ok(r.embeds[0].description.length < 3900, cmd + ' ' + lang + ' ' + r.embeds[0].description.length);
    assert.ok(!/\{\w+\}|undefined|NaN|wr\.\w|\[object/.test(all), lang + ' ' + cmd + ' ' + (all.match(/.{30}(\{\w+\}|undefined|NaN|wr\.\w).{20}/) || [''])[0]);
    assert.ok(w.buttons(r).length <= 10 && w.buttons(r).every(b => b.label.length <= 80));
  }
});
