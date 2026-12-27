// Oasehulp: gevechtsregels, opbrengst, advies, grenzen voor een farmlijst en het plakken van dieren.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANIMALS, BOUNTY, SPAWNS, UNIT_COST, bestGroup, cleanGroup, costOf, fight, fighters, fullBounty, isMounted, limits, needed, parseAnimals, parseOasis, rainbowUnits, rhythm, safe, smithy, verdict, visitEvery } from '../public/oasis.js';
import { PLAYABLE, UNIT_COMBAT, unitKind } from '../public/calc.js';
import { catalogs } from '../public/locales.js';

const beasts = o => ANIMALS.map((_, i) => o[i] || 0);
const only = (i, n) => [0,1,2,3,4,5].map(k => k === i ? n : 0);
const iron = beasts({ 0: 8, 1: 6, 3: 5 }), near = (a, b, d = 0.05) => assert.ok(Math.abs(a - b) <= d, `${a} is geen ${b}`);
const TT = 3; // Toetatis donder bij de Galliërs

test('De smidse geeft de waarden uit de officiële tabel voor niveau 20', () => {
  near(smithy(40, 1, 20), 52.4); near(smithy(100, 2, 20), 127.7); near(smithy(180, 3, 20), 226.1);
  assert.equal(smithy(100, 2, 0), 100);
  assert.equal(smithy(100, 2, 99), smithy(100, 2, 20));
});

test('Elk volk heeft kosten voor zes eenheden en alleen vechters doen mee', () => {
  for (const tribe of PLAYABLE) {
    assert.equal(UNIT_COST[tribe].length, 6);
    for (const row of UNIT_COST[tribe]) assert.ok(row.length === 4 && row.every(n => n >= 15 && n < 1000));
    assert.equal(fighters(tribe).length, 5);
    for (const i of fighters(tribe)) { assert.notEqual(unitKind(tribe, i), 'scout'); assert.ok(UNIT_COMBAT[tribe][i][0] > 0); }
    assert.ok(fighters(tribe).some(i => isMounted(tribe, i)) && fighters(tribe).some(i => !isMounted(tribe, i)));
  }
  assert.equal(costOf(3, TT), 1090);
  assert.deepEqual(fighters(99), []);
});

test('Een overval en een gewone aanval volgen de gevechtsregels', () => {
  // 100 ruiters met 100 aanval tegen 8 ratten, 6 spinnen en 5 vleermuizen: 8·20 + 6·40 + 5·50 + 10 basis.
  const x = (660 / 10000) ** 1.5, raid = fight({ tribe: 3, units: only(TT, 100), animals: iron }), hit = fight({ tribe: 3, units: only(TT, 100), animals: iron, move: 'attack' });
  near(raid.lost, x / (1 + x), 1e-9); near(hit.lost, x, 1e-9);
  assert.deepEqual(raid.dead, only(TT, Math.round(100 * x)));
  assert.equal(raid.cost, raid.deadCount * 1090);
  assert.deepEqual(hit.killed, iron);
  assert.equal(hit.bounty, 19 * BOUNTY);
  assert.equal(hit.net, hit.bounty - hit.cost);
  // Voetvolk en ruiterij samen: de verdediging telt naar verhouding.
  const mix = fight({ tribe: 1, units: [100, 0, 0, 0, 50, 0], animals: iron }), foot = 4000 / 10000;
  near(mix.defence, 10 + 8 * (25 * foot + 20 * (1 - foot)) + 6 * (35 * foot + 40 * (1 - foot)) + 5 * (66 * foot + 50 * (1 - foot)), 1e-9);
});

test('Een losse zwakke eenheid sterft altijd, met een held erbij niet', () => {
  assert.equal(fight({ tribe: 2, units: only(0, 1), animals: beasts({}) }).deadCount, 1);
  assert.equal(fight({ tribe: 2, units: only(0, 1), hero: 5000, animals: beasts({ 0: 1 }) }).deadCount, 0);
  assert.equal(fight({ tribe: 2, units: only(3, 50), animals: iron }), null, 'verkenners vechten niet');
  assert.equal(fight({ tribe: 2, units: [], animals: iron }), null);
});

test('De tips kloppen met de regels', () => {
  const lost = (n, k, level = 0) => { const f = fight({ tribe: 3, units: only(TT, n), level, animals: iron.map(a => a * k) }); return f.lost / (1 - f.lost) * n; };
  near(lost(200, 2) / lost(200, 1), 2.83, 0.1);
  near(lost(400, 1) / lost(100, 1), 0.5, 0.01);
  near(1 - lost(200, 1, 20) / lost(200, 1, 0), 0.3, 0.03);
  const horseBetter = ANIMALS.map(([foot, horse], i) => horse < foot ? i : -1).filter(i => i >= 0);
  assert.deepEqual(horseBetter, [0, 3, 4, 5, 7]);
});

test('Het advies past bij de eigen troepen en houdt troepen over', () => {
  const units = [0, 200, 0, 150, 0, 60], best = bestGroup({ tribe: 3, units, level: 10, animals: iron });
  assert.equal(verdict(best), 'good');
  assert.ok(best.units.every((n, i) => n <= units[i]) && best.count < 410);
  assert.ok(best.cost * 2 <= best.bounty);
  // Geen losse eenheid erbij, en bij magere winst de groep die het meest overhoudt.
  const pair = bestGroup({ tribe: 1, units: [530, 280, 0, 0, 0, 0], animals: iron }).units.filter(n => n > 0);
  assert.ok(pair.length === 1 || Math.min(...pair) * 10 >= Math.max(...pair), pair.join());
  const wood = beasts({ 4: 12, 5: 8, 6: 3 }), clubs = { tribe: 2, units: only(0, 300), animals: wood }, thin = bestGroup(clubs);
  assert.equal(verdict(thin), 'thin');
  assert.ok(thin.net >= Math.max(...['raid', 'attack'].map(move => fight({ ...clubs, move }).net)));
  // Twee ruiters tegen een volle oase: niet sturen.
  const bad = bestGroup({ tribe: 3, units: only(TT, 2), animals: beasts({ 4: 12, 5: 8, 6: 3 }) });
  assert.equal(verdict(bad), 'bad');
  assert.equal(bestGroup({ tribe: 3, units, animals: beasts({}) }), null);
  assert.equal(bestGroup({ tribe: 3, units: [], animals: iron }), null);
  for (const tribe of PLAYABLE) for (const row of needed({ tribe, animals: iron })) {
    if (row.good) { assert.ok(row.profit && row.profit.n <= row.good.n); assert.equal(verdict(row.good), 'good'); }
  }
  assert.equal(fullBounty(iron), 3040);
});

test('Grenzen voor een vaste groep in de farmlijst', () => {
  const two = limits({ tribe: 3, units: only(TT, 2) }), many = limits({ tribe: 3, units: only(TT, 100) });
  assert.ok(two[0] >= 1 && two[0] < 10);
  assert.equal(two[9], 0);
  two.forEach((n, i) => assert.ok(many[i] >= n));
});

test('Dieren plakken werkt in elke taal van de site en in de volgorde van het spel', () => {
  assert.deepEqual(parseAnimals('Onbezette oase (12|-5)\nAfstand 3,5\n12\tRatten\n7\tSpinnen\n1\tWild zwijn'), beasts({ 0: 12, 1: 7, 4: 1 }));
  assert.deepEqual(parseAnimals('Ratte: 5, Bären: 2'), beasts({ 0: 5, 6: 2 }));
  assert.deepEqual(parseAnimals('\u202d3\u202c Wild Boars 14 × Bats'), beasts({ 4: 3, 3: 14 }));
  assert.deepEqual(parseAnimals('2 Tigres\n4 Murciélagos\n1 Araña'), beasts({ 8: 2, 3: 4, 1: 1 }));
  assert.deepEqual(parseAnimals('6 Pipistrelli\n3 Coccodrilli'), beasts({ 3: 6, 7: 3 }));
  assert.deepEqual(parseAnimals('8 6 0 5 0 0 0 0 0 1'), beasts({ 0: 8, 1: 6, 3: 5, 9: 1 }));
  assert.equal(parseAnimals('Legionair 40'), null);
  assert.equal(parseAnimals(''), null);
  for (const [lang, dict] of Object.entries(catalogs)) for (let i = 0; i < 10; i++) {
    if (!dict['animal.' + i]) continue;
    assert.deepEqual(parseAnimals('9 ' + dict['animal.' + i]), beasts({ [i]: 9 }), lang + ' ' + dict['animal.' + i]);
  }
});

// Een echt rapport: één Toetatis donder tegen drie vleermuizen. De ruiter sneuvelde, er ging één vleermuis dood.
const bats = beasts({ 3: 3 }), pair = [0, 0, 0, 1, 0, 1];
test('Een echt rapport komt precies uit, en met een Haeduaan erbij sterft er niemand', () => {
  const real = fight({ tribe: 3, units: only(TT, 1), animals: bats });
  assert.deepEqual([real.attack, real.defence, real.deadCount, real.cost, real.killed[3], real.bounty], [100, 160, 1, 1090, 1, 160]);
  assert.ok(fight({ tribe: 3, units: only(TT, 2), animals: bats }).deadCount > 0, 'twee dezelfde helpt niet');
  const rainbow = fight({ tribe: 3, units: pair, animals: bats });
  assert.deepEqual([rainbow.deadCount, rainbow.killed[3], rainbow.net], [0, 2, 320]);
  assert.deepEqual(bestGroup({ tribe: 3, units: only(TT, 40).map((n, i) => i === 5 ? 12 : n), animals: bats }).units, pair);
});

test('De veilige grens van een groep klopt met het gevecht', () => {
  for (const tribe of PLAYABLE) {
    const one = rainbowUnits(tribe);
    assert.ok(one.filter(Boolean).length >= 2 && one.every((n, i) => !n || isMounted(tribe, i)), 'volk ' + tribe);
    for (const units of [one, one.map(n => n * 2), one.map(n => n * 6), one.map(n => n * 800), fighters(tribe).reduce((u, i) => (u[i] = 3, u), Array(6).fill(0))]) for (const level of [0, 10]) {
      const s = safe({ tribe, units, level });
      s.each.forEach((n, i) => {
        if (n) assert.equal(fight({ tribe, units, level, animals: beasts({ [i]: n }) }).deadCount, 0, `volk ${tribe} dier ${i} × ${n}`);
        if (units[fighters(tribe)[0]] < 100 && Math.max(...units) < 100) assert.ok(fight({ tribe, units, level, animals: beasts({ [i]: n + 2 }) }).deadCount > 0, `volk ${tribe} dier ${i}: grens te laag`);
      });
      // Elke mix van de gewone dieren in een oase is veilig tot het kleinste aantal.
      for (const kinds of Object.values(SPAWNS)) {
        const n = Math.min(...kinds.map(i => s.each[i])), mix = beasts({});
        for (let k = 0; k < n; k++) mix[kinds[k % kinds.length]]++;
        if (n) assert.equal(fight({ tribe, units, level, animals: mix }).deadCount, 0);
      }
    }
    // Een tweede van dezelfde soort geeft minder ruimte dan één van elk.
    assert.ok(safe({ tribe, units: one.map(n => n * 2) }).limit < safe({ tribe, units: one }).limit);
  }
  assert.equal(safe({ tribe: 2, units: only(0, 1) }).limit, 0, 'een losse zwakke eenheid is nooit veilig');
  assert.equal(safe({ tribe: 3, units: [] }), null);
});

test('De kleinste gemengde groep verliest niemand en blijft binnen de eigen troepen', () => {
  for (const tribe of PLAYABLE) for (const animals of [bats, iron, beasts({ 6: 2 }), beasts({ 4: 5, 5: 2 })]) {
    const units = [30, 30, 30, 30, 30, 30], best = cleanGroup({ tribe, units, animals });
    if (!best) continue;
    assert.equal(best.deadCount, 0);
    assert.ok(best.bounty > 0 && best.units.every((n, i) => n <= units[i]));
  }
  assert.equal(cleanGroup({ tribe: 3, units: only(TT, 1), animals: bats }), null);
  assert.equal(cleanGroup({ tribe: 3, units: pair, animals: beasts({}) }), null);
});

test('Het ritme volgt uit reistijd en gemeten dieren', () => {
  // Haeduaan 13 velden per uur: 10 velden heen en terug duurt 1:32:18.
  const slow = rhythm({ tribe: 3, units: pair, oases: 20, distance: 10, every: 60 }), quick = rhythm({ tribe: 3, units: pair, oases: 20, distance: 10, every: 30 });
  assert.deepEqual([slow.trip, slow.groups, quick.groups], [5538, 40, 80]);
  assert.equal(rhythm({ tribe: 3, units: pair, oases: 5, distance: 1, every: 60 }).groups, 5);
  assert.equal(rhythm({ tribe: 3, units: pair, oases: 0, distance: 1, every: 60 }), null);
  const o = { tribe: 3, units: pair }, busy = visitEvery(o, 120, iron), calm = visitEvery(o, 120, beasts({ 0: 2 }));
  assert.deepEqual([busy.grown, busy.enough, busy.every], [650, false, 25]);
  assert.deepEqual([calm.enough, calm.every], [true, 120]);
  assert.equal(visitEvery(o, 0, iron), null);
  assert.equal(visitEvery(o, 60, beasts({})), null);
});

test('Een geplakt rapport geeft de dieren, de doden en de plek', () => {
  const zero = Array(11).fill(0).join('\t'), report = `[ARTW] ROBBY from village ROBBY\`s village\n\t0\t0\t0\t1\t0\t0\t0\t0\t0\t0\t0\n\t0\t0\t0\t1\t0\t0\t0\t0\t0\t0\t0\nBounty\n40\t40\t40\t40\nDEFENDER\nNature from village Unoccupied oasis (\u202d\u2212\u202d83\u202c|\u202d40\u202c)\n\t0\t0\t0\t3\t0\t0\t0\t0\t0\t0\n\t0\t0\t0\t1\t0\t0\t0\t0\t0\t0\nSupply lost\t2\t0`;
  assert.deepEqual(parseOasis(report), { animals: bats, killed: beasts({ 3: 1 }), xy: { x: -83, y: 40 } });
  assert.equal(parseOasis(`${zero}\n${zero}`), null, 'alleen de aanvaller');
  assert.deepEqual(parseOasis('8 6 0 5 0 0 0 0 0 1'), { animals: beasts({ 0: 8, 1: 6, 3: 5, 9: 1 }), killed: null, xy: null });
  // Twee plekken in de tekst: dan raden we niet.
  assert.equal(parseOasis('(1|2) (3|4)\n3 Ratten').xy, null);
});

test('Alle teksten bestaan in vijf talen met dezelfde invulplekken', () => {
  const marks = s => (s.match(/\{\w+\}/g) || []).sort().join();
  const keys = Object.keys(catalogs.nl).filter(k => /^(oasis|animal|rainbow)\.|^tools\.\w+\.(oasis|rainbow)$/.test(k));
  assert.ok(keys.length > 100);
  for (const k of keys) for (const lang of ['en', 'de', 'it', 'es']) {
    assert.ok(catalogs[lang][k], lang + ' ' + k);
    assert.equal(marks(catalogs[lang][k]), marks(catalogs.nl[k]), lang + ' ' + k);
  }
});
