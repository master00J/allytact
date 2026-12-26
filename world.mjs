import { requireThat } from './domain.mjs';

export function worldHost(input) {
  const clean=String(input || '').trim().toLowerCase().replace(/^https:\/\//,'').replace(/\/$/,'');
  requireThat(clean.length<150 && /^(?:[a-z0-9][a-z0-9-]{0,40}\.){2,5}travian\.com$/.test(clean),'Gebruik alleen de servernaam van je Travian-wereld, bijvoorbeeld ts8.x1.international.travian.com.');
  return clean;
}

function parseTuple(s, i) {
  const vals = [];
  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ' || ch === ',') { i++; continue; }
    if (ch === ')') break;
    if (ch === "'") {
      let str = '';
      i++;
      while (i < s.length) {
        const c = s[i];
        if (c === '\\') { str += s[i + 1] || ''; i += 2; continue; }
        if (c === "'") { if (s[i + 1] === "'") { str += "'"; i += 2; continue; } i++; break; }
        str += c; i++;
      }
      vals.push(str);
    } else {
      let j = i;
      while (j < s.length && s[j] !== ',' && s[j] !== ')') j++;
      const raw = s.slice(i, j).trim();
      vals.push(raw === 'NULL' ? null : raw === 'TRUE' ? true : raw === 'FALSE' ? false : Number(raw));
      i = j;
    }
  }
  return vals;
}

export function parseMapSql(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const i = line.indexOf('VALUES (');
    if (i < 0) continue;
    const v = parseTuple(line, i + 8);
    if (v.length < 11) continue;
    // id, x, y, volk, dorp-id, dorpnaam, speler-id, speler, alliantie-id, tag, inwoners, regio, hoofddorp, stad, haven, overwinningspunten
    const row = [v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9] || '', v[10], v[12] ? 1 : 0];
    // Alleen speciale werelden hebben regio's; gewone werelden houden de korte rij.
    if (v[11]) row.push(String(v[11]).slice(0, 60), Number(v[15]) || 0);
    out.push(row);
  }
  return out;
}

export function growth(hist, villages, worldDay) {
  const now = {};
  for (const v of villages) now[v[5]] = (now[v[5]] || 0) + v[9];
  const days = Object.keys(hist.days || {}).sort();
  const today = worldDay();
  const back = n => worldDay(Date.now()-n*86400000);
  const d1 = back(1), d3 = back(3), d7 = back(7);
  const out = {};
  for (const uid of Object.keys(now)) {
    const g = { pop: now[uid] };
    if (hist.days[d1]?.[uid] != null) g.d1 = now[uid] - hist.days[d1][uid];
    if (hist.days[d3]?.[uid] != null) g.d3 = now[uid] - hist.days[d3][uid];
    if (hist.days[d7]?.[uid] != null) g.d7 = now[uid] - hist.days[d7][uid];
    let still = 0;
    for (let i = 1; i <= 21 && hist.days[back(i)]?.[uid] === now[uid]; i++) still++;
    g.still = still;
    out[uid] = g;
  }
  return { growth: out, historyDays: days.includes(today) ? days.length : days.length+1 };
}

// Wereldcijfers van één dagkaart, zonder Natarendorpen: dorpen, spelers, allianties en inwoners,
// en per alliantie [inwoners, dorpen, leden].
export function worldTotals(villages) {
  const players = new Set(), allies = {}, members = {};
  let pop = 0, count = 0;
  for (const v of villages) {
    if (v[2] === 5) continue;
    count++; pop += v[9]; players.add(v[5]);
    if (!v[7]) continue;
    const a = allies[v[7]] ||= [0, 0, 0];
    a[0] += v[9]; a[1]++;
    (members[v[7]] ||= new Set()).add(v[5]);
  }
  for (const [aid, set] of Object.entries(members)) allies[aid][2] = set.size;
  return { villages: count, players: players.size, alliances: Object.keys(allies).length, pop, allies };
}

// Bewaar per dag de wereldtotalen en de cijfers per alliantie, en houd een logboek van veroveringen bij.
// changes zijn de wijzigingen ten opzichte van de vorige dagkaart; alleen bij een nieuwe dag tellen ze mee.
export const HISTORY_DAYS = { totals: 90, allies: 21, conquests: 30 };
export function recordHistory(hist, villages, day, changes = [], newDay = true) {
  hist.totals ||= {}; hist.allies ||= {}; hist.conquests ||= []; hist.moves ||= [];
  const tot = worldTotals(villages);
  hist.totals[day] = [tot.villages, tot.players, tot.alliances, tot.pop];
  hist.allies[day] = tot.allies;
  if (newDay) {
    hist.conquests = hist.conquests.filter(c => c[0] !== day);
    for (const c of changes) if (c.type === 'owner') hist.conquests.push([day, c.x, c.y, c.village, c.uid, c.name, c.aid || 0, c.tag || '', c.otherUid || 0, c.otherName || '', c.otherAid || 0, c.otherTag || '']);
  }
  // Wie van alliantie wisselde: [dag, speler-id, van, naar].
  if (newDay) hist.moves = [...hist.moves.filter(m => m[0] !== day), ...changes.filter(c => c.type === 'alliance').map(c => [day, c.uid, c.otherTag || '', c.tag || ''])].slice(-4000);
  for (const k of ['totals', 'allies']) for (const d of Object.keys(hist[k]).sort().slice(0, -HISTORY_DAYS[k])) delete hist[k][d];
  const days = [...new Set(hist.conquests.map(c => c[0]))].sort().slice(-HISTORY_DAYS.conquests);
  hist.conquests = hist.conquests.filter(c => days.includes(c[0])).slice(-5000);
  return hist;
}

// Wat het dashboard van de geschiedenis krijgt: het verloop van de wereld, de alliantiecijfers van
// gisteren en van ongeveer een week terug, en de veroveringen van de laatste twee weken.
export function worldHistory(hist = {}, day, back) {
  const trend = Object.keys(hist.totals || {}).sort().slice(-30).map(d => [d, ...hist.totals[d]]);
  const allyDays = Object.keys(hist.allies || {}).sort().filter(d => d < day);
  const d1 = allyDays.includes(back(1)) ? back(1) : null;
  const d7 = allyDays.find(d => d >= back(7) && d !== d1) || null;
  const allyHist = {};
  for (const [k, src] of [[0, d1], [2, d7]]) {
    if (!src) continue;
    for (const [aid, a] of Object.entries(hist.allies[src])) {
      const row = allyHist[aid] ||= [null, null, null, null];
      row[k] = a[0]; row[k + 1] = a[1];
    }
  }
  const since = back(14);
  return { trend, allyHist, weekFrom: d7, conquests: (hist.conquests || []).filter(c => c[0] >= since), moves: (hist.moves || []).filter(m => m[0] >= back(30)) };
}

export async function retrieveMap(base) {
  const res = await fetch(base + '/map.sql', { redirect:'error',headers: { 'User-Agent': 'alliantietool/1.0' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error('Kaart ophalen mislukt: HTTP ' + res.status);
  const villages = parseMapSql(await res.text());
  if (!villages.length) throw new Error('De kaart was leeg.');
  return villages;
}
