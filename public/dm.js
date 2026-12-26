// Privéberichten: gesprekken, ongelezen en de delen van een bericht. Zonder scherm, zodat de tests ermee kunnen rekenen.
export const peerOf = (m, me) => m.by === me ? m.to : m.by;

// Alle gesprekken van dit lid, het laatste bovenaan. seen zijn de leesmarkeringen die dit lid mag zien: de eigen en die van
// de ander over dit gesprek.
export function threads(dms, seen, me) {
  const map = new Map();
  for (const m of dms) {
    const peer = peerOf(m, me);
    if (m.by !== me && m.to !== me) continue;
    if (!map.has(peer)) map.set(peer, { peer, rows: [] });
    map.get(peer).rows.push(m);
  }
  const mark = (by, peer) => seen.find(s => s.by === by && s.peer === peer)?.upto || 0;
  return [...map.values()].map(c => {
    c.rows.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    const upto = mark(me, c.peer), read = mark(c.peer, me), mine = c.rows.filter(m => m.by === me && m.at <= read);
    return { ...c, last: c.rows.at(-1), unread: c.rows.filter(m => m.by === c.peer && m.at > upto).length, readId: mine.at(-1)?.id || '' };
  }).sort((a, b) => b.last.at - a.last.at);
}

// Een bericht in stukken: gewone tekst, een webadres of coördinaten zoals (12|-7).
export function pieces(body) {
  const out = [], re = /(https?:\/\/[^\s<>"']+)|\(?(-?\d{1,3})\s*\|\s*(-?\d{1,3})\)?/g;
  let at = 0;
  for (const m of String(body).matchAll(re)) {
    let raw = m[0], part;
    if (m[1]) {
      // Leestekens aan het eind horen bij de zin, niet bij het adres.
      raw = raw.replace(/[.,;:!?)\]]+$/, '');
      part = { link: raw };
    } else if (Math.abs(m[2]) <= 200 && Math.abs(m[3]) <= 200) part = { x: Number(m[2]), y: Number(m[3]), text: raw };
    else continue;
    if (m.index > at) out.push({ text: body.slice(at, m.index) });
    out.push(part);
    at = m.index + raw.length;
  }
  if (at < body.length) out.push({ text: body.slice(at) });
  return out;
}

// Zet berichten in blokken: een nieuwe dag krijgt een kop, en wat dezelfde persoon kort na elkaar stuurt hoort bij elkaar.
export function blocks(rows, tz = 0, gap = 300000) {
  const day = ms => new Date(ms + tz * 60000).toISOString().slice(0, 10), out = [];
  for (const m of rows) {
    const prev = out.at(-1), date = day(m.at), last = prev?.rows.at(-1);
    if (prev && prev.date === date && prev.by === m.by && m.at - last.at < gap) prev.rows.push(m);
    else out.push({ date, first: prev?.date !== date, by: m.by, rows: [m] });
  }
  return out;
}
