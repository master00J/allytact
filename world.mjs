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
    // id, x, y, volk, dorp-id, dorpnaam, speler-id, speler, alliantie-id, tag, inwoners, regio, hoofddorp, ...
    out.push([v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9] || '', v[10], v[12] ? 1 : 0]);
  }
  return out;
}

export function growth(hist, villages, worldDay) {
  const now = {};
  for (const v of villages) now[v[5]] = (now[v[5]] || 0) + v[9];
  const days = Object.keys(hist.days || {}).sort();
  const today = worldDay();
  const back = n => worldDay(Date.now()-n*86400000);
  const d1 = back(1), d3 = back(3);
  const out = {};
  for (const uid of Object.keys(now)) {
    const g = { pop: now[uid] };
    if (hist.days[d1]?.[uid] != null) g.d1 = now[uid] - hist.days[d1][uid];
    if (hist.days[d3]?.[uid] != null) g.d3 = now[uid] - hist.days[d3][uid];
    let still = 0;
    for (let i = 1; i <= 21 && hist.days[back(i)]?.[uid] === now[uid]; i++) still++;
    g.still = still;
    out[uid] = g;
  }
  return { growth: out, historyDays: days.includes(today) ? days.length : days.length+1 };
}

export async function retrieveMap(base) {
  const res = await fetch(base + '/map.sql', { redirect:'error',headers: { 'User-Agent': 'alliantietool/1.0' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error('Kaart ophalen mislukt: HTTP ' + res.status);
  const villages = parseMapSql(await res.text());
  if (!villages.length) throw new Error('De kaart was leeg.');
  return villages;
}
