// Persoonlijke opdrachten van de verdedigingsleider: de serverregels, wie wat ziet en de privéberichten in Discord.
// Zonder netwerk of database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOps, housekeep } from '../domain.mjs';
import { visible } from '../public/policy.js';
import { viewOf } from '../discord/cards.mjs';
import { deliveries } from '../discord/plan.mjs';
import { callees } from '../discord/callout.mjs';
import { fresh, respond } from '../discord/respond.mjs';
import { BOT_LANGS } from '../discord/text.mjs';
import { ORDER_TEXT } from '../discord/text-orders.mjs';
import { orderState } from '../public/planview.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const person = (name, more = {}) => ({ v: 1, data: { name, role: 'lid', approved: true, status: 'actief', tribe: 1, at: Date.now() - DAY, ...more } });
function make() {
  const now = Date.now();
  const db = { docs: {
    settings: { alliance: { v: 1, data: { name: 'Test', tag: 'LEG', tzOffset: 0, worldSpeed: 1 } } },
    members: { def: person('Vera', { role: 'verdedigingsleider' }), doel: person('Bram'), sel: person('Selma', { villages: [{ x: 5, y: 0, name: 'Haven' }] }), sit: person('Tarik'), weg: person('Hand', { status: 'vakantie', tribe: 3 }) },
    defense: { call: { v: 1, data: { memberId: 'doel', by: 'doel', at: now - HOUR, x: 0, y: 0, vName: 'Kapitool', arrival: now + 3 * HOUR, status: 'open', needDef: 60000, vs: 'inf' } } },
    sitters: { sitter1: { v: 1, data: { memberId: 'weg', by: 'weg', sitter: 'sit', placed: true, status: 'open', at: now - DAY, start: now - HOUR, end: now + DAY } } }
  }, rev: 0, activity: [], auth: {}, secret: {} };
  const as = id => ({ id, ...db.docs.members[id].data });
  const write = (id, ...ops) => applyOps(db, as(id), ops);
  const order = (more = {}, by = 'def', id = 'vraag') => write(by, { op: 'set', col: 'orders', id, data: { callId: 'call', memberId: 'sel', fromName: 'Haven', fx: 5, fy: 0, unit: 'Praetoriaan', speed: 5, units: 400, u2: 400, defInf: 26000, defCav: 14000, sendAt: now + HOUR, eta: now + 2 * HOUR, ...more } });
  const get = (col, id) => db.docs[col]?.[id]?.data;
  const pledges = () => Object.values(db.docs.defense_resp || {}).flatMap(r => r.data ? [r.data] : []);
  return { db, now, write, order, get, pledges, as };
}

test('een aanvaarde opdracht wordt gewone hulp met dezelfde troepen en looptijd', () => {
  const w = make();
  w.order();
  assert.deepEqual([w.get('orders', 'vraag').status, w.get('orders', 'vraag').to], ['open', 'sel']);
  assert.equal(w.pledges().length, 0, 'zonder ja telt er niets mee');
  assert.throws(() => w.write('doel', { op: 'merge', col: 'orders', id: 'vraag', data: { status: 'accepted' } }));
  assert.throws(() => w.write('def', { op: 'merge', col: 'orders', id: 'vraag', data: { status: 'accepted' } }), /Alleen wie de opdracht kreeg/);
  assert.throws(() => w.write('sel', { op: 'merge', col: 'orders', id: 'vraag', data: { units: 1 } }));
  w.write('sel', { op: 'merge', col: 'orders', id: 'vraag', data: { status: 'accepted' } });
  const [p] = w.pledges();
  assert.deepEqual([p.memberId, p.fx, p.u2, p.defInf, p.sendAt, p.eta, p.sent, p.via], ['sel', 5, 400, 26000, w.now + HOUR, w.now + 2 * HOUR, false, undefined]);
  assert.throws(() => w.write('sel', { op: 'merge', col: 'orders', id: 'vraag', data: { status: 'declined' } }), /al beantwoord/);
  // Trekt het lid de hulp weer in, dan ziet de leiding dat bij de opdracht.
  w.write('sel', { op: 'delete', col: 'defense_resp', id: w.get('orders', 'vraag').resp });
  assert.equal(w.get('orders', 'vraag').status, 'declined');
});

test('alleen de verdedigingsleiding geeft opdrachten, op tijd en één per dorp', () => {
  const w = make();
  assert.throws(() => w.order({}, 'doel'));
  assert.throws(() => w.order({ eta: w.now + 4 * HOUR }), /niet meer op tijd/);
  assert.throws(() => w.order({ sendAt: w.now - MIN }), /niet meer op tijd/);
  assert.throws(() => w.order({ fx: 0, fy: 0 }), /hetzelfde dorp/);
  assert.throws(() => w.order({ to: 'sit' }), /lid zelf of naar de ingestelde sitter/);
  w.order();
  assert.throws(() => w.order({}, 'def', 'vraag2'), /al een open opdracht/);
  w.write('sel', { op: 'merge', col: 'orders', id: 'vraag', data: { status: 'declined', reason: 'Geen troepen meer' } });
  w.order({}, 'def', 'vraag2');
  assert.equal(w.get('orders', 'vraag').reason, 'Geen troepen meer');
});

test('een sitter krijgt de opdracht van wie afwezig is en bevestigt ook het vertrek', () => {
  const w = make();
  w.order({ memberId: 'weg', to: 'sit', fx: 9 });
  assert.throws(() => w.write('weg', { op: 'merge', col: 'orders', id: 'vraag', data: { status: 'accepted' } }));
  w.write('sit', { op: 'merge', col: 'orders', id: 'vraag', data: { status: 'accepted' } });
  const id = w.get('orders', 'vraag').resp;
  assert.deepEqual([w.get('defense_resp', id).memberId, w.get('defense_resp', id).via], ['weg', 'sit']);
  assert.throws(() => w.write('sel', { op: 'merge', col: 'defense_resp', id, data: { sent: true } }));
  w.write('sit', { op: 'merge', col: 'defense_resp', id, data: { sent: true } });
  const p = w.get('defense_resp', id);
  assert.ok(p.sent && Math.abs(p.sendAt - Date.now()) < 5000 && p.eta - p.sendAt === HOUR, 'de aankomst schuift mee met het vertrek');
  // Niemand schrijft zelf een via: die komt alleen uit een aanvaarde opdracht.
  assert.throws(() => w.write('sel', { op: 'set', col: 'defense_resp', data: { callId: 'call', via: 'sel', memberId: 'weg', fx: 9, fy: 0, speed: 5, units: 1, sendAt: w.now, eta: w.now + HOUR } }));
});

test('een opdracht is alleen zichtbaar voor wie ze uitvoert en voor de leiding', () => {
  const w = make(), sees = id => visible({ ...w.as(id) }, 'orders', 'vraag', w.get('orders', 'vraag'));
  w.order({ memberId: 'weg', to: 'sit', fx: 9 });
  assert.deepEqual(['def', 'sit', 'weg', 'sel', 'doel'].map(sees), [true, true, true, false, false]);
  const o = w.get('orders', 'vraag'), call = w.get('defense', 'call');
  assert.equal(orderState(o, call, w.now), 'open');
  assert.equal(orderState(o, call, w.now + 2 * HOUR + MIN), 'expired', 'de looptijd is een uur en de aanval landt over drie');
  assert.equal(orderState(o, { ...call, status: 'gesloten' }, w.now), 'expired');
  // Een lid dat vertrekt, laat geen opdrachten achter. Oude opdrachten verdwijnen vanzelf.
  housekeep(w.db, w.now + 60 * DAY);
  assert.ok(!w.get('orders', 'vraag'));
});

// ---- Discord ----
function bot() {
  const w = make(), c = { ...fresh(), enabled: true, lang: 'nl', links: Object.fromEntries(['def', 'sel', 'sit', 'weg', 'doel'].map((memberId, i) => [i + 1, { memberId, name: memberId, at: 1, dm: 1 }])) };
  let seq = 0, t = Date.now();
  const view = (lang = 'nl') => viewOf(w.db, null, t, 'ts1.x1.europe.travian.com', 'nl').as(lang);
  const say = (uid, e, lang) => respond({ id: String(++seq), userId: String(uid), name: 'speler', ...e }, { db: w.db, c, v: view(lang), now: t, codes: new Map(), limited: new Map(), once: () => true, save() {}, changed() {}, wrote() {} });
  const dms = () => [...deliveries(view(), c)].filter(j => /:order(no)?:/.test(j.key));
  return { ...w, c, view, say, dms, at: ms => { t = ms; } };
}
const text = r => r.embeds[0].description, keys = r => r.components.flatMap(row => row.components.map(b => b.custom_id || b.url));

test('een opdracht komt alleen als privébericht bij wie ze uitvoert, met knoppen', () => {
  const w = bot(), called = () => callees(w.view(), w.c, { ...w.get('defense', 'call'), id: 'call' }).some(h => h.memberId === 'sel');
  assert.equal(called(), true);
  w.order({ note: 'Voor de tweede golf @everyone' });
  const [dm, ...rest] = w.dms();
  assert.equal(rest.length, 0);
  assert.deepEqual([dm.uid, dm.key, dm.channel], ['2', 'dm:2:order:vraag', undefined]);
  assert.match(text(dm.payload), /Stuur \*\*400 Praetoriaan\*\*/);
  assert.match(text(dm.payload), /Van Haven \(5\|0\) naar Kapitool \(0\|0\)/);
  assert.ok(!text(dm.payload).includes('@everyone'));
  assert.deepEqual(keys(dm.payload), ['ah:orders:vraag:0:yes', 'ah:orders:vraag:0:no']);
  // Wie al een opdracht heeft, krijgt geen algemene oproep meer voor dezelfde aanval.
  assert.equal(called(), false);
  // Zonder toestemming voor privéberichten stuurt de bot niets.
  w.c.links[2].dm = 0;
  assert.equal(w.dms().length, 0);
  // Later toestemming geven haalt geen oude berichten op.
  w.c.links[2].dm = Date.now() + MIN;
  assert.equal(w.dms().length, 0);
});

test('ja zeggen in Discord noteert de hulp, en de knop daarna bevestigt het vertrek', () => {
  const w = bot();
  w.order();
  assert.throws(() => w.say(5, { key: 'ah:orders:vraag:0:yes' }), /Alleen wie de opdracht kreeg/);
  assert.deepEqual(keys(w.say(2, { cmd: 'verdediging' })).slice(0, 2), ['ah:orders:vraag:0:yes', 'ah:orders:vraag:0:no'], 'ook met /alliantie verdediging');
  const yes = w.say(2, { key: 'ah:orders:vraag:0:yes' }), [game, sent] = keys(yes);
  assert.equal(yes.embeds[0].title, 'Je hulp is genoteerd');
  assert.match(game, /^https:\/\/ts1\.x1\.europe\.travian\.com\//);
  assert.equal(w.pledges().length, 1);
  assert.throws(() => w.say(2, { key: 'ah:orders:vraag:0:no' }), /al beantwoord/);
  assert.match(text(w.say(2, { key: sent })), /Vertrek genoteerd/);
  assert.equal(w.pledges()[0].sent, true);
  assert.equal(w.dms().length, 0);
});

test('de sitter doet hetzelfde voor een ander account', () => {
  const w = bot();
  w.order({ memberId: 'weg', to: 'sit', fx: 9, u2: 400 });
  const [dm] = w.dms();
  assert.equal(dm.uid, '3');
  assert.match(text(dm.payload), /als sitter van Hand/);
  const [, sent] = keys(w.say(3, { key: 'ah:orders:vraag:0:yes' }));
  assert.match(text(w.say(3, { key: sent })), /Vertrek genoteerd/);
  assert.deepEqual([w.pledges()[0].memberId, w.pledges()[0].sent], ['weg', true]);
});

test('de leider hoort wie weigert en wie niet antwoordt, één keer', () => {
  const w = bot();
  w.order();
  assert.match(text(w.say(2, { key: 'ah:orders:vraag:0:no' })), /zoekt iemand anders/);
  let [dm, ...rest] = w.dms();
  assert.equal(rest.length, 0);
  assert.deepEqual([dm.uid, dm.key, dm.payload.embeds[0].title], ['1', 'dm:1:orderno:vraag', 'Selma kan niet helpen']);
  w.c.receipts = { [dm.key]: { at: 1 } };
  assert.equal(w.dms().length, 0);
  const late = bot();
  late.order();
  late.at(late.now + 2 * HOUR + 5 * MIN);
  [dm, ...rest] = late.dms();
  assert.deepEqual([rest.length, dm.uid, dm.payload.embeds[0].title], [0, '1', 'Selma gaf geen antwoord']);
  late.at(late.now + 4 * HOUR);
  assert.equal(late.dms().length, 0, 'na de aanval is het niet meer nuttig');
});

test('elke tekst bestaat in zeven talen, met dezelfde invulplekken', () => {
  const slots = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [k, row] of Object.entries(ORDER_TEXT)) {
    assert.equal(row.length, BOT_LANGS.length, k);
    for (const s of row) { assert.ok(s.trim(), k); assert.equal(slots(s), slots(row[0]), k + ': ' + s); }
  }
  for (const k of ['or.yes', 'or.no']) for (const s of ORDER_TEXT[k]) assert.ok(s.length <= 80);
  const w = bot();
  w.order({ note: 'n'.repeat(300) });
  for (const lang of BOT_LANGS) {
    const [dm] = [...deliveries(w.view(lang), { ...w.c, lang, links: { 2: { ...w.c.links[2], speaks: lang } } })].filter(j => /:order:/.test(j.key));
    assert.ok(dm.payload.embeds[0].title.length <= 245 && !/\{\w+\}|or\.\w/.test(JSON.stringify(dm.payload.embeds)), lang);
  }
});
