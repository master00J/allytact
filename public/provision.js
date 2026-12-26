// Dezelfde invoercontrole in de browser en bij het opslaan. Geen spel- of DOM-afhankelijkheden.
import { serverNow } from './clock.js';
import { ROUTE_EVERY } from './policy.js';

export const HOUR = 3600000;
export const WINDOW = 7 * 24 * HOUR;
export const MAX_LOADS = 64;
export const RESOURCES = ['wood', 'clay', 'iron', 'crop'];
const whole = (n, min = 0, max = 1e9) => Number.isSafeInteger(n) && n >= min && n <= max;
const fields = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => keys.includes(k));
const playerKey = name => name.trim().normalize('NFKC').toLowerCase();
const loadKey = row => JSON.stringify([Math.floor(row.arrival / 1000), playerKey(row.player), ...RESOURCES.map(k => row[k] ?? 0)]);

function loadError(row, at, seen) {
  if (!fields(row, ['arrival', 'player', ...RESOURCES]) || typeof row.player !== 'string' ||
    row.player.length > 40 || row.player !== row.player.trim() || /[<>;\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(row.player)) return 'format';
  if (!whole(row.arrival, at + 1, at + WINDOW)) return 'arrival';
  if (!RESOURCES.every(k => !(k in row) || whole(row[k])) || !RESOURCES.some(k => row[k] > 0)) return 'cargo';
  const key = loadKey(row);
  if (seen.has(key)) return 'duplicate';
  seen.add(key);
  return null;
}

export function provisionError(p, now = serverNow()) {
  if (!fields(p, ['at', 'stock', 'max', 'net', 'buffer', 'incoming'])) return 'format';
  if (!whole(p.at, Math.max(1, now - WINDOW), now)) return 'time';
  if (!whole(p.max, 1) || !whole(p.stock, 0, p.max) || !whole(p.net, -1e9) || !whole(p.buffer, 0, p.max)) return 'amounts';
  if (!Array.isArray(p.incoming) || p.incoming.length > MAX_LOADS) return 'limit';
  const seen = new Set();
  for (const row of p.incoming) {
    const error = loadError(row, p.at, seen);
    if (error) return error;
  }
  return null;
}

// Strikte kalendercontrole: JavaScript zou bijvoorbeeld 31 april naar 1 mei verschuiven.
// Zonder datum geldt het eerstvolgende tijdstip na de meting, ook over middernacht.
export function serverTime(input, offset = 0, after) {
  const m = /^(?:(\d{4}-\d{2}-\d{2})[T ])?(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(input);
  if (!m || (!m[1] && !Number.isFinite(after))) return NaN;
  const shift = offset * 60000;
  const day = m[1] || new Date(after + shift).toISOString().slice(0, 10);
  const stamp = `${day}T${m[2].padStart(2, '0')}:${m[3]}:${m[4] || '00'}`;
  const local = Date.parse(stamp + 'Z');
  if (!Number.isFinite(local) || new Date(local).toISOString().slice(0, 19) !== stamp) return NaN;
  const result = local - shift;
  return !m[1] && result <= after ? result + 24 * HOUR : result;
}

// Eén regel per vracht: [YYYY-MM-DD ]HH:mm[:ss] graan ; speler
// of alle vier bedragen in spelvolgorde. Geen losse getallen uit vrije tekst raden.
export function parseIncoming(text, at, offset = 0) {
  const incoming = [], seen = new Set();
  if (typeof text !== 'string' || text.length > 12000) return { error: 'limit' };
  const lines = text.split(/\r\n?|\n/);
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line) continue;
    if (incoming.length === MAX_LOADS) return { error: 'limit', line: i + 1 };
    const match = /^((?:\d{4}-\d{2}-\d{2}[ T])?\d{1,2}:\d{2}(?::\d{2})?)[\s;]+(\d+(?:[\s;]+\d+){3}|\d+)(?:[ ]*[;\t][ ]*([^;\t]+))?$/.exec(line);
    if (!match || /[;\t] *[;\t]/.test(line)) return { error: 'format', line: i + 1 };
    const numbers = match[2].split(/[\s;]+/).map(Number);
    const row = { arrival: serverTime(match[1], offset, at), player: (match[3] || '').trim() };
    if (numbers.length === 1 && /^[+-]?[\d., ]+$/.test(row.player)) return { error: 'format', line: i + 1 };
    if (numbers.length === 1) row.crop = numbers[0];
    else RESOURCES.forEach((k, index) => { row[k] = numbers[index]; });
    const error = loadError(row, at, seen);
    if (error) return { error, line: i + 1 };
    incoming.push(row);
  }
  return { incoming };
}

// Reken in graan × milliseconden per uur, zodat een tussentijdse afronding geen
// vroegere leegloop geeft. Na een tekort wordt graan niet met een schuld verrekend.
// Een tweede voorraad krijgt precies op tijd de minimale aanvulling tot de buffer.
export function forecast(p, now, end, deadline = null) {
  if (now < p.at || end <= now) throw new RangeError('time');
  const rows = new Map([[now, []], [end, []]]);
  for (const row of p.incoming) {
    if (row.arrival <= p.at) continue; // al in de meting
    if (!rows.has(row.arrival)) rows.set(row.arrival, []);
    rows.get(row.arrival).push(row);
  }
  const cap = p.max * HOUR, buffer = p.buffer * HOUR, burn = -p.net;
  let stock = p.stock * HOUR, supported = 0, last = p.at;
  let shortage = 0, overflow = 0, extra = 0, emptyAt = null, bufferAt = null;
  let present, final, pastShortage = 0, pastOverflow = 0;
  const timeline = [];
  const crossing = (time, amount) => time + Math.ceil(Math.max(0, amount) / burn);
  for (const [at, loads] of [...rows].sort(([a], [b]) => a - b)) {
    const cargo = loads.reduce((n, r) => n + (r.crop || 0), 0) * HOUR;
    const delta = (at - last) * p.net;
    const before = Math.min(cap, Math.max(0, stock + delta));
    const missing = Math.max(0, -stock - delta);
    const spilled = Math.max(0, stock + delta - cap) + Math.max(0, before + cargo - cap);
    const dry = missing > 0 ? crossing(last, stock) : null;
    // Een vracht precies op het nulpunt voorkomt een onderbreking.
    if (last >= now && burn > 0 && (missing > 0 || (!before && !cargo))) emptyAt ??= crossing(last, stock);
    if (at > now && at <= end) {
      shortage += missing;
      overflow += spilled;
      if (supported + delta < buffer) {
        bufferAt ??= crossing(last, supported - buffer);
        extra += buffer - supported - delta;
      }
      supported = Math.min(cap, Math.max(buffer, supported + delta) + cargo);
    }
    stock = Math.min(cap, before + cargo);
    if (at <= now) {
      pastShortage += missing;
      pastOverflow += spilled;
      if (at === now) {
        present = stock / HOUR;
        supported = Math.max(buffer, stock);
        extra = supported - stock;
        if (extra) bufferAt = now;
      }
    }
    if (at === end) final = stock / HOUR;
    if (at <= end) timeline.push({
      at, loads, before: before / HOUR, stock: stock / HOUR, dry, shortage: missing / HOUR,
      overflow: spilled / HOUR, late: !!cargo && missing > 0, afterDeadline: !!deadline && at > deadline && loads.length > 0
    });
    last = at;
  }
  // Ook de bekende vrachten ná de gekozen horizon beïnvloeden de echte leeglooptijd.
  if (burn > 0) emptyAt ??= crossing(last, stock);
  return {
    present, final, emptyAt, bufferAt, timeline, extra: Math.ceil(extra / HOUR),
    shortage: shortage / HOUR, overflow: overflow / HOUR,
    pastShortage: pastShortage / HOUR, pastOverflow: pastOverflow / HOUR
  };
}

// Per dorp de nieuwste bruikbare meting: hoeveel graan er nu ligt en wanneer het op is. Voor de verdediging en het
// oorlogsscherm. Een meting van meer dan twee uur oud telt als onzeker, een week oud telt niet meer.
export function cropStates(rows, now = serverNow()) {
  const out = new Map();
  for (const r of rows) {
    const p = r.provision;
    if (!p || r.x == null || r.y == null || ['gestopt', 'klaar'].includes(r.status) || now < p.at || now - p.at > WINDOW) continue;
    const key = r.x + '|' + r.y;
    if (out.get(key)?.at >= p.at) continue;
    const { present, emptyAt } = forecast(p, now, now + 24 * HOUR);
    out.set(key, { r, x: r.x, y: r.y, at: p.at, present, net: p.net, max: p.max, emptyAt, old: now - p.at > 2 * HOUR });
  }
  return out;
}

// Alleen de eerste rit van een ingestelde aankomstroute heeft een opgegeven tijd.
// Bij losse verzoeken: verzendmarkering + zelf ingevulde reistijd, nooit een gok
// op basis van afstand, stam, vertrek van een nog niet verzonden belofte, enz.
export function timedPlan(col, rows, now, end, offset = 0) {
  const loads = [];
  for (const r of rows) {
    if (!(r.crop > 0)) continue;
    if (col === 'resreq') {
      if (!r.sent || r.received || !r.sentAt || !r.exact || r.sentAt > now) continue;
      const arrival = r.sentAt + 1000 * r.exact;
      if (arrival > now && arrival <= end) loads.push({ arrival, crop: r.crop });
    } else if (r.active && r.mode === 'deliver' && ROUTE_EVERY.includes(r.every)) {
      const step = r.every * HOUR;
      const anchor = (r.hour * 60 + r.minute - offset) * 60000;
      const first = anchor + (Math.floor((now - anchor) / step) + 1) * step;
      for (let arrival = first; arrival <= end; arrival += step) loads.push({ arrival, crop: r.crop });
    }
  }
  return loads;
}

// Gescheiden bronnen en exclusieve statussen: een ontvangen toezegging is geen
// tweede verzending. Gemelde vracht kan een route of belofte zijn, dus nooit optellen.
export function contributions(col, rows, incoming = []) {
  const groups = new Map();
  function count(key, player, state, row, factor = 1) {
    const id = JSON.stringify([state, key]);
    if (!groups.has(id)) groups.set(id, { player, state, wood: 0, clay: 0, iron: 0, crop: 0 });
    const group = groups.get(id);
    for (const k of RESOURCES) group[k] += (row[k] || 0) * factor;
  }
  for (const row of rows) {
    const owner = row.memberId || row.by;
    if (col === 'supply') count(owner, owner, row.active ? 'active' : 'planned', row, row.times * 24 / row.every);
    else count(owner, owner, row.received ? 'received' : row.sent ? 'sent' : 'pledged', row);
  }
  for (const row of incoming) count(playerKey(row.player), row.player, 'reported', row);
  return [...groups.values()];
}
