// Eén document per lijst. Alleen [x,y] of [x,y,buit,capaciteit,verlieskosten,UTC-ms,resultaat].
// Een doel zonder rapport telt nooit als een lege buit. Geen geplakte brontekst in de opslag.
import { serverNow } from './clock.js';
export const FARM_LIMITS = { lists: 12, rows: 240, profile: 960, text: 64000, amount: 1e9 };
export const farmKey = ([x, y]) => x + '|' + y;
export const farmCoords = lists => new Set(lists.flatMap(l => l.rows.map(farmKey)));
export const validFarmName = name => typeof name === 'string' && name.length <= 40 &&
  name === name.trim() && /[\p{L}\p{N}]/u.test(name) && /^[\p{L}\p{M}\p{N} ._+()|#'’–-]+$/u.test(name);

const outcomes = {
  win: ['win', 'won', 'winst', 'gewonnen', 'sieg', 'vittoria', 'victoria'],
  loss: ['loss', 'lost', 'verlies', 'verloren', 'niederlage', 'sconfitta', 'derrota'],
  draw: ['draw', 'gelijk', 'gelijkspel', 'unentschieden', 'pareggio', 'empate']
};
const amount = n => Number.isInteger(n) && n >= 0 && n <= FARM_LIMITS.amount;
function rowIssue(row, now) {
  if (!Array.isArray(row) || (row.length !== 2 && row.length !== 7)) return 'shape';
  const [x, y, loot, capacity, cost, at, result] = row;
  if (![x, y].every(n => Number.isInteger(n) && Math.abs(n) <= 200)) return 'coords';
  if (row.length === 2) return '';
  if (![loot, capacity, cost].every(amount)) return 'numbers';
  if (capacity === 0 || loot > capacity) return 'capacity';
  if (!Number.isSafeInteger(at) || at < Date.UTC(2004, 0) || at > now + 300000) return 'time';
  if (typeof result !== 'string' || !Object.hasOwn(outcomes, result)) return 'result';
  return '';
}

// Gedeelde grenscontrole voor de server en het invoerformulier. Een losse coördinaat
// naast een rapport op die plek zou dezelfde bestemming dubbel opslaan.
export function validFarmRows(rows, now = serverNow()) {
  if (!Array.isArray(rows) || rows.length > FARM_LIMITS.rows) return false;
  const seen = new Set(), targets = new Set(), bare = new Set();
  for (const row of rows) {
    if (rowIssue(row, now)) return false;
    const key = farmKey(row), id = row.join();
    if (seen.has(id) || bare.has(key) || (row.length === 2 && targets.has(key))) return false;
    seen.add(id);
    targets.add(key);
    if (row.length === 2) bare.add(key);
  }
  return true;
}

// Geen lokale browserdatum of doorschuiven van 31 februari naar maart.
function timestamp(s, offset) {
  const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(:\d\d)?(Z)?$/.exec(s);
  if (!m) return NaN;
  const iso = m[1] + 'T' + m[2] + (m[3] || ':00') + '.000Z';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms) || new Date(ms).toISOString() !== iso) return NaN;
  return ms - (m[4] ? 0 : offset * 60000);
}

const headers = [
  'buit capaciteit verliezen tijd resultaat', 'loot capacity losses time result',
  'beute kapazität verluste zeit ergebnis', 'bottino capacità perdite ora esito',
  'botín capacidad pérdidas hora resultado'
];
function parseLine(line, offset, first) {
  // Behoud lege tabelcellen, anders kan een ontbrekende waarde alle kolommen verschuiven.
  const s = line.replace(/^ +| +$/g, '').replace(/^\( *([+-]?\d+) *\| *([+-]?\d+) *\)(?=$|[ \t;,])/, '$1|$2')
    .replace(/ *\| */g, '|').replace(/(\d{4}-\d\d-\d\d) +(?=\d\d:)/g, '$1T');
  const sep = ['\t', ';', ','].find(c => s.includes(c));
  const cells = s.split(sep || / +/).map(c => c.trim());
  if (cells[0]?.toLowerCase() === 'x' && cells[1]?.toLowerCase() === 'y' ||
      /^[+-]?\d+$/.test(cells[0]) && /^[+-]?\d+$/.test(cells[1])) {
    cells.splice(0, 2, cells[0] + '|' + cells[1]);
  }
  if (first && cells[0].toLowerCase() === 'x|y' &&
      (cells.length === 1 || headers.includes(cells.slice(1).join(' ').toLowerCase()))) return null;
  const m = /^([+-]?\d{1,3})\|([+-]?\d{1,3})$/.exec(cells[0]);
  if (!m) return { issue: 'coords' };
  const row = [Number(m[1]) || 0, Number(m[2]) || 0];
  if (cells.length === 1 || cells.length === 6 && cells.slice(1).every(c => c === '')) return { row };
  if (cells.length !== 6) return { issue: 'shape' };
  const result = Object.keys(outcomes).find(k => outcomes[k].includes(cells[5].toLowerCase()));
  const values = cells.slice(1, 4).map(n => /^\d{1,10}$/.test(n) ? Number(n) : NaN);
  return { row: [...row, ...values, timestamp(cells[4], offset), result] };
}

// Voorbeeld en opslaan gebruiken hetzelfde plan. Bij fouten wordt niets gedeeltelijk opgeslagen.
export function parseFarmText(text, { rows = [], offset = 0, now = serverNow() } = {}) {
  const errors = [], added = [], targets = new Set(rows.map(farmKey)), seen = new Set(rows.map(r => r.join()));
  const reported = new Set(rows.filter(r => r.length === 7).map(farmKey));
  const before = targets.size;
  let duplicates = 0, reports = 0, first = true;
  if (typeof text !== 'string' || text.length > FARM_LIMITS.text) errors.push({ line: 0, issue: 'long' });
  else for (const [i, raw] of text.split(/\r\n?|\n/).entries()) {
    if (!raw.trim()) continue;
    const line = raw.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\u00a0/g, ' ').replace(/[−–]/g, '-');
    const parsed = line.length > 256 ? { issue: 'shape' } : parseLine(line, offset, first);
    first = false;
    if (!parsed) continue;
    const { row } = parsed, issue = parsed.issue || rowIssue(row, now);
    if (issue) { errors.push({ line: i + 1, issue }); continue; }
    const key = farmKey(row), id = row.join();
    if (seen.has(id) || (row.length === 2 && targets.has(key))) { duplicates++; continue; }
    if (row.length === 7) { reported.add(key); reports++; }
    targets.add(key);
    seen.add(id);
    added.push(row);
  }
  const keep = r => r.length === 7 || !reported.has(farmKey(r));
  const next = [...rows, ...added].filter(keep);
  if (next.length > FARM_LIMITS.rows) errors.push({ line: 0, issue: 'limit' });
  return { rows: next, added: added.filter(keep), targets: targets.size - before, reports, errors, duplicates };
}

function counter(extra = {}) {
  return { ...extra, count: 0, loot: 0, capacity: 0, cost: 0, net: 0, win: 0, loss: 0, draw: 0, last: 0, fill: null, average: null };
}
function tally(c, [, , loot, capacity, cost, at, result]) {
  c.count++;
  c.loot += loot;
  c.capacity += capacity;
  c.cost += cost;
  c.net = c.loot - c.cost;
  c[result]++;
  c.last = Math.max(c.last, at);
  c.fill = c.loot / c.capacity;
  c.average = c.net / c.count;
}
function bucket(map, key, extra) {
  if (!map.has(key)) map.set(key, counter(extra));
  return map.get(key);
}

// Kalenderdagen en uurvakken volgen de vaste wereldtijd. Bij overlappende lijsten telt
// hetzelfde rapport wel in elke eigen lijst, maar één keer in de gezamenlijke analyse.
export function farmStats(lists, { offset = 0, days = 0, target = '', now = serverNow(), minFill = 25 } = {}) {
  const total = counter(), byList = [], targets = new Map(), dates = new Map(), hours = new Map(), seen = new Set();
  const distribution = [0,0,0,0,0];
  const shift = offset * 60000, day = 86400000;
  const from = days ? (Math.floor((now + shift) / day) - days + 1) * day - shift : 0;
  for (const l of lists) {
    const own = counter({ id: l.id, name: l.name }), places = new Set();
    for (const row of l.rows) {
      const key = farmKey(row);
      if (target && target !== key) continue;
      places.add(key);
      const place = bucket(targets, key, { key, x: row[0], y: row[1] });
      if (row.length === 2 || row[5] < from) continue;
      tally(own, row);
      const id = row.join();
      if (seen.has(id)) continue;
      seen.add(id);
      distribution[Math.min(4,Math.floor(row[2]*5/row[3]))]++;
      const iso = new Date(row[5] + shift).toISOString(), date = iso.slice(0, 10), hour = iso.slice(11, 13);
      tally(total, row);
      tally(place, row);
      tally(bucket(dates, date, { date }), row);
      tally(bucket(hours, hour, { hour }), row);
    }
    byList.push({ ...own, targets: places.size });
  }
  const places = [...targets.values()].sort((a, b) => b.net - a.net || b.count - a.count || a.key.localeCompare(b.key));
  const weak = places.filter(p => p.count && (p.net < 0 || p.fill < minFill/100 || p.loss * 2 >= p.count))
    .sort((a, b) => a.net - b.net || a.fill - b.fill || b.loss - a.loss);
  return {
    total, byList, targets: places, weak, from, distribution,
    dates: [...dates.values()].sort((a, b) => b.date.localeCompare(a.date)),
    hours: [...hours.values()].sort((a, b) => b.average - a.average || b.count - a.count || a.hour.localeCompare(b.hour))
  };
}
