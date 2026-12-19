// Wereldgeschiedenis, wereldcijfers, volglijst, regio's, rekenhulp en artefactplanner.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMapSql, worldTotals, recordHistory, worldHistory } from '../world.mjs';
import { indexWorld, worldNow, worldTrend, delta, allyRows, conquestList, conquestTotals, allyProfile, watchEvents, regionRows } from '../public/worldstats.js';
import { levelCost, upgradeCost, resSum, cpNeeded, cpPlan, cropPlan, cropProduction, counterPlan, FIELD_PROD } from '../public/tools.js';
import { parseArtefacts } from '../public/artefacts.js';
import { hutSize, hutMarkup, markMarkup, mapDefs, rulerTicks, villageIcon } from '../public/mapart.js';
import { MAP_TRIBES, matches } from '../public/mapview.js';
import { emptyState, addPlayer, put, member, writeState } from '../cloud/workspace.mjs';

// Dagkaartrij: [x, y, volk, dorp-id, dorp, uid, speler, aid, tag, inwoners, hoofddorp, (regio, punten)]
const V = (x, y, uid, aid, pop, extra = []) => [x, y, 1, x * 1000 + y, 'D' + x + '_' + y, uid, 'P' + uid, aid, aid ? 'T' + aid : '', pop, 0, ...extra];
// Dezelfde index als het dashboard gebruikt.
const index = villages => indexWorld({ villages });

test('map.sql: regio en punten alleen als de wereld ze heeft', () => {
  const sql = [
    "INSERT INTO `x_world` VALUES (1,10,-5,1,501,'Roma',7,'Aurelia',3,'LEG',540,NULL,TRUE,FALSE,FALSE,NULL);",
    "INSERT INTO `x_world` VALUES (2,11,-5,2,502,'Noord',8,'Max',3,'LEG',300,'Gallia Belgica',FALSE,FALSE,FALSE,1200);"
  ].join('\n');
  const rows = parseMapSql(sql);
  assert.deepEqual(rows[0], [10, -5, 1, 501, 'Roma', 7, 'Aurelia', 3, 'LEG', 540, 1]);
  assert.deepEqual(rows[1].slice(11), ['Gallia Belgica', 1200]);
});

test('Wereldgeschiedenis: totalen per dag, alliantiecijfers en een logboek van veroveringen', () => {
  const day1 = [V(0, 0, 1, 10, 500), V(1, 0, 2, 10, 300), V(5, 5, 3, 20, 400), [9, 9, 5, 999, 'Natar', 1, 'Natars', 0, '', 800, 0]];
  const tot = worldTotals(day1);
  assert.deepEqual([tot.villages, tot.players, tot.alliances, tot.pop], [3, 3, 2, 1200], 'Natarendorpen tellen niet mee');
  assert.deepEqual(tot.allies[10], [800, 2, 2]);
  const hist = { days: {} };
  recordHistory(hist, day1, '2026-12-10', [], true);
  const changes = [{ type: 'owner', x: 5, y: 5, village: 'D5_5', uid: 1, name: 'P1', aid: 10, tag: 'T10', otherUid: 3, otherName: 'P3', otherAid: 20, otherTag: 'T20' }, { type: 'new', x: 2, y: 2 }];
  const day2 = [V(0, 0, 1, 10, 520), V(1, 0, 2, 10, 300), V(5, 5, 1, 10, 400)];
  recordHistory(hist, day2, '2026-12-11', changes, true);
  recordHistory(hist, day2, '2026-12-11', changes, false);
  recordHistory(hist, day2, '2026-12-11', changes, true);
  assert.equal(hist.conquests.length, 1, 'dezelfde dag twee keer verversen geeft geen dubbele veroveringen');
  for (let d = 12; d <= 40; d++) recordHistory(hist, day2, '2027-01-' + String(d - 11).padStart(2, '0'), [], true);
  assert.equal(Object.keys(hist.allies).length, 21, 'alliantiecijfers: drie weken');
  assert.equal(Object.keys(hist.totals).length, 31);
  const back = n => new Date(Date.parse('2026-12-11T00:00:00Z') - n * 86400000).toISOString().slice(0, 10);
  const h2 = { days: {} };
  recordHistory(h2, day1, '2026-12-10', [], true);
  recordHistory(h2, day2, '2026-12-11', changes, true);
  const out = worldHistory(h2, '2026-12-11', back);
  assert.deepEqual(out.allyHist['10'], [800, 2, null, null]);
  assert.equal(out.conquests.length, 1);
  assert.equal(out.trend.length, 2);
});

test('Wereldcijfers: verschillen, veroveringen per alliantie en profiel van een alliantie', () => {
  const villages = [V(0, 0, 1, 10, 520), V(1, 0, 2, 10, 300), V(5, 5, 1, 10, 400), V(30, 30, 4, 20, 200), V(31, 30, 5, 20, 100)];
  const idx = index(villages);
  const now = worldNow(idx);
  assert.deepEqual(now, { villages: 5, players: 4, alliances: 2, pop: 1520 });
  const rows = worldTrend({ trend: [['2026-12-10', 4, 3, 2, 1300], ['2026-12-11', 5, 4, 2, 1520]] }, '2026-12-11');
  assert.deepEqual(delta(now, rows, 1, '2026-12-11'), { from: '2026-12-10', villages: 1, players: 1, alliances: 0, pop: 220 });
  const allies = allyRows(idx, { 10: [1000, 2, 900, 2] });
  assert.equal(allies[0].aid, 10);
  assert.equal(allies[0].d1, 220);
  assert.equal(allies[0].v1, 1);
  assert.equal(allies[1].d1, null);
  const list = conquestList({ conquests: [
    ['2026-12-11', 5, 5, 'D5_5', 1, 'P1', 10, 'T10', 3, 'P3', 20, 'T20'],
    ['2026-12-11', 1, 0, 'D1_0', 2, 'P2', 10, 'T10', 1, 'P1', 10, 'T10'],
    ['2026-12-01', 30, 30, 'X', 4, 'P4', 20, 'T20', 9, 'P9', 0, '']
  ] });
  const totals = conquestTotals(list, { since: '2026-12-05' });
  assert.deepEqual(totals.find(r => r.aid === 10), { aid: 10, tag: 'T10', gained: 1, lost: 0, internal: 1, net: 1 });
  assert.deepEqual(totals.find(r => r.aid === 20), { aid: 20, tag: 'T20', gained: 0, lost: 1, internal: 0, net: -1 });
  const p = allyProfile(idx, 20, { ours: [{ x: 0, y: 0 }], growth: { 4: { d1: 0, still: 4 } } });
  assert.deepEqual(p.center, { x: 31, y: 30 });
  assert.equal(p.members.length, 2);
  assert.equal(p.idle, 1);
  assert.equal(p.nearest.to.x, 30);
});

test('Volglijst: veroveringen, nieuwe dorpen, alliantiewissel en stilstand', () => {
  const villages = [V(0, 0, 1, 10, 520), V(5, 5, 1, 10, 400), V(30, 30, 4, 20, 200), V(31, 30, 5, 20, 100), V(32, 30, 6, 20, 100)];
  const idx = index(villages);
  const conquests = conquestList({ conquests: [['2026-12-11', 5, 5, 'D5_5', 1, 'P1', 10, 'T10', 3, 'P3', 20, 'T20']] });
  const changes = [{ type: 'new', x: 0, y: 0, village: 'D0_0', uid: 1, name: 'P1', aid: 10 }, { type: 'alliance', uid: 6, name: 'P6', aid: 20, tag: 'T20', otherAid: 0, otherTag: '' }];
  const growth = { 4: { d1: 0, still: 3 }, 5: { d1: 0, still: 3 }, 1: { d1: -20, still: 0 } };
  const player = watchEvents({ kind: 'player', uid: 1 }, { changes, conquests, growth, idx, today: '2026-12-11' }).map(e => e.type);
  assert.deepEqual(player.sort(), ['new', 'shrink', 'took']);
  const enemy = watchEvents({ kind: 'player', uid: 3 }, { changes, conquests, growth, idx, today: '2026-12-11' });
  assert.equal(enemy[0].type, 'lost');
  const ally = watchEvents({ kind: 'ally', aid: 20 }, { changes, conquests, growth, idx, today: '2026-12-11' }).map(e => e.type);
  assert.deepEqual(ally.sort(), ['idleMany', 'joined', 'lost'], 'stilstand van leden wordt één melding');
});

test('Regio’s: aandelen per alliantie en wat nodig is om de eerste plaats te halen', () => {
  const villages = [V(0, 0, 1, 10, 500, ['Noord', 100]), V(1, 0, 2, 20, 700, ['Noord', 300]), V(2, 0, 3, 10, 100, ['Zuid', 0])];
  const rows = regionRows(index(villages), 10);
  const noord = rows.find(r => r.name === 'Noord');
  assert.equal(noord.pop, 1200);
  assert.equal(noord.vp, 400);
  assert.equal(noord.allies[0].aid, 20);
  assert.equal(noord.rank, 2);
  assert.equal(noord.gap, 201);
  assert.equal(rows.find(r => r.name === 'Zuid').rank, 1);
  assert.equal(regionRows(index([V(0, 0, 1, 10, 500)]), 10).length, 0, 'gewone werelden hebben geen regio’s');
});

test('Rekenhulp: bouwkosten, cultuurpunten, graanplanner en tegenaanval', () => {
  assert.deepEqual(levelCost('main', 1), [70, 40, 60, 20]);
  assert.deepEqual(levelCost('cropland', 6), [910, 1170, 910, 260]);
  assert.equal(levelCost('grainmill', 6), null, 'korenmolen gaat tot niveau 5');
  assert.deepEqual(levelCost('wonder', 100), [1e6, 1e6, 1e6, 193630]);
  assert.ok(levelCost('wonder', 99).every(n => n <= 1e6));
  assert.deepEqual(upgradeCost('main', 0, 2), [70 + 90, 40 + 50, 60 + 75, 20 + 25]);
  assert.equal(resSum(upgradeCost('main', 3, 3)), 0);
  assert.deepEqual([1, 2, 3, 4, 5].map(n => cpNeeded(n).cp), [2000, 8000, 20000, 39000, 65000]);
  assert.deepEqual([1, 2].map(n => cpNeeded(n, 3)), [{ cp: 500, exact: true }, { cp: 2600, exact: true }]);
  assert.equal(cpNeeded(1, 5).exact, false);
  const plan = cpPlan({ villages: 1, current: 1500, perDay: 250, now: 0, count: 2 });
  assert.deepEqual([plan[0].left, plan[0].days, plan[0].at], [500, 2, 2 * 86400000]);
  assert.equal(cpPlan({ villages: 1, current: 2500, perDay: 0, count: 1 })[0].left, 0);
  assert.equal(FIELD_PROD[10], 280);
  assert.deepEqual(cropProduction({ fields: [5, 5], mill: 2, oasis: 25 }), { base: 92, bonus: 35, total: 124 });
  const crop = cropPlan({ fields: [5, 5, 5, 5, 5, 5], steps: 6 });
  assert.equal(crop.now.total, 276);
  assert.deepEqual(crop.steps.slice(0, 5).map(s => s.kind + s.level), Array(5).fill('cropland6'));
  assert.equal(crop.steps[5].kind, 'grainmill', 'de korenmolen verdient zich daarna sneller terug');
  assert.ok(crop.steps.every((s, i, a) => !i || s.after >= a[i - 1].after));
  const counter = counterPlan({ landing: 10_000_000, enemySec: 3600, trips: [{ i: 0, sec: 1800 }], offset: 2, now: 0 });
  assert.equal(counter.home, 10_000_000 + 3_600_000);
  assert.equal(counter.sentAt, 10_000_000 - 3_600_000);
  assert.equal(counter.rows[0].send, counter.home + 2000 - 1_800_000);
  assert.equal(counterPlan({ landing: 0, enemySec: 10 }), null);
});

test('Artefactplanner: regels met coördinaten uit een geplakte lijst', () => {
  const rows = parseArtefacts("Laarzen van de titanen\tNatars\t(25|−‭3‬)\t12.3\nIets zonder coördinaten\nOgen | Natars | ( 33 | -18 )\nDubbel (25|-3)\nBuiten de kaart (250|3)");
  assert.deepEqual(rows, [{ name: 'Laarzen van de titanen Natars', x: 25, y: -3 }, { name: 'Ogen Natars', x: 33, y: -18 }]);
});

test('Kaart: huizen alleen voor dorpen in beeld, linialen met leesbare stappen', () => {
  assert.deepEqual([0, 49, 50, 149, 150, 399, 400, 899, 900].map(hutSize), [0, 0, 1, 1, 2, 2, 3, 3, 4]);
  const svg = hutMarkup([{ x: 0, y: 0, pop: 1000, cls: 'ours' }, { x: 50, y: 0, pop: 10, cls: 'other' }, { x: 1, y: 1, pop: 10, cls: 'natar', tid: 5 }], { x0: -5, x1: 5, y0: -5, y1: 5 }, 'full');
  assert.match(svg, /href="#yard-4-0-full"/);
  assert.match(svg, /href="#yard-0-5-full"/);
  assert.doesNotMatch(svg, /x="49\.5"/);
  const near = rulerTicks({ cx: 0, cy: 0, span: 20 }, 800, 400);
  assert.equal(near.step, 1);
  const far = rulerTicks({ cx: 0, cy: 0, span: 401 }, 800, 600);
  assert.ok(far.step >= 20 && far.xs.every(t => t.v >= -200 && t.v <= 200));
});

test('Kaart: eigen gevel en vijf dorpsgroottes per volk, ook bij markering en op de kleine kaart', () => {
  const rows = MAP_TRIBES.flatMap(tid => [1, 50, 150, 400, 900].map((pop, x) => ({ tid, pop, x, y: tid, cls: 'ally hi' })));
  const box = { x0: 0, x1: 4, y0: 0, y1: 9 };
  for (const id of ['mini', 'full']) {
    const defs = mapDefs(id), svg = hutMarkup(rows, box, id);
    const ids = [...defs.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
    assert.equal(ids.length, new Set(ids).size);
    for (const [, ref] of (defs + svg).matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(ref), ref);
    for (const { tid, x } of rows) assert.ok(svg.includes(`class="hut ally hi" href="#yard-${x}-${tid}-${id}"`));
  }
  assert.equal(new Set(MAP_TRIBES.map(villageIcon)).size, MAP_TRIBES.length);
  assert.deepEqual(rows.filter(v => matches(v, { type: 'tribe', tid: 9 })), rows.filter(v => v.tid === 9));
});

test('Volglijst en artefacten: wie mag wat, één keer per speler of dorp', () => {
  const state = emptyState();
  const leadId = addPlayer(state, 'u-lead', 'Leider', true);
  const lidId = addPlayer(state, 'u-lid', 'Lid');
  state.docs.members[lidId].data = { ...state.docs.members[lidId].data, approved: true, role: 'lid', tribe: 1 };
  put(state, 'settings', 'alliance', { name: 'Legio', tag: 'LEG', aid: 7, tzOffset: 0, embassy: 0, checklist: {}, worldSpeed: 1, by: leadId, at: Date.now() });
  const lead = member(state, leadId), lid = member(state, lidId);
  const w = (who, ops) => writeState(state, who, ops);
  w(lid, [{ op: 'set', col: 'watch', id: 'w1', data: { kind: 'player', uid: 900, label: 'Raven' } }]);
  assert.throws(() => w(lead, [{ op: 'set', col: 'watch', id: 'w2', data: { kind: 'player', uid: 900, label: 'Raven' } }]), /volglijst/);
  assert.throws(() => w(lid, [{ op: 'set', col: 'watch', id: 'w3', data: { kind: 'ally', uid: 900, label: 'X' } }]), /speler of alliantie/);
  w(lead, [{ op: 'set', col: 'watch', id: 'w4', data: { kind: 'ally', aid: 11, label: '[RAV]' } }]);
  assert.throws(() => w(lid, [{ op: 'delete', col: 'watch', id: 'w4' }]), { status: 403 });
  w(lid, [{ op: 'delete', col: 'watch', id: 'w1' }]);
  const art = { name: 'Laarzen', size: 'klein', effect: 'snelheid', x: 25, y: -3, status: 'open', assignee: '' };
  assert.throws(() => w(lid, [{ op: 'set', col: 'artefacts', id: 'a1', data: art }]), { status: 403 });
  w(lead, [{ op: 'set', col: 'artefacts', id: 'a1', data: { ...art, assignee: lidId } }]);
  assert.throws(() => w(lead, [{ op: 'set', col: 'artefacts', id: 'a2', data: art }]), /artefactplanner/);
  assert.throws(() => w(lead, [{ op: 'set', col: 'artefacts', id: 'a3', data: { ...art, x: 1, size: 'reus' } }]), /grootte/);
  assert.throws(() => w(lead, [{ op: 'set', col: 'artefacts', id: 'a4', data: { ...art, x: 2, assignee: 'onbekend' } }]), /lid/);
  assert.equal(state.docs.artefacts.a1.data.status, 'open');
});

test('Regio’s: van map.sql tot de regiopagina, met dezelfde index als het dashboard', () => {
  const sql = [
    "INSERT INTO `x_world` VALUES (1,10,-5,1,501,'Roma',7,'Aurelia',3,'LEG',540,'Gallia Belgica',TRUE,FALSE,FALSE,700);",
    "INSERT INTO `x_world` VALUES (2,11,-5,2,502,'Noord',8,'Max',4,'RAV',300,'Gallia Belgica',FALSE,FALSE,FALSE,1200);"
  ].join('\n');
  const [row] = regionRows(indexWorld({ villages: parseMapSql(sql) }), 3);
  assert.deepEqual([row.name, row.pop, row.vp, row.rank], ['Gallia Belgica', 840, 1900, 1]);
  assert.equal('region' in indexWorld({ villages: [V(0, 0, 1, 10, 500)] }).byXY.get('0|0'), false);
});

test('Kaart op afstand: een volle wereld wordt een handvol paden, met eigen dorpen bovenop', () => {
  const rows = Array.from({ length: 16000 }, (_, i) => ({ x: i % 401 - 200, y: Math.floor(i / 401) - 20, size: 0.84, cls: i === 5 ? 'me' : ['other', 'ally', 'enemy'][i % 3], cap: i % 50 === 0 }));
  const world = { x0: -200, x1: 200, y0: -200, y1: 200 };
  const svg = markMarkup(rows, world);
  assert.equal(svg.match(/<path/g).length, 5, 'vier kleuren en één pad voor de ringen');
  assert.equal(svg.match(/M/g).length, 16000 + 320, 'elk dorp en elke kapitaal staat erop');
  assert.ok(svg.lastIndexOf('class="v me"') > svg.lastIndexOf('class="v enemy"'));
  assert.equal(markMarkup(rows, { x0: 500, x1: 600, y0: 0, y1: 1 }), '');
  assert.doesNotMatch(markMarkup(rows, world, { squares: false }), /class="v/);
  assert.doesNotMatch(markMarkup(rows, world, { rings: false, plain: true }), /d="[^"]*a/, 'ver uitgezoomd zonder ronde hoeken');
});
