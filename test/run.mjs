// Tests zonder extra pakketten: rekenregels, en de server met een lokale testkaart (geen verkeer naar Travian).
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import * as C from '../public/calc.js';
import * as Art from '../public/unit-art.js';

let passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.log('  FOUT ' + name); throw e; } };

console.log('Rekenregels');
await t('afstand loopt rond de kaartrand', () => {
  assert.equal(C.dist({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.equal(C.dist({ x: 200, y: 0 }, { x: -200, y: 0 }), 1);
});
await t('looptijd zonder en met toernooiveld', () => {
  assert.equal(C.travelSec(12, 6), 7200);
  // 40 velden met snelheid 4 en toernooiveld 10: 20/4 u + 20/(4*3) u = 5 u + 1 u 40 m
  assert.equal(C.travelSec(40, 4, 10), 5 * 3600 + 6000);
  assert.equal(C.travelSec(15, 4, 10), C.travelSec(15, 4, 0));
});
await t('afstanden volgen de taal', async () => {
  const I = await import('../public/i18n.js');
  await I.setLang('en', { persist: false });
  assert.equal(C.fmtDec(12.3), '12.3');
  await I.setLang('nl', { persist: false });
  assert.equal(C.fmtDec(12.3), '12,3');
  assert.equal(C.fmtDec(5), '5,0');
});
await t('tijdsduur lezen en schrijven', () => {
  assert.equal(C.parseDuration('1:24:30'), 5070);
  assert.equal(C.parseDuration('24:30'), 1470);
  assert.ok(Number.isNaN(C.parseDuration('abc')));
  assert.equal(C.fmtDuration(5070), '1:24:30');
  assert.equal(C.fmtDuration(-65), '−0:01:05');
});
await t('coördinaten herkennen', () => {
  assert.deepEqual(C.parseXY('(12|-34)'), { x: 12, y: -34 });
  assert.deepEqual(C.parseXY('‭(‭−5‬|‭7‬)‬'), { x: -5, y: 7 });
  assert.deepEqual(C.parseXY('\u2066(\u2066\u2212\u206691\u2069\u2069|\u2066\u2212\u206657\u2069\u2069)\u2069'), { x: -91, y: -57 });
  assert.deepEqual(C.parseXY('Dorp 2 (12|-34)'), { x: 12, y: -34 });
  assert.deepEqual(C.parseXY('12 -34'), { x: 12, y: -34 });
  assert.equal(C.parseXY('Dorp 2'), null);
  assert.equal(C.parseXY('300|1'), null);
  assert.ok(C.sameVillageName('vayne\u00B4s Dorp', "vayne's Dorp"));
});
await t('servertijd heen en terug', () => {
  const ms = Date.UTC(2026, 11, 13, 21, 4, 5);
  assert.equal(C.toLocalInput(ms, 60), '2026-12-13T22:04:05');
  assert.equal(C.fromLocalInput('2026-12-13T22:04:05', 60), ms);
  assert.equal(C.fmtClock(ms, 0), '21:04:05');
});
await t('handelaren en ambassade', () => {
  assert.deepEqual(C.merchants(6, 1600), { count: 3, capacity: 750, speed: 16 });
  assert.equal(C.embassyCapacity(3), 9);
  assert.equal(C.embassyCapacity(25), 60);
});
await t('bakjes volgen uit exacte Gallische eenheden', () => {
  const u = [1234, 0, 12, 20, 450, 50, 0, 0, 0, 2];
  assert.deepEqual(C.deriveBuckets(3, u, 900), { infantry: 1234, cavalry: 450, attack: 70, scouts: 12, crop: 900 });
  assert.equal(C.troopSpeed(3, u), 7);
  assert.match(C.describeTroops(3, u, 1), /1\.234 Phalanx/);
});
await t('offensieve en defensieve punten uit exacte eenheden', () => {
  assert.deepEqual(C.troopCombat(6, [3, 0, 0, 0, 0, 0, 0, 0, 0, 0]), { off: 30, defInf: 90, defCav: 60, upkeep: 3 });
  const u = [1234, 0, 12, 20, 450, 50, 0, 0, 0, 2];
  assert.deepEqual(C.troopCombat(3, u), { off: 47760, defInf: 105010, defCav: 95780, upkeep: 2350 });
  assert.match(C.describeCombat(C.troopCombat(6, [3, 0, 0, 0, 0, 0, 0, 0, 0, 0]), { short: true }), /30 off/);
  assert.equal(C.troopCombat(0, u), null);
});
await t('traagste verdediger negeert belegering en volgt de juiste klassen', () => {
  assert.equal(C.troopSpeed(1, [0, 200, 0, 0, 0, 0, 20, 10, 0, 0]), 5);
  assert.equal(C.troopSpeed(8, [0, 0, 100, 0, 40, 0, 0, 0, 0, 0]), 8);
  assert.equal(C.unitKind(8, 1), 'scout');
  assert.equal(C.unitKind(8, 4), 'cav');
  assert.equal(C.unitKind(9, 0), 'atk');
  assert.equal(C.unitKind(7, 0), 'inf');
  assert.deepEqual(C.deriveBuckets(8, [10, 5, 100, 0, 40, 0, 0, 0, 0, 0]), { infantry: 110, cavalry: 40, attack: 0, scouts: 5, crop: 0 });
});
await t('oude opgaven: automatische snelheid en bakjes volgen de huidige regels', () => {
  const old = { detail: true, u1: 0, u2: 200, u7: 20, u8: 10, speed: 3, infantry: 200 };
  assert.equal(C.manualSpeed(old, 1), 0);
  assert.equal(C.reportSpeed(old, 1), 5);
  assert.equal(C.reportSpeed({ ...old, speed: 4.5 }, 1), 4.5);
  assert.equal(C.reportSpeed({ detail: false, speed: 9 }, 1), 9);
  const sparta = { detail: true, u2: 30, u5: 40, infantry: 30, cavalry: 0, scouts: 40 };
  assert.deepEqual(C.reportBuckets(sparta, 8), { infantry: 0, cavalry: 40, attack: 0, scouts: 30, crop: 0 });
  assert.equal(C.troopFields(3, [10]).speed, null);
  assert.equal(C.troopFields(3, [10], { speed: 5 }).speed, 5);
});
await t('verdediging in punten tegen infanterie, cavalerie of gemengd', () => {
  const p = C.defensePoints(3, [200, 0, 0, 0, 100]);
  assert.deepEqual(p, { defInf: 200 * 40 + 100 * 115, defCav: 200 * 50 + 100 * 55 });
  assert.equal(C.defenseValue(p, 'inf'), 19500);
  assert.equal(C.defenseValue(p, 'cav'), 15500);
  assert.equal(C.defenseValue(p, 'mix'), 17500);
  assert.deepEqual(C.helpPoints({ unit: 'Druideruiter', units: 450 }, 3), { defInf: 51750, defCav: 24750 });
  assert.deepEqual(C.helpPoints({ unit: 'Eigen snelheid', units: 450 }, 3), { defInf: 0, defCav: 0 });
  assert.deepEqual(C.helpPoints({ defInf: 10, units: 450, unit: 'Druideruiter' }, 3), { defInf: 10, defCav: 0 });
  const now = Date.now();
  const call = { memberId: 'a', x: 0, y: 0, arrival: now + 6 * 3600000 };
  const reports = [{ memberId: 'b', x: 3, y: 4, available: true, at: now, detail: true, u1: 100, u5: 20, u2: 50, infantry: 999, cavalry: 0, speed: 6 }];
  const [o] = C.helpOptions(call, reports, [], [{ id: 'b', tribe: 3, status: 'actief' }], now, 1);
  assert.equal(o.units, 120);
  assert.equal(o.speed, 7);
  assert.deepEqual(o.points, { defInf: 100 * 40 + 20 * 115, defCav: 100 * 50 + 20 * 55 });
});
await t('eigen portret voor elke eenheid van elk volk', () => {
  const ids = new Set();
  for (const tribe of [1, 2, 3, 6, 7, 8, 9]) {
    for (const slot of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 'hero']) {
      const svg = Art.unitArtSVG(tribe, slot);
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 64 64"/);
      assert.doesNotMatch(svg, /travian|gstatic|https?:\/\/(?!www\.w3\.org)|<image|NaN|undefined/i);
      ids.add(Art.unitArtId(tribe, slot));
    }
  }
  assert.equal(ids.size, 77);
  assert.equal(Art.unitArtId(5, 3), 'ua0-3');
  assert.deepEqual(C.findUnit('Ram', 3), { tribe: 3, i: 6 });
  assert.deepEqual(C.findUnit('druideruiter'), { tribe: 3, i: 4 });
  assert.equal(C.findUnit('Eigen snelheid', 1), null);
  assert.match(Art.unitArt(2, 'hero'), /class="unit-art ua2-h"/);
});
await t('eenheidskenmerken en eigen iconen', async () => {
  const I = await import('../public/i18n.js');
  await I.setLang('nl', { persist: false });
  assert.equal(C.unitKind(6, 0), 'inf');
  assert.equal(C.unitKind(6, 6), 'ram');
  assert.equal(C.unitKind(6, 7), 'cata');
  assert.equal(C.unitKind(6, 'hero'), 'hero');
  const s = C.unitSpec(6, 0);
  assert.equal(s.name, 'Slavenmilitie');
  assert.equal(s.role, 'Verdediging te voet');
  assert.equal(s.off, 10);
  assert.equal(s.defInf, 30);
  assert.equal(s.defCav, 20);
  assert.equal(s.speed, 7);
  assert.equal(s.upkeep, 1);
  assert.equal(C.unitSpec(6, 'hero').off, null);
  assert.match(C.unitIcon('inf'), /<svg class="ico unit-ico"/);
  assert.doesNotMatch(C.unitIcon('inf') + C.unitIcon('hero'), /travian|gstatic|\.gif/i);
});
await t('oude zes-kolomstabel blijft werken', () => {
  const parsed = C.parseTroopPaste('12|-3; 300; 50; 150; 20; 1000\n13|-4\t100\t0\t0\t0\t500');
  assert.equal(parsed.kind, 'table');
  assert.equal(parsed.rows[0].infantry, 300);
  assert.equal(parsed.rows[1].crop, 500);
  assert.equal(parsed.rows[0].detail, false);
});
await t('plus-overzicht leest alle dorpen met duizendtallen', () => {
  const parsed = C.parseTroopPaste(`Overzicht van de troepen
Dorp	Phalanx	Zwaardvechter	Padvinder	Toetatis donder	Druideruiter	Haeduaan	Ram	Trebuchet	Hoofdman	Kolonist	Verbruik
Haven (12|-3)	1.234	0	12	0	450	0	0	0	0	2	1.698
Oost (13|-4)	100	50	0	0	0	0	0	0	0	0	150`);
  assert.equal(parsed.kind, 'plus');
  assert.equal(parsed.rows.length, 2);
  assert.deepEqual(parsed.rows[0].u, [1234, 0, 12, 0, 450, 0, 0, 0, 0, 2]);
  assert.equal(parsed.rows[0].x, 12);
  assert.equal(parsed.rows[1].vName, 'Oost');
  assert.equal(parsed.rows[0].hero, 0);
});
await t('verzamelplaats telt eigen bewegingen en slaat vreemde versterking over', () => {
  const parsed = C.parseTroopPaste(`Haven
(12|-3)

Verzamelplaats
Niveau 8

Troepen in dit dorp
Phalanx 1.234
Zwaardvechter 0
Padvinder 12
Toetatis donder 0
Druideruiter 450
Haeduaan 0
Ram 0
Trebuchet 0
Hoofdman 0
Kolonist 2
Held 1

Bewegingen
Aanval op Zwarte Toren (18|-6)
aankomst in 0:12:44
Phalanx 100
Zwaardvechter 0
Padvinder 0
Toetatis donder 20
Druideruiter 0
Haeduaan 50
Ram 0
Trebuchet 0
Hoofdman 0
Kolonist 0

Versterking van Maximus
Praetoriaan 500
Imperiaan 20
Equites Legati 0
Equites Imperatoris 0
Equites Caesaris 0
Ram 0
Vuurkatapult 0
Senator 0
Kolonist 0
Legionair 80`);
  assert.equal(parsed.kind, 'rally');
  assert.deepEqual(parsed.rows[0].u, [1334, 0, 12, 20, 450, 50, 0, 0, 0, 2]);
  assert.equal(parsed.rows[0].hero, 1);
  assert.equal(parsed.rows[0].x, 12);
  assert.equal(parsed.rows[0].y, -3);
  assert.equal(parsed.rows[0].vName, 'Haven');
});
await t('Plus-overzicht koppelt dorpsnaam aan later genoemde coördinaten', () => {
  const lri = '\u2066', pdi = '\u2069', minus = '\u2212', apos = '\u00B4';
  const parsed = C.parseTroopPaste(`Privacy settings
4
120
942
2.300
Held
Servertijd: 18:18:27 (UTC)
Overzicht van het dorp
Troepen
Eigen troepen
Troepen in dorpen
Dorp	Slavenmilitie	Waker van Ash	Khopesh-krijger	Verkenner van Sopdu	Wachter van Anhur	Strijdwagen van Resjef	Ram	Stenen katapult	Nomarch	Kolonist	Held
vayne${apos}s Dorp	3	0	0	0	0	0	0	0	0	0	1
Totaal	3	0	0	0	0	0	0	0	0	0	1
vayne
vayne${apos}s Dorp
Inwoners:: 76
Dorpen: 1/1
vayne${apos}s Dorp
${lri}(${lri}${minus}${lri}91${pdi}${pdi}|${lri}${minus}${lri}57${pdi}${pdi})${pdi}
Opdracht overzicht`);
  assert.equal(parsed.kind, 'plus');
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].x, -91);
  assert.equal(parsed.rows[0].y, -57);
  assert.ok(C.sameVillageName(parsed.rows[0].vName, "vayne's Dorp"));
  assert.deepEqual(parsed.rows[0].u, [3, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(parsed.rows[0].hero, 1);
});
await t('verzamelplaatstabel met Eenheden-rij', () => {
  const lri = '\u2066', pdi = '\u2069', minus = '\u2212', apos = '\u00B4';
  const parsed = C.parseTroopPaste(`Verzamelplaats Niveau 1
Troepen in dit dorp en bijbehorende oases. (1)
vayne${apos}s Dorp	Eigen troepen
${lri}(${lri}${minus}${lri}91${pdi}${pdi}|${lri}${minus}${lri}57${pdi}${pdi})${pdi}	Slavenmilitie	Waker van Ash	Khopesh-krijger	Verkenner van Sopdu	Wachter van Anhur	Strijdwagen van Resjef	Ram	Stenen katapult	Nomarch	Kolonist	Held
Eenheden	3	0	0	0	0	0	0	0	0	0	1
Onderhoud
9
 Per uur`);
  assert.equal(parsed.kind, 'rally');
  assert.equal(parsed.rows[0].x, -91);
  assert.equal(parsed.rows[0].y, -57);
  assert.deepEqual(parsed.rows[0].u, [3, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(parsed.rows[0].hero, 1);
});
await t('verzamelplaats met meer tabellen: eigen bewegingen tellen mee, die van een ander niet', () => {
  const block = (from, title, xy, n) => `${from}\t${title}\n(${xy})\tLegionair\tPraetoriaan\nEenheden\t${n}${'\t0'.repeat(9)}\t0`;
  const parsed = C.parseTroopPaste([block('01 | Kust', 'Terugkeer van Doel (5|5)', '3|4', 20), block('Maximus', 'Versterking voor 01 | Kust', '8|8', 500),
    block('01 | Kust', 'Aanval op Doel (5|5)', '3|4', 7), block('01 | Kust', 'Eigen troepen', '3|4', 100)].join('\nAankomst\tover 0:10:00 uur\n'));
  assert.deepEqual([parsed.rows.length, parsed.rows[0].vName, parsed.rows[0].x, parsed.rows[0].y, parsed.rows[0].u[0]], [1, '01 | Kust', 3, 4, 127]);
  const plus = C.parseTroopPaste('Dorp\tLegionair\tPraetoriaan\n01 | Kust\t3\t0\t0\t0\t0\t0\t0\t0\t0\t0\n01 | Kust\n(3|4)');
  assert.deepEqual([plus.rows[0].vName, plus.rows[0].x, plus.rows[0].u], ['01 | Kust', 3, [3, 0, 0, 0, 0, 0, 0, 0, 0, 0]]);
});
await t('Engelse verzamelplaats en kale getallen na de kop', () => {
  const named = C.parseTroopPaste(`Capital (4|9)
Troops in this village
Phalanx 10
Swordsman 5
Pathfinder 1
Theutates Thunder 0
Druidrider 8
Haeduan 0
Ram 0
Trebuchet 0
Chieftain 0
Settler 0`);
  assert.equal(named.kind, 'rally');
  assert.deepEqual(named.rows[0].u, [10, 5, 1, 0, 8, 0, 0, 0, 0, 0]);
  const plain = C.parseTroopPaste(`Troepen in dit dorp
1.100	0	3	0	40	0	0	0	0	1	1`);
  assert.equal(plain.kind, 'rally');
  assert.deepEqual(plain.rows[0].u, [1100, 0, 3, 0, 40, 0, 0, 0, 0, 1]);
  assert.equal(plain.rows[0].hero, 1);
});

await t('spellink naar de verzamelplaats met exacte troepen, volgens de officiële linkvorm', () => {
  const host = 'ts1.x1.europe.travian.com';
  assert.equal(C.sendLink(host, { x: 10, y: -5, move: 'attack', units: [0, 0, 0, 0, 0, 0, 2, 40, 0, 0], hero: 1, did: 12345 }),
    'https://ts1.x1.europe.travian.com/build.php?newdid=12345&gid=16&tt=2&x=10&y=-5&troop[t7]=2&troop[t8]=40&troop[t11]=1&c=3&eventType=3');
  assert.equal(C.sendLink(host, { x: 1, y: 2, units: [300] }), 'https://ts1.x1.europe.travian.com/build.php?gid=16&tt=2&x=1&y=2&troop[t1]=300&c=3&eventType=2');
  assert.match(C.sendLink(host, { x: 1, y: 2, move: 'raid' }), /eventType=4$/);
  assert.equal(C.sendLink('evil.example.com', { x: 1, y: 2 }), '');
  assert.equal(C.sendLink(host, { x: 1, y: 2, move: 'steal' }), '');
  assert.equal(C.sendLink(host, { x: 1, y: 2, units: [-4, 1.7, 'x'] }), 'https://ts1.x1.europe.travian.com/build.php?gid=16&tt=2&x=1&y=2&troop[t2]=1&c=3&eventType=2');
  assert.deepEqual(C.plannedUnits({ u2: 5 }), [0, 5, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(C.plannedUnits({ units: 5 }), null);
});

await t('handelsroute en marktplaats volgens de officiële Gold Club-link', () => {
  const host = 'ts1.x1.europe.travian.com';
  // Het voorbeeld uit support.travian.com (artikel 157), met het vertrekdorp erbij.
  assert.equal(C.tradeRouteLink(host, { dest: 30958, res: [11, 22, 33, 44], hour: 10, minute: 16, times: 1, every: 1, did: 777 }),
    'https://ts1.x1.europe.travian.com/build.php?newdid=777&gid=17&t=3&did_dest=30958&r1=11&r2=22&r3=33&r4=44&trade_route_mode=deliver&hour=10&minute=16&repeat=1&every=1&action=traderoute');
  assert.match(C.tradeRouteLink(host, { dest: 5, res: [0, 0, 0, 900], mode: 'send', times: 3, every: 8 }), /^https:\/\/ts1\.x1\.europe\.travian\.com\/build\.php\?gid=17&t=3&did_dest=5&r1=0&r2=0&r3=0&r4=900&trade_route_mode=send&hour=0&minute=0&repeat=3&every=8&action=traderoute$/);
  for (const bad of [{ every: 5 }, { times: 4 }, { hour: 24 }, { minute: 60 }, { res: [0, 0, 0, 0] }, { dest: 0 }, { mode: 'steal' }, { res: [-1, 5, 0, 0] }])
    assert.equal(C.tradeRouteLink(host, { dest: 5, res: [1, 0, 0, 0], ...bad }), '', JSON.stringify(bad));
  assert.equal(C.tradeRouteLink('evil.example.com', { dest: 5, res: [1, 0, 0, 0] }), '');
  assert.deepEqual(C.routePerDay({ crop: 1000, wood: 10, times: 2, every: 4 }), { wood: 120, clay: 0, iron: 0, crop: 12000 });
  assert.deepEqual(C.routePerDay({ crop: 1000, times: 2, every: 5 }), { wood: 0, clay: 0, iron: 0, crop: 0 });
  assert.equal(C.marketLink(host, { x: 1, y: -2, did: 5 }), 'https://ts1.x1.europe.travian.com/build.php?newdid=5&gid=17&t=5&x=1&y=-2');
  assert.equal(C.marketLink(host, { x: 1, y: -2 }), 'https://ts1.x1.europe.travian.com/build.php?gid=17&t=5&x=1&y=-2');
});

await t('rapporten lezen: dorpen uit de kaart, kant, troepen, versterking, grondstoffen en tijd', async () => {
  const { parseReport, troopRow } = await import('../public/reports.js');
  const villages = [
    { x: 10, y: -5, name: 'Wolfsburcht', player: 'Ada', uid: 1, tid: 1, aid: 7 },
    { x: 30, y: 12, name: 'Zwarte Toren', player: 'Raven', uid: 2, tid: 2, aid: 9 },
    { x: 31, y: 12, name: 'Raven 02', player: 'Raven', uid: 2, tid: 2, aid: 9 },
    { x: 50, y: 50, name: 'Elders', player: 'Ad', uid: 3, tid: 3, aid: 0 }
  ];
  const ours = v => v.aid === 7;
  // Verkenning met tabs, Nederlandse spelversie, versterking en informatieregel.
  const scout = ['Ada verkent Zwarte Toren', '15.12.26 14:02:09', 'Aanvaller\tAda uit dorp Wolfsburcht', '\t\t\t\t\t\t\t\t\t\t',
    'Troepen\t0\t0\t0\t25\t0\t0\t0\t0\t0\t0', 'Verliezen\t0\t0\t0\t1\t0\t0\t0\t0\t0\t0', 'Informatie\t1.200\t3.400\t560\t7.800', 'Muur niveau 12',
    'Verdediger\tRaven uit dorp \u202dZwarte Toren\u202c', 'Troepen\t120\t0\t35\t0\t0\t8\t0\t0\t0\t0\t1', 'Verliezen\t0\t0\t0\t0\t0\t0\t0\t0\t0\t0\t0',
    'Versterking', 'Troepen\t50\t20\t0\t0\t0\t0\t0\t0\t0\t0', 'Verliezen\t0\t0\t0\t0\t0\t0\t0\t0\t0\t0'].join('\n');
  const a = parseReport(scout, { villages, ours, tz: 60 });
  assert.equal(a.target.name, 'Zwarte Toren');
  assert.equal(a.side, 'home');
  assert.deepEqual(a.units, [120, 0, 35, 0, 0, 8, 0, 0, 0, 0]);
  assert.equal(a.hero, 1);
  assert.equal(a.extra, 70);
  assert.deepEqual(a.res, { wood: 1200, clay: 3400, iron: 560, crop: 7800 });
  assert.equal(a.wall, 12);
  assert.equal(a.kind, 'scout');
  assert.equal(a.seen, Date.UTC(2026, 11, 15, 13, 2, 9));
  // Een vijand valt ons aan: het leger van de aanvaller is de inlichting, buit telt niet als voorraad.
  const hit = ['Raven attacks Wolfsburcht', '2026-12-14 03:15:00', 'Attacker Raven from the village Raven 02 (31|12)', 'Troops 0 0 300 0 0 40 10 0 0 0 1',
    'Casualties 0 0 12 0 0 1 0 0 0 0 0', 'Defender Ada from the village Wolfsburcht', 'Troops 5 0 0 0 0 0 0 0 0 0 0', 'Casualties 5 0 0 0 0 0 0 0 0 0 0', 'Bounty 100 100 100 100 400/2000'].join('\n');
  const b = parseReport(hit, { villages, ours });
  assert.equal(b.target.name, 'Raven 02');
  assert.equal(b.side, 'army');
  assert.deepEqual(b.units, [0, 0, 300, 0, 0, 40, 10, 0, 0, 0]);
  assert.equal(b.res, null);
  assert.equal(b.kind, 'battle');
  assert.equal(b.seen, Date.UTC(2026, 11, 14, 3, 15));
  // Mislukte verkenning: troepen onbekend.
  const failed = ['Ada from the village Wolfsburcht', 'Troops 0 0 0 3 0 0 0 0 0 0', 'Casualties 0 0 0 3 0 0 0 0 0 0', 'Raven from the village Zwarte Toren', 'Troops ? ? ? ? ? ? ? ? ? ?'].join('\n');
  const c = parseReport(failed, { villages, ours });
  assert.equal(c.units, null);
  assert.equal(c.unknown, true);
  assert.equal(c.kind, 'scout');
  // Zonder herkende dorpen blijft het doel leeg; ons eigen dorp wordt nooit het doel.
  assert.equal(parseReport('Troops 1 2 3 4 5 6 7 8 9 10', { villages, ours }).target, null);
  assert.equal(parseReport('Ada from the village Wolfsburcht\nTroops 1 0 0 0 0 0 0 0 0 0', { villages, ours }).target, null);
  assert.equal(troopRow('Troops 1 2 3'), null);
  assert.deepEqual(troopRow('Troepen\t1.200\t0\t0\t0\t0\t0\t0\t0\t0\t0').units[0], 1200);
  assert.equal(troopRow('(12|34) 1 2 3 4 5 6 7 8 9 10 11 12'), null);
});

await t('doelwitten uit de dagkaart: nooit eigen, bondgenoot of NAP, afstand over de kaartrand', async () => {
  const { findTargets } = await import('../public/insights.js');
  const V = (x, y, uid, aid, pop) => ({ x, y, uid, aid, pop, player: 'p' + uid, name: 'v' + uid });
  const vills = [V(1, 1, 1, 0, 100), V(5, 0, 2, 9, 400), V(3, 0, 3, 0, 50), V(30, 30, 4, 9, 900), V(-199, 0, 5, 9, 300), V(0, 2, 6, 7, 10), V(1, 0, 7, 8, 10), V(2, 2, 8, 5, 500)];
  const rel = v => v.aid === 9 ? 'enemy' : v.aid === 7 ? 'ally' : v.aid === 8 ? 'nap' : v.aid === 5 ? 'ours' : 'other';
  const ids = o => findTargets(vills, { rel, ours: [{ x: 0, y: 0 }], ...o }).rows.map(r => r.v.uid);
  assert.deepEqual(ids({ kind: 'enemy' }), [2]);
  assert.deepEqual(ids({ kind: 'open' }), [1, 3, 2]);
  assert.deepEqual(ids({ kind: 'open', minPop: 60 }), [1, 2]);
  assert.deepEqual(ids({ kind: 'inactive', growth: { 1: { still: 3 }, 3: { still: 2 } } }), [1]);
  assert.deepEqual(findTargets(vills, { rel, ours: [{ x: 200, y: 0 }], kind: 'enemy', maxDist: 5 }).rows.map(r => [r.v.uid, r.d]), [[5, 2]]);
  assert.deepEqual(findTargets(vills, { rel, ours: [], kind: 'open' }), { rows: [], total: 0 });
  const many = findTargets(Array.from({ length: 40 }, (_, i) => V(i % 7, Math.floor(i / 7), 100 + i, 0, 50)), { rel, ours: [{ x: 0, y: 0 }], kind: 'open' });
  assert.equal(many.rows.length, 25);
  assert.equal(many.total, 40);
});

console.log('Talen');
await t('bereik is het omgekeerde van de looptijd, ook met toernooiveld', () => {
  assert.equal(C.reachFields(2 * 3600, 6), 12);
  for (const [sec, speed, ts] of [[3600, 19, 0], [4 * 3600, 6, 10], [8 * 3600, 3, 20], [600, 7, 5]]) {
    const d = C.reachFields(sec, speed, ts);
    assert.ok(Math.abs(C.travelSec(d, speed, ts) - sec) <= 1, sec + ' s, snelheid ' + speed + ', toernooiveld ' + ts);
  }
  assert.equal(C.reachFields(3600, 0), 0);
  assert.equal(C.reachFields(-1, 6), 0);
});
await t('kaart: kleurmodi, filters, markering, overzicht en dagwijzigingen', async () => {
  const MV = await import('../public/mapview.js');
  const V = (x, y, uid, aid, pop, tid = 1, tag = '') => ({ x, y, uid, aid, pop, tid, tag });
  const growth = { 1: { d1: 12, still: 0 }, 2: { d1: 0, still: 4 }, 3: { d1: -5, still: 0 }, 4: { d1: 0, still: 1 } };
  assert.deepEqual([1, 2, 3, 4, 5].map(u => MV.activity(growth[u])), ['grow', 'idle', 'shrink', 'flat', 'unk']);
  // De grootste allianties op inwoners krijgen een kleur; de eigen alliantie niet.
  const colors = MV.allyColors([{ aid: 7, pop: 9e6 }, { aid: 11, pop: 500 }, { aid: 12, pop: 900 }, { aid: 13, pop: 100 }], 7, 2);
  assert.deepEqual([...colors], [[12, 0], [11, 1]]);
  const look = { mode: 'ally', colors, growth };
  assert.equal(MV.villageClass(V(0, 0, 1, 12, 50), 'enemy', look), 'p0');
  assert.equal(MV.villageClass(V(0, 0, 1, 13, 50), 'other', look), 'rest');
  assert.equal(MV.villageClass(V(0, 0, 1, 0, 50), 'other', look), 'solo');
  assert.equal(MV.villageClass(V(0, 0, 1, 7, 50), 'me', look), 'ours mine');
  assert.equal(MV.villageClass(V(0, 0, 9, 0, 50, 5), 'natar', look), 'natar');
  assert.equal(MV.villageClass(V(0, 0, 2, 0, 50), 'me', { mode: 'act', growth }), 'act-idle mine');
  assert.equal(MV.villageClass(V(0, 0, 2, 0, 50, 7), 'other', { mode: 'tribe' }), 't7');
  assert.equal(MV.villageClass(V(0, 0, 2, 0, 50, 4), 'other', { mode: 'tribe' }), 't0');
  assert.equal(MV.villageClass(V(0, 0, 2, 0, 50), 'ally', {}), 'ally');
  assert.ok(MV.villageSize(20) < MV.villageSize(180) && MV.villageSize(180) < MV.villageSize(1200));
  const now = Date.now();
  assert.equal(MV.forceKind({ off: 12000, defInf: 200, defCav: 200 }, now).kind, 'off');
  assert.equal(MV.forceKind({ off: 100, defInf: 8000, defCav: 8000 }, now).kind, 'def');
  assert.equal(MV.forceKind({ off: 400, defInf: 400, defCav: 400 }, now).kind, 'mix');
  assert.equal(MV.forceKind({ off: 12000, defInf: 200, defCav: 200 }, 0).kind, 'stale');
  assert.ok(MV.forceKind({ off: 50, defInf: 50, defCav: 50 }, now).r < MV.forceKind({ off: 20000, defInf: 20000, defCav: 20000 }, now).r);
  // Filters raken nooit de eigen dorpen; lagen wel.
  const layers = { ours: 1, enemy: 1, other: 0 };
  const opt = { layers, minPop: 100, idleOnly: true, growth };
  assert.equal(MV.shown(V(0, 0, 1, 7, 10), 'ours', opt), true);
  assert.equal(MV.shown(V(0, 0, 1, 7, 10), 'me', { ...opt, layers: { ours: 0 } }), false);
  assert.equal(MV.shown(V(0, 0, 2, 11, 150), 'enemy', opt), true);
  assert.equal(MV.shown(V(0, 0, 2, 11, 50), 'enemy', opt), false);
  assert.equal(MV.shown(V(0, 0, 1, 11, 500), 'enemy', opt), false, 'groeit, dus niet inactief');
  assert.equal(MV.shown(V(0, 0, 2, 0, 500), 'other', opt), false, 'laag uit');
  assert.ok(MV.matches(V(0, 0, 1, 11, 1), { type: 'ally', aid: 11 }) && !MV.matches(V(0, 0, 1, 12, 1), { type: 'ally', aid: 11 }));
  assert.ok(MV.matches(V(0, 0, 5, 0, 1), { type: 'player', uid: 5 }) && MV.matches(V(0, 0, 5, 0, 1), null));
  // Overzicht van het kader, met dezelfde filters als de kaart.
  const vills = [V(0, 0, 1, 7, 300), V(2, 2, 2, 11, 200, 1, 'RAV'), V(3, -1, 2, 11, 100, 1, 'RAV'), V(4, 4, 3, 12, 80, 2, 'SOL'), V(30, 30, 4, 11, 90, 1, 'RAV'), V(1, 1, 9, 0, 999, 5)];
  const rel = v => v.aid === 7 ? 'ours' : v.tid === 5 ? 'natar' : v.aid === 11 ? 'enemy' : 'other';
  const st = MV.viewStats(vills, { rel, box: { x0: -5, x1: 5, y0: -5, y1: 5 }, growth });
  assert.deepEqual([st.villages, st.pop, st.idle], [5, 1679, 2]);
  assert.deepEqual(st.byRel, { ours: 1, enemy: 2, other: 1, natar: 1 });
  assert.deepEqual(st.allies.map(a => [a.aid, a.villages]), [[11, 2], [7, 1], [12, 1]], 'meeste dorpen eerst, daarna inwoners; Nataren tellen niet');
  assert.equal(MV.viewStats(vills, { rel, box: { x0: -5, x1: 5, y0: -5, y1: 5 }, filter: (v, r) => r !== 'enemy' }).villages, 3);
  assert.deepEqual(MV.placeChanges([{ type: 'new', x: 1, y: 2 }, { type: 'alliance', x: 3, y: 3 }, { type: 'gone', x: 4, y: 5 }, { type: 'owner' }]).map(c => c.type), ['new', 'gone']);
});
await t('elke taal heeft elke tekst, met dezelfde invulvelden', async () => {
  const { catalogs } = await import('../public/locales.js');
  const vars = s => (String(s).match(/\{\w+\}/g) || []).sort().join();
  for (const lang of ['en', 'de', 'it', 'es']) {
    for (const [key, nl] of Object.entries(catalogs.nl)) {
      assert.ok(typeof catalogs[lang][key] === 'string' && catalogs[lang][key] !== '', lang + ' mist ' + key);
      assert.equal(vars(catalogs[lang][key]), vars(nl), lang + ' ' + key);
    }
  }
});
await t('de server kiest zelf de taal, niet het besturingssysteem', async () => {
  const I = await import('../public/i18n.js');
  assert.equal(I.DEFAULT_LANG, 'en');
  assert.equal(I.detectLang(), 'en');
  await I.setLang('en', { persist: false });
  assert.equal(I.getLang(), 'en');
});
await t('elke servermelding heeft een vertaling', async () => {
  const { SERVER_TEXT, translateServer } = await import('../public/server-text.js');
  const known = SERVER_TEXT.map(r => r[0]);
  for (const row of SERVER_TEXT) assert.equal(row.length, 5, row[0]);
  const files = ['domain.mjs', 'server.mjs', 'cloud/teams.mjs', 'cloud/duals.mjs', 'cloud/workspace.mjs', 'cloud/billing.mjs', 'cloud/db.mjs', 'cloud/maps.mjs', 'api/[action].js', 'discord/service.mjs', 'discord/commands.mjs', 'discord/gateway.mjs', 'discord/respond.mjs', 'discord/settings.mjs', 'discord/bot.mjs', 'discord/warroom.mjs', 'discord/strikes.mjs', 'push/api.mjs', 'cloud/discord.mjs', 'cloud/discord-store.mjs', 'cloud/coalition.mjs', 'cloud/coalitions.mjs'];
  const missing = [];
  for (const file of files) {
    for (const line of (await fs.readFile(new URL('../' + file, import.meta.url), 'utf8')).split(/\r?\n/)) {
      if (/console\.(log|error|warn)/.test(line)) continue;
      for (const [, text] of line.matchAll(/'((?:[^'\\]|\\.)*)'/g)) {
        if (/^[A-ZÉ][^']*\s[^']*[.!?]$/.test(text) && !known.includes(text)) missing.push(file + ': ' + text);
      }
    }
  }
  assert.deepEqual(missing, []);
  assert.equal(translateServer('Deze lijst is vol.', 'de'), 'Diese Liste ist voll.');
  assert.equal(translateServer('Onbekend veld naam.', 'en'), 'Unknown field naam.');
  assert.equal(translateServer('Vul een geldige tekst in (maximaal 80 tekens).', 'es'), 'Escribe un texto válido (máximo 80 caracteres).');
  assert.equal(translateServer('Iets onbekends.', 'en'), 'Iets onbekends.');
  assert.equal(translateServer('Deze lijst is vol.', 'nl'), 'Deze lijst is vol.');
});
await t('de Discord-bot heeft elke zin in elke taal, met dezelfde invulvelden', async () => {
  const { BOT_TEXT, MORE_TEXT, say, sayServer } = await import('../discord/text.mjs');
  const vars = s => (String(s).match(/\{\w+\}/g) || []).sort().join();
  for (const [key, row] of Object.entries(BOT_TEXT)) {
    assert.equal(row.length, 7, key);
    for (const text of row) {
      assert.ok(typeof text === 'string' && text !== '', key);
      assert.equal(vars(text), vars(row[0]), key);
    }
  }
  // Turks en Grieks van de teksten die uit de catalogus van het dashboard komen.
  const { catalogs } = await import('../public/locales.js');
  const shared = Object.keys(catalogs.en).filter(k => /^(ballot|wave|dc\.topic|dc\.group|dc\.rank|dc\.cmd)\.|^status\.(actief|weg|vakantie)$|^res\.(wood|clay|iron|crop)$|^sit\.do\.|^claim\.|^tribe\.[1236789]$/.test(k));
  assert.deepEqual(Object.keys(MORE_TEXT).sort(), shared.sort());
  for (const [key, row] of Object.entries(MORE_TEXT)) {
    assert.equal(row.length, 2, key);
    for (const text of row) assert.equal(vars(text), vars(catalogs.en[key]), key);
  }
  const { SERVER_TEXT } = await import('../public/server-text.js');
  const { SERVER_MORE } = await import('../discord/text-server.mjs');
  for (const [nl, row] of Object.entries(SERVER_MORE)) {
    assert.ok(SERVER_TEXT.some(r => r[0] === nl), nl);
    assert.equal(row.length, 2, nl);
    for (const text of row) assert.equal(vars(text), vars(nl), nl);
  }
  assert.equal(sayServer('tr', 'Onbekend veld naam.'), 'Bilinmeyen alan: naam.');
  assert.equal(sayServer('el', 'Deze lijst is vol.'), 'Αυτή η λίστα είναι γεμάτη.');
  assert.equal(sayServer('tr', 'Vul in wat je stuurt.'), 'Enter what you are sending.');
  assert.equal(sayServer('nl', 'Deze lijst is vol.'), 'Deze lijst is vol.');
  assert.equal(say('el', 'res.crop'), 'Σιτάρι');
  assert.equal(say('de', 'res.crop'), 'Getreide');
  assert.equal(say('fr', 'hq'), 'Alliantie HQ');
  const { DISCORD_NAMES, slash } = await import('../public/discord-options.js');
  for (const [key, row] of Object.entries(DISCORD_NAMES)) {
    assert.equal(row.length, 6, key);
    for (const name of row) assert.match(name, /^[-_\p{Ll}\p{N}]{1,32}$/u, key);
  }
  assert.equal(slash('en', 'hulp'), '/alliance reinforce');
  assert.equal(slash('nl', 'hulp'), '/alliantie hulp');
});
await t('demo in de taal van de bezoeker, Nederlands ongewijzigd', async () => {
  const { seedDemo } = await import('../demo.mjs');
  const seed = lang => { const rows = []; const world = seedDemo((col, id, data) => rows.push({ col, id, ...data }), lang); return { rows, world }; };
  const nl = seed('nl'), en = seed('en');
  assert.equal(nl.rows.find(r => r.col === 'defense').note, 'Graag hulp tot na de derde golf.');
  assert.equal(en.rows.find(r => r.col === 'defense').note, 'Please help until after the third wave.');
  const poll = en.rows.find(r => r.col === 'polls');
  for (const r of en.rows.filter(r => r.col === 'responses' && r.topic === 'polls')) assert.ok(poll.options.includes(r.choice));
  assert.equal(en.rows.length, nl.rows.length);
  assert.equal(en.world.villages.length, nl.world.villages.length);
});
await t('website per taal: alles vertaald, met taalverwijzingen', async () => {
  const { translatePage, languagePages } = await import('../web/i18n-build.mjs');
  const { catalogs } = await import('../public/locales.js');
  const { LANGS } = await import('../public/i18n.js');
  assert.deepEqual(languagePages(LANGS).map(p => p[1]), ['nl/', '', 'de/', 'it/', 'es/']);
  const html = '<html lang="nl"><head><title data-i18n="site.title">x</title><meta name="description" data-i18n="site.description" data-i18n-days="14" content="x"></head>' +
    '<body><a class="brand" href="/" data-i18n-attr="aria-label:nav.home">A</a><div class="account"><span data-i18n="action.login">x</span></div></body></html>';
  const de = translatePage(html, 'de', 'de/', catalogs, LANGS);
  assert.match(de, /<html lang="de"/);
  assert.match(de, /<title data-i18n="site.title">Allytact \| Travian-Allianz-Hauptquartier<\/title>/);
  assert.match(de, /content="[^"]*14 Tage kostenlos\."/);
  assert.match(de, /aria-label="Allytact-Startseite"/);
  assert.match(de, /<option value="de" data-href="\/de\/" selected>Deutsch<\/option>/);
  assert.match(de, /hreflang="en" href="https:\/\/www\.allytact\.com\/"/);
  assert.match(de, /hreflang="es" href="https:\/\/www\.allytact\.com\/es\/"/);
  assert.match(de, /hreflang="x-default" href="https:\/\/www\.allytact\.com\/"/);
  assert.match(de, /rel="canonical" href="https:\/\/www\.allytact\.com\/de\/"/);
  // Een onderwerppagina heeft per taal een eigen adres: verwijzingen en taalkeuze volgen dat adres.
  const slugs = { nl: 'kaart/', en: 'map/', de: 'karte/', it: 'mappa/', es: 'mapa/' };
  const topic = translatePage(html, 'it', 'it/', catalogs, LANGS, slugs, { title: 'Mappa', description: 'Descrizione' });
  assert.match(topic, /rel="canonical" href="https:\/\/www\.allytact\.com\/it\/mappa\/"/);
  assert.match(topic, /hreflang="en" href="https:\/\/www\.allytact\.com\/map\/"/);
  assert.match(topic, /hreflang="nl" href="https:\/\/www\.allytact\.com\/nl\/kaart\/"/);
  assert.match(topic, /hreflang="x-default" href="https:\/\/www\.allytact\.com\/map\/"/);
  assert.match(topic, /<option value="de" data-href="\/de\/karte\/">/);
  assert.match(topic, /<meta name="twitter:title" content="Mappa">/);
  assert.throws(() => translatePage('<p data-i18n="action.login">a <b>b</b></p>', 'en', 'en/', catalogs, LANGS), /alleen tekst/);
});

await t('onderwerppagina\'s: volledig in elke taal, korte titels en eigen adressen', async () => {
  const { TOPICS, TOPIC_TEXT, TOPIC_ORDER } = await import('../web/topics.mjs');
  const { LANGS } = await import('../public/i18n.js');
  const { catalogs } = await import('../public/locales.js');
  assert.deepEqual(Object.keys(TOPICS).sort(), [...TOPIC_ORDER].sort());
  for (const lang of Object.keys(LANGS)) {
    const seen = new Set();
    for (const id of TOPIC_ORDER) {
      const T = TOPICS[id], X = TOPIC_TEXT[id]?.[lang], where = id + '/' + lang;
      assert.ok(X, where);
      assert.match(T.slug[lang], /^travian-[a-z0-9-]+\/$/, where);
      assert.ok(!seen.has(T.slug[lang]), 'dubbel adres ' + where);
      seen.add(T.slug[lang]);
      assert.ok(T.short[lang], where);
      // Zoekmachines kappen lange titels en beschrijvingen af.
      assert.ok(X.title.length <= 65, where + ' titel ' + X.title.length);
      const description = X.description.replaceAll('{days}', '14');
      assert.ok(description.length >= 90 && description.length <= 165, where + ' beschrijving ' + description.length);
      for (const key of ['h1', 'lead']) assert.ok(X[key]?.trim(), where + ' ' + key);
      assert.equal(X.sections.length, id === 'map' ? 4 : 3, where);
      assert.equal(X.sections.filter(x => x.tribes).length, id === 'map' ? 1 : 0, where);
      assert.match(T.demo, /^(?:\/demo\/#[a-z]+|#voorbeeld)$/, where);
      for (const x of X.sections) assert.ok(x.h && x.p.length > 80, where);
      assert.equal(X.points.length, 4, where);
      assert.equal(X.faq.length, 3, where);
      for (const q of X.faq) assert.ok(q.q.endsWith('?') && q.a.length > 40, where);
    }
    for (const key of ['topic.home', 'topic.crumb', 'topic.what', 'topic.more', 'topic.guides', 'topic.guidesLead']) assert.ok(catalogs[lang][key], key + '/' + lang);
  }
});

console.log('Server');
const MAP = [
  "INSERT INTO `x_world` VALUES (1,10,10,6,101,'Thebe',501,'Leider',0,'',120,NULL,TRUE,NULL,NULL,NULL);",
  "INSERT INTO `x_world` VALUES (2,14,9,3,102,'Gallia',502,'Lid Een',0,'',80,NULL,TRUE,NULL,NULL,NULL);",
  "INSERT INTO `x_world` VALUES (3,20,20,2,103,'O\\'Brien`s dorp',503,'Buurman',7,'VIJ',300,NULL,TRUE,NULL,NULL,NULL);",
  "INSERT INTO `x_world` VALUES (4,-3,5,7,104,'Steppe, oost',504,'Vrije Hun',0,'',45,NULL,TRUE,NULL,NULL,NULL);"
].join('\n');
const stub = http.createServer((req, res) => {
  if (req.url === '/map.sql') { res.end(MAP); return; }
  res.statusCode = 404; res.end();
});
await new Promise(r => stub.listen(0, '127.0.0.1', r));
const stubUrl = 'http://127.0.0.1:' + stub.address().port;

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'alliantie-test-'));
process.env.DATA_DIR = dir;
process.env.PORT = '0';
process.env.WORLD_URL = stubUrl;
process.env.OFFLINE = '0';
process.env.HOST = '127.0.0.1';
const { start, parseMapSql } = await import('../server.mjs?t=' + Date.now());
const server = await start();
const base = 'http://127.0.0.1:' + server.address().port;

async function call(p, body, token) {
  const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const w = (token, ops) => call('/api/write', { ops }, token);

await t('map.sql lezen, ook met komma en aanhalingsteken in namen', () => {
  const v = parseMapSql(MAP);
  assert.equal(v.length, 4);
  assert.equal(v[2][4], "O'Brien`s dorp");
  assert.equal(v[3][4], 'Steppe, oost');
  assert.deepEqual(v[0].slice(0, 3), [10, 10, 6]);
  assert.equal(v[0][10], 1);
});

let lead, lid, lidId, leadId;
await t('inrichten maakt de eerste speler leider', async () => {
  assert.equal((await call('/api/state')).body.setup, false);
  const r = await call('/api/setup', { name: 'Zonnevolk', tag: 'ZON', playerName: 'Leider', uid: 501, tribe: 6, joinCode: 'geheim123' });
  assert.equal(r.status, 200);
  lead = r.body.token; leadId = r.body.memberId;
  assert.equal((await call('/api/setup', { name: 'x', playerName: 'y', joinCode: 'zzzzzz' })).status, 409);
});
await t('aanmelden vraagt de juiste code en geen dubbele naam', async () => {
  assert.equal((await call('/api/join', { joinCode: 'fout', playerName: 'Lid Een' })).status, 403);
  assert.equal((await call('/api/join', { joinCode: 'geheim123', playerName: 'leider' })).status, 409);
  const r = await call('/api/join', { joinCode: 'geheim123', playerName: 'Lid Een', uid: 502, tribe: 3 });
  assert.equal(r.status, 200);
  lid = r.body.token; lidId = r.body.memberId;
});
await t('wachtend lid ziet alleen eigen gegevens en kan niets plaatsen', async () => {
  await w(lead, [{ op: 'set', col: 'announcements', data: { title: 'Welkom' } }]);
  const s = await call('/api/sync?since=0', null, lid);
  assert.ok(s.body.changes.every(c => (c.col === 'members' && c.id === lidId) || c.col === 'settings'));
  assert.equal((await w(lid, [{ op: 'set', col: 'defense', data: { x: 1 } }])).status, 403);
  assert.equal((await call('/api/world', null, lid)).status, 200);
});
await t('leider laat toe; lid kan zijn rol niet zelf veranderen', async () => {
  const s = await call('/api/sync?since=0', null, lead);
  const m = s.body.changes.find(c => c.col === 'members' && c.id === lidId);
  assert.equal((await w(lead, [{ op: 'merge', col: 'members', id: lidId, ifV: m.v, data: { approved: true } }])).status, 200);
  assert.equal((await w(lid, [{ op: 'merge', col: 'members', id: lidId, data: { role: 'leider' } }])).status, 403);
  assert.equal((await w(lid, [{ op: 'merge', col: 'members', id: lidId, data: { status: 'vakantie', sitter: 'Leider' } }])).status, 200);
  assert.equal((await w(lid, [{ op: 'merge', col: 'members', id: leadId, data: { status: 'weg' } }])).status, 403);
});
await t('rechten per rol', async () => {
  assert.equal((await w(lid, [{ op: 'set', col: 'ops', data: { name: 'x' } }])).status, 403);
  assert.equal((await w(lid, [{ op: 'set', col: 'diplo', data: { tag: 'x' } }])).status, 403);
  const d = await w(lid, [{ op: 'set', col: 'defense', id: 'call1', data: { memberId: lidId, x: 14, y: 9, arrival: Date.now() + 3600000 } }]);
  assert.equal(d.status, 200);
  assert.equal((await w(lead, [{ op: 'merge', col: 'defense', id: 'call1', data: { status: 'gesloten' } }])).status, 200);
  const op = await w(lead, [{ op: 'set', col: 'ops', id: 'op1', data: { name: 'Zonsopgang', tx: 20, ty: 20, landing: Date.now() + 7200000 } }]);
  assert.equal(op.status, 200);
  assert.equal((await w(lid, [{ op: 'merge', col: 'ops', id: 'op1', data: { name: 'gekaapt' } }])).status, 403);
  assert.equal((await w(lid, [{ op: 'set', col: 'ops_part', id: 'p1', data: { opId: 'op1', memberId: lidId, fx: 14, fy: 9, speed: 4 } }])).status, 200);
  // Exacte troepen voor de spellink: hele aantallen, hoogstens één held.
  assert.equal((await w(lid, [{ op: 'set', col: 'ops_part', id: 'p2', data: { opId: 'op1', memberId: lidId, fx: 14, fy: 9, speed: 3, u7: 5, u8: 40, hero: 1 } }])).status, 200);
  assert.equal((await w(lid, [{ op: 'set', col: 'ops_part', id: 'p3', data: { opId: 'op1', memberId: lidId, fx: 14, fy: 9, speed: 3, u8: 2.5 } }])).status, 400);
  assert.equal((await w(lid, [{ op: 'set', col: 'ops_part', id: 'p3', data: { opId: 'op1', memberId: lidId, fx: 14, fy: 9, speed: 3, hero: 2 } }])).status, 400);
});
await t('inlichtingen en vaste bevoorrading volgen de rechten', async () => {
  const intel = { x: 30, y: 12, kind: 'scout', side: 'home', seen: Date.now() - 60000, u1: 120, u3: 35, hero: 1, extra: 70, wood: 1200, wall: 12 };
  assert.equal((await w(lid, [{ op: 'set', col: 'intel', id: 'in1', data: intel }])).status, 200);
  assert.equal((await w(lid, [{ op: 'set', col: 'intel', id: 'in2', data: { ...intel, wall: 21 } }])).status, 400);
  assert.equal((await w(lid, [{ op: 'set', col: 'intel', id: 'in2', data: { ...intel, side: 'elders' } }])).status, 400);
  assert.equal((await w(lid, [{ op: 'set', col: 'intel', id: 'in2', data: { x: 1, y: 1, kind: 'manual', side: 'home', seen: Date.now() } }])).status, 400);
  assert.equal((await w(lid, [{ op: 'set', col: 'intel', id: 'in2', data: { ...intel, seen: Date.now() + 3 * 86400000 } }])).status, 400);
  assert.equal((await w(lid, [{ op: 'set', col: 'supply', id: 'ww1', data: { name: 'WW', x: 0, y: 0, kind: 'ww' } }])).status, 403);
  assert.equal((await w(lead, [{ op: 'set', col: 'supply', id: 'ww1', data: { name: 'WW', x: 0, y: 0, kind: 'eigen' } }])).status, 400);
  assert.equal((await w(lead, [{ op: 'set', col: 'supply', id: 'ww1', data: { name: 'WW', x: 0, y: 0, kind: 'ww', crop: 500000 } }])).status, 200);
  const route = { supplyId: 'ww1', memberId: lidId, fx: 14, fy: 9, crop: 3000, hour: 4, minute: 0, times: 2, every: 4, mode: 'deliver', active: false };
  assert.equal((await w(lid, [{ op: 'set', col: 'supply_route', id: 'rt1', data: route }])).status, 200);
  assert.equal((await w(lid, [{ op: 'set', col: 'supply_route', id: 'rt2', data: { ...route, every: 5 } }])).status, 400);
  assert.equal((await w(lid, [{ op: 'set', col: 'supply_route', id: 'rt2', data: { ...route, times: 4 } }])).status, 400);
  assert.equal((await w(lid, [{ op: 'set', col: 'supply_route', id: 'rt2', data: { ...route, crop: 0 } }])).status, 400);
  assert.equal((await w(lid, [{ op: 'set', col: 'supply_route', id: 'rt2', data: { ...route, memberId: leadId } }])).status, 403);
  assert.equal((await w(lid, [{ op: 'merge', col: 'supply_route', id: 'rt1', data: { active: true } }])).status, 200);
  assert.equal((await w(lid, [{ op: 'merge', col: 'supply', id: 'ww1', data: { name: 'gekaapt' } }])).status, 403);
  assert.equal((await w(lead, [{ op: 'merge', col: 'supply', id: 'ww1', data: { status: 'gestopt' } }])).status, 200);
  assert.equal((await w(lid, [{ op: 'set', col: 'supply_route', id: 'rt2', data: route }])).status, 409);
  assert.equal((await w(lead, [{ op: 'delete', col: 'supply', id: 'ww1' }])).status, 200);
  const s = await call('/api/sync?since=0', null, lid);
  assert.ok(s.body.changes.some(c => c.col === 'intel' && c.id === 'in1' && c.data.extra === 70));
  assert.ok(!s.body.changes.some(c => c.col === 'supply_route' && c.id === 'rt1' && c.data), 'routes verdwijnen met de bevoorrading');
});
await t('maker en tijd kunnen niet vervalst worden', async () => {
  await w(lid, [{ op: 'set', col: 'resreq', id: 'rq1', data: { wood: 500, by: leadId, at: 1 } }]);
  const s = await call('/api/sync?since=0', null, lead);
  const rq = s.body.changes.find(c => c.id === 'rq1');
  assert.equal(rq.data.by, lidId);
  assert.ok(rq.data.at > 1000);
});
await t('toezegging: aanvrager mag alleen "binnen" zetten', async () => {
  await w(lead, [{ op: 'set', col: 'respledge', id: 'pl1', data: { reqId: 'rq1', wood: 500 } }]);
  assert.equal((await w(lid, [{ op: 'merge', col: 'respledge', id: 'pl1', data: { received: true } }])).status, 200);
  assert.equal((await w(lid, [{ op: 'merge', col: 'respledge', id: 'pl1', data: { wood: 1 } }])).status, 403);
});
await t('gelijktijdige wijziging wordt geweigerd', async () => {
  await w(lead, [{ op: 'set', col: 'goals', id: 'g1', data: { title: 'A', target: 10 } }]);
  assert.equal((await w(lead, [{ op: 'merge', col: 'goals', id: 'g1', ifV: 1, data: { title: 'B' } }])).status, 200);
  assert.equal((await w(lead, [{ op: 'merge', col: 'goals', id: 'g1', ifV: 1, data: { title: 'C' } }])).status, 409);
});
await t('gedeelde plek kan iemand anders voor zichzelf nemen, maar niet afpakken', async () => {
  await w(lead, [{ op: 'set', col: 'claims', id: 'c_1_1', data: { x: 1, y: 1, type: '15c', for: '' } }]);
  assert.equal((await w(lid, [{ op: 'merge', col: 'claims', id: 'c_1_1', data: { for: lidId } }])).status, 200);
  await w(lead, [{ op: 'set', col: 'claims', id: 'c_2_2', data: { x: 2, y: 2, type: '9c', for: leadId } }]);
  assert.equal((await w(lid, [{ op: 'merge', col: 'claims', id: 'c_2_2', data: { for: lidId } }])).status, 403);
});
await t('toegangscode alleen voor de leider, geen koppeling met een spelbot', async () => {
  assert.equal((await call('/api/joincode', null, lid)).status, 403);
  assert.equal((await call('/api/joincode', null, lead)).body.joinCode, 'geheim123');
  assert.equal((await call('/api/bot', null, lid)).status, 404);
  assert.equal((await call('/api/bot', null, lead)).status, 404);
});
await t('wereldkaart met groei-informatie', async () => {
  const r = await call('/api/world', null, lead);
  assert.equal(r.body.villages.length, 4);
  assert.equal(r.body.growth['501'].pop, 120);
});
await t('koppelcode geeft een tweede apparaat toegang, één keer', async () => {
  const c = await call('/api/linkcode', {}, lid);
  const r = await call('/api/link', { code: c.body.code });
  assert.equal(r.status, 200);
  assert.equal(r.body.memberId, lidId);
  assert.equal((await call('/api/link', { code: c.body.code })).status, 403);
});
await t('laatste leider kan niet weg; verwijderd lid verliest toegang', async () => {
  assert.equal((await w(lead, [{ op: 'delete', col: 'members', id: leadId }])).status, 403);
  assert.equal((await w(lead, [{ op: 'delete', col: 'members', id: lidId }])).status, 200);
  assert.equal((await call('/api/sync?since=0', null, lid)).status, 401);
});
await t('gegevens blijven bewaard op schijf', async () => {
  await new Promise(r => setTimeout(r, 400));
  const db = JSON.parse(await fs.readFile(path.join(dir, 'db.json'), 'utf8'));
  assert.ok(db.docs.ops.op1);
  assert.equal(JSON.stringify(db.auth).includes(lead), false, 'tokens staan alleen gehasht op schijf');
});

server.close(); stub.close();
await fs.rm(dir, { recursive: true, force: true });
console.log(`\n${passed} tests geslaagd`);
