// Verdediging en oorlog: één telling voor website en Discord, vertrek en aankomst. Zonder netwerk of database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { applyOps } from '../domain.mjs';
import { emptyState, put, addPlayer } from '../cloud/workspace.mjs';
import { seedDemo, seedCoalition } from '../demo.mjs';
import { act, viewer, partnerHelp } from '../cloud/coalition.mjs';
import { viewOf } from '../discord/cards.mjs';
import { execute } from '../discord/commands.mjs';
import { coverage, analyzeIncoming } from '../public/threats.js';
import { helpOptions, helpWorth, troopFields } from '../public/calc.js';
import { cropStates } from '../public/provision.js';
import { warTargets, defenceSources, troopBookings, awayInOps, travelling, dayLanes, leaveBy, distribute } from '../public/war.js';
import { serverNow, syncClock, clockOffset, resetClock } from '../public/clock.js';

const MIN = 60000, HOUR = 60 * MIN;
const demo = () => {
  const db = emptyState(), world = seedDemo((...args) => put(db, ...args), 'nl');
  return { db, world, coalition: seedCoalition(db, world, 'nl') };
};
const as = (db, id) => ({ id, ...db.docs.members[id].data });
const help = (more = {}) => ({ callId: 'alarm', memberId: 'cor', fx: 11, fy: 0, speed: 5, units: 100, defInf: 3500, defCav: 2000, sendAt: Date.now() + HOUR, eta: Date.now() + HOUR + 20 * MIN, sent: false, ...more });
const write = (db, id, ...ops) => applyOps(db, as(db, id), ops);
const SAME = /Vertrek en doel zijn nu hetzelfde dorp/;

test('website, hulpbericht en Discord tellen hulp van coalitiepartners even zwaar mee', () => {
  const { db, world, coalition } = demo(), rows = [coalition];
  const allied = partnerHelp('demo-leg', rows), call = { ...db.docs.defense.alarm.data, id: 'alarm' }, now = Date.now();
  assert.equal(allied.alarm.length, 1);
  const view = viewOf(db, world, now, '', 'nl', new Map(), allied);
  const own = Object.values(db.docs.defense_resp).map(r => r.data).filter(r => r.callId === 'alarm');
  // Zo telt het dashboard: eigen hulp en de toezeggingen van partners, elk met het eigen volk.
  const site = coverage(call, [...own, ...allied.alarm], now, (r, vs) => helpWorth(r, vs, id => db.docs.members[id].data.tribe));
  assert.equal(site.targets[0].missing, 150);
  assert.equal(view.missing(call).def, 150);
  assert.match(view.card('defense', call).embeds[0].description, /\b150\b/);
  assert.equal(viewOf(db, world, now).missing(call).def, 68250, 'zonder coalitie telt alleen de eigen hulp');
  // Houdt de leiding de coalitie voor zichzelf, dan verraadt het openbare kanaal niets.
  coalition.state.members['demo-leg'].access = 'leads';
  assert.deepEqual(partnerHelp('demo-leg', rows), {});
  assert.deepEqual(partnerHelp('demo-nova', rows), {}, 'niemand hielp NOVA nog');
});

test('gemiste vertrekken tellen nergens mee, ook niet van een partner', () => {
  const { db, world, coalition } = demo(), allied = partnerHelp('demo-leg', [coalition]);
  const call = { ...db.docs.defense.alarm.data, id: 'alarm' };
  const [p] = allied.alarm;
  Object.assign(p, { sent: false, sendAt: Date.now() - MIN });
  assert.equal(viewOf(db, world, Date.now(), '', 'nl', new Map(), allied).missing(call).def, 68250);
  assert.equal(coverage(call, [p], Date.now(), () => 1).missed, 1);
});

test('een dorp versterkt zichzelf niet: niet via hulp, aanval, levering of coalitie', () => {
  const { db, coalition } = demo();
  assert.throws(() => write(db, 'luna', { op: 'set', col: 'defense_resp', data: help({ memberId: 'luna', fx: 8, fy: -2 }) }), SAME);
  assert.throws(() => write(db, 'lea', { op: 'set', col: 'ops_part', data: { opId: 'zon', fx: 18, fy: -6, speed: 5 } }), SAME);
  assert.throws(() => write(db, 'finn', { op: 'set', col: 'respledge', data: { reqId: 'graan', crop: 100, fx: 18, fy: -5 } }), SAME);
  write(db, 'cor', { op: 'set', col: 'defense_resp', id: 'goed', data: help() });
  assert.throws(() => write(db, 'cor', { op: 'merge', col: 'defense_resp', id: 'goed', data: { fx: 8, fy: -2 } }), SAME);
  // Een oude, foute toezegging blijft te bevestigen en te verwijderen.
  db.docs.defense_resp.goed.data.fx = 8; db.docs.defense_resp.goed.data.fy = -2;
  write(db, 'cor', { op: 'merge', col: 'defense_resp', id: 'goed', data: { sent: true } });
  const team = { id: 'demo-leg', world: 'demo', state: db }, v = viewer(team, as(db, 'cor'));
  const [alert, a] = Object.entries(coalition.state.docs.alerts).find(([, x]) => x.kind === 'defense' && x.from === 'demo-nova');
  const data = { fx: a.x, fy: a.y, speed: 5, units: 10, sendAt: Date.now(), eta: Date.now() + MIN };
  assert.throws(() => act(coalition, v, { action: 'pledge', alert, data }), SAME);
  assert.ok(act(coalition, v, { action: 'pledge', alert, data: { ...data, fx: 11, fy: 0 } }).id);
});

test('een later bevestigd vertrek schuift de aankomst mee, op de website en in Discord', () => {
  const { db, world } = demo(), plan = help({ sendAt: Date.now() - 10 * MIN, eta: Date.now() + 10 * MIN });
  write(db, 'cor', { op: 'set', col: 'defense_resp', id: 'site', data: plan }, { op: 'set', col: 'defense_resp', id: 'bot', data: { ...plan, fx: 12, fy: 1 } });
  write(db, 'cor', { op: 'merge', col: 'defense_resp', id: 'site', data: { sent: true } });
  // De knop onder de privémelding in Discord.
  db.docs.defense_resp.bot.data.sendAt += 11 * MIN; db.docs.defense_resp.bot.data.eta += 11 * MIN;
  const v = viewOf(db, world), press = v.departures('cor').find(p => p.id === 'bot');
  const reply = execute({ v, me: as(db, 'cor'), key: `ah:defense_resp:bot:${press.rev}:sent`, write: ops => applyOps(db, as(db, 'cor'), ops) });
  for (const id of ['site', 'bot']) {
    const r = db.docs.defense_resp[id].data;
    assert.equal(r.sent, true);
    assert.equal(r.eta - r.sendAt, 20 * MIN, 'de reistijd blijft gelijk');
    assert.ok(Math.abs(r.sendAt - Date.now()) < 2000);
  }
  assert.match(reply.embeds[0].description, /Aankomst <t:\d+:f>/);
  // Wie zelf een vertrektijd opgeeft, houdt die. Een tweede keer bevestigen verandert niets.
  const eta = db.docs.defense_resp.site.data.eta;
  write(db, 'cor', { op: 'merge', col: 'defense_resp', id: 'site', data: { sent: true } });
  assert.equal(db.docs.defense_resp.site.data.eta, eta);
  const sendAt = Date.now() - 5 * MIN;
  write(db, 'cor', { op: 'set', col: 'defense_resp', id: 'zelf', data: help({ sendAt, eta: sendAt + 30 * MIN, sent: true }) });
  assert.equal(db.docs.defense_resp.zelf.data.sendAt, sendAt);
});

test('ook in de coalitie telt het echte vertrek', () => {
  const { db, coalition } = demo(), team = { id: 'demo-leg', world: 'demo', state: db }, v = viewer(team, as(db, 'cor'));
  const alert = Object.entries(coalition.state.docs.alerts).find(([, x]) => x.kind === 'defense' && x.from === 'demo-nova')[0];
  const now = Date.now(), data = { fx: 11, fy: 0, speed: 5, units: 10, sendAt: now + MIN, eta: now + 31 * MIN };
  const { id } = act(coalition, v, { action: 'pledge', alert, data }, now);
  act(coalition, v, { action: 'sent', target: id, sent: true }, now + 6 * MIN);
  const p = coalition.state.docs.pledges[id];
  assert.deepEqual([p.sent, p.sendAt, p.eta], [true, now + 6 * MIN, now + 36 * MIN]);
});

test('een hulpvoorstel slaat het aangevallen dorp over', () => {
  const now = Date.now(), people = [{ id: 'a', status: 'actief', tribe: 1 }];
  const report = (x, y) => ({ memberId: 'a', x, y, available: true, at: now, infantry: 100, cavalry: 0 });
  const options = helpOptions({ x: 1, y: 1, memberId: 'b', arrival: now + 5 * HOUR }, [report(1, 1), report(2, 2)], [], people, now, 1);
  assert.deepEqual(options.map(o => o.r.x), [2]);
});

test('de klok volgt de server, ook als het apparaat verkeerd staat of intussen wordt goedgezet', () => {
  resetClock();
  const wrong = 3 * MIN, t0 = 1e12;
  // Apparaat loopt drie minuten voor; heen en terug duurt 200 ms.
  assert.equal(syncClock(t0 - wrong + 100, t0, t0 + 200), -wrong);
  assert.ok(Math.abs(serverNow() - (Date.now() - wrong)) < 50);
  // Een trage reis mag de betere meting niet verdringen.
  syncClock(t0 - wrong + 3000, t0, t0 + 4000);
  assert.equal(clockOffset(), -wrong);
  // Klok goedgezet: meteen weer nul. Een verschil kleiner dan de onzekerheid telt ook als nul.
  assert.equal(syncClock(t0 + 100, t0, t0 + 200), 0);
  assert.equal(syncClock(t0 + 260, t0, t0 + 300), 0);
  // Onbruikbare antwoorden, zoals van een oudere server, veranderen niets.
  for (const bad of [undefined, NaN, 0]) assert.equal(syncClock(bad, t0, t0 + 1), 0);
  assert.equal(syncClock(t0, t0 + 5, t0), 0);
  resetClock();
});

test('snelle synchronisatie laadt de werkruimte alleen als er iets veranderde', async () => {
  const { default: handler, createApi } = await import('../api/[action].js');
  assert.ok(handler);
  const id = randomUUID(), user = randomUUID(), other = randomUUID(), db = emptyState(), reads = [];
  addPlayer(db, user, 'Ada', true);
  put(db, 'settings', 'alliance', { name: 'Legio', tag: 'LEG' });
  const row = { id, world: 'demo', state: db, revision: 4, accounts: [user], owner_id: user, trial_until: new Date(Date.now() + HOUR).toISOString() };
  let who = user;
  const connect = () => ({
    auth: { getUser: async () => ({ data: { user: { id: who, email_confirmed_at: 'ja' } } }) },
    from() {
      const filters = []; let columns = '', patch;
      const q = { select(c) { columns ||= c; return q; }, update(p) { patch = p; return q; }, eq(k, v) { filters.push(r => r[k] === v); return q; },
        contains(k, v) { filters.push(r => v.every(x => r[k].includes(x))); return q; },
        async maybeSingle() {
          const hit = filters.every(f => f(row)) ? row : null;
          if (patch) { if (hit) Object.assign(row, structuredClone(patch)); return { data: hit && { id } }; }
          reads.push(columns);
          return { data: hit && structuredClone(columns === '*' ? row : Object.fromEntries(columns.split(',').map(c => [c, row[c]]))) };
        } };
      return q;
    }
  });
  const api = createApi({ env: { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'voorbeeld' }, connect });
  const sync = async query => {
    const res = { statusCode: 200, setHeader() {}, end(body) { this.body = JSON.parse(body); } };
    await api({ url: '/api/sync?' + query, method: 'GET', headers: { authorization: 'Bearer x', 'x-alliance-id': id } }, res);
    return [res.statusCode, res.body];
  };
  const [, first] = await sync('since=0');
  assert.equal(first.reset, true);
  assert.equal(first.row, row.revision);
  assert.ok(Math.abs(first.now - Date.now()) < 2000);
  reads.length = 0;
  const known = `since=${first.rev}&scope=${encodeURIComponent(first.scope)}&row=${first.row}`;
  const [status, same] = await sync(known);
  assert.deepEqual([status, Object.keys(same).sort()], [200, ['now', 'unchanged']]);
  assert.ok(!reads.includes('*'), 'de werkruimte bleef in de database');
  // Een wijziging geeft meteen het volledige antwoord, met alleen wat nieuw is.
  put(row.state, 'announcements', 'a', { title: 'Nieuw' }); row.revision++;
  const [, next] = await sync(known);
  assert.deepEqual([next.reset, next.changes.map(c => c.id), next.row], [false, ['a'], row.revision]);
  // De korte weg slaat geen enkele controle over.
  who = other;
  assert.equal((await sync(`since=${next.rev}&row=${next.row}`))[0], 403);
  who = user; row.trial_until = new Date(Date.now() - 1000).toISOString();
  assert.equal((await sync(`since=${next.rev}&row=${next.row}`))[0], 402);
});

// ---- Oorlogsscherm en verdeler ----
const at = 1.8e12;
const person = (id, more = {}) => ({ id, name: id, tribe: 1, status: 'actief', activeHours: '', ...more });
const troops = (memberId, x, y, praet, more = {}) => ({ memberId, x, y, available: true, at: at - HOUR, ts: 0, ...troopFields(1, [0, praet, 0, 0, 0, 0, 0, 0, 0, 0]), ...more });
const attack = (id, x, y, hours, more = {}) => ({ id, memberId: 'doel', x, y, arrival: at + hours * HOUR, vs: 'inf', ...more });
const plan = (calls, reports, people, opts = {}) => {
  const sources = defenceSources(reports, { people, now: at, calls: calls.map(c => c.d), ...opts });
  return distribute({ calls, sources, now: at, ...opts });
};

test('de verdeler dekt eerst het dorp met de minste ruimte en stuurt niet meer dan nodig', () => {
  // Praetorianen: 65 tegen infanterie, snelheid 5. Van (0|0) naar (10|0) is twee uur.
  const near = attack('dichtbij', 10, 0, 3), far = attack('ver', 0, 40, 10);
  const people = [person('a'), person('b')], reports = [troops('a', 0, 0, 1000), troops('b', 0, 39, 1000)];
  const out = plan([{ d: far, points: 65000 }, { d: near, points: 32500 }], reports, people);
  // b haalt het dichtbije dorp nooit: a gaat daarheen, b naar het verre dorp.
  assert.deepEqual(out.orders.map(o => [o.d.id, o.s.m.id, o.units]), [['dichtbij', 'a', 500], ['ver', 'b', 1000]]);
  assert.ok(out.calls.every(c => c.short === 0));
  const [o] = out.orders;
  assert.equal(o.sec, 7200);
  assert.equal(o.eta, near.arrival - MIN, 'een minuut voor de klap binnen');
  assert.deepEqual([o.counts[1], o.defInf, o.upkeep], [500, 32500, 500]);
});

test('de verdeler laat troepen thuis en slaat over wie niet kan', () => {
  const d = attack('x', 10, 0, 5), all = 1e6;
  const people = [person('ok'), person('weg', { status: 'weg' }), person('sit', { status: 'vakantie' }), person('oud'), person('doel'), person('ver'), person('slaap', { activeHours: '20-21' }), person('bezet')];
  const reports = [troops('ok', 0, 0, 1000), troops('ok', 10, 0, 900), troops('weg', 1, 0, 1000), troops('sit', 2, 0, 1000), troops('oud', 3, 0, 1000, { at: at - 3 * 24 * HOUR }),
    troops('doel', 4, 0, 1000), troops('ver', 0, 90, 1000), troops('slaap', 5, 0, 1000), troops('bezet', 6, 0, 1000, { available: false })];
  const sitters = [{ memberId: 'sit', sitter: 'ok', placed: true, start: at - HOUR, end: at + HOUR }];
  const run = opts => plan([{ d, points: all }], reports, people, { sitters, ...opts });
  const out = run({ keep: 25 });
  // Ook het andere dorp van wie aangevallen wordt, kan iets sturen.
  assert.deepEqual(out.orders.map(o => [o.s.m.id, o.s.r.x, o.units, o.s.sitter]).sort(), [['doel', 4, 750, null], ['ok', 0, 750, null], ['sit', 2, 750, 'ok']]);
  assert.deepEqual(Object.fromEntries(out.skipped.map(({ s, why }) => [s.m.id + s.r.x, why])), { ok10: 'attacked', weg1: 'away', oud3: 'old', ver0: 'far', slaap5: 'hours', bezet6: 'busy' });
  assert.equal(out.calls[0].short, all - 3 * 750 * 65);
  assert.ok(run({ asleep: true }).orders.some(o => o.s.m.id === 'slaap'), 'de leider kan ook wie slaapt vragen');
  // Zonder ingestelde sitter in Travian blijft een afwezige buiten het plan.
  sitters[0].placed = false;
  assert.ok(!run({}).orders.some(o => o.s.m.id === 'sit'));
});

test('de verdeler redt eerst wat te redden is', () => {
  // a haalt beide dorpen. Het grote gat is met a alleen nooit te dichten, het kleine wel.
  const small = attack('klein', 10, 0, 4), big = attack('groot', 0, 10, 4);
  const out = plan([{ d: big, points: 1e6 }, { d: small, points: 6500 }], [troops('a', 0, 0, 1000)], [person('a')]);
  assert.deepEqual(out.calls.map(c => [c.d.id, c.got]), [['groot', 900 * 65], ['klein', 6500]]);
});

test('beloofde troepen en troepen in een aanval zijn niet nog eens vrij', () => {
  const people = [person('a')], report = troops('a', 0, 0, 1000);
  const free = bookings => defenceSources([report], { people, now: at, bookings })[0].amount;
  const base = { memberId: 'a', fx: 0, fy: 0, at: at - MIN };
  assert.equal(free([]), 1000);
  assert.equal(free([{ ...base, u2: 300 }]), 700);
  assert.equal(free([{ ...base, units: 400 }]), 600, 'ook zonder aantallen per eenheid');
  assert.equal(free([{ ...base, u2: 300, at: at - 2 * HOUR }]), 1000, 'de opgave is nieuwer en telt ze al niet meer');
  assert.equal(free([{ ...base, fx: 5, u2: 300 }]), 1000, 'een ander dorp');
  const op = { id: 'o', tx: 10, ty: 0, landing: at + HOUR, status: 'gepland' }, part = { ...base, opId: 'o', speed: 5, u2: 200, sent: true };
  const away = (o, p, now) => awayInOps([o], [p], { now }).length;
  assert.equal(away(op, part, at), 1);
  assert.equal(away(op, part, at + 4 * HOUR), 0, 'weer thuis');
  assert.equal(away(op, { ...part, sent: false }, at), 0, 'vertrek gemist: de troepen staan nog thuis');
  assert.equal(away({ ...op, status: 'afgerond' }, part, at), 0);
});

test('een nieuwe opgave maakt geplande hulp en open opdrachten niet opnieuw vrij', () => {
  const people = [person('a')], reports = [troops('a', 0, 0, 1000, { upd: at - MIN })];
  const call = attack('d', 1, 0, 3);
  const row = { memberId: 'a', callId: 'd', fx: 0, fy: 0, at: at - HOUR, sendAt: at + HOUR, eta: at + 2 * HOUR, units: 800, u2: 800 };
  function check(expected, data, pledges = []) {
    const bookings = troopBookings(col => data[col] || [], { now: at, pledges });
    const [source] = defenceSources(reports, { people, now: at, bookings });
    const [option] = helpOptions(call, reports, bookings, people, at, 1);
    assert.equal(source.amount, expected);
    assert.equal(option.units, expected);
    assert.equal(option.points.defInf, 65 * expected);
  }
  const defense = [call], response = { ...row, sent: false };
  check(200, { defense, orders: [{ ...row, status: 'open' }] });
  check(200, { defense, orders: [{ ...row, status: 'accepted' }], defense_resp: [response] });
  check(200, {}, [{ ...response, arrival: call.arrival }]);
  check(1000, { defense, defense_resp: [{ ...response, sendAt: at - MIN }] });
  check(1000, { defense, defense_resp: [{ ...row, sent: true, sendAt: at - 5 * MIN }] });
  check(200, { defense, defense_resp: [{ ...row, sent: true, sendAt: at }] });
  check(1000, { defense, orders: [{ ...row, status: 'declined' }] });
});

test('het laatste vertrekmoment past bij de uren waarop iemand online is', () => {
  const day = Date.UTC(2027, 0, 5), h = n => day + n * HOUR;
  assert.equal(leaveBy('18-22', h(12), h(20)), h(20));
  assert.equal(leaveBy('18-22', h(12), h(23)), h(22) - 1000, 'voor het slapengaan');
  assert.equal(leaveBy('18-22', h(12), h(17)), null);
  assert.equal(leaveBy('meestal savonds', h(12), h(17)), h(17), 'onduidelijke uren beslissen niets');
  assert.equal(leaveBy('18-22', h(12), h(23), 60), h(21) - 1000, 'in de tijd van de spelserver');
});

test('aanvallen op één dorp vormen één doel, met tekorten per soort en alles op de tijdlijn', () => {
  const calls = [attack('a1', 1, 1, 1, { needDef: 1000, waves: 2 }), attack('a2', 1, 1, 2, { needDef: 500, vs: 'cav', needCrop: 800 }), attack('b', 5, 5, 3, { needDef: 100 }), attack('oud', 9, 9, -1)];
  const responses = [
    { id: 'p', callId: 'a1', units: 1, defInf: 400, defCav: 0, sendAt: at + 10 * MIN, eta: at + 50 * MIN, sent: false },
    { id: 'm', callId: 'a1', units: 1, defInf: 900, defCav: 0, sendAt: at - MIN, eta: at + 50 * MIN, sent: false },
    { id: 's', callId: 'b', units: 1, defInf: 100, defCav: 0, sendAt: at - HOUR, eta: at + HOUR, sent: true }];
  const rows = analyzeIncoming(calls, { now: at, responses, helpValue: (r, vs) => vs === 'cav' ? r.defCav : r.defInf });
  const crops = cropStates([{ x: 1, y: 1, status: 'actief', provision: { at: at - MIN, stock: 1000, max: 8000, net: -500, buffer: 0, incoming: [] } }], at);
  const targets = warTargets(rows, crops);
  assert.deepEqual(targets.map(g => g.key), ['1|1', '5|5']);
  const [g] = targets;
  assert.deepEqual([g.rows.length, g.waves, g.missed, g.gaps.inf.missing, g.gaps.cav.missing, g.gaps.crop.missing], [2, 3, 1, 600, 500, 800]);
  assert.equal(targets[1].priority, 'covered');
  assert.ok(Math.abs(g.crop.emptyAt - (at + 2 * HOUR - MIN)) < 2000);
  const moving = travelling(calls, d => responses.filter(r => r.callId === d.id), at);
  assert.deepEqual(moving.map(m => m.state).sort(), ['missed', 'planned', 'road']);
  const lanes = dayLanes({ targets, moving, crops, now: at });
  assert.deepEqual(lanes[0].marks.map(m => m.kind), ['send', 'help', 'attack', 'crop', 'attack']);
  assert.deepEqual(lanes[1].marks.map(m => m.kind), ['help', 'attack']);
});
