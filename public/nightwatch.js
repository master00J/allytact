// Nachtwacht: wie waakt wanneer, waar nog plaats is, en een reeks diensten in één keer. Zonder DOM en opslag.
import { serverNow } from './clock.js';

const HOUR = 3600000, DAY = 24 * HOUR;
export function watchRows(shifts, signups, now = serverNow()) {
  return shifts.map(s => {
    const who = signups.filter(r => r.shiftId === s.id).sort((a, b) => a.at - b.at);
    return { ...s, who, free: Math.max(0, s.seats - who.length), state: s.end <= now ? 'past' : s.start <= now ? 'now' : 'next' };
  }).sort((a, b) => a.start - b.start || a.end - b.end);
}
export const onDuty = (rows, id) => rows.some(r => r.state === 'now' && r.who.some(w => w.memberId === id));
// Diensten voor een aantal nachten: van 22 tot 7 uur in blokken van drie uur geeft per nacht drie diensten.
// day is de eerste dag in servertijd (JJJJ-MM-DD). Wat al voorbij is of al bestaat, valt weg.
export function shiftSeries({ day, nights, from, to, hours, seats, offset = 0, taken = [], now = serverNow() }) {
  const clock = s => { const m = /^(\d\d):(\d\d)$/.exec(s || ''); return m && m[1] < 24 && m[2] < 60 ? (m[1] * 60 + Number(m[2])) * 60000 : NaN; };
  const zero = Date.parse(day + 'T00:00:00Z') - offset * 60000, a = clock(from), z = clock(to), used = new Set(taken.map(s => s.start + ':' + s.end)), out = [];
  if (![zero, a, z].every(Number.isFinite) || !(nights >= 1 && nights <= 14) || !(hours >= 1 && hours <= 12)) return null;
  const end = z > a ? z : z + DAY;
  for (let n = 0; n < nights; n++) for (let t = a; t < end; t += hours * HOUR) {
    const s = { start: zero + n * DAY + t, end: zero + n * DAY + Math.min(end, t + hours * HOUR), seats };
    if (s.end > now && !used.has(s.start + ':' + s.end)) out.push(s);
  }
  return out;
}
