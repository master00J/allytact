import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeTroops, parseTroopPaste } from '../public/calc.js';
import { addLinkCoords, copyMoment, linkCoords, readScreen, stockBar, villageIndex } from '../public/paste.js';

const now = Date.parse('2026-12-25T12:00:00Z'), SEC = 1000, MIN = 60000, HOUR = 3600000;
const L = '\u202d', E = '\u202c', M = '\u2212';
const world = [
  { x: 12, y: -3, name: 'Haven', player: 'Lea', uid: 1, pop: 500 },
  { x: 13, y: -4, name: 'Haven Noord', player: 'Lea', uid: 1, pop: 300 },
  { x: 14, y: -3, name: 'Vallei', player: 'Max', uid: 2, pop: 450 },
  { x: 40, y: 8, name: "Wolf's Hol", player: 'Grim', uid: 7, pop: 900 },
  { x: 41, y: 9, name: '01', player: 'Grim', uid: 7, pop: 200 },
  { x: 15, y: -3, name: 'Nieuw dorp', player: 'Oud', uid: 8, pop: 61 },
  { x: 12, y: 6, name: 'Nieuw dorp', player: 'Weg', uid: 9, pop: 61 },
  { x: 90, y: 90, name: 'Nieuw dorp', player: 'Ver', uid: 10, pop: 61 }
];
const mine = world.slice(0, 2), friends = world.slice(0, 3);
const ctx = { now, offset: 60, index: villageIndex(world), mine, targets: mine, friends };
const read = (text, more) => readScreen(text, { ...ctx, ...more });

test('Links leveren coördinaten, ook als kaartnummer, en de tekst blijft verder gelijk', () => {
  assert.deepEqual(linkCoords('https://ts1.travian.com/karte.php?d=21858'), { x: 3, y: 146 });
  assert.deepEqual(linkCoords('/position_details.php?mapId=110041'), { x: -34, y: -74 });
  assert.deepEqual(linkCoords('/karte.php?x=-5&amp;y=17'), { x: -5, y: 17 });
  for (const bad of ['', '/karte.php?d=0', '/karte.php?d=160802', '/karte.php?x=900&y=1', '/build.php?id=39&d=5', null]) assert.equal(linkCoords(bad), null);
  const plain = `01\tRaid against Haven\n${L}(${L}41${E}|${L}9${E})${E}\nHaven 2\nHaven`;
  const out = addLinkCoords(plain, [
    { text: '01', href: '/karte.php?x=41&y=9' }, { text: 'Haven', href: '/karte.php?x=12&y=-3' },
    { text: '(41|9)', href: '/karte.php?x=41&y=9' }, { text: 'Weg', href: '/karte.php?x=1&y=1' }, { text: 'Spel', href: '/build.php' }
  ]);
  assert.equal(out, '01 (41|9)\tRaid against Haven (12|-3)\n(41|9)\nHaven 2\nHaven');
  assert.equal(addLinkCoords('Doel (3|4)', [{ text: 'Doel', href: '/karte.php?x=3&y=4' }]), 'Doel (3|4)', 'niet dubbel');
});

// De opbouw komt van een echte Nederlandse kopie (Ctrl+A, Ctrl+C), met andere namen en coördinaten.
const heads = '\tLegionair\tPraetoriaan\tImperiaan\tEquites Legati\tEquites Imperatoris\tEquites Caesaris\tRam\tVuurkatapult\tSenator\tKolonist\tHeld';
const unitsRow = (i, n) => 'Eenheden\t' + Array.from({ length: 11 }, (_, k) => k === i ? n : 0).join('\t');
const back = (xy, i, n, left, at, loot = 'Opbrengst\t\n27\n7\n7\n27\n68 / 100\n') =>
  `01 | Kust\tTerugkeer van Verlaten oase (${xy})\n(${M}31|15)${heads}\n${unitsRow(i, n)}\n${loot}Aankomst\tover ${left} uurom ${at}\n`;
const real = extra => `Privacy settings
98
405
66.927
7.800
203
214
199
6.300
167
135
Held
Servertijd: 12:10:54 (UTC)
Informatie box
Je hebt nog 98:49:28 uur beginnersbescherming over.
Verzamelplaats Niveau 1
Beheer
Overzicht
Stuur troepen
Simulators
Farmlijst
Binnenkomende troepen (4)
${extra}${back(M + '28|16', 0, 2, '0:13:08', '12:24:02')}${back(M + '25|12', 5, 1, '0:20:22', '12:31:16')}${back(M + '34|13', 0, 2, '0:22:00', '12:32:54')}${back(M + '27|28', 10, 1, '0:37:50', '12:48:44', '')}Uitgaande troepen. (1)
01 | Kust\tVerlaten oase overvallen (${M}36|14)
(${M}31|15)${heads}
${unitsRow(0, 2)}
Aankomst\tover  0:00:53  uurom  12:11:47
Troepen in dit dorp en bijbehorende oases. (1)
01 | Kust\tEigen troepen
(${M}31|15)${heads}
${unitsRow(0, 6)}
Onderhoud\t
6
 Per uur

Lea
01 | Kust
Inwoners:: 285
Dorpen: 1/1

01 | Kust
(${M}31|15)

Romeinen x1`;
test('Echte verzamelplaats: eigen troepen tellen op en geven geen oproep', () => {
  const at = Date.parse('2026-12-25T12:11:30Z'), home = { x: -31, y: 15, name: '01 | Kust', player: 'Lea', uid: 1, pop: 285 };
  const here = { now: at, offset: 0, index: villageIndex([home, ...world.slice(3)]), mine: [home], targets: [home], friends: [home] };
  const parts = readScreen(real(''), here);
  assert.deepEqual(parts.map(p => p.kind), ['troops']);
  const row = parseTroopPaste(parts[0].text).rows[0];
  assert.deepEqual([row.vName, row.x, row.y, row.u, row.hero], ['01 | Kust', -31, 15, [12, 0, 0, 0, 0, 1, 0, 0, 0, 0], 1]);
  assert.deepEqual(readScreen(real(''), { now: at }).map(p => p.kind), ['troops'], 'ook als het dorp nog niet in Allytact staat');
  // Een vijandelijke regel in dezelfde opbouw. De precieze woorden zijn nog niet op een echte kopie gezien.
  const foe = title => `Wolf's Hol\t${title}\n(40|8)\tKnuppelaar\tSpeervechter\nEenheden\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\nAankomst\tover 1:13:08 uurom 13:24:02\n`;
  for (const title of ['Aanval op 01 | Kust', 'Aanval']) {
    const [attacks, troops] = readScreen(real(foe(title)), here), [r] = attacks.rows;
    assert.equal(attacks.rows.length, 1);
    assert.deepEqual([r.from.x, r.from.y, r.from.player, r.to.x, r.to.y, r.waves, r.sure, r.arrival], [40, 8, 'Grim', -31, 15, 1, true, Date.parse('2026-12-25T13:24:02Z')], title);
    assert.deepEqual(parseTroopPaste(troops.text).rows[0].u, row.u);
  }
});

// Een echte kopie van het Plus-overzicht. De 01 in de dorpsnaam telde eerst mee als eerste kolom: 16 legionairs werden
// praetorianen, een Equites Caesaris werd een ram en de held viel weg.
const plus = (name, head = 'Dorp\tLegionair\tPraetoriaan\tImperiaan\tEquites Legati\tEquites Imperatoris\tEquites Caesaris\tRam\tVuurkatapult\tSenator\tKolonist\tHeld', total = 'Totaal') => `Privacy settings
99+
613
223.475
7.800
2.613
2.674
2.586
6.300
2.234
127
Held
Servertijd: 21:55:11 (UTC)
Informatie box
2×
Je hebt nog 89:05:11 uur beginnersbescherming over.
Overzicht van het dorp
Troepen

Eigen troepen

Training

${head}
${name}\t16\t0\t0\t0\t0\t1\t0\t0\t0\t0\t1
${total}\t16\t0\t0\t0\t0\t1\t0\t0\t0\t0\t1

Vayne
${name}
Inwoners:: 293
Loyaliteit: 100%

Dorpen: 1/1

Dorpsgroepen
(0/20)

${name}
(${M}31|15)

Opdracht overzicht
Kampboek
Romeinen x1
+`;
const legion = [16, 0, 0, 0, 0, 1, 0, 0, 0, 0];
test('Cijfers in een dorpsnaam schuiven de troepen niet op', () => {
  for (const name of ['01 | Vayne', 'Dorp 2', '1.000 zwaarden', '12', '7', 'Haven', '7e | 3 Torens 44', 'Aldea de Vayne']) {
    const text = plus(name);
    for (const copy of [text, text.replace(/\t/g, ' \t '), text.replace(/\t/g, ' ')]) {
      const { kind, rows } = parseTroopPaste(copy);
      assert.deepEqual([kind, rows.map(r => [r.vName, r.x, r.y, r.u, r.hero])], ['plus', [[name, -31, 15, legion, 1]]], name);
    }
    assert.deepEqual(read(text).map(p => p.kind), ['troops']);
  }
  assert.equal(describeTroops(1, legion, 1), describeTroops(1, parseTroopPaste(plus('01 | Vayne')).rows[0].u, 1));
  assert.match(describeTroops(1, legion, 1), /16 Legion.*1 Equites Caesaris/);
  assert.doesNotMatch(describeTroops(1, legion, 1), /Ram|Praetor/);
});
test('Meer dorpen met cijfers in hun naam, met verbruik of zonder kop', () => {
  const rows = (tail, head) => parseTroopPaste(`${head}01 | Vayne\t1.234\t0\t0\t0\t0\t1\t0\t0\t0\t2${tail}\n02 | Noord\t5\t6\t0\t0\t0\t0\t0\t0\t0\t0${tail}`).rows.map(r => [r.vName, r.u[0], r.u[1], r.u[5], r.u[9], r.hero]);
  const units = Array.from({ length: 10 }, (_, i) => 'Soort ' + i).join('\t');
  const want = hero => [['01 | Vayne', 1234, 0, 1, 2, hero], ['02 | Noord', 5, 6, 0, 0, hero]];
  assert.deepEqual(rows('\t1.698', `Dorp\t${units}\tVerbruik\n`), want(0));
  assert.deepEqual(rows('', `Dorp\t${units}\n`), want(0));
  assert.deepEqual(rows('\t1', ''), want(1));
});
test('De held telt in elke taal van het spel mee', () => {
  for (const [village, hero, total] of [['Village', 'Hero', 'Total'], ['Dorf', 'Held', 'Summe'], ['Villaggio', 'Eroe', 'Totale'], ['Aldea', 'Héroe', 'Total'], ['Village', 'Héros', 'Total'], ['Köy', 'Kahraman', 'Toplam'], ['Χωριό', 'Ήρωας', 'Σύνολο']]) {
    const head = [village, ...Array.from({ length: 10 }, (_, i) => 'x' + 'abcdefghij'[i]), hero].join('\t');
    for (const copy of [plus('01 | Vayne', head, total), plus('01 | Vayne', head, total).replace(/\t/g, ' ')])
      assert.deepEqual(parseTroopPaste(copy).rows.map(r => [r.vName, r.u, r.hero]), [['01 | Vayne', legion, 1]], hero);
  }
});
test('Zonder troepentabel worden grondstoffen niet als troepen gelezen', () => {
  const page = plus('01 | Vayne').replace(/\t/g, '\n').replace('99+', '9');
  assert.deepEqual(parseTroopPaste(page).rows, []);
  assert.deepEqual(read(page), []);
});
test('Aanvallen, handelaren en farmlijst met cijfers in de dorpsnaam', () => {
  const home = { x: -31, y: 15, name: '01 | Vayne', player: 'Vayne', uid: 1, pop: 293 }, foe = { x: 40, y: 8, name: '02 | Hol 7', player: 'Grim', uid: 7, pop: 900 };
  const here = { index: villageIndex([home, foe]), mine: [home], targets: [home], friends: [home] };
  const [attack] = read('Inkomende troepen (1)\n02 | Hol 7\tAanval op 01 | Vayne\nEenheden\t?\t?\nAankomst\tover 1:00:00 uur\n', here)[0].rows;
  assert.deepEqual([attack.from.x, attack.from.y, attack.to.x, attack.to.y, attack.waves], [40, 8, -31, 15, 1]);
  const [goods] = read('Inkomende handelaren:\nGrim\tTransport van 02 | Hol 7\nAankomst\tover 0:12:34 uur\nGrondstoffen\t500 | 0 | 250 | 2.000\n', here)[0].rows;
  assert.deepEqual([goods.village, goods.player, goods.wood, goods.clay, goods.iron, goods.crop], ['02 | Hol 7', 'Grim', 500, 0, 250, 2000]);
  const [list] = read('Farmlijst\n01 | Vayne\nLijst 1\n0/1 wordt overvallen\n02 | Hol 7\t900\t71.3\t11\n', here)[0].lists;
  assert.deepEqual([list.rows, list.missing], [[[40, 8]], []]);
});

test('Het kopieermoment volgt de klok in de kopie en waarschuwt bij een andere tijdzone', () => {
  assert.deepEqual(copyMoment('geen klok', now, 60), { at: now, sure: true });
  assert.deepEqual(copyMoment('Servertijd: 12:58:30 (UTC+1)', now, 60), { at: now - 90 * SEC, sure: true });
  assert.deepEqual(copyMoment('Server time: 6:59:00', now, 60), { at: now - MIN, sure: false });
});

const rally = `Overview
Send troops
Farm list
Incoming troops (4)
Wolf's Hol\tAttack against Haven
${L}(${L}40${E}|${L}8${E})${E}\tClubswinger\tSpearman
Troops\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?
Arrival\tin 1:24:30 hrs.
at 14:24:30
Wolf's Hol\tAttack against Haven
${L}(${L}40${E}|${L}8${E})${E}\tClubswinger\tSpearman
Troops\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?
Arrival\tin 1:24:32 hrs.
at 14:24:32
01\tRaid against Haven Noord
${L}(${L}41${E}|${L}9${E})${E}\tClubswinger\tSpearman
Troops\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?
Arrival\tin 0:10:00 hrs.
at 13:10:00
Vallei\tReinforcement for Haven
${L}(${L}14${E}|${L}${M}3${E})${E}\tPhalanx
Troops\t100\t0\t0\t0\t0\t0\t0\t0\t0\t0\t0
Arrival\tin 0:20:00 hrs.
at 13:20:00
Troops in this village and its oases
Haven\tOwn troops
${L}(${L}12${E}|${L}${M}3${E})${E}\tPhalanx\tSwordsman\tPathfinder\tTheutates Thunder\tDruidrider\tHaeduan\tRam\tTrebuchet\tChieftain\tSettler\tHero
Troops\t80\t0\t4\t0\t10\t0\t0\t0\t0\t0\t1
Outgoing troops (1)
Haven\tRaid against Nieuw dorp
${L}(${L}12${E}|${L}${M}3${E})${E}\tPhalanx
Troops\t5\t0\t0\t0\t0\t0\t0\t0\t0\t0\t0
Arrival\tin 0:30:00 hrs.
at 13:30:00
Server time: 13:00:00`;

test('Verzamelplaats: aanvallers, doel, golven en eigen troepen uit één kopie', () => {
  const parts = read(rally);
  assert.deepEqual(parts.map(p => p.kind), ['attacks', 'troops']);
  const [raid, attack] = parts[0].rows;
  assert.equal(parts[0].rows.length, 2);
  assert.deepEqual([raid.raid, raid.waves, raid.arrival - now, raid.from.player, raid.to.name], [true, 1, 10 * MIN, 'Grim', 'Haven Noord']);
  assert.deepEqual([attack.raid, attack.waves, attack.arrival - now, attack.sure], [false, 2, 84 * MIN + 30 * SEC, true]);
  assert.deepEqual([attack.from.x, attack.from.y, attack.from.uid, attack.to.name], [40, 8, 7, 'Haven']);
  assert.doesNotMatch(parts[1].text, /Clubswinger|\?/);
  assert.match(parts[1].text, /Own troops/);
});

test('Dezelfde beweging in andere talen, met de tijden op één regel', () => {
  const screens = [
    ['Inkomende troepen (1)', 'Aanval op Haven', 'Eenheden', 'Aankomst\tover 1:24:30 uur\tom 14:24:30 uur'],
    ['Eintreffende Truppen (1)', 'Angriff auf Haven', 'Einheiten', 'Ankunft\tin 1:24:30 Std.\tum 14:24:30 Uhr'],
    ['Truppe in arrivo (1)', 'Attacco contro Haven', 'Truppe', 'Arrivo\ttra 1:24:30 ore\talle 14:24:30'],
    ['Tropas entrantes (1)', 'Ataque contra Haven', 'Unidades', 'Llegada\ten 1:24:30 horas\ta las 14:24:30'],
    ['Gelen birlikler (1)', 'Saldırı: Haven', 'Birlikler', 'Varış\t1:24:30 saat\tsaat 14:24:30'],
    ['Εισερχόμενα στρατεύματα (1)', 'Επίθεση στο Haven', 'Μονάδες', 'Άφιξη\tσε 1:24:30 ώρες\tστις 14:24:30']
  ];
  for (const [head, title, units, when] of screens) {
    const [part] = read(`${head}\nWolf's Hol\t${title}\n(40|8)\tA\tB\n${units}\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\n${when}`);
    assert.equal(part?.kind, 'attacks', title);
    assert.deepEqual([part.rows.length, part.rows[0].arrival - now, part.rows[0].to?.name], [1, 84 * MIN + 30 * SEC, 'Haven'], title);
  }
});

test('Tijden: laat geplakt, andere tijdzone, na middernacht en onduidelijk', () => {
  const one = (when, tail = '') => read(`Wolf's Hol\tAttack against Haven\n(40|8)\nArrival\t${when}\n${tail}`)[0]?.rows?.[0];
  // Vijf minuten na het kopiëren geplakt: de kloktijd wint van de duur.
  assert.deepEqual([one('in 1:00:00 hrs.\nat 13:55:00').arrival - now, one('in 1:00:00 hrs.\nat 13:55:00').sure], [55 * MIN, true]);
  const abroad = one('in 1:00:00 hrs.\nat 8:00:00');
  assert.deepEqual([abroad.arrival - now, abroad.sure], [HOUR, false]);
  const night = one('at 0:30:00');
  assert.equal(night.arrival - now, 11.5 * HOUR);
  assert.equal(one('in 26:10:00 hrs.\nat 15:10:00').arrival - now, 26 * HOUR + 10 * MIN);
  assert.equal(one('1:24:30').error, 'time');
  assert.deepEqual(read(`Wolf's Hol\tAttack against Haven\n(40|8)\nArrival\tin 0:01:00 hrs.\nServer time: 12:55:00`), [{ kind: 'past' }]);
});

test('Onbekende aanvaller, dubbel dorp en dorpsoverzicht zonder namen blijven eerlijk leeg', () => {
  const [hidden] = read("Incoming troops:\n3 Attacks\nin 0:06:42 hrs.\nOutgoing troops:\n1 Attack\nin 0:01:00 hrs.")[0].rows;
  assert.deepEqual([hidden.from, hidden.to, hidden.waves, hidden.arrival - now], [null, null, 3, 6 * MIN + 42 * SEC]);
  const [twin] = read('Nieuw dorp\tRaid against 99\nArrival\tin 0:06:42 hrs.')[0].rows;
  assert.deepEqual([twin.from, twin.fromName, twin.to], [null, 'Nieuw dorp', null]);
  assert.deepEqual(read('Haven\tRaid against Nieuw dorp\n(12|-3)\nArrival\tin 0:30:00 hrs.'), [{ kind: 'own' }]);
  const linked = read("Wolf's Hol (40|8)\tAttack against Haven Noord (13|-4)\nArrival\tin 0:30:00 hrs.")[0].rows[0];
  assert.deepEqual([linked.from.player, linked.to.name], ['Grim', 'Haven Noord']);
});

test('Getypte regels werken in hetzelfde venster', () => {
  const [part] = read('Haven (12|-3) over 03:00:00; Noord\nHaven (13|-4) over 04:00:00');
  assert.deepEqual(part.rows.map(r => [r.to.x, r.from?.player, r.arrival - now]), [[12, 'Noord', 3 * HOUR], [13, undefined, 4 * HOUR]]);
});

const bar = '31,300\n1,534\n1,563\n1,788\n80,000\n41,481\n4,633\n';
test('Marktplaats: alleen binnenkomende vrachten, met voorraad uit de balk bovenaan', () => {
  const text = `${bar}Marketplace level 20
Merchants 12/20
Incoming merchants:
Max\tTransport from Vallei
Arrival\tin 0:12:34 hrs.\tat 13:12:34
Resources\t500 | 0 | 1,250 | 2.000
Grim\tTransport from Wolf's Hol
Arrival\tin 0:05:00 hrs.\tat 13:05
Resources\t0\t0\t0\t750
Own merchants on the way:
Lea\tTransport to Vallei
Arrival\tin 0:02:00 hrs.\tat 13:02:00
Resources\t1 | 1 | 1 | 1
Returning merchants:
Lea\tReturn from Vallei
Arrival\tin 0:01:00 hrs.\tat 13:01:00
Resources\t2 | 2 | 2 | 2`;
  const [part] = read(text);
  assert.equal(part.kind, 'merchants');
  assert.deepEqual(part.rows.map(r => [r.player, r.village, r.arrival - now, r.wood, r.clay, r.iron, r.crop]),
    [['Grim', "Wolf's Hol", 5 * MIN, 0, 0, 0, 750], ['Max', 'Vallei', 12 * MIN + 34 * SEC, 500, 0, 1250, 2000]]);
  assert.deepEqual(part.stock, { store: 31300, wood: 1534, clay: 1563, iron: 1788, granary: 80000, crop: 41481 });
  assert.equal(stockBar(['5', '4', '3', '2', '1', '0']), null);
  const own = `Own merchants on the way:\nLea\tTransport to Vallei\nArrival\tin 0:02:00 hrs.\nResources\t1 | 1 | 1 | 1`;
  assert.deepEqual(read(own), [{ kind: 'own' }]);
  // Zo ziet een marktplaats zonder vrachten eruit: bouwkosten, bouwtijd en de klok op een eigen regel.
  const idle = bar + 'Server time:\n13:00:00\nMarketplace Level 2\n130\n115\n195\n115\n2\nEnough resources on 25.12. at 14:31.0:00:58\nConstruct with master builder\n0:15:50\nOwn merchants and NPC\nMerchants underway: 0/2';
  assert.deepEqual(read(idle), []);
});

const farmPage = `${bar}Overview
Farm list
Haven
Boeren A
${L}${L}0${E}/${L}4${E}${E} being raided
Start (4)
Last raid
Unoccupied oasis ${L}(${L}${M}34${E}|${L}${M}74${E})${E}\t0\t84.7\t11
yesterday${L}40${E}
${L}0${E}
Nieuw dorp\t61\t3\t5
18:26:47${L}0${E}
${L}0${E}
Nieuw dorp\t61\t9\t5
27.9.2024${L}675${E}
${L}0${E}
Verdwenen\t70\t5.5\t5
Add target ${L}${L}4${E}/${L}100${E}${E}
No target selected
Start (4)
Leeg
${L}${L}0${E}/${L}0${E}${E} being raided
Add target ${L}${L}0${E}/${L}100${E}${E}
Server time: 13:00:00`;

test('Farmlijst: coördinaten uit de tekst of via naam, inwoners en afstand', () => {
  const [part] = read(farmPage);
  assert.equal(part.kind, 'farms');
  assert.deepEqual(part.lists, [{ name: 'Boeren A', from: 'Haven', rows: [[-34, -74], [15, -3], [12, 6]], missing: ['Verdwenen'] }]);
  const twice = farmPage + '\nHaven Noord\n' + farmPage.slice(farmPage.indexOf('Boeren A')).replace('84.7', '84.4').replaceAll(/\nNieuw dorp.*\n.*\n.*/g, '');
  const names = read(twice)[0].lists.map(l => l.name);
  assert.deepEqual([names.length, new Set(names).size, names[0]], [2, 2, 'Boeren A (Haven)']);
  assert.equal(read(farmPage.replace('Boeren A', '<<·>>'))[0].lists[0].name, 'Travian 1');
});

test('Held: eigen scherm en getypte velden', () => {
  const page = `${bar}Lea - level 25
Inventory
Attributes
Health
${L}${L}90${E}%${E}
Experience
16594
Speed
28 fields/hour
Hero equipment benefits
${L}+${L}15${E}%${E} experience
${L}+${L}250${E}${E} fighting strength
${L}+${L}250${E}${E} fighting strength
Hero is currently in village Haven.`;
  assert.deepEqual(read(page), [{ kind: 'hero', hero: { level: 25, xp: 16594, player: 'Lea', equipment: '+15% experience, +250 fighting strength' } }]);
  assert.deepEqual(read('Speler: Grim\nNiveau: 30\nErvaring: 45.000')[0], { kind: 'hero', hero: { player: 'Grim', level: 30, xp: 45000 } });
});

test('Rapport en onbekende tekst', () => {
  const troops = Array(10).fill(3).join('\t');
  const report = `Grim attacks Haven\n25.12.26, 11:02:09\nAttacker\tGrim from village Wolf's Hol\n${troops}\n${troops}\nDefender\tLea from village Haven\n${troops}\n${troops}`;
  assert.deepEqual(read(report), [{ kind: 'report' }]);
  for (const junk of ['', '   ', 'hallo iedereen', 'Vergadering om 20:00:00 uur', 'Farm list\nRaid list\nCombat simulator\nServer time: 13:00:00', 'x'.repeat(200001)])
    assert.deepEqual(read(junk), [], junk.slice(0, 30));
  assert.deepEqual(readScreen('Haven\tOwn troops'), []);
});
