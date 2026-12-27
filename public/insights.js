// Daggegevens uit de openbare kaart. Geen toegang tot spelsessies.
import { dist } from './calc.js';

export function gameDay(ms, offset = 0) {
  // Na middernacht heeft de wereld even nodig om de kaart te publiceren.
  return new Date(ms + (offset - 1) * 60000).toISOString().slice(0,10);
}

export function mapChanges(previous, current) {
  if (!previous?.length) return [];
  const before = new Map(previous.map(v => [v[3],v]));
  const oldPlayers = new Map(previous.map(v => [v[5],v]));
  const players = new Map(current.map(v => [v[5],v]));
  const changes = [];
  const change = (type,v,other) => changes.push({
    type,x:v[0],y:v[1],village:v[4],uid:v[5],name:v[6],aid:v[7],tag:v[8],
    otherUid:other?.[5],otherName:other?.[6],otherAid:other?.[7],otherTag:other?.[8]
  });
  for (const v of current) {
    const old = before.get(v[3]);
    if (!old) change('new',v);
    else if (old[5] !== v[5]) change('owner',v,old);
    before.delete(v[3]);
  }
  for (const v of before.values()) change('gone',v);
  for (const [uid,v] of players) {
    const old = oldPlayers.get(uid);
    if (old && old[7] !== v[7]) change('alliance',v,old);
    if (old && old[6] !== v[6]) change('name',v,old);
  }
  return changes;
}

// Alleen toevoegen of een bestaand toegelaten profiel koppelen op een exacte naam.
// Geen rolwijziging of goedkeuring van aanmeldingen. Wie vertrok, bepaalt leavers hieronder.
export function rosterPlan(villages, aid, people) {
  if (!aid) return [];
  const lower = s => String(s || '').trim().toLowerCase();
  const ids = new Set(people.map(m => Number(m.uid)).filter(Boolean));
  const names = new Map(people.map(m => [lower(m.name),m]));
  const plan = [];
  for (const v of villages) {
    const [, , tribe, , , uid,name,alliance] = v;
    if (aid !== alliance || !uid || ids.has(uid) || tribe === 5 || lower(name).length < 2 || name.length>40) continue;
    const match = names.get(lower(name));
    if (match && (!match.approved || match.uid)) continue;
    const op = match ? {op:'merge',col:'members',id:match.id,ifV:match._v,data:{uid,tribe:match.tribe || tribe}}
      : {op:'set',col:'members',data:{name,uid,tribe}};
    plan.push({uid,name,op});
    ids.add(uid); names.set(lower(name),{uid});
  }
  return plan.sort((a,b) => a.name.localeCompare(b.name));
}

// Leden die nog nooit een speler kozen, maar wel precies zo heten als een speler van de eigen alliantie. Alleen
// die koppeling is zeker genoeg om zonder vraag te maken. Bij een andere alliantie vraagt het dashboard het zelf.
export function nameLinks(villages, s, people) {
  const lower = v => String(v || '').trim().toLowerCase();
  const names = new Map(people.filter(m => m.approved && m.uid === undefined).map(m => [lower(m.name), m]));
  if (!names.size || !s.aid && !lower(s.tag)) return [];
  const ids = new Set(people.map(m => Number(m.uid)).filter(Boolean)), plan = [];
  for (const [, , tribe, , , uid, name, aid, tag] of villages) {
    const m = names.get(lower(name));
    if (!m || !uid || tribe === 5 || ids.has(uid) || (s.aid ? aid !== s.aid : !aid || lower(tag) !== lower(s.tag))) continue;
    ids.add(uid); names.delete(lower(name));
    plan.push({ uid, name, op: { op: 'merge', col: 'members', id: m.id, ifV: m._v, data: { uid } } });
  }
  return plan;
}

// Speler-ID → alliantie, één keer per dagkaart opgebouwd.
const standings = new WeakMap();
const standing = villages => {
  if (!standings.has(villages)) standings.set(villages, new Map(villages.map(v => [v[5], { aid: v[7], tag: v[8] || '' }])));
  return standings.get(villages);
};
// Wie stond op een eerdere dagkaart in de eigen alliantie of een vleugel, en staat er nu buiten? Alleen dat telt als
// vertrokken. Wie al in een andere alliantie zat toen de leider hem toeliet, of nog moet worden uitgenodigd, valt er dus buiten,
// net als wie helemaal van de kaart verdween. seen is wat er van de vorige keer bewaard is: { of, uids }.
// hold: niets vanzelf doen. 'ally': de alliantie staat niet op de kaart, 'owner': de eigenaar is zelf weg, 'many': te veel leden
// tegelijk. Dan klopt waarschijnlijk de gekozen alliantie niet meer.
export function leavers(world, s, people, seen, owner) {
  const at = standing(world.villages), ours = new Set([s.aid, ...(s.wings || [])]), of = [...ours].join();
  const was = new Set(seen?.of === of ? seen.uids : []), tags = new Set();
  let found = false;
  for (const p of at.values()) if (ours.has(p.aid)) { found ||= p.aid === s.aid; tags.add(p.tag); }
  // De eerste keer is er nog niets bewaard. Dan telt wie de afgelopen 30 dagen vertrok, als hij toen al lid was.
  if (!seen) for (const [day, uid, from] of world.hist?.moves || []) {
    const m = tags.has(from) && people.find(m => Number(m.uid) === uid);
    if (m && day >= gameDay(m.admitted || m.joined || 0, s.tzOffset)) was.add(uid);
  }
  const uids = [], out = [], back = [];
  let gone = false;
  for (const m of people) {
    const uid = Number(m.uid), p = uid ? at.get(uid) : null;
    if (!uid || !m.approved) continue;
    if (p && ours.has(p.aid)) { uids.push(uid); if (m.left) back.push(m.id); continue; }
    if (!was.has(uid)) continue;
    if (p && m.id !== owner) { if (!m.left) out.push({ id: m.id, uid, aid: p.aid || 0, tag: p.tag }); continue; }
    uids.push(uid);
    if (p) gone = true;
  }
  const many = out.length > Math.max(3, Math.floor((uids.length + out.length) * 0.2));
  return { of, uids: uids.sort((a, b) => a - b), out, back, hold: !found ? 'ally' : gone ? 'owner' : many ? 'many' : '' };
}

// Doelwitten uit de openbare dagkaart (map.sql): dorpen buiten de eigen alliantie, bondgenoten en
// NAP's, met het dichtstbijzijnde dorp van de alliantie. Alleen openbare gegevens; geen spelsessie.
// kind: 'enemy' (vijanden), 'inactive' (vijand of zonder verdrag, minstens 3 dagen zonder groei),
// 'open' (vijand of zonder verdrag) of 'natar'.
export const TARGET_KINDS = ['enemy', 'inactive', 'open', 'natar'];
export function findTargets(villages, {
  rel, ours, growth = {}, kind = 'enemy', minPop = 0, maxPop = Infinity, maxDist = 25, limit = 25,
  origin, tribe = 0, farm = 'any', farmCoords, minStill = 0, change = 'any', ignored
} = {}) {
  const homes = (origin ? [origin] : ours || []).filter(v => Number.isFinite(v.x) && Number.isFinite(v.y));
  if (!homes.length || !TARGET_KINDS.includes(kind)) return { rows: [], total: 0 };
  const still = Math.max(kind === 'inactive' ? 3 : 0, minStill);
  const xs = homes.map(v => v.x), ys = homes.map(v => v.y);
  const box = { x0: Math.min(...xs) - maxDist, x1: Math.max(...xs) + maxDist, y0: Math.min(...ys) - maxDist, y1: Math.max(...ys) + maxDist };
  const wraps = box.x0 < -200 || box.x1 > 200 || box.y0 < -200 || box.y1 > 200;
  const rows = [];
  for (const v of villages) {
    if (!wraps && (v.x < box.x0 || v.x > box.x1 || v.y < box.y0 || v.y > box.y1)) continue;
    const pop = Number(v.pop) || 0;
    if (pop < minPop || pop > maxPop) continue;
    if (ignored?.size && (ignored.has(`${v.x}|${v.y}`) || ignored.has(`p:${v.uid}`))) continue;
    if (tribe && v.tid !== tribe) continue;
    if (farm !== 'any' && !!farmCoords?.has(v.x + '|' + v.y) !== (farm === 'in')) continue;
    const r = rel(v);
    if (kind === 'enemy' && r !== 'enemy') continue;
    if (kind === 'natar' && r !== 'natar') continue;
    if ((kind === 'open' || kind === 'inactive') && r !== 'enemy' && r !== 'other') continue;
    const g = growth[v.uid];
    // Geen dagmeting is onbekend, niet hetzelfde als een dag zonder groei.
    if (still && !(g?.still >= still)) continue;
    if (change !== 'any') {
      const trend = !Number.isFinite(g?.d1) ? 'unknown' : g.d1 > 0 ? 'grow' : g.d1 < 0 ? 'shrink' : 'flat';
      if (change !== trend) continue;
    }
    let near = null;
    for (const h of homes) { const d = dist(h, v); if (!near || d < near.d) near = { d, home: h }; }
    if (near.d <= maxDist) rows.push({ v, d: near.d, home: near.home, g, rel: r });
  }
  rows.sort((a, b) => a.d - b.d || b.v.pop - a.v.pop);
  return { rows: rows.slice(0, limit), total: rows.length };
}
