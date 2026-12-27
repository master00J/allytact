// Oases: gevechtsuitkomst tegen dieren, opbrengst per gedood dier en de kleinste groep die loont.
// Rekent met de gepubliceerde regels van Legends (support.travian.com, artikelen 48, 63, 185 en 187).
// Alles gebeurt in de browser met cijfers die de speler zelf invult of plakt.
import { UNIT_COMBAT, parseXY, pasteText, travelSec, unitKind, units as unitsOf } from './calc.js';

// Rat, spin, slang, vleermuis, wild zwijn, wolf, beer, krokodil, tijger, olifant:
// verdediging tegen voetvolk, verdediging tegen ruiterij, graanverbruik.
export const ANIMALS = [[25,20,1],[35,40,1],[40,60,1],[66,50,1],[70,33,2],[80,70,2],[140,200,3],[380,240,3],[170,250,3],[440,520,5]];
// 40 van elke grondstof per graanverbruik van een gedood dier, ook zonder held.
export const BOUNTY = 160;

// Trainingskosten van de eerste zes eenheden: hout, klei, ijzer, graan.
export const UNIT_COST = {
  1: [[120,100,150,30],[100,130,160,70],[150,160,210,80],[140,160,20,40],[550,440,320,100],[550,640,800,180]],
  2: [[95,75,40,40],[145,70,85,40],[130,120,170,70],[160,100,50,50],[370,270,290,75],[450,515,480,80]],
  3: [[100,130,55,30],[140,150,185,60],[170,150,20,40],[350,450,230,60],[360,330,280,120],[500,620,675,170]],
  6: [[45,60,30,15],[115,100,145,60],[170,180,220,80],[170,150,20,40],[360,330,280,120],[450,560,610,180]],
  7: [[130,80,40,40],[140,110,60,60],[170,150,20,40],[290,370,190,45],[320,350,330,50],[450,560,610,140]],
  8: [[110,185,110,35],[185,150,35,75],[145,95,245,45],[130,200,400,65],[555,445,330,110],[660,495,995,165]],
  9: [[95,80,50,40],[125,70,85,40],[235,220,200,70],[155,95,50,50],[385,295,290,85],[475,535,515,100]]
};
// Te paard; verkenners vechten niet mee en staan er daarom niet bij.
const MOUNTED = { 1: [4,5], 2: [4,5], 3: [3,4,5], 6: [4,5], 7: [3,4,5], 8: [4,5], 9: [4,5] };
const MAX_UNITS = 5000;

const whole = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
const sum = list => list.reduce((a, b) => a + b, 0);
export const costOf = (tribe, i) => sum(UNIT_COST[tribe]?.[i] || []);
export const isMounted = (tribe, i) => (MOUNTED[tribe] || []).includes(i);
export const fighters = tribe => UNIT_COST[tribe] ? [0,1,2,3,4,5].filter(i => unitKind(tribe, i) !== 'scout') : [];

// Aanvalskracht na de smidse. Klopt op een tiende met de officiële tabel voor niveau 20.
export function smithy(base, upkeep, level) {
  const l = Math.min(20, whole(level, 20));
  return base + (base + 300 * (upkeep / 1.007) / 7) * (1.007 ** l - 1);
}

// Eén gevecht. units: aantallen van de eerste zes eenheden; animals: aantallen van de tien dieren.
const powerOf = many => Math.min(1.5, Math.max(1.2578, 3.7184 - 2 * many ** 0.015));
export function fight({ tribe, units = [], level = 0, hero = 0, mounted = false, animals = [], move = 'raid' }) {
  let foot = 0, horse = 0, count = 0;
  for (const i of fighters(tribe)) {
    const n = whole(units[i], 1e6);
    if (!n) continue;
    const [off, , , upkeep] = UNIT_COMBAT[tribe][i], points = n * smithy(off, upkeep, level);
    if (isMounted(tribe, i)) horse += points; else foot += points;
    count += n;
  }
  const heroPoints = whole(hero, 1e6);
  if (heroPoints) { if (mounted) horse += heroPoints; else foot += heroPoints; }
  const attack = foot + horse;
  if (!attack) return null;
  const beasts = ANIMALS.map((_, i) => whole(animals[i], 1e5)), many = count + (heroPoints ? 1 : 0) + sum(beasts);
  let defence = BASE;
  beasts.forEach((n, i) => { defence += n * (ANIMALS[i][0] * foot + ANIMALS[i][1] * horse) / attack; });
  // Grote legers winnen minder ruim: de macht zakt vanaf ongeveer duizend eenheden.
  const power = powerOf(many);
  const x = (defence / attack) ** power;
  let lost = move === 'raid' ? x / (1 + x) : Math.min(1, x);
  const slain = move === 'raid' ? 1 / (1 + x) : Math.min(1, 1 / x);
  if (count + (heroPoints ? 1 : 0) === 1 && attack < 83) lost = 1;
  const dead = [0,1,2,3,4,5].map(i => { const n = whole(units[i], 1e6); return n - Math.round(n * (1 - lost)); });
  const killed = beasts.map(n => n - Math.round(n * (1 - slain)));
  const cost = sum(dead.map((n, i) => n * costOf(tribe, i)));
  const bounty = sum(killed.map((n, i) => n * ANIMALS[i][2])) * BOUNTY;
  return { move, units: [0,1,2,3,4,5].map(i => whole(units[i], 1e6)), count, lost, dead, deadCount: sum(dead), killed, cost, bounty, net: bounty - cost, attack, defence };
}

// Vuistregel van Travian zelf: goed is als de verloren troepen hooguit de helft kosten van wat je krijgt.
export const verdict = f => !f || f.net <= 0 ? 'bad' : f.cost * 2 <= f.bounty ? 'good' : 'thin';
const better = (a, b) => !b ? a : !a ? b : a.net >= b.net ? a : b;
const bothMoves = o => better(fight({ ...o, move: 'raid' }), fight({ ...o, move: 'attack' }));
export const fullBounty = animals => sum(ANIMALS.map((a, i) => whole(animals[i], 1e5) * a[2])) * BOUNTY;

// ---------- rainbow: van elke soort één ----------
// Het spel rondt verliezen per soort af. Van één stuk per soort sterft daarom niemand zolang het
// verlies onder de helft blijft, en dat is zolang de aanval hoger is dan de verdediging.
// Paren uit het officiële advies (artikel 185); bij de Vikingen de twee ruiters die daarbij passen.
export const RAINBOW = { 1: [4,5], 2: [4,5], 3: [3,5], 6: [4,5], 7: [3,4,5], 8: [4,5], 9: [4,5] };
export const rainbowUnits = tribe => [0,1,2,3,4,5].map(i => (RAINBOW[tribe] || []).includes(i) ? 1 : 0);
// Dieren die er meestal zitten (artikel 190). Elk ander dier kan er door toeval ook zijn.
export const SPAWNS = { iron: [0,1,3], clay: [0,1,4], wood: [4,5,6], crop: [0,2,6,8], crop50: [0,2,7,8] };
const BASE = 10;
const strength = (tribe, i, level) => smithy(UNIT_COMBAT[tribe][i][0], UNIT_COMBAT[tribe][i][3], level);

// Tot hoeveel verdediging een groep bij een overval niemand verliest, en hoeveel dieren van elke soort dat zijn.
export function safe({ tribe, units = [], level = 0 }) {
  let foot = 0, horse = 0, most = 0, count = 0;
  for (const i of fighters(tribe)) {
    const n = whole(units[i], 1e6);
    if (isMounted(tribe, i)) horse += n * strength(tribe, i, level); else foot += n * strength(tribe, i, level);
    most = Math.max(most, n); count += n;
  }
  const attack = foot + horse;
  if (!attack) return null;
  const share = 0.5 / most, limit = count === 1 && attack < 83 ? 0 : attack * (share / (1 - share)) ** (1 / powerOf(count + attack / 20));
  const each = ANIMALS.map(([vsFoot, vsHorse]) => Math.max(0, Math.ceil((limit - BASE) / ((vsFoot * foot + vsHorse * horse) / attack) - 1e-9) - 1));
  return { attack, limit: Math.max(0, limit - BASE), each };
}

// Kleinste gemengde groep die tegen deze dieren niemand verliest. Zonder own mag elke soort van het volk mee.
// Klein betekent: zo min mogelijk troepen, zo kort mogelijk onderweg. Eén trage eenheid houdt de hele groep op.
const SIZES = [0,1,2,3,4,5,6,8,10,13,16,20,25,30];
export function cleanGroup(o, own = true) {
  const list = fighters(o.tribe).map(i => ({ i, top: own ? whole(o.units?.[i], 1e6) : 30, off: strength(o.tribe, i, o.level), horse: isMounted(o.tribe, i), crop: UNIT_COMBAT[o.tribe][i][3], speed: unitsOf(o.tribe)[i][1] })).filter(u => u.top > 0);
  let onFoot = 0, onHorse = 0;
  ANIMALS.forEach(([a, b], i) => { const n = whole(o.animals?.[i], 1e5); onFoot += n * a; onHorse += n * b; });
  if (!onFoot || !list.length) return null;
  const pick = Array(6).fill(0);
  let best = null;
  const visit = (k, foot, horse, most, count, crop, speed) => {
    const size = crop / speed;
    if (best && size > best.size) return;
    if (count) {
      const attack = foot + horse, x = ((BASE + (onFoot * foot + onHorse * horse) / attack) / attack) ** 1.5, risk = most * x / (1 + x);
      // Bij een gelijke grootte wint de groep met de meeste ruimte.
      if (risk < 0.4999 && (count > 1 || attack >= 83)) { if (!best || size < best.size || risk < best.risk) best = { size, risk, units: [...pick] }; return; }
    }
    if (k === list.length) return;
    const u = list[k];
    for (const n of SIZES) {
      if (n > u.top) break;
      pick[u.i] = n;
      visit(k + 1, foot + (u.horse ? 0 : n * u.off), horse + (u.horse ? n * u.off : 0), Math.max(most, n), count + n, crop + n * u.crop, n ? Math.min(speed, u.speed) : speed);
    }
    pick[u.i] = 0;
  };
  visit(0, 0, 0, 0, 0, 0, 99);
  if (!best) return null;
  const f = bothMoves({ ...o, hero: 0, units: best.units });
  return f.deadCount ? null : f;
}

// Hoe vaak langskomen: de verdediging die er na zoveel minuten bij kwam, met een marge omdat
// dieren sneller terugkomen als er weinig zitten.
export function visitEvery(o, minutes, animals) {
  const s = safe(o), m = whole(minutes, 10080);
  const grown = animals.reduce((n, k, i) => n + (s?.each ? whole(k, 1e5) * defenceOf(o, i) : 0), 0);
  if (!s || !m || !grown) return null;
  if (grown <= s.limit) return { grown, every: m, enough: true };
  const every = m * s.limit / grown * 0.7;
  return { grown, every: Math.max(1, every > 10 ? Math.floor(every / 5) * 5 : Math.floor(every)), enough: false };
}
// Verdediging van één dier tegen deze verhouding van voetvolk en ruiterij.
export function defenceOf({ tribe, units = [], level = 0 }, animal) {
  let foot = 0, horse = 0;
  for (const i of fighters(tribe)) { const p = whole(units[i], 1e6) * strength(tribe, i, level); if (isMounted(tribe, i)) horse += p; else foot += p; }
  return foot + horse ? (ANIMALS[animal][0] * foot + ANIMALS[animal][1] * horse) / (foot + horse) : 0;
}
export const slowest = (tribe, units) => Math.min(...[0,1,2,3,4,5].filter(i => units[i] > 0).map(i => unitsOf(tribe)[i][1]));
// Aantal groepen om alle oases in dit ritme te raken; een groep is pas weer vrij als ze thuis is.
export function rhythm({ tribe, units, oases, distance, every, worldSpeed = 1 }) {
  const trip = 2 * travelSec(distance, slowest(tribe, units), 0, worldSpeed);
  if (!Number.isFinite(trip) || !(every > 0) || !(oases > 0)) return null;
  return { trip, groups: oases * Math.max(1, Math.ceil(trip / (every * 60))) };
}

// Elk aantal tot 60, daarna in stappen van ongeveer 4%.
function steps(max) {
  const out = [];
  for (let n = 1; n < max; n = n < 60 ? n + 1 : Math.ceil(n * 1.04)) out.push(n);
  if (max > 0) out.push(max);
  return out;
}

// Beste groep uit de eigen troepen. Een kleine gemengde groep zonder verlies gaat voor. Anders: van de groepen die aan de vuistregel voldoen de kleinste die
// bijna evenveel overhoudt als de beste. Zo blijven er troepen vrij voor de volgende oase.
// Voldoet er geen, dan de groep die het meest overhoudt. Een tweede soort telt pas mee vanaf een
// tiende van de groep, zodat er geen advies komt met één losse eenheid erbij.
export function bestGroup(o) {
  const own = fighters(o.tribe).filter(i => whole(o.units?.[i], MAX_UNITS * 20) > 0), have = [0,1,2,3,4,5].map(i => whole(o.units?.[i], MAX_UNITS * 20));
  const total = fullBounty(o.animals);
  if (!total || !own.length) return null;
  const clean = whole(o.hero, 1e6) ? null : cleanGroup(o);
  if (clean) return clean;
  const single = i => { const u = Array(6).fill(0); u[i] = have[i]; return bothMoves({ ...o, units: u }).net; };
  const ranked = own.map(i => [i, single(i)]).sort((a, b) => b[1] - a[1]).map(([i]) => i);
  const options = [], crop = u => sum(u.map((n, i) => n * (UNIT_COMBAT[o.tribe][i]?.[3] || 0)));
  for (const first of ranked) {
    const base = Array(6).fill(0);
    for (const i of [first, ...ranked.filter(k => k !== first)]) {
      const least = crop(base) / 10 / UNIT_COMBAT[o.tribe][i][3];
      if (have[i] < least) continue;
      for (const n of steps(have[i]).filter(n => n >= least)) { const u = [...base]; u[i] = n; options.push(bothMoves({ ...o, units: u })); }
      base[i] = have[i];
    }
  }
  const good = options.filter(f => verdict(f) === 'good');
  if (!good.length) return options.reduce(better);
  const top = good.reduce(better);
  return good.filter(f => f.net >= top.net * 0.75).sort((a, b) => crop(a.units) - crop(b.units) || b.net - a.net)[0];
}

// Per eenheid: vanaf hoeveel stuks je iets overhoudt, en vanaf hoeveel de vuistregel klopt.
export function needed(o) {
  const total = fullBounty(o.animals);
  if (!total) return [];
  return fighters(o.tribe).map(i => {
    const row = { i, profit: null, good: null };
    for (const n of steps(MAX_UNITS)) {
      const u = Array(6).fill(0); u[i] = n;
      const f = bothMoves({ ...o, units: u });
      if (f.bounty < total * 0.8) continue;
      if (!row.profit && f.net > 0) row.profit = { n, ...f };
      if (verdict(f) === 'good') { row.good = { n, ...f }; break; }
    }
    return row;
  });
}

// Voor een vaste groep in een farmlijst: tot hoeveel dieren van één soort het goed gaat.
// Eén dode kan bij weinig dieren net te duur zijn; pas bij echt verlies houdt het op.
export function limits(o, max = 200) {
  return ANIMALS.map((_, a) => {
    let best = 0;
    for (let n = 1; n <= max; n++) {
      const animals = Array(10).fill(0); animals[a] = n;
      const v = verdict(bothMoves({ ...o, animals }));
      if (v === 'bad') break;
      if (v === 'good') best = n;
    }
    return best;
  });
}

// ---------- plakken ----------
// Namen zoals het spel ze toont, enkelvoud en meervoud: nl, en, de, it, es, fr, tr.
const NAMES = [
  'rat|ratten|rats|ratte|ratti|ratto|topo|topi|rata|ratas|sican|sicanlar',
  'spin|spinnen|spider|spiders|spinne|ragno|ragni|arana|aranas|araignee|araignees|orumcek|orumcekler',
  'slang|slangen|snake|snakes|serpent|serpents|schlange|schlangen|serpente|serpenti|serpiente|serpientes|yilan|yilanlar',
  'vleermuis|vleermuizen|bat|bats|fledermaus|fledermause|pipistrello|pipistrelli|murcielago|murcielagos|chauve-souris|yarasa|yarasalar',
  'wild zwijn|wilde zwijnen|everzwijn|everzwijnen|wild boar|wild boars|wildschwein|wildschweine|cinghiale|cinghiali|jabali|jabalies|sanglier|sangliers|yaban domuzu',
  'wolf|wolven|wolves|wolfe|lupo|lupi|lobo|lobos|loup|loups|kurt|kurtlar',
  'beer|beren|bear|bears|bar|baren|orso|orsi|oso|osos|ours|ayi|ayilar',
  'krokodil|krokodillen|crocodile|crocodiles|krokodile|coccodrillo|coccodrilli|cocodrilo|cocodrilos|timsah|timsahlar',
  'tijger|tijgers|tiger|tigers|tigre|tigri|tigres|kaplan|kaplanlar',
  'olifant|olifanten|elephant|elephants|elefant|elefanten|elefante|elefanti|elefantes|fil|filler'
].map(s => s.split('|'));
const INDEX = new Map(NAMES.flatMap((names, i) => names.map(n => [n, i])));
const NAME_RE = [...INDEX.keys()].sort((a, b) => b.length - a.length).join('|');
const plain = s => pasteText(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').toLowerCase();

// Leest een gekopieerde oase. Geeft tien aantallen, of null als er geen dieren in staan.
// Het aantal mag voor de naam staan (zoals in het spel) of erachter.
const BEFORE = new RegExp('(?<![\\p{L}\\d|.,-])(\\d{1,5})\\s*[x×]?\\s*(' + NAME_RE + ')(?![\\p{L}\\d])', 'gu');
const AFTER = new RegExp('(?<!\\p{L})(' + NAME_RE + ')\\s*[:=x×]?\\s*(\\d{1,5})(?![\\d|])', 'gu');
export function parseAnimals(text) {
  return parseOasis(text)?.animals || null;
}
// Een rapport heeft bij de dieren twee regels met tien getallen: wat er zat en wat er sneuvelde. De regels van
// de aanvaller hebben er elf, door de held. Eén los paar coördinaten is de plek van de oase.
export function parseOasis(text) {
  const rows = pasteText(text).split('\n').map(l => l.trim().split(/[\s,;|]+/)).filter(c => c.length === 10 && c.every(v => /^\d{1,5}$/.test(v))).map(c => c.map(Number));
  const at = rows.length >= 4 ? 2 : 0, spots = [...new Set((pasteText(text).match(/\(\s*-?\d{1,3}\s*\|\s*-?\d{1,3}\s*\)/g) || []))];
  const animals = rows.length ? rows[at] : namedAnimals(text);
  if (!animals) return null;
  const killed = rows[at + 1]?.every((n, i) => n <= animals[i]) ? rows[at + 1] : null;
  return { animals, killed, xy: spots.length === 1 ? parseXY(spots[0]) : null };
}
function namedAnimals(text) {
  const s = plain(text);
  const before = [...s.matchAll(BEFORE)].map(m => [INDEX.get(m[2]), Number(m[1])]);
  const after = [...s.matchAll(AFTER)].map(m => [INDEX.get(m[1]), Number(m[2])]);
  const hits = after.length > before.length ? after : before;
  if (!hits.length) return null;
  const out = Array(10).fill(0);
  for (const [i, n] of hits) out[i] = Math.max(out[i], n);
  return out;
}
