// Rekenwerk voor een operatie met meerdere doelen: groeperen, nepdoelen voorstellen, golven verdelen en een repetitie
// plannen. Elk doel blijft een gewone operatie; doelen met dezelfde group horen bij elkaar. Rekent alleen, verstuurt niets.
import { serverNow } from './clock.js';
import { dist, travelSec, estimateTrip, units, unitSpec, unitKind, freeTroops, troopCombat } from './calc.js';
import { availableAt } from './coordination.js';
import { STALE } from './war.js';

const MIN = 60000;
export const WAVE_KINDS = ['opruimen', 'kata', 'verovering', 'nep'];
export const MAX_TARGETS = 40, MAX_WAVES = 60;
const ESCORT = 0.03;     // deel van de aanvalstroepen dat met elke volgende golf meegaat
const FAKE_ESCORT = 19;  // een nepgolf is één belegeringswapen met een handvol troepen
const MIN_CATAS = 5;     // minder katapulten is geen golf waard
const spot = p => p.x + '|' + p.y;
const sum = list => list.reduce((a, b) => a + b, 0);

// Doelen van dezelfde operatie bij elkaar, de eerste landing vooraan.
export function strikes(ops) {
  const groups = new Map();
  for (const o of ops) {
    const key = o.group || o.id;
    if (!groups.has(key)) groups.set(key, { key, name: o.name, secret: false, ops: [] });
    const g = groups.get(key);
    g.ops.push(o);
    g.secret ||= !!o.secret;
  }
  for (const g of groups.values()) {
    g.ops.sort((a, b) => a.landing - b.landing || (a.kind === 'nep') - (b.kind === 'nep') || a.tx - b.tx || a.ty - b.ty);
    g.landing = g.ops[0].landing; g.last = g.ops.at(-1).landing;
  }
  return [...groups.values()].sort((a, b) => a.landing - b.landing);
}

// Eén doel per regel. Alles wat geen coördinaten zijn, geven we terug zodat het lid het kan verbeteren.
export function readTargets(text, parse) {
  const found = [], bad = [], seen = new Set();
  for (const line of String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
    const p = parse(line);
    if (!p || Math.max(Math.abs(p.x), Math.abs(p.y)) > 200) bad.push(line.slice(0, 40));
    else if (!seen.has(spot(p))) { seen.add(spot(p)); found.push({ x: p.x, y: p.y }); }
  }
  return { found, bad };
}

// Geloofwaardige nepdoelen: dorpen van dezelfde tegenstander, groot genoeg en dicht bij een echt doel, verspreid over
// zijn spelers. Nooit een dorp van onszelf, een bondgenoot of iemand met wie een pact loopt.
export function fakeTargets({ villages, reals, relation = () => 'other', skip = [], count = 5, within = 40 }) {
  if (!reals.length) return [];
  const taken = new Set([...reals, ...skip].map(spot)), at = new Map(), foes = { aids: new Set(), uids: new Set() };
  for (const v of villages) at.set(spot(v), v);
  for (const r of reals) { const v = at.get(spot(r)); if (v?.aid) foes.aids.add(v.aid); else if (v?.uid) foes.uids.add(v.uid); }
  const rows = [];
  for (const v of at.values()) {
    if (taken.has(spot(v)) || !v.uid || v.tid === 5 || ['ours', 'me', 'ally', 'nap'].includes(relation(v))) continue;
    const same = v.aid ? foes.aids.has(v.aid) : foes.uids.has(v.uid);
    if (!same) continue;
    const far = Math.min(...reals.map(r => dist(r, v)));
    if (far <= within) rows.push({ v, far });
  }
  const top = Math.max(1, ...rows.map(r => r.v.pop || 0)), used = new Map(), out = [];
  while (out.length < count && rows.length) {
    const worth = r => 0.6 * (r.v.pop || 0) / top + 0.4 / (1 + r.far / 15) - 0.3 * (used.get(r.v.uid) || 0);
    rows.sort((a, b) => worth(b) - worth(a) || a.v.x - b.v.x || a.v.y - b.v.y);
    const { v, far } = rows.shift();
    used.set(v.uid, (used.get(v.uid) || 0) + 1);
    out.push({ ...v, far });
  }
  return out;
}

// Aanvallend: de aanvalswaarde weegt zwaarder dan wat de eenheid thuis verdedigt.
const isOffence = (tribe, i) => { const s = unitSpec(tribe, i); return !['scout', 'ram', 'cata', 'chief', 'settler'].includes(s.kind) && s.off > (s.defInf + s.defCav) / 2; };
// Alle aanvalstroepen die leden opgaven, met wat er nog vrij is en waarom iets niet meetelt.
export function attackSources(reports, { people, bookings = [], now = serverNow() }) {
  const byId = new Map(people.map(m => [m.id, m])), newest = new Map();
  for (const r of reports) {
    const key = r.memberId + ' ' + spot(r), old = newest.get(key);
    if (byId.has(r.memberId) && (!old || (r.upd || r.at) > (old.upd || old.at))) newest.set(key, r);
  }
  return [...newest.values()].map(r => {
    const m = byId.get(r.memberId), tribe = Number(m.tribe) || 0;
    const { available: free } = freeTroops(r, tribe, bookings);
    const pick = test => free ? free.map((n, i) => test(i) ? n : 0) : Array(10).fill(0);
    const off = pick(i => isOffence(tribe, i)), kind = k => pick(i => unitKind(tribe, i) === k);
    const power = free ? troopCombat(tribe, off).off : 0, siege = sum(kind('ram')) + sum(kind('cata'));
    const reason = now - (r.upd || r.at) > STALE ? 'old' : m.status !== 'actief' ? 'away' : !r.available ? 'busy' : !free ? 'detail' : !power && !siege ? 'empty' : null;
    return { r, m, tribe, free, power, rams: sum(kind('ram')), catas: sum(kind('cata')), chiefs: sum(kind('chief')), reason };
  });
}

// Voorstel voor wie welke golf stuurt. De aanvalsleider beslist.
//
// Elk echt doel krijgt eerst zijn opruimers: het doel met de minste keuze is het eerst aan de beurt en krijgt het sterkste
// leger dat op tijd is. De katapulten komen het liefst uit hetzelfde dorp, zodat de golven vlak na elkaar vertrekken.
// Wat overblijft, gaat verspreid over zoveel mogelijk leden naar de nepdoelen.
export function divideStrike({ targets, sources, now = serverNow(), worldSpeed = 1, offset = 0, reaction = 15, gap = 1, asleep = false }) {
  const usable = sources.filter(s => !s.reason), stock = new Map(usable.map(s => [s, [...s.free]])), load = new Map(), hammer = new Map();
  const waves = [], short = [], why = new Map(sources.filter(s => s.reason).map(s => [s, s.reason]));
  const kinds = (s, k) => stock.get(s).flatMap((n, i) => n > 0 && unitKind(s.tribe, i) === k ? [i] : []);
  const force = s => stock.get(s).map((n, i) => isOffence(s.tribe, i) ? n : 0);
  const amount = (s, k) => kinds(s, k).reduce((n, i) => n + stock.get(s)[i], 0);
  // Wanneer deze troepen moeten vertrekken om op tijd te landen. null: te laat, of het lid is dan niet online.
  function trip(s, o, counts, late) {
    if (s.r.x === o.tx && s.r.y === o.ty) return null;
    const speed = Math.min(...counts.flatMap((n, i) => n > 0 ? [units(s.tribe)[i][1]] : []));
    if (!Number.isFinite(speed)) return null;
    const sec = travelSec(dist(s.r, { x: o.tx, y: o.ty }), speed, Number(s.r.ts) || 0, worldSpeed), land = o.landing + late * 1000, send = land - sec * 1000;
    if (send < now + reaction * MIN) { why.set(s, why.get(s) || 'far'); return null; }
    if (!asleep && availableAt(s.m.activeHours, send, offset) === false) { why.set(s, 'hours'); return null; }
    return { sec, send, land, speed, slow: counts.findIndex((n, i) => n > 0 && units(s.tribe)[i][1] === speed) };
  }
  function book(s, o, wave, counts, late) {
    if (counts.some((n, i) => n > stock.get(s)[i])) return false;
    const go = trip(s, o, counts, late);
    if (!go || waves.length >= MAX_WAVES) return false;
    counts.forEach((n, i) => { stock.get(s)[i] -= n; });
    waves.push({ o, s, wave, offset: late, counts, units: sum(counts), power: troopCombat(s.tribe, counts).off, ...go });
    load.set(s.m.id, (load.get(s.m.id) || 0) + 1);
    return true;
  }
  const only = (s, wanted) => stock.get(s).map((n, i) => Math.min(n, wanted(i)));
  // Escorte: een klein deel van de sterkste aanvalseenheid, zodat een katapultgolf niet door één verdediger strandt.
  const escort = (s, share) => {
    const all = force(s), best = all.reduce((b, n, i) => n > 0 && (b < 0 || n * unitSpec(s.tribe, i).off > all[b] * unitSpec(s.tribe, b).off) ? i : b, -1);
    return i => i === best ? Math.ceil(all[best] * share) : 0;
  };
  const real = targets.filter(t => t.o.kind !== 'nep' || t.clears || t.catas || t.chiefs);

  const clears = real.flatMap(t => Array.from({ length: t.clears || 0 }, (_, n) => ({ t, n })));
  const main = (t, s) => {
    const later = (t.catas || 0) + (t.chiefs || 0), rams = kinds(s, 'ram'), keep = 1 - Math.min(0.5, later * ESCORT), all = force(s);
    return only(s, i => rams.includes(i) ? Infinity : Math.floor(all[i] * keep));
  };
  while (clears.length) {
    // Eerst krijgt elk doel één opruimer, pas daarna een tweede.
    const round = Math.min(...clears.map(c => c.n));
    const options = clears.filter(c => c.n === round).map(c => ({ c, fits: usable.filter(s => !hammer.has(s) && s.power > 0).map(s => ({ s, counts: main(c.t, s) })).filter(f => sum(f.counts) && trip(f.s, c.t.o, f.counts, 0)) }));
    const { c, fits } = options.reduce((a, b) => b.fits.length < a.fits.length ? b : a);
    clears.splice(clears.indexOf(c), 1);
    const best = fits.sort((a, b) => b.s.power - a.s.power)[0];
    if (!best || !book(best.s, c.t.o, 'opruimen', best.counts, 0)) { short.push({ o: c.t.o, wave: 'opruimen' }); continue; }
    hammer.set(best.s, c.t.o);
  }
  for (const t of real) {
    let late = gap;
    for (let left = t.catas || 0; left > 0;) {
      const rank = s => amount(s, 'cata') * (hammer.get(s) === t.o ? 3 : hammer.has(s) ? 0.3 : 1);
      const load = s => { const n = Math.max(1, Math.min(left, Math.floor(amount(s, 'cata') / MIN_CATAS))), guard = escort(s, ESCORT * 2); return { n, counts: only(s, i => unitKind(s.tribe, i) === 'cata' ? Math.floor(stock.get(s)[i] / n) : guard(i)) }; };
      const best = usable.filter(s => amount(s, 'cata') >= MIN_CATAS).sort((a, b) => rank(b) - rank(a)).map(s => ({ s, ...load(s) })).find(f => trip(f.s, t.o, f.counts, late));
      if (!best) { for (; left > 0; left--) short.push({ o: t.o, wave: 'kata' }); break; }
      let sent = 0;
      // Na iedere golf is de voorraad kleiner. Vooral een naar boven afgeronde escorte kan opraken.
      for (let k = 0; k < best.n; k++) {
        const counts = only(best.s, i => best.counts[i]);
        if (!book(best.s, t.o, 'kata', counts, late)) break;
        late += gap; left--; sent++;
      }
      if (!sent) { for (; left > 0; left--) short.push({ o: t.o, wave: 'kata' }); }
    }
    for (let left = t.chiefs || 0; left > 0; left--) {
      const best = usable.filter(s => amount(s, 'chief')).map(s => { const guard = escort(s, ESCORT * 2), one = kinds(s, 'chief')[0]; return { s, counts: only(s, i => i === one ? 1 : guard(i)) }; })
        .sort((a, b) => (hammer.get(b.s) === t.o) - (hammer.get(a.s) === t.o) || dist(a.s.r, { x: t.o.tx, y: t.o.ty }) - dist(b.s.r, { x: t.o.tx, y: t.o.ty })).find(f => trip(f.s, t.o, f.counts, late));
      if (!best || !book(best.s, t.o, 'verovering', best.counts, late)) short.push({ o: t.o, wave: 'verovering' }); else late += gap;
    }
  }
  const fakes = targets.flatMap(t => Array.from({ length: t.fakes || 0 }, (_, n) => ({ o: t.o, n }))).sort((a, b) => a.n - b.n);
  for (const { o } of fakes) {
    const mine = s => waves.some(w => w.s.m === s.m && w.o === o);
    const best = usable.filter(s => !mine(s)).map(s => {
      // Een belegeringswapen loopt even traag als een echte katapultgolf: van buiten is er geen verschil te zien.
      const slow = kinds(s, 'cata')[0] ?? kinds(s, 'ram')[0], have = stock.get(s);
      if (slow == null) return null;
      const extra = have.findIndex((n, i) => n >= FAKE_ESCORT && !['chief', 'settler', 'scout'].includes(unitKind(s.tribe, i)) && i !== slow);
      return { s, counts: only(s, i => i === slow ? 1 : i === extra ? FAKE_ESCORT : 0) };
    }).filter(Boolean).sort((a, b) => (load.get(a.s.m.id) || 0) - (load.get(b.s.m.id) || 0) || hammer.has(a.s) - hammer.has(b.s) || a.s.power - b.s.power).find(f => trip(f.s, o, f.counts, 0));
    if (!best || !book(best.s, o, 'nep', best.counts, 0)) short.push({ o, wave: 'nep' });
  }
  const busy = new Set(waves.map(w => w.s));
  return { waves: waves.sort((a, b) => a.send - b.send), short, skipped: [...why].filter(([s]) => !busy.has(s)).map(([s, k]) => ({ s, why: k })) };
}

// Vertrek en landing van een golf.
export function waveTimes(o, p, worldSpeed = 1) {
  const land = o.landing + (p.offset || 0) * 1000, sec = estimateTrip(dist({ x: p.fx, y: p.fy }, { x: o.tx, y: o.ty }), p, worldSpeed);
  return { land, sec, send: land - sec * 1000 };
}
// Een repetitie duurt minuten in plaats van uren: alle vertrekken en landingen schuiven naar verhouding in elkaar, zodat
// iedereen de juiste volgorde oefent. De eerste vertrekt op start, de laatste landt na span.
export function drillPlan(rows, start, span) {
  const first = Math.min(...rows.map(r => r.send)), last = Math.max(...rows.map(r => r.land)), scale = last > first ? span / (last - first) : 0;
  return rows.map(r => ({ id: r.id, drillSend: Math.round((start + (r.send - first) * scale) / 1000) * 1000, drillEta: Math.round((start + (r.land - first) * scale) / 1000) * 1000 }));
}
// Hoe breed de tijdlijn van de golven is: ruim om de laatste golf heen, op een ronde schaal.
export const waveSpan = offsets => { const max = Math.max(0, ...offsets); return [10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600].find(n => n >= max * 1.2) || 3600; };
