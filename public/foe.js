// Vijandprofiel uit wat de alliantie zelf invoerde: rapporten, heldwaarnemingen, oproepen en de openbare dagkaart.
// Een rapport is bevestigd. Wat alleen uit aanvallen op ons is afgeleid, blijft een schatting. Zonder DOM en opslag.
import { serverNow } from './clock.js';
import { troopCombat, troopUnits } from './calc.js';
import { heroHistory, samePlayer } from './threats.js';
import { foeId, hitOf } from './season.js';

const HOUR = 3600000, DAY = 24 * HOUR;
const normal = s => String(s ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const at = p => p.x + '|' + p.y;
// Hoeveel een waarneming nog zegt, in procenten.
export const AGES = [[12 * HOUR, 100], [DAY, 90], [3 * DAY, 70], [7 * DAY, 45], [14 * DAY, 25]];
export const freshness = (seen, now) => seen ? AGES.find(([ms]) => now - seen <= ms)?.[1] ?? 10 : 0;
export const scoreLevel = n => n >= 70 ? 'high' : n >= 40 ? 'mid' : 'low';
export const WEIGHTS = { troops: 60, wall: 15, extra: 15, hero: 10 };
export const MIN_HITS = 3;

// Alle aanvallen van deze speler op ons: de bewaarde geschiedenis en de oproepen die er nog staan.
export function hitsOf(who, { calls = [], foes = [] }) {
  const own = foes.filter(f => samePlayer(who, f)).flatMap(f => f.hits || []);
  return [...own, ...calls.filter(d => d.attacker?.trim() && samePlayer(who, { player: d.attacker })).map(hitOf)].sort((a, b) => b.t - a.t);
}
// Wanneer en waar iemand aanvalt. Onder drie aanvallen is er geen patroon.
export function attackPattern(hits, offset = 0) {
  const hours = Array(24).fill(0), days = Array(7).fill(0), count = new Map(), from = new Map();
  for (const h of hits) {
    const d = new Date(h.t + offset * 60000);
    hours[d.getUTCHours()]++; days[(d.getUTCDay() + 6) % 7]++;
    count.set(at(h), (count.get(at(h)) || 0) + 1);
    if (h.ax != null) from.set(h.ax + '|' + h.ay, (from.get(h.ax + '|' + h.ay) || 0) + 1);
  }
  const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => { const [x, y] = k.split('|').map(Number); return { x, y, n }; });
  // Het drukste blok van vier uur, ook over middernacht.
  let peak = null;
  for (let h = 0; h < 24; h++) { const n = [0, 1, 2, 3].reduce((s, i) => s + hours[(h + i) % 24], 0); if (!peak || n > peak.n) peak = { from: h, to: (h + 4) % 24, n }; }
  return { total: hits.length, waves: hits.reduce((n, h) => n + (h.w || 1), 0), enough: hits.length >= MIN_HITS, hours, days, targets: top(count), sources: top(from),
    peak: hits.length ? { ...peak, share: Math.round(peak.n / hits.length * 100) } : null, first: hits.at(-1)?.t || null, last: hits[0]?.t || null };
}
// Waar een dorp voor dient, volgens één rapport. Een aanvallend leger is altijd offensief.
export function reportRole(r) {
  const c = troopCombat(Number(r.tribe) || 0, troopUnits(r)), def = c && Math.max(c.defInf, c.defCav);
  if (r.side === 'army') return troopUnits(r).some(Boolean) ? 'off' : '';
  if (!c || !c.off && !def) return '';
  return c.off > def * 1.25 ? 'off' : def > c.off * 1.25 ? 'def' : 'mix';
}
function village(p, reports, hits, now) {
  const seen = reports.filter(r => at(r) === at(p)), latest = f => seen.find(f), home = latest(r => r.side !== 'army' && troopUnits(r).some(Boolean)), army = latest(r => r.side === 'army');
  const wall = latest(r => r.wall != null), extra = latest(r => r.extra != null), proof = seen.find(r => reportRole(r)), from = hits.filter(h => h.ax === p.x && h.ay === p.y).length;
  // Een leger dat wij zagen aanvallen maakt een dorp offensief, tenzij er thuis meer verdediging staat dan dat leger
  // aan kracht had: dan is het gemengd. Na twee weken telt alleen wat er later thuis stond.
  const power = r => { const c = troopCombat(Number(r.tribe) || 0, troopUnits(r)); return c || { off: 0, defInf: 0, defCav: 0 }; };
  const guard = home && reportRole(home) === 'def' ? Math.max(power(home).defInf, power(home).defCav) : 0, late = home && army && home.seen > army.seen && now - army.seen > 14 * DAY;
  const role = army && !late ? guard > power(army).off ? 'mix' : 'off' : proof ? reportRole(home || proof) || reportRole(proof) : from ? 'off' : '';
  const troops = [home, army].filter(Boolean).sort((a, b) => b.seen - a.seen)[0];
  const parts = { troops: freshness(troops?.seen, now), wall: freshness(wall?.seen, now), extra: freshness(extra?.seen, now) };
  return { ...p, role, sure: !!proof, home, army, seen: seen[0]?.seen || null, reports: seen.length, from, wall: wall ? { n: wall.wall, seen: wall.seen } : null, extra: extra ? { n: extra.extra, seen: extra.seen } : null, parts };
}
// known: de speler op de dagkaart, {uid, player, tag, tid, villages:[{x,y,name,pop,cap}]}. Zonder dagkaart tellen alleen de dorpen uit rapporten.
export function foeProfile(who, { intel = [], heroes = [], calls = [], foes = [], known = null, growth = {}, hist = {}, now = serverNow(), offset = 0 } = {}) {
  const id = { player: known?.player || who.player || '', uid: known?.uid || who.uid }, spots = new Set((known?.villages || []).map(at));
  // Een rapport zonder speler hoort bij wie het dorp nu heeft. Een persoonlijk rapport blijft van de maker.
  const reports = intel.filter(r => !r.personal && r.seen <= now && (r.player || r.uid ? samePlayer(id, r) : spots.has(at(r)))).sort((a, b) => b.seen - a.seen);
  const hits = hitsOf(id, { calls, foes }), places = [...(known?.villages || [])];
  for (const r of [...reports, ...hits.filter(h => h.ax != null).map(h => ({ x: h.ax, y: h.ay }))]) if (!places.some(p => at(p) === at(r))) places.push({ x: r.x, y: r.y, name: r.vName || '', pop: null, gone: !!known });
  const villages = places.map(p => village(p, reports, hits, now)), hero = heroHistory(heroes, now).forPlayer(id);
  const heroSeen = Math.max(0, ...hero.map(h => h.seen), ...reports.filter(r => r.hero).map(r => r.seen)), heroPart = freshness(heroSeen, now);
  const live = villages.filter(v => !v.gone), weight = v => Math.max(1, v.pop || 0), total = live.reduce((n, v) => n + weight(v), 0);
  const parts = Object.fromEntries(['troops', 'wall', 'extra'].map(k => [k, total ? Math.round(live.reduce((n, v) => n + v.parts[k] * weight(v), 0) / total) : 0]));
  parts.hero = heroPart;
  const score = Math.round(Object.entries(WEIGHTS).reduce((n, [k, w]) => n + parts[k] * w, 0) / 100), g = growth[id.uid] || {}, mine = uid => !!id.uid && uid === id.uid;
  const changes = [
    ...(hist.conquests || []).flatMap(c => mine(c[4]) !== mine(c[8]) ? [{ day: c[0], type: mine(c[4]) ? 'took' : 'lost', x: c[1], y: c[2], village: c[3], other: mine(c[4]) ? c[9] : c[5], tag: mine(c[4]) ? c[11] : c[7] }] : []),
    ...(hist.moves || []).filter(m => mine(m[1])).map(m => ({ day: m[0], type: 'moved', from: m[2], to: m[3] }))
  ].sort((a, b) => b.day.localeCompare(a.day));
  const rank = { off: 0, mix: 1, def: 2, '': 3 };
  villages.sort((a, b) => rank[a.role] - rank[b.role] || b.sure - a.sure || (b.pop || 0) - (a.pop || 0));
  return { ...id, tag: known?.tag || '', tribe: Number(known?.tid) || Number(reports.find(r => r.tribe)?.tribe) || 0, pop: known ? known.villages.reduce((n, v) => n + (v.pop || 0), 0) : null, growth: g,
    villages, reports, hits, pattern: attackPattern(hits, offset), hero: hero[0] || null, heroSeen: heroSeen || null, changes, parts, score, level: scoreLevel(score), last: Math.max(0, reports[0]?.seen || 0, hits.find(h => h.t <= now)?.t || 0) || null };
}
// Alle spelers over wie iets bekend is. find(who) geeft de speler van de dagkaart of niets.
export function foeList({ intel = [], heroes = [], calls = [], foes = [], watch = [] }, find = () => null, skip = () => false) {
  const out = new Map();
  const add = (player, uid) => {
    const known = find({ player, uid }), who = { player: known?.player || String(player || '').trim(), uid: known?.uid || uid || null }, key = who.uid || normal(who.player);
    if (!key || skip(who, known)) return;
    if (!out.has(key)) out.set(key, { ...who, known });
  };
  for (const r of intel) if (!r.personal && (r.player || r.uid)) add(r.player, r.uid);
  for (const h of heroes) add(h.player, h.uid);
  for (const d of calls) if (d.attacker?.trim()) add(d.attacker);
  for (const f of foes) add(f.player);
  for (const w of watch) if (w.kind === 'player') add(w.label, w.uid);
  return [...out.values()].map(r => ({ ...r, id: foeId(r) }));
}
