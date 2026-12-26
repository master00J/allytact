// Rekenwerk voor het eindspel: hoe lang het graan van een wereldwonder- of artefactdorp toereikt, waar het rooster
// van leveringen gaten heeft en wie die kan vullen. Rekent alleen. Leveringen en troepen stuurt iedereen zelf in Travian.
import { serverNow } from './clock.js';
import { dist, merchants, travelSec } from './calc.js';
import { ROUTE_EVERY } from './policy.js';
import { forecast } from './provision.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const SPANS = [24, 48, 72];
export const MISSES = [0, 10, 4, 2];          // geen, of één op de zoveel leveringen komt niet aan
export const ROUND = 500;                     // een voorstel rondt per levering af op vijfhonderd graan

// Hoe lang handelaren onderweg zijn. Zonder volk of plaats is dat niet te schatten.
export const tripMs = (r, to, tribe, worldSpeed = 1) => {
  const speed = merchants(Number(tribe) || 0, 1)?.speed;
  return speed && [r.fx, r.fy, to.x, to.y].every(Number.isInteger) ? travelSec(dist({ x: r.fx, y: r.fy }, to), speed, 0, worldSpeed) * 1000 : null;
};
// Alle leveringen van één route in een periode. Een route met twee of drie ritten rijdt terug en opnieuw: die tijden zijn geschat.
export function routeLoads(r, { to, tribe, worldSpeed = 1, from, end, offset = 0 }) {
  if (!(r.crop > 0) || !ROUTE_EVERY.includes(r.every)) return [];
  const trip = tripMs(r, to, tribe, worldSpeed), send = r.mode === 'send';
  if (send && trip == null) return null;
  const step = r.every * HOUR, anchor = (r.hour * 60 + r.minute - offset) * MIN + (send ? trip : 0), out = [];
  for (let n = 0; n < (trip == null ? 1 : r.times || 1); n++) {
    const base = anchor + n * 2 * (trip || 0);
    for (let at = base + Math.floor((from - base) / step + 1) * step; at <= end; at += step) out.push({ at: Math.round(at), crop: r.crop, who: r.memberId, route: r.id, planned: !r.active, guess: send || n > 0 });
  }
  return out.sort((a, b) => a.at - b.at);
}

// Het graan van uur tot uur. Vertrekpunt is de laatste meting; daarin zit het verbruik van wie er toen al stond.
export function simulate({ p, routes = [], garrison = [], to, tribeOf = () => 0, nameOf = () => '', worldSpeed = 1, offset = 0, now = serverNow(), hours = 48, planned = true, miss = 0, skip = '', extra = 0 }) {
  const end = now + hours * HOUR, start = forecast(p, now, end).present, unknown = [], loads = [];
  for (const r of routes) {
    if (!planned && !r.active) continue;
    const list = routeLoads(r, { to, tribe: tribeOf(r.memberId), worldSpeed, from: now, end, offset });
    if (list) loads.push(...list); else unknown.push(r);
  }
  // Een vracht uit de meting die bij een route hoort, telt niet twee keer.
  const plain = s => String(s || '').trim().toLowerCase(), used = new Set();
  for (const row of p.incoming) if (row.arrival > now && row.arrival <= end && row.crop > 0) {
    const twin = loads.find(l => !used.has(l) && l.route && Math.abs(l.at - row.arrival) <= 20 * MIN && l.crop === row.crop && (!row.player || plain(nameOf(l.who)) === plain(row.player)));
    if (twin) { used.add(twin); twin.at = row.arrival; twin.guess = twin.planned = false; } else loads.push({ at: row.arrival, crop: row.crop, who: null, player: row.player, planned: false, guess: false });
  }
  loads.sort((a, b) => a.at - b.at);
  let k = 0;
  for (const l of loads) l.missed = !!skip && l.who === skip || miss > 0 && k++ % miss === 0;
  // Troepen die nog komen, eten vanaf hun aankomst. Zonder tijdstip rekenen we ze meteen mee.
  const shifts = [];
  if (extra) shifts.push({ at: now, net: -extra });
  for (const g of garrison) {
    if (!(g.crop > 0)) continue;
    const here = g.status === 'aanwezig', counted = here && !(g.arrivedAt > p.at), at = here ? now : Math.max(now, g.from || 0);
    // Vertrokken na de meting: het verbruik daarin is te hoog.
    if (g.status === 'weg') { if (g.arrivedAt <= p.at && g.leftAt > p.at) shifts.push({ at: now, net: g.crop, who: g.memberId }); continue; }
    if (at > end || g.until && g.until <= at) continue;
    if (!counted) shifts.push({ at, net: -g.crop, who: g.memberId });
    if (g.until && g.until <= end) shifts.push({ at: g.until, net: g.crop, who: g.memberId });
  }
  const events = [...loads.filter(l => !l.missed).map(l => ({ at: l.at, crop: l.crop })), ...shifts, { at: end }].sort((a, b) => a.at - b.at || (b.crop || 0) - (a.crop || 0));
  let stock = start, net = p.net, at = now, short = 0, over = 0, emptyAt = null, bufferAt = start < p.buffer ? now : null;
  const points = [{ at, stock }], add = (t, n) => { if (points.at(-1).at !== t || points.at(-1).stock !== n) points.push({ at: t, stock: n }); };
  const cross = level => at + Math.ceil((stock - level) / -net * HOUR);
  for (const e of events) {
    const want = stock + net * (e.at - at) / HOUR;
    if (want < p.buffer && stock >= p.buffer && net < 0) bufferAt ??= cross(p.buffer);
    if (want < 0) { const dry = cross(0); emptyAt ??= dry; if (dry < e.at) add(dry, 0); short -= want; }
    if (want > p.max && net > 0) { add(Math.min(e.at, at + Math.ceil((p.max - stock) / net * HOUR)), p.max); over += want - p.max; }
    stock = Math.min(p.max, Math.max(0, want)); at = e.at;
    add(at, stock);
    if (e.crop) { over += Math.max(0, stock + e.crop - p.max); stock = Math.min(p.max, stock + e.crop); add(at, stock); }
    if (e.net) net += e.net;
  }
  const low = points.reduce((a, b) => b.stock < a.stock ? b : a);
  return { start, end, net: p.net, netEnd: net, points, loads, unknown, emptyAt, bufferAt, short, over, stock, low, missed: loads.filter(l => l.missed).length, arrived: loads.filter(l => !l.missed).reduce((n, l) => n + l.crop, 0),
    // Zoveel graan per dag moet er gemiddeld bij om het hele tijdvak boven nul te blijven.
    perDay: short ? Math.ceil(short / hours * 24) : 0 };
}

// Eén gewone dag: hoeveel graan er per uur aankomt, en het langste stuk zonder levering. Een route rijdt elke dag hetzelfde.
export function dayGrid(routes, { to, tribeOf = () => 0, worldSpeed = 1, offset = 0, planned = true }) {
  const hours = Array.from({ length: 24 }, () => ({ active: 0, planned: 0 })), times = [], day = -offset * MIN;
  for (const r of routes) {
    if (!r.active && !planned) continue;
    for (const l of routeLoads(r, { to, tribe: tribeOf(r.memberId), worldSpeed, from: day + DAY - 1, end: day + 2 * DAY - 1, offset }) || []) {
      const at = l.at - day - DAY;
      hours[Math.floor(at / HOUR)][r.active ? 'active' : 'planned'] += l.crop;
      times.push(at);
    }
  }
  times.sort((a, b) => a - b);
  return { hours, times, total: hours.reduce((n, h) => n + h.active + h.planned, 0), gap: gapsOf(times)[0] || null };
}
// De tussenpozen op een rond etmaal, de langste eerst.
export function gapsOf(times) {
  const t = [...new Set(times)].sort((a, b) => a - b);
  return t.map((from, i) => ({ from, to: t[(i + 1) % t.length], len: (t.length === 1 ? DAY : ((t[(i + 1) % t.length] - from + DAY) % DAY)) })).sort((a, b) => b.len - a.len);
}
// Een voorstel voor nieuwe leveringen. people: [{ id, tribe, village }]. Ieder brengt eenmaal per dag evenveel. De
// tijden komen telkens in de langste tussenpoos, zodat er geen lang stuk zonder graan overblijft.
export function rotation({ need, people, times = [], to, worldSpeed = 1, start = 0 }) {
  if (!(need > 0) || !people.length) return [];
  const crop = Math.ceil(need / people.length / ROUND) * ROUND, n = people.length, slots = [];
  if (!times.length) for (let i = 0; i < n; i++) slots.push((start * HOUR + i * DAY / n) % DAY);
  else {
    const gaps = gapsOf(times).map(g => ({ ...g, k: 0 }));
    for (let i = 0; i < n; i++) gaps.reduce((a, b) => b.len / (b.k + 1) > a.len / (a.k + 1) ? b : a).k++;
    for (const g of gaps) for (let i = 1; i <= g.k; i++) slots.push((g.from + g.len * i / (g.k + 1)) % DAY);
  }
  slots.sort((a, b) => a - b);
  // Op hele vijf minuten, zoals je een route in Travian instelt.
  return people.map((m, i) => {
    const at = Math.round(slots[i] / (5 * MIN)) * 5 * MIN % DAY, trip = tripMs({ fx: m.village.x, fy: m.village.y }, to, m.tribe, worldSpeed);
    return { ...m, crop, at, hour: Math.floor(at / HOUR), minute: at / MIN % 60, trip, merchants: merchants(Number(m.tribe) || 0, crop)?.count || null };
  });
}
// De vaste verdediging van een dorp: wat er staat en wat er is toegezegd.
export function standing(rows) {
  const sum = list => list.reduce((o, g) => { for (const k of ['units', 'crop', 'defInf', 'defCav']) o[k] += Number(g[k]) || 0; return o; }, { units: 0, crop: 0, defInf: 0, defCav: 0, n: list.length });
  return { here: sum(rows.filter(g => g.status === 'aanwezig')), coming: sum(rows.filter(g => g.status === 'gepland')) };
}
