// Kaartweergave: kleurmodi, filters, markeringen en het overzicht van het zichtbare gebied.
// Alleen openbare kaartgegevens (map.sql). Gedeeld door het dashboard en de tests.
import { serverNow } from './clock.js';

export const MAP_MODES = ['rel', 'ally', 'act', 'tribe'];
export const ACTIVITY = ['grow', 'flat', 'shrink', 'idle', 'unk'];
export const PALETTE_SIZE = 10;
export const MAP_TRIBES = [1, 2, 3, 6, 7, 8, 9, 5];

// Groei van een speler volgens de dagkaarten: groeit, gelijk, krimpt, minstens 3 dagen stil of nog onbekend.
export function activity(g) {
  if (!g || g.d1 == null) return 'unk';
  if (g.d1 > 0) return 'grow';
  if (g.still >= 3) return 'idle';
  if (g.d1 < 0) return 'shrink';
  return 'flat';
}

// De grootste allianties (op inwoners) krijgen elk een eigen kleur. De eigen alliantie houdt haar eigen kleur.
export function allyColors(alliances, ownAid = 0, n = PALETTE_SIZE) {
  const top = [...alliances].filter(a => a.aid && a.aid !== ownAid).sort((a, b) => b.pop - a.pop || a.aid - b.aid).slice(0, n);
  return new Map(top.map((a, i) => [a.aid, i]));
}

// Hoe groot een dorp op de kaart is: inwoners, niet bakjes. Kapitaal krijgt daarboven een ring.
export function villageSize(pop) {
  const n = Number(pop) || 0;
  if (n < 50) return 0.5;
  if (n < 150) return 0.6;
  if (n < 400) return 0.72;
  if (n < 900) return 0.84;
  return 0.96;
}

// CSS-klassen van een dorp in de gekozen kleurmodus. 'mine' geeft je eigen dorpen in elke modus een rand.
export function villageClass(v, r, { mode = 'rel', colors = new Map(), growth = {} } = {}) {
  const mine = r === 'me' ? ' mine' : '';
  if (mode === 'ally') {
    if (r === 'me' || r === 'ours') return 'ours' + mine;
    if (v.tid === 5) return 'natar';
    return colors.has(v.aid) ? 'p' + colors.get(v.aid) : v.aid ? 'rest' : 'solo';
  }
  if (mode === 'act') return 'act-' + activity(growth[v.uid]) + mine;
  if (mode === 'tribe') return 't' + (MAP_TRIBES.includes(v.tid) ? v.tid : 0) + mine;
  return r;
}

// Welke dorpen getoond worden: lagen per relatie, en voor andermans dorpen een minimum aan inwoners
// of alleen inactieve spelers. Eigen dorpen blijven altijd zichtbaar zolang hun laag aan staat.
export function shown(v, r, { layers = {}, minPop = 0, idleOnly = false, growth = {} } = {}) {
  if (!layers[r === 'me' ? 'ours' : r]) return false;
  if (r === 'me' || r === 'ours') return true;
  if (minPop && (Number(v.pop) || 0) < minPop) return false;
  return !idleOnly || activity(growth[v.uid]) === 'idle';
}

export function matches(v, focus) {
  if (!focus) return true;
  if (focus.type === 'tribe') return v.tid === focus.tid;
  return focus.type === 'ally' ? v.aid === focus.aid : v.uid === focus.uid;
}

// Overzicht van wat binnen het kader valt: aantallen per relatie, inactieven en de grootste allianties.
export function viewStats(villages, { rel, box, growth = {}, filter = () => true, top = 5 }) {
  const out = { villages: 0, pop: 0, idle: 0, byRel: {}, allies: [] };
  const allies = new Map();
  for (const v of villages) {
    if (v.x < box.x0 || v.x > box.x1 || v.y < box.y0 || v.y > box.y1) continue;
    const r = rel(v);
    if (!filter(v, r)) continue;
    out.villages++;
    out.pop += Number(v.pop) || 0;
    const k = r === 'me' ? 'ours' : r;
    out.byRel[k] = (out.byRel[k] || 0) + 1;
    if (r !== 'me' && r !== 'ours' && activity(growth[v.uid]) === 'idle') out.idle++;
    if (v.aid && v.tid !== 5) {
      const a = allies.get(v.aid) || { aid: v.aid, tag: v.tag, villages: 0, pop: 0, rel: k };
      a.villages++;
      a.pop += Number(v.pop) || 0;
      allies.set(v.aid, a);
    }
  }
  out.allies = [...allies.values()].sort((a, b) => b.villages - a.villages || b.pop - a.pop).slice(0, top);
  return out;
}

// Dagwijzigingen die bij een vak horen: nieuwe dorpen, veroveringen en verdwenen dorpen.
export const PLACE_CHANGES = ['new', 'owner', 'gone'];
export const placeChanges = (changes = []) => changes.filter(c => PLACE_CHANGES.includes(c.type) && Number.isFinite(c.x) && Number.isFinite(c.y));

// Opgaven ouder dan twee dagen: zelfde grens als de troepenlijst.
export const TROOP_STALE_MS = 48 * 3600000;

// Kleur en straal van een opgave op de kaart: aanval, verdediging, gemengd, of verouderd.
export function forceKind(combat, at, now = serverNow()) {
  const stale = now - (Number(at) || 0) > TROOP_STALE_MS;
  if (!combat) return { kind: stale ? 'stale' : 'unk', r: 0.7 };
  const off = Number(combat.off) || 0;
  const defInf = Number(combat.defInf) || 0;
  const defCav = Number(combat.defCav) || 0;
  const def = (defInf + defCav) / 2;
  const kind = off > def * 1.25 ? 'off' : def > off * 1.25 ? 'def' : 'mix';
  const r = 0.58 + Math.min(1.05, Math.log10(1 + off + defInf + defCav) * 0.32);
  return { kind: stale ? 'stale' : kind, r };
}
