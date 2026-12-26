// Evaluatie van operaties, de tellingen van het hele seizoen en het archief na afloop. Zonder DOM en zonder opslag:
// de server telt mee voordat hij oude onderdelen opruimt, en het dashboard rekent met dezelfde regels.
export const RESULTS = ['gelukt', 'deels', 'mislukt'];
export const TALLY = ['def', 'units', 'crop', 'waves', 'res', 'hours'];
export const strikeKey = o => o.group || o.id;
const HOUR = 3600000, sum = r => ['wood', 'clay', 'iron', 'crop'].reduce((n, k) => n + (Number(r[k]) || 0), 0);

// De feiten van een operatie: alle doelen met dezelfde groep, en de golven daarheen.
export function opFacts(key, ops, parts) {
  const own = ops.filter(o => strikeKey(o) === key).sort((a, b) => a.landing - b.landing);
  if (!own.length) return null;
  const ids = new Set(own.map(o => o.id)), waves = parts.filter(p => ids.has(p.opId)), people = {};
  for (const p of waves) { const r = people[p.memberId || p.by] ||= [0, 0]; r[0]++; if (p.sent) r[1]++; }
  const drilled = waves.filter(p => p.drillSend && p.drill);
  return { name: own[0].name, landing: own[0].landing, secret: own.some(o => o.secret), kinds: own.map(o => o.kind || '').slice(0, 40), targets: own.slice(0, 40).map(o => [o.tx, o.ty, String(o.target || '').slice(0, 40)]),
    waves: waves.length, sent: waves.filter(p => p.sent).length, ready: waves.filter(p => p.ready).length, back: own.reduce((n, o) => n + (o.out?.length || 0), 0),
    drilled: drilled.length, sharp: drilled.filter(p => Math.abs(p.drill - p.drillSend) <= 3000).length, people };
}
// Eén onderdeel bij de stand van een lid optellen. Alleen wat echt verstuurd is, telt.
export function tally(members, col, r) {
  const id = r.memberId || r.by, add = more => { const row = members[id] ||= {}; for (const [k, n] of Object.entries(more)) if (n) row[k] = (row[k] || 0) + n; };
  if (!id) return;
  if (col === 'defense_resp' && r.sent) add({ def: 1, units: Number(r.units) || 0, crop: Number(r.crop) || 0 });
  else if (col === 'ops_part' && r.sent) add({ waves: 1 });
  else if (col === 'respledge' && (r.sent || r.received)) add({ res: sum(r) });
  else if (col === 'shift_in' && r.hours) add({ hours: r.hours });
}
// De stand van het seizoen: wat al is opgeruimd plus wat er nu nog staat.
export function seasonStats(list, now = Date.now()) {
  const kept = list('season').find(r => r.id === 'stats') || {}, members = Object.fromEntries(Object.entries(kept.members || {}).map(([k, r]) => [k, { ...r }]));
  for (const col of ['defense_resp', 'ops_part', 'respledge']) for (const r of list(col)) tally(members, col, r);
  const shifts = new Map(list('shifts').map(s => [s.id, s]));
  for (const r of list('shift_in')) { const s = shifts.get(r.shiftId); if (s?.end <= now) tally(members, 'shift_in', { ...r, hours: (s.end - s.start) / HOUR }); }
  return { since: kept.since || null, members, calls: (kept.calls || 0) + list('defense').length, attacked: kept.attacked || 0 };
}
// Aanvallen op ons, per speler: wat al is opgeruimd plus de oproepen die nog openstaan.
export const hitOf = d => ({ t: d.arrival, ...(d.ax != null ? { ax: d.ax, ay: d.ay } : {}), x: d.x, y: d.y, m: d.memberId || d.by, w: d.waves || 1, k: d.kind || '' });
export const foeId = d => d.uid ? 'u' + d.uid : 'n' + [...String(d.player || '').trim().toLowerCase()].reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261).toString(36);
