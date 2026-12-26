// Operaties met meerdere doelen: verdeling van golven, nepdoelen, repetitie, geheimhouding en gereedmelding.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOps } from '../domain.mjs';
import { visible } from '../public/policy.js';
import { syncState } from '../cloud/workspace.mjs';
import { viewOf } from '../discord/cards.mjs';
import { deliveries } from '../discord/plan.mjs';
import { fresh, respond } from '../discord/respond.mjs';
import { BOT_LANGS } from '../discord/text.mjs';
import { STRIKE_TEXT } from '../discord/text-strikes.mjs';
import { parseXY, troopFields, units, travelSec, dist } from '../public/calc.js';
import { strikes, readTargets, fakeTargets, attackSources, divideStrike, drillPlan, waveTimes, waveSpan } from '../public/strike.js';

const MIN = 60000, HOUR = 60 * MIN, now = Date.now();
const no = (status, fn, why) => assert.throws(fn, e => e.status === status && (!why || why.test(e.message)), String(why));

// ---- rekenwerk ----
// Romeinen (1): Imperiaan u3, Equites Imperatoris u5, ram u7, vuurkatapult u8, senator u9.
const army = (id, x, y, u, more = {}) => ({ id: 't' + id, memberId: id, x, y, vName: 'Dorp ' + id, at: now - HOUR, by: id, available: true, ...troopFields(1, u), ...more });
const people = ['a', 'b', 'c', 'd'].map(id => ({ id, name: id.toUpperCase(), tribe: 1, status: 'actief' }));
const op = (id, tx, ty, kind = 'echt', landing = now + 24 * HOUR) => ({ id, tx, ty, kind, landing, name: 'Storm' });
const big = [0, 0, 6000, 0, 2000, 0, 300, 90, 1, 0], mid = [0, 0, 3000, 0, 500, 0, 100, 40, 0, 0], small = [500, 0, 200, 0, 0, 0, 4, 3, 0, 0];
const reports = [army('a', 0, 0, big), army('b', 5, 5, mid), army('c', 8, 0, small), army('d', 9, 9, small)];
const sources = (rows = reports, more = {}) => attackSources(rows, { people, now, ...more });

test('elk echt doel krijgt een eigen opruimer, het sterkste leger eerst, en de katapulten volgen uit hetzelfde dorp', () => {
  const one = op('o1', 20, 0), two = op('o2', 25, 5), fake = op('o3', 22, 3, 'nep');
  const { waves, short } = divideStrike({ targets: [{ o: one, clears: 1, catas: 3, chiefs: 1 }, { o: two, clears: 1, catas: 2 }, { o: fake, fakes: 2 }], sources: sources(), now, offset: 0 });
  const of = (o, wave) => waves.filter(w => w.o === o && w.wave === wave);
  assert.deepEqual(short, []);
  assert.deepEqual([of(one, 'opruimen').length, of(one, 'kata').length, of(one, 'verovering').length, of(two, 'opruimen').length, of(two, 'kata').length, of(fake, 'nep').length], [1, 3, 1, 1, 2, 2]);
  assert.notEqual(of(one, 'opruimen')[0].s, of(two, 'opruimen')[0].s, 'één leger ruimt één doel op');
  assert.ok(of(one, 'kata').every(w => w.s === of(one, 'opruimen')[0].s) && of(two, 'kata').every(w => w.s === of(two, 'opruimen')[0].s));
  assert.deepEqual([...of(one, 'opruimen'), ...of(one, 'kata').sort((a, b) => a.offset - b.offset), ...of(one, 'verovering')].map(w => w.offset), [0, 1, 2, 3, 4], 'eerst opruimen, dan katapulten, dan veroveren');
  assert.deepEqual(new Set(of(fake, 'nep').map(w => w.s.m.id)).size, 2, 'nepgolven komen van verschillende leden');
  // Niemand stuurt meer dan er is, en elke golf landt op tijd.
  for (const s of new Set(waves.map(w => w.s))) for (let i = 0; i < 10; i++) assert.ok(waves.filter(w => w.s === s).reduce((n, w) => n + w.counts[i], 0) <= s.free[i], s.m.id + ' eenheid ' + i);
  for (const w of waves) {
    assert.equal(w.land, w.o.landing + w.offset * 1000);
    assert.equal(w.sec, travelSec(dist(w.s.r, { x: w.o.tx, y: w.o.ty }), Math.min(...w.counts.flatMap((n, i) => n ? [units(1)[i][1]] : [])), 0, 1));
    assert.equal(w.send, w.land - w.sec * 1000);
  }
  assert.ok(waves.filter(w => w.wave === 'nep').every(w => w.units <= 20 && w.counts[6] + w.counts[7] === 1), 'een nepgolf is even traag als een echte');
});
test('wie te laat is, slaapt, weg is of een oude opgave heeft, krijgt geen golf en staat bij de redenen', () => {
  const soon = op('o1', 40, 0, 'echt', now + 30 * MIN), later = op('o1', 20, 0);
  const late = divideStrike({ targets: [{ o: soon, clears: 1, catas: 1 }], sources: sources(), now });
  assert.deepEqual([late.waves.length, late.short.map(s => s.wave), new Set(late.skipped.map(s => s.why))], [0, ['opruimen', 'kata'], new Set(['far'])]);
  const crew = people.map(p => ({ ...p, activeHours: '03:00-03:01' }));
  const sleepy = attackSources(reports, { people: crew, now }), t = [{ o: { ...later, landing: Date.parse('2030-01-02T18:00:00Z') }, clears: 1 }], at = Date.parse('2030-01-01T12:00:00Z');
  assert.equal(divideStrike({ targets: t, sources: sleepy, now: at }).waves.length, 0);
  assert.equal(divideStrike({ targets: t, sources: sleepy, now: at, asleep: true }).waves.length, 1);
  const rows = [army('a', 0, 0, big, { at: now - 60 * HOUR }), army('b', 5, 5, mid, { available: false }), { ...army('c', 8, 0, small), detail: false }, army('d', 9, 9, [100, 100, 0, 0, 0, 0, 0, 0, 0, 0])];
  assert.deepEqual(attackSources(rows, { people, now }).map(s => s.reason), ['old', 'busy', 'detail', 'empty']);
  assert.equal(attackSources([army('a', 0, 0, big)], { people: [{ ...people[0], status: 'vakantie' }], now })[0].reason, 'away');
});
test('een kleine escorte raakt op zonder dat volgende katapultgolven troepen bijmaken', () => {
  for (const n of [1, 2, 10, 15, 17, 100, 1000]) {
    const stock = sources([army('a', 0, 0, [0, 0, n, 0, 0, 0, 0, 40])]);
    const { waves, short } = divideStrike({ targets: [{ o: op('o', 2, 0), clears: 1, catas: 8 }], sources: stock, now });
    const total = i => waves.reduce((sum, w) => sum + w.counts[i], 0);
    assert.ok(total(2) <= n, total(2) + ' Imperianen uit een voorraad van ' + n);
    assert.equal(total(7), 40);
    assert.equal(waves.filter(w => w.wave === 'kata').length, 8);
    assert.ok(waves.every(w => w.counts.every(k => Number.isInteger(k) && k >= 0)));
    if (n === 10) assert.deepEqual(short, []);
  }
});
test('na een nieuwe opgave blijven niet vertrokken aanvalsgolven gereserveerd', () => {
  const wave = { memberId: 'a', fx: 0, fy: 0, at: now - 2 * HOUR, opId: 'o', sent: false, u3: 5000, u8: 90 };
  const check = p => sources([reports[0]], { bookings: [p] })[0];
  assert.equal(check(wave).free[2], 1000);
  assert.equal(check(wave).catas, 0);
  assert.equal(check({ ...wave, sent: true }).catas, 90);
});
test('troepen die al in een andere golf zitten, zijn niet nog eens beschikbaar', () => {
  const [a] = sources([reports[0]], { bookings: [{ memberId: 'a', fx: 0, fy: 0, at: now, u3: 5000, u8: 90 }] });
  assert.deepEqual([a.free[2], a.catas], [1000, 0]);
  const { waves, short } = divideStrike({ targets: [{ o: op('o', 20, 0), clears: 1, catas: 1 }], sources: [a], now });
  assert.deepEqual([waves.map(w => w.wave), short.map(s => s.wave)], [['opruimen'], ['kata']]);
});
test('nepdoelen liggen bij het echte doel, horen bij dezelfde tegenstander en nooit bij een bondgenoot', () => {
  const v = (x, y, uid, aid, pop) => ({ x, y, uid, aid, pop, tid: 1, name: 'v' + x, player: 'p' + uid });
  const villages = [v(20, 0, 1, 9, 800), v(21, 0, 1, 9, 700), v(22, 0, 2, 9, 650), v(23, 0, 3, 9, 100), v(24, 0, 4, 8, 900), v(150, 0, 5, 9, 900), v(25, 0, 6, 9, 640)];
  const pick = fakeTargets({ villages, reals: [{ x: 20, y: 0 }], relation: x => x.uid === 6 ? 'nap' : 'enemy', count: 5 });
  assert.deepEqual(pick.map(p => p.x).sort(), [21, 22, 23]);
  assert.equal(fakeTargets({ villages, reals: [{ x: 20, y: 0 }], count: 1, skip: [{ x: 21, y: 0 }] })[0].x, 22);
  assert.deepEqual(fakeTargets({ villages, reals: [] }), []);
});
test('doelen lezen, groeperen, de tijdlijn en een repetitie in minuten', () => {
  assert.deepEqual(readTargets('(12|-3) Raven\n\n 12|-3\nzomaar\n-5|8', parseXY), { found: [{ x: 12, y: -3 }, { x: -5, y: 8 }], bad: ['zomaar'] });
  const g = strikes([{ ...op('x', 1, 1), group: 'g' }, { ...op('y', 2, 2, 'nep'), group: 'g', secret: true }, op('z', 3, 3, 'echt', now + HOUR)]);
  assert.deepEqual(g.map(s => [s.key, s.ops.length, s.secret]), [['z', 1, false], ['g', 2, true]]);
  assert.deepEqual([waveSpan([]), waveSpan([4]), waveSpan([9]), waveSpan([90]), waveSpan([3600])], [10, 10, 20, 120, 3600]);
  const o = { ...op('o', 0, 10), landing: now + 10 * HOUR }, rows = [{ id: '1', fx: 0, fy: 0, speed: 5 }, { id: '2', fx: 0, fy: 5, speed: 5, offset: 60 }].map(p => ({ id: p.id, ...waveTimes(o, p) }));
  assert.equal(rows[0].send, o.landing - 2 * HOUR);
  const start = Math.ceil(now / 1000) * 1000, plan = drillPlan(rows, start, 10 * MIN);
  assert.equal(plan[0].drillSend, start); assert.equal(plan[1].drillEta, start + 10 * MIN);
  assert.ok(plan[1].drillSend > plan[0].drillSend && plan[1].drillSend < plan[1].drillEta, 'de volgorde blijft');
});

// ---- serverregels ----
function make() {
  const person = (name, role = 'lid') => ({ v: 1, rev: 1, data: { name, role, approved: true, status: 'actief', at: 1 } });
  const db = { docs: { settings: { alliance: { v: 1, rev: 1, data: { name: 'T', tag: 'T', tzOffset: 0, worldSpeed: 1 } } }, members: { max: person('Max', 'aanvalsleider'), lea: person('Lea', 'leider'), ida: person('Ida', 'verdedigingsleider'), dip: person('Dip', 'diplomaat'), sel: person('Sel'), tar: person('Tar') } }, rev: 1, activity: [], auth: {}, secret: {} };
  const me = id => ({ id, ...db.docs.members[id].data }), as = (id, ...ops) => applyOps(db, me(id), ops);
  const part = (memberId, more = {}) => ({ opId: 'een', memberId, fromName: 'Noord', fx: 0, fy: 0, unit: 'Ram', speed: 4, wave: 'kata', offset: 2, sent: false, ...more });
  return { db, me, as, part,
    op: (id, more = {}) => as('max', { op: 'set', col: 'ops', id, data: { name: 'Storm', tx: 20, ty: id.length, landing: now + 30 * HOUR, kind: 'echt', status: 'gepland', group: 'storm', secret: true, ...more } }),
    row: (col, id) => db.docs[col]?.[id]?.data,
    sees: (id, col, doc) => !!db.docs[col]?.[doc]?.data && visible(me(id), col, doc, db.docs[col][doc].data) };
}
test('een geheime operatie ziet alleen wie er een golf in heeft, en dan alleen het eigen doel en de eigen golf', () => {
  const w = make(); w.op('een'); w.op('twee');
  assert.deepEqual(['max', 'lea', 'ida', 'dip', 'sel'].map(id => w.sees(id, 'ops', 'een')), [true, true, true, false, false]);
  no(403, () => w.as('sel', { op: 'set', col: 'ops_part', data: w.part('sel') }));
  assert.ok(!JSON.stringify(w.db.activity).includes('Storm'), 'de naam staat niet in het logboek');
  w.as('max', { op: 'set', col: 'ops_part', id: 'g1', data: w.part('sel') }, { op: 'set', col: 'ops_part', id: 'g2', data: w.part('tar') });
  assert.deepEqual([w.sees('sel', 'ops', 'een'), w.sees('sel', 'ops', 'twee'), w.sees('sel', 'ops_part', 'g1'), w.sees('sel', 'ops_part', 'g2')], [true, false, true, false]);
  const rev = w.db.rev, scope = syncState(w.db, w.me('sel'), new URLSearchParams()).scope;
  w.as('max', { op: 'delete', col: 'ops_part', id: 'g1' });
  assert.equal(w.sees('sel', 'ops', 'een'), false);
  const { changes } = syncState(w.db, w.me('sel'), new URLSearchParams({ since: String(rev), scope }));
  assert.ok(changes.some(c => c.col === 'ops' && c.id === 'een' && c.deleted && !c.data), 'het doel verdwijnt ook van het scherm');
  assert.equal(w.row('ops', 'een').out, undefined, 'de aanvalsleider trok de golf zelf in');
  // Openbaar maken geeft iedereen weer zicht.
  w.as('max', { op: 'merge', col: 'ops', id: 'een', data: { secret: false } });
  assert.deepEqual([w.sees('sel', 'ops', 'een'), w.sees('sel', 'ops_part', 'g2'), w.row('ops', 'een').crew], [true, true, undefined]);
});
test('alleen het lid meldt zich gereed, en een nieuwe tijd vraagt een nieuwe bevestiging', () => {
  const w = make(); w.op('een'); w.as('max', { op: 'set', col: 'ops_part', id: 'gg', data: w.part('sel') });
  const set = (id, data) => w.as(id, { op: 'merge', col: 'ops_part', id: 'gg', data }), row = () => w.row('ops_part', 'gg');
  no(403, () => set('max', { ready: true })); no(403, () => set('tar', { ready: true }));
  set('sel', { ready: true }); assert.ok(row().readyAt >= now);
  set('max', { troops: 'x' }); assert.equal(row().ready, true, 'een notitie verandert het vertrek niet');
  set('max', { offset: 5 }); assert.equal(row().ready, undefined);
  set('sel', { ready: true });
  w.as('max', { op: 'merge', col: 'ops', id: 'een', data: { landing: now + 31 * HOUR } });
  assert.deepEqual([row().ready, row().secret], [undefined, true]);
  no(400, () => set('max', { offset: 4000 }));
});
test('wie een toegewezen golf teruggeeft, komt bij de operatie te staan', () => {
  const w = make(); w.op('een'); w.as('max', { op: 'set', col: 'ops_part', id: 'gg', data: w.part('sel') });
  w.as('sel', { op: 'delete', col: 'ops_part', id: 'gg' });
  const [out] = w.row('ops', 'een').out; assert.deepEqual([out.who, out.wave, out.fromName], ['sel', 'kata', 'Noord']);
  w.as('max', { op: 'merge', col: 'ops', id: 'een', data: { secret: false } });
  w.as('tar', { op: 'set', col: 'ops_part', id: 'eigen', data: w.part('tar') }); w.as('tar', { op: 'delete', col: 'ops_part', id: 'eigen' });
  assert.equal(w.row('ops', 'een').out.length, 1, 'een zelf gekozen golf intrekken is geen weigering');
});
test('de aanvalsleider plant een repetitie en de server noteert de klik', () => {
  const w = make(); w.op('een'); w.as('max', { op: 'set', col: 'ops_part', id: 'gg', data: w.part('sel') });
  const set = (id, data) => w.as(id, { op: 'merge', col: 'ops_part', id: 'gg', data }), row = () => w.row('ops_part', 'gg');
  no(409, () => set('sel', { drill: 1 }), /repetitie/); no(403, () => set('sel', { drillSend: now + MIN, drillEta: now + 2 * MIN }));
  no(400, () => set('max', { drillSend: now + 5 * MIN, drillEta: now }));
  set('max', { drillSend: now + MIN, drillEta: now + 2 * MIN }); set('sel', { drill: 1 });
  assert.ok(row().drill >= now); const at = row().drill; set('sel', { drill: 1 }); assert.equal(row().drill, at, 'de eerste klik telt');
  assert.equal(row().sent, false, 'een repetitie verstuurt niets');
  set('max', { drillSend: now + 3 * MIN, drillEta: now + 4 * MIN }); assert.equal(row().drill, undefined);
});
test('een operatie heeft geen dubbele doelen en hoogstens veertig', () => {
  const w = make(); w.op('een'); no(409, () => w.op('twe', { ty: 3 }), /al in deze operatie/);
  for (let i = 1; i < 40; i++) w.op('n' + i, { tx: 30, ty: i });
  no(413, () => w.op('teveel', { tx: 31, ty: 1 }), /40 doelen/);
  w.op('los', { group: 'anders' });
});

// ---- Discord ----
function bot() {
  const w = make(), ids = ['max', 'sel', 'tar'], c = { ...fresh(), enabled: true, lang: 'nl', routes: { ops: { channel: 'kanaal', since: 1 } }, links: Object.fromEntries(ids.map((memberId, i) => [i + 1, { memberId, name: memberId, at: 1, dm: 1 }])) };
  let seq = 0, t = now + 5 * MIN;
  const view = (lang = 'nl') => viewOf(w.db, null, t, 'ts1.x1.europe.travian.com', 'nl').as(lang);
  const say = (who, e, lang) => respond({ id: String(++seq), userId: String(ids.indexOf(who) + 1), name: 'speler', ...e }, { db: w.db, c, v: view(lang), now: t, codes: new Map(), limited: new Map(), once: () => true, save() {}, changed() {}, wrote() {} });
  return { ...w, c, view, say, jobs: () => [...deliveries(view(), c)], at: ms => { t = ms; }, dms: re => [...deliveries(view(), c)].filter(j => re.test(j.key)) };
}
const press = (job, i) => job.payload.components.flatMap(r => r.components)[i].custom_id;
test('een lid krijgt één privébericht per doel en dorp, en antwoordt met één klik', async () => {
  const w = bot(); w.op('een', { target: 'Raven – Toren' });
  w.as('max', { op: 'set', col: 'ops_part', id: 'g1', data: w.part('sel') }, { op: 'set', col: 'ops_part', id: 'g2', data: w.part('sel', { offset: 3 }) }, { op: 'set', col: 'ops_part', id: 'g3', data: w.part('tar') });
  assert.ok(!w.jobs().some(j => j.channel), 'een geheime operatie komt niet in een kanaal');
  assert.ok(!JSON.stringify([w.view().report(), await w.say('max', { cmd: 'operaties', args: {} })]).includes('Storm'));
  const mine = w.dms(/:wave:/).filter(j => j.memberId === 'sel');
  assert.equal(mine.length, 1);
  const body = mine[0].payload.embeds[0];
  assert.ok(body.title.includes('Storm') && (body.description.match(/Vertrek/g) || []).length === 2 && body.description.includes('geheime'));
  // Net aangepast: nog even wachten met een bericht.
  w.at(Date.now() + 1000); assert.equal(w.dms(/:wave:/).length, 0); w.at(now + 5 * MIN);
  const r = await w.say('sel', { key: press(mine[0], 0) });
  assert.ok(w.row('ops_part', 'g1').ready && w.row('ops_part', 'g2').ready && !w.row('ops_part', 'g3').ready);
  assert.equal(JSON.stringify(r).match(/ah:ops_part:g\d:\d+:sent/g).length, 2);
  assert.ok(!w.dms(/:wave:/).some(j => j.memberId === 'sel'));
  // Een ander kan niet voor dit lid antwoorden.
  await assert.rejects(async () => { const out = await w.say('tar', { key: press(mine[0], 0) }); throw new Error(JSON.stringify(out)); }, /iemand anders/);
  const [his] = w.dms(/:wave:/); await w.say('tar', { key: press(his, 1) });
  assert.ok(!w.row('ops_part', 'g3'));
  const [no] = w.dms(/:waveno:/); assert.deepEqual([no.memberId, no.payload.embeds[0].title], ['max', 'Tar kan niet helpen']);
});
test('een gemist vertrek gaat naar de aanvalsleider en de repetitie meet de klik', async () => {
  const w = bot(); w.op('een', { landing: now + 6 * HOUR }); w.as('max', { op: 'set', col: 'ops_part', id: 'g1', data: w.part('sel') });
  const { send } = waveTimes(w.row('ops', 'een'), w.row('ops_part', 'g1'));
  w.at(send - MIN); assert.equal(w.dms(/:wavemiss:/).length, 0);
  w.at(send + 3 * MIN); assert.deepEqual(w.dms(/:wavemiss:/).map(j => j.memberId), ['max']);
  w.at(Date.now() + 1000);
  w.as('max', { op: 'merge', col: 'ops_part', id: 'g1', data: { drillSend: Date.now() + 4000, drillEta: Date.now() + MIN } });
  const [drill] = w.dms(/:drill:/); assert.equal(drill.memberId, 'sel');
  const said = JSON.stringify(await w.say('sel', { key: press(drill, 0) }));
  assert.match(said, /seconden te vroeg/); assert.ok(w.row('ops_part', 'g1').drill); assert.equal(w.row('ops_part', 'g1').sent, false);
  assert.equal(w.dms(/:drill:/).length, 0);
});
test('alle berichten staan er in zeven talen, met dezelfde invulplekken en korte knoppen', () => {
  const holes = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [k, row] of Object.entries(STRIKE_TEXT)) {
    assert.equal(row.length, BOT_LANGS.length, k);
    for (const s of row) assert.equal(holes(s), holes(row[0]), k + ': ' + s);
  }
  for (const k of ['sk.ready', 'sk.drillGo']) for (const s of STRIKE_TEXT[k]) assert.ok(s.length <= 75);
});
