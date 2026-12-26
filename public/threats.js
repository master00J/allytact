// Alleen ingevulde spelgegevens; geen HTTP, DOM of opslag. De server gebruikt dezelfde invoerregels.
import { serverNow } from './clock.js';
export const HERO_FIELDS = ['xp', 'level', 'equipment'];
const normal = s => String(s ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const unsafe = /[<>]|&(?:lt|gt|#0*6[02]|#x0*3[ce]);|(?:https?|javascript|data):|www\.|@[^\s@.]+\.\S+|(?:^|[\W_])(?:password|passwd|pwd|wachtwoord|passwort|contraseña|cookie|auth(?:orization)?|bearer|token|session(?:[_-]?id)?|phpsessid|sid|api[-_ ]?key|secret)\b|[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/i;
export function isThreatText(s) {
  return typeof s === 'string' && !unsafe.test(s) && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s);
}

const labels = {
  player: ['speler', 'player', 'spieler', 'giocatore', 'jugador'],
  xp: ['xp', 'exp', 'ervaring', 'ervaringspunten', 'experience', 'experience points', 'erfahrung', 'erfahrungspunkte', 'esperienza', 'experiencia'],
  level: ['level', 'lvl', 'niveau', 'stufe', 'livello', 'nivel'],
  equipment: ['uitrusting', 'equipment', 'gear', 'ausrüstung', 'equipaggiamento', 'equipo', 'equipamiento']
};
// Alleen benoemde velden overnemen. Onbekende regels en de oorspronkelijke tekst gaan niet mee.
export function parseHero(text) {
  const raw = String(text ?? '').replace(/[\u200b-\u200f]/g, '');
  if (raw.length > 4000 || unsafe.test(raw)) return null;
  const out = {};
  for (const line of raw.split(/[\r\n;]+/)) {
    const pair = /^([^:=\t]+)[:=\t]+(.+)$/.exec(line.trim());
    if (!pair) continue;
    const field = Object.keys(labels).find(k => labels[k].includes(normal(pair[1])));
    if (!field) continue;
    let value = pair[2].trim();
    if (field === 'xp' || field === 'level') {
      if (!/^(?:\d+|\d{1,3}(?:[., \u00a0\u202f]\d{3})+)$/.test(value)) return null;
      value = Number(value.replace(/\D/g, ''));
      if (value > (field === 'xp' ? 1e9 : 100)) return null;
    } else if (!value || !isThreatText(value) || value.length > (field === 'player' ? 40 : 180)) return null;
    if (field in out && out[field] !== value) return null;
    out[field] = value;
  }
  return HERO_FIELDS.some(k => out[k] != null) ? out : null;
}

// Een spelnummer gaat voor de naam, ook bij naamswijziging. Geen deelmatches.
export function samePlayer(a, b) {
  if (a.uid && b.uid) return a.uid === b.uid;
  return !!normal(a.player) && normal(a.player) === normal(b.player);
}

// Vergelijk elk veld met de laatste keer dat juist dat veld is gezien, niet per se de vorige rij.
// Een ontbrekende waarde is geen nul en geen verdwenen uitrusting.
export function heroHistory(rows, now = serverNow()) {
  const snapshots = rows.filter(h => h.seen <= now).sort((a, b) => a.seen - b.seen);
  const ids = new Map(), histories = new Map();
  for (const h of snapshots) if (h.uid) {
    const name = normal(h.player);
    if (!ids.has(name)) ids.set(name, h.uid);
    else if (ids.get(name) !== h.uid) ids.set(name, null);
  }
  const key = h => h.uid || ids.get(normal(h.player)) || normal(h.player);
  const last = new Map(), events = [];
  for (const h of snapshots) {
    const id = key(h);
    if (!histories.has(id)) { histories.set(id, []); last.set(id, {}); }
    const known = last.get(id), changes = [];
    for (const field of HERO_FIELDS) {
      const value = h[field];
      if (value == null || value === '') continue;
      const before = known[field];
      if (before && before.seen < h.seen && normal(before[field]) !== normal(value)) {
        changes.push({ field, from: before[field], to: value, since: before.seen });
      }
      known[field] = h;
    }
    const event = { ...h, changes };
    histories.get(id).push(event);
    events.push(event);
  }
  for (const history of histories.values()) history.reverse();
  const forPlayer = player => {
    const name = normal(player.player);
    return histories.get(key(player)) || (!ids.has(name) && histories.get(name)) || [];
  };
  return { events: events.reverse(), players: [...histories.values()].map(history => history[0]), forPlayer };
}

export function originOf(d, idx) {
  const hasXY = [d.ax, d.ay].every(v => Number.isInteger(v) && Math.abs(v) <= 200);
  const village = hasXY && idx?.byXY?.get(d.ax + '|' + d.ay);
  const player = d.attacker?.trim() || village?.player || '';
  const conflict = !!village?.player && normal(village.player) !== normal(player);
  const uid = (!conflict && village?.uid) || idx?.byName?.get(normal(player))?.uid;
  return { player, uid, conflict, tx: d.x, ty: d.y, ...(hasXY ? { x: d.ax, y: d.ay } : {}) };
}

// intel beschrijft het andere dorp (thuis of uitgaand leger), niet het doel van onze oproep.
// Zonder vertrekcoördinaten is alleen een vermelding op spelersniveau verantwoord.
export function matchesOrigin(report, origin) {
  if (report.x === origin.tx && report.y === origin.ty) return false;
  if (origin.x == null) return samePlayer(origin, report);
  if (report.x !== origin.x || report.y !== origin.y) return false;
  if (origin.conflict && !report.player && !report.uid) return false;
  if (origin.uid && report.uid) return origin.uid === report.uid;
  return !origin.player || !report.player || samePlayer(origin, report);
}

export function reportFilter(rows, { folder = null, kind, side, query } = {}, extra = () => '') {
  const words = normal(query).replace(/−/g, '-').replace(/\(?(-?\d+)\s*\|\s*(-?\d+)\)?/g, '$1|$2').split(' ').filter(Boolean);
  return rows.filter(i => {
    if (folder != null && (i.folder || '') !== folder || kind && i.kind !== kind || side && i.side !== side) return false;
    if (!words.length) return true;
    const text = normal([i.x + '|' + i.y, i.vName, i.player, i.folder, i.note, i.kind, i.side, extra(i)].join(' '));
    return words.every(w => /^-?\d+\|-?\d+$/.test(w) ? w === i.x + '|' + i.y : text.includes(w));
  });
}

// Zelfde telregels als de oproepkaart: punten vóór oude aantallen, graan apart, ETA inclusief.
export function coverage(d, replies, now, helpValue) {
  let late = 0, missed = 0;
  const timely = replies.filter(r => {
    if (!Number.isFinite(r.eta) || r.eta <= 0 || r.eta > d.arrival) { late++; return false; }
    if (!r.sent && !(r.sendAt >= now)) { missed++; return false; }
    return true;
  });
  const targets = [];
  function count(key, target, value) {
    let total = 0, sent = 0;
    for (const r of timely) {
      const n = value(r) || 0;
      total += n;
      if (r.sent) sent += n;
    }
    targets.push({ key, target, total, sent, missing: Math.max(0, target - total) });
  }
  if (d.needDef > 0) count('points', d.needDef, r => helpValue(r, d.vs || 'mix'));
  else if (d.needUnits > 0) count('units', d.needUnits, r => r.units);
  if (d.needCrop > 0) count('crop', d.needCrop, r => r.crop);
  const incomplete = !targets.length || (['graan', 'beide'].includes(d.need) && !d.needCrop) ||
    (['def', 'beide'].includes(d.need) && !d.needDef && !d.needUnits);
  const status = targets.some(g => g.missing) ? 'short' : incomplete ? 'unknown' :
    targets.some(g => g.sent < g.target) ? 'pledged' : 'sent';
  const next = timely.filter(r => !r.sent).reduce((at, r) => Math.min(at, r.sendAt), Infinity);
  return { targets, status, late, missed, next, timely };
}
// Niet bevestigd en de vertrektijd is voorbij: die hulp telt niet meer mee.
export const missedDeparture = (r, now) => !r.sent && r.sendAt < now;

// Venster vanaf de eerste aankomst, niet vanaf elke volgende (geen ketting van losse oproepen).
// De prioriteit gaat over hulp coördineren; geen voorspelling of een aanval echt is.
export function analyzeIncoming(calls, { now = serverNow(), responses = [], externalHelp = () => [], helpValue, idx } = {}) {
  const groups = new Map(), byCall = new Map();
  for (const r of responses) {
    if (!byCall.has(r.callId)) byCall.set(r.callId, []);
    byCall.get(r.callId).push(r);
  }
  const result = [];
  for (const d of [...calls].sort((a, b) => a.arrival - b.arrival)) {
    const origin = originOf(d, idx);
    const key = d.x + '|' + d.y;
    let cluster = groups.get(key);
    if (!cluster || d.arrival - cluster.first > 60000) {
      cluster = { first: d.arrival, count: 0, waves: 0 };
      groups.set(key, cluster);
    }
    cluster.count++;
    cluster.waves += d.waves || 1;
    const gap = cluster.last == null ? null : d.arrival - cluster.last;
    cluster.last = d.arrival;
    const help = coverage(d, [...(byCall.get(d.id) || []), ...externalHelp(d.id)], now, helpValue);
    result.push({ d, origin, cluster, gap, help });
  }
  for (const row of result) {
    const { d, cluster, help } = row, minutes = (d.arrival - now) / 60000;
    row.priority = minutes <= 0 || d.status === 'gesloten' ? 'past' : help.status === 'sent' ? 'covered' :
      help.status === 'pledged' ? 'check' : minutes <= 15 ? 'urgent' :
      minutes <= 60 || cluster.waves > 1 ? 'high' : 'normal';
  }
  const order = ['urgent', 'high', 'normal', 'check', 'covered', 'past'];
  return result.sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority) || a.d.arrival - b.d.arrival);
}
