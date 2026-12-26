// Rekenwerk voor het oorlogsscherm en de verdedigingsverdeler: doelen per dorp, vrije verdediging, wat onderweg is
// en een voorstel voor wie wat stuurt. Rekent alleen; de weergave staat in warview.js. Niets hier verstuurt iets.
import { serverNow } from './clock.js';
import { dist, travelSec, units, unitSpec, plannedUnits, troopUnits, hasTroopDetail, reportBuckets, reportSpeed, defensePoints, defenseValue, estimateTrip } from './calc.js';
import { availableAt } from './coordination.js';
import { missedDeparture } from './threats.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const STALE = 48 * HOUR;   // oudere troepenopgaven tellen nergens mee
export const SAFETY = MIN;        // hulp komt minstens een minuut voor de eerste klap aan
export const KEEP_HOME = [0, 25, 50, 75];
export const REACTION = [5, 15, 30, 60];
const spot = p => p.x + '|' + p.y;
const LEVELS = ['urgent', 'high', 'normal', 'check', 'covered'];

// Gelijktijdige aanvallen per aangevallen dorp. rows komt uit analyzeIncoming, dus met dekking en prioriteit.
export function warTargets(rows, crops = new Map()) {
  const targets = new Map();
  for (const row of rows) {
    if (row.priority === 'past') continue;
    const { d, help } = row, key = spot(d);
    if (!targets.has(key)) targets.set(key, { key, x: d.x, y: d.y, name: d.vName || '', owner: d.memberId, rows: [], first: Infinity, last: 0, waves: 0, missed: 0, late: 0, gaps: {}, priority: 'covered', crop: crops.get(key) || null });
    const g = targets.get(key);
    g.name ||= d.vName || '';
    g.rows.push(row);
    g.first = Math.min(g.first, d.arrival); g.last = Math.max(g.last, d.arrival);
    g.waves += d.waves || 1; g.missed += help.missed; g.late += help.late;
    if (LEVELS.indexOf(row.priority) < LEVELS.indexOf(g.priority)) g.priority = row.priority;
    for (const { key: kind, target, total, missing } of help.targets) {
      const name = kind === 'points' ? d.vs || 'mix' : kind, sum = g.gaps[name] ||= { target: 0, total: 0, missing: 0 };
      sum.target += target; sum.total += Math.min(total, target); sum.missing += missing;
    }
  }
  for (const g of targets.values()) g.rows.sort((a, b) => a.d.arrival - b.d.arrival);
  return [...targets.values()].sort((a, b) => LEVELS.indexOf(a.priority) - LEVELS.indexOf(b.priority) || a.first - b.first);
}

// Wie al iets beloofde of meedoet aan een aanval, heeft die troepen niet nog eens. Alleen wat na de opgave kwam:
// een nieuwere opgave laat al zien wat er weg is.
function takenFrom(r, bookings) {
  const at = r.upd || r.at, counts = Array(10).fill(0);
  let units = 0;
  for (const p of bookings) {
    if ((p.memberId || p.by) !== r.memberId || p.fx !== r.x || p.fy !== r.y || (p.upd || p.at) < at) continue;
    const u = plannedUnits(p);
    if (u) u.forEach((n, i) => { counts[i] += n; });
    else units += Number(p.units) || 0;
  }
  return { counts, units };
}
// Vertrekken naar een lopende operatie, tot de troepen weer thuis zijn.
export function awayInOps(ops, parts, { worldSpeed = 1, now = serverNow() } = {}) {
  const open = new Map(ops.filter(o => o.status !== 'afgerond').map(o => [o.id, o]));
  return parts.filter(p => {
    const o = open.get(p.opId);
    if (!o || p.fx == null || p.fy == null) return false;
    const land = o.landing + (p.offset || 0) * 1000, trip = estimateTrip(dist({ x: p.fx, y: p.fy }, { x: o.tx, y: o.ty }), p, worldSpeed) * 1000;
    return land + (Number.isFinite(trip) ? trip : 0) > now && (p.sent || land - (trip || 0) > now);
  });
}

// Alle verdediging die leden opgaven, met wat er nog vrij is en waarom iets niet meetelt.
export function defenceSources(reports, { people, bookings = [], calls = [], sitters = [], keep = 0, now = serverNow() }) {
  const byId = new Map(people.map(m => [m.id, m])), attacked = new Set(calls.filter(d => d.arrival > now).map(spot)), newest = new Map();
  for (const r of reports) {
    const key = r.memberId + ' ' + spot(r), old = newest.get(key);
    if (byId.has(r.memberId) && (!old || (r.upd || r.at) > (old.upd || old.at))) newest.set(key, r);
  }
  return [...newest.values()].map(r => {
    const m = byId.get(r.memberId), tribe = Number(m.tribe) || 0, detail = hasTroopDetail(r) && units(tribe).length > 0;
    const sitter = m.status === 'actief' ? null : sitters.find(s => s.memberId === m.id && s.placed && s.sitter && s.start <= now && s.end > now && byId.get(s.sitter)?.status === 'actief')?.sitter || null;
    const taken = takenFrom(r, bookings), buckets = reportBuckets(r, tribe), total = buckets.infantry + buckets.cavalry;
    let free = null, amount;
    if (detail) {
      const all = troopUnits(r), defending = all.map((n, i) => ['inf', 'cav'].includes(unitSpec(tribe, i).kind) ? n : 0);
      const loose = total ? taken.units / total : 0; // beloofd zonder aantallen per eenheid: naar verhouding eraf
      free = defending.map((n, i) => Math.max(0, Math.floor(n * (1 - Math.min(1, loose))) - taken.counts[i] - Math.ceil(n * keep / 100)));
      amount = free.reduce((a, b) => a + b, 0);
    } else amount = Math.max(0, total - taken.units - taken.counts.reduce((a, b) => a + b, 0) - Math.ceil(total * keep / 100));
    const points = free ? defensePoints(tribe, free) : null;
    const reason = now - (r.upd || r.at) > STALE ? 'old' : m.status !== 'actief' && !sitter ? 'away' : !r.available ? 'busy' : attacked.has(spot(r)) ? 'attacked' : !amount ? 'empty' : null;
    return { r, m, tribe, sitter, detail, free, amount, points, reason, total };
  });
}

// Hulp voor een open oproep die nog moet vertrekken of al loopt, de eerste aankomst bovenaan.
export function travelling(calls, helpOf, now = serverNow()) {
  return calls.filter(d => d.arrival > now).flatMap(d => helpOf(d).map(p => ({ d, p, state: p.sent ? p.eta <= now ? 'there' : 'road' : missedDeparture(p, now) ? 'missed' : 'planned', late: p.eta > d.arrival })))
    .sort((a, b) => a.p.eta - b.p.eta);
}

// Alles wat de komende 24 uur telt, als punten op één lijn per dorp of operatie.
export function dayLanes({ targets, moving = [], ops = [], waves = () => [], crops = new Map(), names = () => '', now = serverNow(), span = DAY }) {
  const end = now + span, fits = at => at >= now && at <= end, lanes = [];
  for (const g of targets) {
    const marks = g.rows.filter(r => fits(r.d.arrival)).map(r => ({ at: r.d.arrival, kind: 'attack', id: r.d.id, n: r.d.waves || 1 }));
    for (const { d, p, state, late } of moving) if (spot(d) === g.key) {
      if (state === 'planned' && fits(p.sendAt)) marks.push({ at: p.sendAt, kind: 'send', id: d.id, who: p });
      if (state !== 'missed' && fits(p.eta)) marks.push({ at: p.eta, kind: late ? 'late' : 'help', id: d.id, who: p });
    }
    const crop = crops.get(g.key);
    if (crop?.net < 0 && fits(crop.emptyAt)) marks.push({ at: crop.emptyAt, kind: 'crop' });
    if (marks.length) lanes.push({ key: g.key, name: g.name, x: g.x, y: g.y, type: 'target', marks });
  }
  for (const c of crops.values()) if (c.net < 0 && fits(c.emptyAt) && !targets.some(g => g.key === spot(c))) lanes.push({ key: spot(c), name: names(c), x: c.x, y: c.y, type: 'crop', marks: [{ at: c.emptyAt, kind: 'crop' }] });
  for (const o of ops) {
    const marks = fits(o.landing) ? [{ at: o.landing, kind: 'landing', id: o.id }] : [];
    for (const w of waves(o)) if (!w.sent && fits(w.send)) marks.push({ at: w.send, kind: 'send', id: o.id, who: w });
    if (marks.length) lanes.push({ key: 'op-' + o.id, name: o.name, x: o.tx, y: o.ty, type: 'op', marks });
  }
  for (const l of lanes) l.marks.sort((a, b) => a.at - b.at);
  return lanes;
}

// Het laatste moment waarop iemand volgens de eigen actieve uren kan vertrekken. Zonder duidelijke uren: het laatste
// moment dat nog op tijd is. null: online zijn past er helemaal niet in.
export function leaveBy(hours, now, latest, offset = 0) {
  if (availableAt(hours, latest, offset) !== false) return latest;
  // Stappen van vijf minuten zijn fijn genoeg: niemand geeft zijn uren op de minuut op.
  const step = 5 * MIN;
  for (let at = Math.floor(latest / step) * step; at >= now; at -= step) if (availableAt(hours, at, offset)) return Math.min(latest, at + step - 1000);
  return availableAt(hours, now, offset) ? now : null;
}

// Voorstel voor wie wat naar welk dorp stuurt, over alle gekozen aanvallen tegelijk. De verdedigingsleider beslist.
//
// Telkens komt het dorp aan de beurt dat de minste ruimte heeft: weinig verdediging in de buurt voor wat er nog
// ontbreekt. Van de spelers die op tijd kunnen zijn, gaat voor wie veel bijdraagt, wie nog bedenktijd heeft en wie nog
// geen opdracht kreeg. Wie als enige een ander dorp haalt, blijft daarvoor bewaard. Binnen een dorp gaan de eenheden die per graan het meeste waard zijn tegen dit soort aanval.
export function distribute({ calls, sources, now = serverNow(), worldSpeed = 1, offset = 0, reaction = 15, asleep = false }) {
  const stock = new Map(sources.map(s => [s, s.free ? [...s.free] : s.amount])), left = [], orders = [], skipped = new Map();
  const skip = (s, why) => { if (!skipped.has(s)) skipped.set(s, why); };
  for (const s of sources) if (s.reason) skip(s, s.reason);
  for (const { d, points = 0, units: heads = 0 } of calls) if (points > 0 || heads > 0) left.push({ d, vs: d.vs || 'mix', byPoints: points > 0, need: points || heads, open: points || heads });

  // Wat deze bron nu nog voor deze oproep kan betekenen: alleen eenheden die op tijd zijn, met tijd om te reageren.
  // De reistijden en uren veranderen tijdens het verdelen niet, dus die rekenen we per dorp en bron één keer uit.
  const reach = new Map();
  function reachable(c, s) {
    const key = c.d.id + ' ' + s.m.id + ' ' + spot(s.r);
    if (reach.has(key)) return reach.get(key);
    const far = dist(s.r, c.d), ts = Number(s.r.ts) || 0;
    const slots = s.free ? s.free.flatMap((n, i) => n > 0 ? [{ i, speed: units(s.tribe)[i][1], spec: unitSpec(s.tribe, i) }] : []) : [{ i: -1, speed: reportSpeed(s.r, s.tribe) }];
    let early = false;
    const rows = slots.map(({ i, speed, spec }) => {
      const sec = travelSec(far, speed, ts, worldSpeed), latest = c.d.arrival - SAFETY - sec * 1000;
      if (!(latest >= now + reaction * MIN)) return null;
      early = true;
      const by = leaveBy(s.sitter ? '' : s.m.activeHours, now, latest, offset) ?? (asleep ? latest : null);
      return by == null || by < now + 5 * MIN ? null : { i, speed, sec, by, worth: c.byPoints ? defenseValue(spec, c.vs) : 1, eats: spec?.upkeep || 1 };
    }).filter(u => u && u.worth > 0);
    if (!rows.length) skip(s, early ? 'hours' : 'far');
    reach.set(key, rows);
    return rows;
  }
  function offer(c, s) {
    if (s.reason || (c.byPoints && !s.free)) return null;
    const have = stock.get(s);
    const usable = reachable(c, s).map(u => ({ ...u, n: u.i < 0 ? have : have[u.i] })).filter(u => u.n > 0);
    if (!usable.length) return null;
    const value = usable.reduce((n, u) => n + u.n * u.worth, 0);
    return { s, usable, value, by: Math.min(...usable.map(u => u.by)) };
  }
  const busy = new Map();
  function pick({ c, offers, total }, all) {
    let best = null;
    for (const o of offers) {
      // Een handvol troepen is geen opdracht waard, tenzij er nog maar weinig ontbreekt.
      if (o.value < Math.min(c.open, c.need * 0.02)) continue;
      // Hoe zwaar een ander dorp op deze bron leunt: 1 als die de enige is.
      const wanted = all.reduce((n, p) => p.c === c ? n : Math.max(n, (p.offers.find(q => q.s === o.s)?.value || 0) / p.total), 0);
      const score = Math.min(1, o.value / c.open) + 0.35 * Math.min(1, (o.by - now) / HOUR) - 0.5 * wanted - 0.2 * (busy.get(o.s.m.id) || 0);
      if (!best || score > best.score) best = { ...o, score };
    }
    return { c, best, slack: total / c.open };
  }
  // Eerst wat nog volledig te dekken is, het krapste vooraan. Wat toch niet haalbaar is, krijgt wat overblijft.
  const before = (a, b) => (b.slack >= 1) - (a.slack >= 1) || a.slack - b.slack || a.c.d.arrival - b.c.d.arrival;
  for (let round = 0; round < 400; round++) {
    const open = left.filter(c => c.open > 0).map(c => { const offers = sources.map(s => offer(c, s)).filter(Boolean); return { c, offers, total: offers.reduce((n, o) => n + o.value, 0) }; }).filter(p => p.total);
    const options = open.map(p => pick(p, open)).filter(p => p.best);
    if (!options.length) break;
    const { c, best } = options.reduce((a, b) => before(b, a) < 0 ? b : a), { s } = best, have = stock.get(s);
    const counts = Array(10).fill(0);
    let value = 0, amount = 0, sec = 0, by = Infinity;
    for (const u of [...best.usable].sort((a, b) => b.worth / b.eats - a.worth / a.eats || b.speed - a.speed)) {
      if (value >= c.open) break;
      const n = Math.min(u.n, Math.ceil((c.open - value) / u.worth / 10) * 10);
      if (u.i >= 0) { counts[u.i] = n; have[u.i] -= n; } else stock.set(s, have - n);
      value += n * u.worth; amount += n; sec = Math.max(sec, u.sec); by = Math.min(by, u.by);
    }
    orders.push({ c, d: c.d, s, counts: s.free ? counts : null, amount, value, sec, by });
    c.open = Math.max(0, c.open - value);
    busy.set(s.m.id, (busy.get(s.m.id) || 0) + 1);
  }
  // Blijkt een kleine bijdrage achteraf niet nodig, dan vervalt die opdracht.
  for (const c of left) for (const o of orders.filter(o => o.c === c).sort((a, b) => a.value - b.value)) {
    if (orders.filter(p => p.c === c && p !== o).reduce((n, p) => n + p.value, 0) >= c.need) orders.splice(orders.indexOf(o), 1);
  }
  const used = new Set(orders.map(o => o.s));
  return {
    orders: orders.map(({ d, s, counts, amount, value, sec, by }) => {
      const points = counts ? defensePoints(s.tribe, counts) : { defInf: 0, defCav: 0 };
      return { d, s, counts, units: amount, value, sec, leaveBy: by, eta: by + sec * 1000, ...points,
        upkeep: counts ? counts.reduce((n, k, i) => n + k * (unitSpec(s.tribe, i).upkeep || 0), 0) : amount,
        speed: counts ? Math.min(...counts.flatMap((n, i) => n ? [units(s.tribe)[i][1]] : [])) : reportSpeed(s.r, s.tribe) };
    }).sort((a, b) => a.d.arrival - b.d.arrival || a.leaveBy - b.leaveBy),
    calls: left.map(({ d, need, byPoints, vs }) => {
      const got = orders.filter(o => o.d === d).reduce((n, o) => n + o.value, 0);
      return { d, need, byPoints, vs, got, short: Math.max(0, need - got) };
    }),
    skipped: [...skipped].filter(([s]) => !used.has(s)).map(([s, why]) => ({ s, why }))
  };
}
