// Leest een gevechts- of verkenningsrapport dat uit Travian is gekopieerd. Het spel zet de tekst in
// de taal van de speler, dus de lezer vertrouwt zo min mogelijk op woorden: dorpen en spelers komen
// uit de openbare dagkaart, troepen zijn rijen van tien of elf getallen. Alles wat de lezer vindt is
// een voorstel; de speler controleert het voorbeeld voordat het wordt opgeslagen.
import { fromLocalInput, pasteText } from './calc.js';

const NUM = /^(?:\d{1,3}(?:[.,]\d{3})+|\d+)$/;
const count = s => Number(s.replace(/[.,]/g, ''));
const tokens = line => line.split(line.includes('\t') ? /\t+/ : /\s+/).map(s => s.trim()).filter(Boolean);
// Buit is wat een aanval meenam, niet wat er in het dorp lag.
const BOUNTY = /bounty|beute|buit|bottino|bot[ií]n|butin|carry|draagvermogen|tragf|capacit/i;
const WALL = /(?:wall|mauer|muur|\bwal\b|palisade|palissade|palizzata|empalizada|muralla|\bmura\b|terrapieno|terrapl[eé]n)[^\d\n]{0,30}?(\d{1,2})(?!\d)/i;

// Een rij met tien eenheden, eventueel gevolgd door de held. Een vraagteken betekent: niet gezien.
export function troopRow(line) {
  const all = tokens(line);
  const start = all.findIndex(tk => NUM.test(tk) || tk === '?');
  if (start < 0) return null;
  const cells = all.slice(start);
  if (cells.length < 10 || cells.length > 11 || !cells.every(tk => NUM.test(tk) || tk === '?')) return null;
  const nums = cells.map(tk => tk === '?' ? 0 : count(tk));
  return { units: nums.slice(0, 10), hero: cells.length === 11 && nums[10] > 0 ? 1 : 0, unknown: cells.includes('?') };
}

function resourceRow(line) {
  if (BOUNTY.test(line) || troopRow(line)) return null;
  const nums = tokens(line).filter(tk => NUM.test(tk));
  return nums.length === 4 ? nums.map(count) : null;
}

// Regels waarop een speler samen met een eigen dorp staat ("Bob uit dorp Bobstad", "Bob from village …").
function headers(lines, villages) {
  const byPlayer = new Map();
  for (const v of villages) {
    const k = String(v.player || '').toLowerCase();
    if (k.length < 2) continue;
    if (!byPlayer.has(k)) byPlayer.set(k, []);
    byPlayer.get(k).push(v);
  }
  const found = [];
  lines.forEach((line, i) => {
    const low = line.toLowerCase();
    const xy = new Set([...line.matchAll(/(-?\d{1,3})\s*\|\s*(-?\d{1,3})/g)].map(m => Number(m[1]) + '|' + Number(m[2])));
    let best = null;
    for (const [name, vs] of byPlayer) {
      if (!low.includes(name)) continue;
      for (const v of vs) {
        const vn = String(v.name || '').toLowerCase();
        const at = xy.has(v.x + '|' + v.y), named = vn.length >= 2 && vn !== name && low.includes(vn);
        if (!at && !named) continue;
        const score = (at ? 2 : 0) + (named ? 1 + vn.length / 100 : 0);
        if (!best || score > best.score) best = { v, score, line: i };
      }
    }
    if (best && !found.some(f => f.v === best.v)) found.push(best);
  });
  return found;
}

// Datum van het rapport in servertijd: 2026-12-15 14:02:09, 15.12.26 14:02 of 15/12/2026 14:02:09.
function reportTime(text, tz) {
  const out = [];
  for (const m of text.matchAll(/(\d{4})-(\d{1,2})-(\d{1,2})[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/g)) out.push([m.index, +m[1], +m[2], +m[3], m[4], m[5], m[6]]);
  for (const m of text.matchAll(/(?<![\d.\/])(\d{1,2})([./])(\d{1,2})\2(\d{2}|\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/g)) {
    let [d, mo] = [+m[1], +m[3]];
    if (m[2] === '/' && mo > 12 && d <= 12) [d, mo] = [mo, d];
    const y = m[4].length === 2 ? 2000 + +m[4] : +m[4];
    out.push([m.index, y, mo, d, m[5], m[6], m[7]]);
  }
  return out.sort((a, b) => a[0] - b[0]).map(([at, y, mo, d, h, mi, s]) => {
    const pad = n => String(n).padStart(2, '0');
    const local = y + '-' + pad(mo) + '-' + pad(d) + 'T' + pad(h) + ':' + mi + ':' + (s || '00');
    const ms = mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && +h < 24 ? fromLocalInput(local, tz) : NaN;
    return { at, ms };
  }).filter(r => Number.isFinite(r.ms));
}

const sumUnits = rows => rows.reduce((n, r) => n + r.units.reduce((a, b) => a + b, 0), 0);

// villages: dorpen uit de dagkaart ({x,y,name,player,uid,tid,aid}). ours(v): hoort het dorp bij de alliantie?
export function parseReport(text, { villages = [], ours = () => false, tz = 0 } = {}) {
  const raw = pasteText(text);
  const lines = raw.split('\n');
  const rows = [];
  lines.forEach((line, i) => { const r = troopRow(line); if (r) rows.push({ ...r, i }); });
  const heads = headers(lines, villages);
  const [att, def] = heads;
  const between = (from, to) => rows.filter(r => (!from || r.i > from.line) && (!to || r.i < to.line));
  let attRows, defRows;
  if (att && def) { attRows = between(att, def); defRows = between(def, heads[2]); }
  else { attRows = rows.slice(0, 2); defRows = rows.slice(2); }
  // Het doelwit is de partij die niet bij de alliantie hoort; zonder duidelijkheid het verdedigende dorp.
  let side = 'home', target = def?.v || null;
  if (att && !ours(att.v) && def && ours(def.v)) { side = 'army'; target = att.v; }
  if (target && ours(target)) target = null;
  const seen = side === 'army' ? attRows[0] : defRows[0];
  // Bij de verdediger volgen op troepen en verliezen de rijen van versterkingen.
  const extra = side === 'home' ? sumUnits(defRows.slice(2).filter((_, k) => k % 2 === 0)) : 0;
  // De uitkomst van een verkenning staat in de tabel van de aanvaller, dus zoek vanaf de eerste kop.
  const after = att ? lines.slice(att.line) : lines;
  let res = null, wall = null;
  for (const line of after) {
    if (!res) res = resourceRow(line);
    const w = WALL.exec(line);
    if (wall == null && w && +w[1] <= 20) wall = +w[1];
  }
  const times = reportTime(raw, tz);
  const before = att ? times.filter(t => t.at < lines.slice(0, att.line).join('\n').length) : [];
  const when = (before.length ? before[before.length - 1] : times[0])?.ms ?? null;
  return {
    target, side, attacker: att?.v || null, defender: def?.v || null,
    units: seen && !seen.unknown ? seen.units : null, hero: seen && !seen.unknown ? seen.hero : 0, unknown: !!seen?.unknown,
    extra, res: res && { wood: res[0], clay: res[1], iron: res[2], crop: res[3] }, wall,
    kind: res || wall != null || seen?.unknown ? 'scout' : rows.length ? 'battle' : 'manual',
    seen: when, rows: rows.length
  };
}
