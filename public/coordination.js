import { serverNow } from './clock.js';
import { dist, estimateTrip, serverParts } from './calc.js';
import { resSum, upgradeCost } from './tools.js';

// In het profiel is dit vrije tekst. Bij een onduidelijke opgave geen uitspraak
// doen over aanwezigheid. De eindtijd van een opgegeven venster is exclusief.
export function availableAt(text, time, offset) {
  if (!text || !Number.isFinite(time)) return null;
  const { h, mi } = serverParts(time,offset), at = h*60+mi;
  let fits = false;
  for (const part of text.split(/[,;]|\s+(?:en|and|und|e|y)\s+/i)) {
    const m = /^\s*(\d{1,2})(?::([0-5]\d))?\s*[-–—]\s*(\d{1,2})(?::([0-5]\d))?\s*$/.exec(part);
    if (!m || +m[1] > 23 || +m[3] > 24) return null;
    const start = +m[1]*60 + Number(m[2] || 0), end = +m[3]*60 + Number(m[4] || 0);
    if (end > 1440 || start === end) return null;
    fits ||= start < end ? at >= start && at < end : at >= start || at < end;
  }
  return fits;
}

// Eén niveau per vertrekdorp voor álle golven. Exacte metingen worden nooit
// omgerekend. Verschillende opgegeven niveaus: laat de hele groep ongemoeid.
export function optimizeDepartures(ops, parts, player, speed, maxExtra, now = serverNow()) {
  const byId = new Map(ops.filter(o => o.status !== 'afgerond').map(o => [o.id,o]));
  const villages = new Map();
  for (const p of parts) {
    const o = byId.get(p.opId);
    if (!o || p.memberId !== player || p.sent) continue;
    const distance = dist({x:p.fx,y:p.fy},{x:o.tx,y:o.ty});
    const landing = o.landing + (p.offset || 0)*1000;
    const start = landing - estimateTrip(distance,p,speed)*1000;
    if (!(start > now) || !Number.isFinite(start)) continue;
    const key = `${p.fx}|${p.fy}`;
    if (!villages.has(key)) villages.set(key,[]);
    villages.get(key).push({p,o,distance,landing,start});
  }
  if (!villages.size) return null;
  const options = [], original = [];
  for (const [key,trips] of villages) {
    const from = trips[0].p.ts || 0;
    const fixed = trips.some(r => r.p.exact || (r.p.ts || 0) !== from) || trips.every(r => r.distance <= 20);
    const cap = fixed ? from : Math.min(20,from + maxExtra);
    for (let ts=from;ts<=cap;ts++) {
      const times = trips.map(r => ts === from ? r.start :
        r.landing - estimateTrip(r.distance,{...r.p,ts},speed)*1000);
      const choice = {key,from,ts,fixed,trips,times,first:Math.min(...times),last:Math.max(...times),
        cost:resSum(upgradeCost('tournament',from,ts))};
      options.push(choice);
      if (ts === from) original.push(choice);
    }
  }
  // Hoe hoger het niveau, hoe later elk vertrek en hoe duurder. Kies bij
  // elke mogelijke vensterstart per dorp het goedkoopste haalbare niveau.
  // Loop van laat naar vroeg, zodat elk niveau maar één keer wordt bezocht.
  options.sort((a,b)=>b.first-a.first || b.ts-a.ts);
  const selected = new Map();
  const span = Math.max(...original.map(r=>r.last)) - Math.min(...original.map(r=>r.first));
  let best = {span,cost:0,choices:original}, cost = 0;
  const ends = [...options].sort((a,b)=>b.last-a.last);
  let right = 0;
  for (const [i,option] of options.entries()) {
    cost += option.cost - (selected.get(option.key)?.cost || 0);
    selected.set(option.key,option);
    if (selected.size < villages.size || options[i+1]?.first === option.first) continue;
    while (selected.get(ends[right].key) !== ends[right]) right++;
    const width = ends[right].last-option.first;
    if (width < best.span || (width === best.span && cost < best.cost)) {
      best = {span:width,cost,choices:[...selected.values()]};
    }
  }
  const rows = best.choices.flatMap(c => c.trips.map((r,i) => ({
    name:r.o.name,from:c.key,current:r.p.ts || 0,level:c.fixed ? r.p.ts || 0 : c.ts,
    fixed:c.fixed,start:r.start,proposed:c.times[i]
  }))).sort((a,b)=>a.proposed-b.proposed);
  return {span, optimized:best.span,cost:best.cost,rows};
}
