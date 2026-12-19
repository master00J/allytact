// Wereldcijfers uit de openbare dagkaarten: statistieken, veroveringen, allianties, volglijst en regio's.
// Rekent alleen; de weergave staat in worldview.js. Gedeeld door het dashboard en de tests.
import { dist } from './calc.js';

// Zoektabellen op vak, speler, alliantie en naam. Een rij van de dagkaart: [x, y, volk, dorp-id, dorp,
// speler-id, speler, alliantie-id, tag, inwoners, hoofddorp, regio?, punten?]. Regio en punten staan
// alleen op speciale werelden in de kaart.
export function indexWorld(w) {
  const byUid = new Map(), byXY = new Map(), byAid = new Map(), byName = new Map();
  for (const [x, y, tid, vid, name, uid, player, aid, tag, pop, cap, region, vp] of w.villages) {
    const v = { x, y, tid, vid, name, uid, player, aid, tag, pop, cap };
    if (region) { v.region = region; v.vp = Number(vp) || 0; }
    byXY.set(x + '|' + y, v);
    let p = byUid.get(uid);
    if (!p) { p = { uid, player, tid, aid, tag, pop: 0, villages: [] }; byUid.set(uid, p); byName.set(String(player).toLowerCase(), p); }
    p.pop += pop;
    p.villages.push(v);
    if (cap) p.cap = v;
    if (aid) {
      let al = byAid.get(aid);
      if (!al) { al = { aid, tag, pop: 0, players: new Set(), villages: [] }; byAid.set(aid, al); }
      al.pop += pop; al.players.add(uid); al.villages.push(v);
    }
  }
  return { byUid, byXY, byAid, byName };
}

const sum = (xs, f) => xs.reduce((n, x) => n + f(x), 0);

// Wereldtotalen van vandaag (zonder Nataren) met het verschil tot gisteren en een week terug.
export function worldNow(idx) {
  let villages = 0, pop = 0;
  const players = new Set(), allies = new Set();
  for (const v of idx.byXY.values()) {
    if (v.tid === 5) continue;
    villages++; pop += Number(v.pop) || 0; players.add(v.uid);
    if (v.aid) allies.add(v.aid);
  }
  return { villages, players: players.size, alliances: allies.size, pop };
}
export function worldTrend(hist, today) {
  const rows = (hist?.trend || []).filter(r => r[0] <= today).map(([day, villages, players, alliances, pop]) => ({ day, villages, players, alliances, pop }));
  return rows;
}
// Verschil tussen nu en de rij van een eerdere dag (of null als die dag ontbreekt).
export function delta(now, rows, daysBack, today) {
  const target = new Date(Date.parse(today + 'T00:00:00Z') - daysBack * 86400000).toISOString().slice(0, 10);
  const row = rows.find(r => r.day === target) || (daysBack > 1 ? rows.find(r => r.day >= target && r.day < today) : null);
  if (!row) return null;
  return { from: row.day, villages: now.villages - row.villages, players: now.players - row.players, alliances: now.alliances - row.alliances, pop: now.pop - row.pop };
}

// Allianties met inwoners, dorpen en leden, en de groei sinds gisteren en sinds ongeveer een week.
export function allyRows(idx, allyHist = {}) {
  const rows = [];
  for (const a of idx.byAid.values()) {
    if (!a.aid || a.villages.every(v => v.tid === 5)) continue;
    const h = allyHist[a.aid] || [];
    rows.push({
      aid: a.aid, tag: a.tag, pop: a.pop, villages: a.villages.length, members: a.players.size,
      d1: h[0] == null ? null : a.pop - h[0], v1: h[1] == null ? null : a.villages.length - h[1],
      d7: h[2] == null ? null : a.pop - h[2], v7: h[3] == null ? null : a.villages.length - h[3]
    });
  }
  return rows.sort((p, q) => q.pop - p.pop || p.aid - q.aid);
}

// Spelers met inwoners, dorpen en groei (d1, d3 uit de dagkaarten).
export function playerRows(idx, growth = {}) {
  const rows = [];
  for (const p of idx.byUid.values()) {
    if (p.tid === 5) continue;
    const g = growth[p.uid] || {};
    rows.push({ uid: p.uid, player: p.player, tag: p.tag, aid: p.aid, tid: p.tid, pop: p.pop, villages: p.villages.length, d1: g.d1 ?? null, d3: g.d3 ?? null, still: g.still || 0 });
  }
  return rows.sort((a, b) => b.pop - a.pop || a.uid - b.uid);
}

// Veroveringen als objecten. Rij: [dag, x, y, dorp, uid, speler, aid, tag, oudUid, oudeSpeler, oudAid, oudeTag].
export const conquestList = (hist) => (hist?.conquests || []).map(([day, x, y, village, uid, name, aid, tag, fromUid, fromName, fromAid, fromTag]) =>
  ({ day, x, y, village, uid, name, aid, tag, fromUid, fromName, fromAid, fromTag }));

// Winst en verlies per alliantie over de laatste dagen. Een dorp dat binnen dezelfde alliantie van
// eigenaar wisselt telt als intern, niet als winst of verlies.
export function conquestTotals(list, { since = '' } = {}) {
  const by = new Map();
  const row = (aid, tag) => {
    let r = by.get(aid);
    if (!r) { r = { aid, tag, gained: 0, lost: 0, internal: 0 }; by.set(aid, r); }
    if (tag) r.tag = tag;
    return r;
  };
  for (const c of list) {
    if (c.day < since) continue;
    if (c.aid && c.aid === c.fromAid) { row(c.aid, c.tag).internal++; continue; }
    if (c.aid) row(c.aid, c.tag).gained++;
    if (c.fromAid) row(c.fromAid, c.fromTag).lost++;
  }
  return [...by.values()].map(r => ({ ...r, net: r.gained - r.lost })).sort((a, b) => b.gained + b.lost - (a.gained + a.lost) || b.net - a.net);
}

// Profiel van één alliantie: leden, volken, het midden van haar gebied, spreiding en de afstand tot ons.
export function allyProfile(idx, aid, { growth = {}, ours = [] } = {}) {
  const a = idx.byAid.get(Number(aid));
  if (!a) return null;
  const members = [...a.players].map(uid => idx.byUid.get(uid)).filter(Boolean).map(p => {
    const g = growth[p.uid] || {};
    return { uid: p.uid, player: p.player, tid: p.tid, pop: p.pop, villages: p.villages.length, d1: g.d1 ?? null, d3: g.d3 ?? null, still: g.still || 0, cap: p.cap || p.villages[0] };
  }).sort((x, y) => y.pop - x.pop);
  const vs = a.villages;
  const cx = Math.round(sum(vs, v => v.x) / vs.length), cy = Math.round(sum(vs, v => v.y) / vs.length);
  const center = { x: cx, y: cy };
  const radius = vs.length ? Math.max(...vs.map(v => dist(v, center))) : 0;
  const tribes = {};
  for (const m of members) tribes[m.tid] = (tribes[m.tid] || 0) + 1;
  let nearest = null;
  for (const o of ours) for (const v of vs) { const d = dist(o, v); if (!nearest || d < nearest.d) nearest = { d, from: o, to: v }; }
  const idle = members.filter(m => m.still >= 3).length;
  return { aid: a.aid, tag: a.tag, pop: a.pop, villages: vs.length, members, center, radius, tribes, nearest, idle,
    box: { x0: Math.min(...vs.map(v => v.x)), x1: Math.max(...vs.map(v => v.x)), y0: Math.min(...vs.map(v => v.y)), y1: Math.max(...vs.map(v => v.y)) } };
}

// Gebeurtenissen voor een gevolgde speler of alliantie: nieuwe dorpen, veroveringen, verlies,
// wisselen van alliantie, naamswijziging en stilstand. Uit de dagwijzigingen en het veroveringslog.
export const WATCH_EVENTS = ['new', 'took', 'lost', 'gone', 'joined', 'left', 'renamed', 'idle', 'idleMany', 'shrink'];
export function watchEvents(w, { changes = [], conquests = [], growth = {}, idx, today = '' } = {}) {
  const out = [];
  const isP = w.kind === 'player', id = Number(isP ? w.uid : w.aid);
  const mine = (uid, aid) => isP ? uid === id : aid === id;
  for (const c of conquests) {
    if (mine(c.uid, c.aid) && !mine(c.fromUid, c.fromAid)) out.push({ type: 'took', day: c.day, x: c.x, y: c.y, village: c.village, who: c.name, other: c.fromName, otherTag: c.fromTag });
    else if (mine(c.fromUid, c.fromAid) && !mine(c.uid, c.aid)) out.push({ type: 'lost', day: c.day, x: c.x, y: c.y, village: c.village, who: c.fromName, other: c.name, otherTag: c.tag });
  }
  for (const c of changes) {
    if (c.type === 'new' && mine(c.uid, c.aid)) out.push({ type: 'new', day: today, x: c.x, y: c.y, village: c.village, who: c.name });
    else if (c.type === 'gone' && mine(c.uid, c.aid)) out.push({ type: 'gone', day: today, x: c.x, y: c.y, village: c.village, who: c.name });
    else if (c.type === 'alliance') {
      if (isP && c.uid === id) out.push({ type: c.aid ? 'joined' : 'left', day: today, who: c.name, tag: c.aid ? c.tag : c.otherTag });
      else if (!isP && c.aid === id) out.push({ type: 'joined', day: today, who: c.name, tag: c.tag });
      else if (!isP && c.otherAid === id) out.push({ type: 'left', day: today, who: c.name, tag: c.otherTag });
    } else if (c.type === 'name' && isP && c.uid === id) out.push({ type: 'renamed', day: today, who: c.name, other: c.otherName });
  }
  // Stilstand: bij een speler één melding, bij een alliantie één samenvatting voor alle leden.
  if (isP) {
    const g = growth[id], who = idx?.byUid.get(id)?.player || '';
    if (g?.still === 3) out.push({ type: 'idle', day: today, who, n: 3 });
    else if (g?.d1 < 0) out.push({ type: 'shrink', day: today, who, n: g.d1 });
  } else {
    const idle = [...(idx?.byAid.get(id)?.players || [])].filter(uid => growth[uid]?.still === 3);
    if (idle.length === 1) out.push({ type: 'idle', day: today, who: idx.byUid.get(idle[0])?.player || '', n: 3 });
    else if (idle.length > 1) out.push({ type: 'idleMany', day: today, who: '', n: idle.length });
  }
  return out.sort((a, b) => (b.day || '').localeCompare(a.day || '') || WATCH_EVENTS.indexOf(a.type) - WATCH_EVENTS.indexOf(b.type));
}

// Regio's op speciale werelden: per regio de inwoners, dorpen en punten, met de aandelen per alliantie.
export function regionRows(idx, ownAid = 0) {
  const by = new Map();
  for (const v of idx.byXY.values()) {
    if (!v.region) continue;
    let r = by.get(v.region);
    if (!r) { r = { name: v.region, pop: 0, villages: 0, vp: 0, allies: new Map(), x: 0, y: 0 }; by.set(v.region, r); }
    const pop = Number(v.pop) || 0;
    r.pop += pop; r.villages++; r.vp += Number(v.vp) || 0; r.x += v.x; r.y += v.y;
    if (v.aid && v.tid !== 5) {
      const a = r.allies.get(v.aid) || { aid: v.aid, tag: v.tag, pop: 0, villages: 0, vp: 0 };
      a.pop += pop; a.villages++; a.vp += Number(v.vp) || 0;
      r.allies.set(v.aid, a);
    }
  }
  return [...by.values()].map(r => {
    const allies = [...r.allies.values()].sort((a, b) => b.pop - a.pop).map(a => ({ ...a, share: r.pop ? a.pop / r.pop : 0 }));
    const own = allies.find(a => a.aid === ownAid) || null;
    const rank = own ? allies.indexOf(own) + 1 : 0;
    // Aantal inwoners dat de eigen alliantie nog nodig heeft om de leider in die regio in te halen.
    const gap = allies[0] && (!own || allies[0].aid !== ownAid) ? allies[0].pop - (own?.pop || 0) + 1 : 0;
    return { name: r.name, pop: r.pop, villages: r.villages, vp: r.vp, center: { x: Math.round(r.x / r.villages), y: Math.round(r.y / r.villages) }, allies, own, rank, gap };
  }).sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name));
}
