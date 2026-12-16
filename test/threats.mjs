import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyOps, housekeep } from '../domain.mjs';
import { analyzeIncoming, coverage, heroHistory, matchesOrigin, originOf, parseHero, reportFilter } from '../public/threats.js';
import { installThreats } from '../public/threatview.js';
import { registerThreats } from '../public/locales-threats.js';
import { setLang, t } from '../public/i18n.js';
import { toLocalInput, defenseValue } from '../public/calc.js';

const now = Date.now(), min = 60000;
const d = { id: 'attack', x: 8, y: -2, vName: 'Home', attacker: 'Raven', ax: 0, ay: -6, arrival: now + 10 * min, waves: 2, status: 'open' };
const village = { x: 0, y: -6, player: 'Raven', uid: 900 };
const idx = { byXY: new Map([['0|-6', village]]), byName: new Map([['raven', village]]) };
const battle = { ...village, kind: 'battle', side: 'army', u1: 10, hero: 1, seen: now - min };
const hero = { player: 'Raven', uid: 900, seen: now - 4 * min, xp: 0, equipment: 'Boots' };

test('Plakken leest uitsluitend herkende velden in alle vijf talen', () => {
  assert.deepEqual(parseHero('Speler: Raven\nErvaring: 1.234\nUitrusting: Laarzen\nAndere regel: niet opslaan'),
    { player: 'Raven', xp: 1234, equipment: 'Laarzen' });
  assert.deepEqual(parseHero('Player\tRaven; Level: 0; XP: 12,345'), { player: 'Raven', level: 0, xp: 12345 });
  assert.deepEqual(parseHero('Spieler: Rabe\nErfahrung: 12 345\nAusrüstung: Stiefel'), { player: 'Rabe', xp: 12345, equipment: 'Stiefel' });
  assert.deepEqual(parseHero('Giocatore: Corvo\nLivello: 10'), { player: 'Corvo', level: 10 });
  assert.deepEqual(parseHero('Jugador: Cuervo\nExperiencia: 0'), { player: 'Cuervo', xp: 0 });
  for (const bad of ['Speler: Raven', 'XP: 1.5', 'XP: -1', 'XP: 3\nXP: 4', 'Niveau: 101', 'XP: 8\n<script>', 'Gear: https://example.org',
    'Equipment: Cookie: abc', 'Password: xyz\nLevel: 2', 'XP: 2\nSpeler: me@example.org', 'XP: 9\naccess_token=abc',
    'Equipment: PHPSESSID=abc', 'Equipment: &#60;img&#62;']) assert.equal(parseHero(bad), null, bad);
});

test('Heldtijdlijn vergelijkt per ingevuld veld op waarnemingstijd en respecteert spelnummer', () => {
  const rows = [
    { ...hero, seen: now - min, player: 'Corvus', xp: 42, equipment: 'Boots II' },
    { ...hero, seen: now - 2 * min, xp: null, equipment: ' boots ' },
    { player: 'RAVEN', level: 3, seen: now - 3 * min },
    { ...hero, seen: now + min, xp: 100 }, hero
  ];
  const h = heroHistory(rows, now);
  assert.equal(h.players.length, 1);
  assert.equal(h.events.length, 4);
  assert.deepEqual(h.forPlayer({ player: 'raven' })[0].changes, [
    { field: 'xp', from: 0, to: 42, since: hero.seen },
    { field: 'equipment', from: ' boots ', to: 'Boots II', since: now - 2 * min }
  ]);
  assert.ok(h.events.slice(1).every(e => !e.changes.length));
  assert.equal(h.forPlayer({ uid: 42, player: 'Raven' }).length, 0);
  assert.equal(heroHistory([{ player: ' Raven ', seen: now, xp: 0 }], now).forPlayer(village).length, 1);
  const clash = heroHistory([hero, { ...hero, uid: 2, xp: 2, seen: now }], now);
  assert.equal(clash.forPlayer({ player: 'Raven' }).length, 0);
  assert.ok(clash.events.every(e => !e.changes.length));
});

test('Herkomst is het vertrekdorp, nooit het aangevallen dorp of een ander dorp met dezelfde speler', () => {
  const origin = originOf(d, idx);
  assert.equal(origin.uid, 900);
  assert.equal(matchesOrigin(battle, origin), true);
  assert.equal(matchesOrigin({ ...battle, side: 'home', kind: 'scout' }, origin), true);
  assert.equal(matchesOrigin({ ...battle, x: 1 }, origin), false);
  assert.equal(matchesOrigin({ ...battle, uid: 901 }, origin), false);
  assert.equal(matchesOrigin({ ...battle, player: 'Raven II', uid: null }, origin), false);
  assert.equal(matchesOrigin({ ...battle, x: d.x, y: d.y }, origin), false);
  const noCoords = originOf({ ...d, ax: null }, idx);
  assert.equal(matchesOrigin(battle, noCoords), true);
  assert.equal(matchesOrigin({ ...battle, x: d.x, y: d.y }, noCoords), false);
  assert.equal(matchesOrigin(battle, originOf({ ...d, ax: null, attacker: '' }, idx)), false);
  const wrongOwner = originOf({ ...d, attacker: 'Wolf' }, idx);
  assert.equal(wrongOwner.conflict, true);
  assert.equal(matchesOrigin(battle, wrongOwner), false);
  assert.equal(matchesOrigin({ x: 0, y: -6 }, wrongOwner), false);
});

test('Clusters starten op de eerste aankomst, tellen gemelde golven en vermengen geen doelen', () => {
  const call = (id, sec, patch) => ({ ...d, id, waves: 1, arrival: now + 90 * min + sec * 1000, ...patch });
  const input = [call('third', 61), call('second', 60, { ax: 3, waves: 3 }), call('other', 4, { y: 3 }), call('first', 0), d];
  const rows = analyzeIncoming(input, { now });
  assert.deepEqual(rows.map(r => r.d.id), ['attack', 'first', 'second', 'other', 'third']);
  assert.deepEqual(rows.map(r => r.priority), ['urgent', 'high', 'high', 'normal', 'normal']);
  assert.equal(rows[1].cluster.count, 2);
  assert.equal(rows[1].cluster.waves, 4);
  assert.equal(rows[2].gap, min);
  assert.equal(rows[4].gap, null);
  assert.equal(rows[0].help.status, 'unknown');
  assert.equal(input[0].id, 'third');
});

test('Tijdige hulp telt inclusief ETA-grens en coalitie, maar geen late of verlopen beloften', () => {
  const call = { ...d, needDef: 200, needUnits: 999, vs: 'cav', needCrop: 50 };
  const r = { callId: d.id, sendAt: now - 2, eta: d.arrival, sent: true, units: 10, crop: 10, defInf: 200, defCav: 60 };
  const responses = [r, { ...r, sent: false }, { ...r, eta: d.arrival + 1 }, { ...r, callId: 'other' }];
  const externalHelp = id => id === d.id ? [{ ...r, sent: false, sendAt: now, defCav: 150, crop: 15 }] : [];
  const [{ help, priority }] = analyzeIncoming([call], { now, responses, externalHelp, helpValue: defenseValue });
  assert.deepEqual(help.targets, [
    { key: 'points', target: 200, total: 210, sent: 60, missing: 0 },
    { key: 'crop', target: 50, total: 25, sent: 10, missing: 25 }
  ]);
  assert.deepEqual([priority, help.status, help.late, help.missed, help.next], ['urgent', 'short', 1, 1, now]);
  assert.equal(coverage({ ...call, needCrop: 0 }, [r, ...externalHelp(d.id)], now, defenseValue).status, 'pledged');
  assert.equal(coverage({ ...d, needUnits: 10 }, [r], now).status, 'sent');
  assert.equal(coverage({ ...d, needCrop: 10 }, [r], now).status, 'sent');
  assert.equal(coverage(d, [r], now).status, 'unknown');
});

test('Geen volledige dekking melden bij een onvolledige vraag of alleen toegezegde hulp', () => {
  const r = { callId: d.id, eta: d.arrival, sendAt: now + 1000, units: 10, crop: 10 };
  const priority = (patch, sent) => analyzeIncoming([{ ...d, ...patch }], { now, responses: [{ ...r, sent }] })[0].priority;
  assert.equal(priority({ need: 'beide', needUnits: 10 }, true), 'urgent');
  assert.equal(priority({ need: 'beide', needCrop: 10 }, true), 'urgent');
  assert.equal(priority({ need: 'beide', needCrop: 10, needUnits: 10 }, false), 'check');
  assert.equal(priority({ need: 'beide', needCrop: 10, needUnits: 10 }, true), 'covered');
  assert.equal(priority({ arrival: now - 1 }, false), 'past');
});

test('Mappen, type, kant en tekst zijn combineerbaar; coördinaten geven geen deelmatches', () => {
  const scout = { ...battle, kind: 'scout', side: 'home', note: 'North gate', folder: 'Wacht' };
  const rows = [battle, scout, { ...scout, x: 10 }];
  assert.deepEqual(reportFilter(rows, { folder: '' }), [battle]);
  assert.deepEqual(reportFilter(rows, { query: 'RAVEN gate (0 | −6)', folder: 'Wacht', kind: 'scout', side: 'home' }), [scout]);
  assert.equal(reportFilter(rows, { folder: 'Wacht', side: 'army' }).length, 0);
  assert.equal(reportFilter(rows, { query: 'watch' }, i => i.kind === 'battle' ? 'watch' : '').length, 1);
});

test('Server valideert waarnemingen, bewaart geen plaktekst, beschermt wijzigen en ruimt op', () => {
  const db = { docs: {}, rev: 0 };
  const author = { id: 'one', approved: true, role: 'lid', name: 'One' };
  const other = { ...author, id: 'two' }, lead = { ...other, role: 'verdedigingsleider' };
  const write = (col, id, data, me = author, op = 'set') => applyOps(db, me, [{ col, id, op, data }]);
  write('heroes', 'h1', hero);
  write('intel', 'i1', battle);
  assert.throws(() => write('heroes', 'h2', hero), { status: 409 });
  for (const bad of [{ xp: -1 }, { xp: 0.5 }, { level: 101 }, { xp: '3' }, { seen: now + 1e6 }, { player: ' ' },
    { equipment: '<b>text</b>' }, { player: 'password=secret' }, { raw: 'pasted text' }, { xp: null, equipment: null }]) {
    assert.throws(() => write('heroes', 'h2', { ...hero, ...bad }), { status: 400 });
  }
  for (const folder of [' ', 'a'.repeat(41), 'cookie: abc', '<img>', 42]) {
    assert.throws(() => write('intel', 'i1', { folder }, author, 'merge'), { status: 400 });
  }
  assert.throws(() => write('heroes', 'h1', {}, other, 'delete'), { status: 403 });
  assert.throws(() => write('intel', 'i1', { folder: 'Test' }, other, 'merge'), { status: 403 });
  write('intel', 'i1', { folder: '  Test  ' }, author, 'merge');
  assert.equal(db.docs.intel.i1.data.folder, 'Test');
  write('intel', 'i1', { folder: null }, lead, 'merge');
  assert.equal(db.docs.intel.i1.data.folder, undefined);
  assert.equal(db.docs.intel.i1.data.hero, 1);
  assert.equal(db.docs.heroes.h1.data.xp, 0);
  housekeep(db, now + 46 * 86400000);
  assert.equal(db.docs.heroes.h1.del, true);
  assert.equal(db.docs.intel.i1.del, true);
});

test('Alle vijf talen hebben dezelfde variabelen, ook de plakvoorbeelden zijn leesbaar', () => {
  const keys = new Set();
  registerThreats((key, ...texts) => {
    assert.ok(!keys.has(key), key);
    keys.add(key);
    assert.equal(texts.length, 5);
    const vars = s => s.match(/\{\w+\}/g)?.sort();
    for (const text of texts) {
      assert.ok(text?.trim(), key);
      assert.deepEqual(vars(text), vars(texts[0]), key);
      if (key === 'th.example') assert.equal(parseHero(text).xp, 12500);
    }
  });
  assert.ok(keys.has('labels.heroes'));
});

test('UI koppelt per herkomst, escapt teksten en bladert door alle rapporten', async () => {
  await setLang('nl', { persist: false });
  const reports = Array.from({ length: 23 }, (_, i) => ({ ...battle, id: 'rep' + i, x: 40, seen: now - 10000 - i, note: 'note' + i }));
  reports[0] = { ...reports[0], x: 0, note: '<bad>', folder: 'A&B' };
  reports[1] = { ...reports[1], x: 0, kind: 'scout', side: 'home', note: 'second', personal: true };
  const docs = { defense: [d], intel: reports, heroes: [{ ...hero, id: 'hero1' }, { ...hero, id: 'hero2', seen: now - 30000, equipment: 'A&B' }] };
  const A = {}, CHG = {}, esc = v => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  let form, saved, preset, query = '';
  const calls = installThreats({
    S: { idx, me: 'one' }, A, CHG, esc, N: String, list: c => docs[c] || [], doc: (c, id) => docs[c]?.find(i => i.id === id),
    canCreate: () => true, canEdit: () => true, mapGo: (x, y) => `${x}|${y}`, xy: (x, y) => `${x}|${y}`, mname: () => 'Observer',
    when: String, tz: () => 60, cd: String, CO: { externalHelp: () => [] }, helpValue: defenseValue,
    intelRow: i => `<tr><td>${i.id}</td></tr>`, intelSummary: () => 'summary', intelForm: pre => { preset = pre; },
    opt: (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`, fld: (_, label, input) => label + input,
    render() {}, toast() {}, openForm(f) { form = f; }, patch(...args) { saved = args; }, add(...args) { saved = args; },
    $: () => ({ value: query, focus() {}, closest: () => ({ addEventListener() {} }) })
  });
  const summary = calls.summary([d]), card = calls.call(d);
  assert.equal(summary.match(/<table\b/g)?.length, 1);
  assert.ok(summary.includes(t('th.changed')));
  assert.ok(card.includes(t('intel.kind.battle')) && card.includes(t('intel.kind.scout')));
  assert.match(card, /Boots → A&amp;B/);
  assert.match(card, /&lt;bad&gt;/);
  assert.doesNotMatch(card, /<bad>|note2/);
  assert.ok(card.includes(t('intel.private')));
  A['th-report']({ dataset: d });
  assert.deepEqual(preset, { x: 0, y: -6, side: 'army', kind: 'battle', unknown: true });
  const archive = () => calls.archive(reports, '<h3>Archive</h3>');
  assert.match(archive(), /^<h3>Archive<\/h3>/);
  assert.match(archive(), /rep19/);
  assert.doesNotMatch(archive(), /rep22/);
  A['th-page']({ dataset: { page: '1' } });
  assert.match(archive(), /rep22/);
  query = 'second';
  A['th-search']();
  assert.match(archive(), /rep1</);
  assert.doesNotMatch(archive(), /rep0</);
  query = '';
  CHG['th-filter']({ dataset: { key: 'folder' }, id: 'th-filter-folder', value: ':A&B' });
  assert.match(archive(), /rep0</);
  assert.doesNotMatch(archive(), /rep1</);
  A['th-move']({ dataset: reports[1] });
  await form.onSubmit({ folder: '', newFolder: ' a&b ' });
  assert.deepEqual(saved, ['intel', reports[1], { folder: 'A&B' }, true]);
  A['th-history']({ dataset: { id: 'hero1' } });
  assert.match(form.body, /Boots → A&amp;B/);
  A['th-hero']({ dataset: village });
  const input = { paste: '', player: 'Raven', xp: '0', equipment: '', level: '', seen: toLocalInput(now - 90000, 60) };
  await assert.rejects(form.onSubmit({ ...input, paste: 'raw' }));
  await form.onSubmit(input);
  assert.deepEqual(saved, ['heroes', { player: 'Raven', uid: 900, xp: 0, seen: Math.floor((now - 90000) / 1000) * 1000 }, null, true]);
  assert.doesNotMatch(archive() + summary + card + form.body, /\bth\.(?:[a-z]+\.)?[a-z]+\b/i);
  for (const i of reports) i.x = 0;
  calls.summary([d]);
  assert.doesNotMatch(calls.call(d), /note22/);
  A['th-older']({ dataset: { id: d.id, kind: 'battle', page: '1' } });
  assert.match(form.body, /note22/);
  assert.doesNotMatch(form.body, /note21/);
});
