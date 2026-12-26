// Rekenhulp voor Travian Legends: bouwkosten, graanplanner, cultuurpunten en tegenaanvallen.
// Speldata voor gewone Legends-werelden (bouwkosten en productie zoals in de openbare
// rekenmodellen van kirilloid/travian). Rekent alleen; de weergave staat in toolsview.js.
import { serverNow } from './clock.js';
import { travelSec } from './calc.js';

const round5 = n => 5 * Math.round(n / 5);
export const RES4 = ['wood', 'clay', 'iron', 'crop'];

// Productie per uur van één grondstofveld (snelheid 1), niveau 0 tot 21.
export const FIELD_PROD = [2, 5, 9, 15, 22, 33, 50, 70, 100, 145, 200, 280, 375, 495, 635, 800, 1000, 1300, 1600, 2000, 2450, 3050].map(n => Math.round(n * 1.4));

// Gebouwen: basiskosten (niveau 1), groeifactor en hoogste niveau. Kosten van niveau n:
// basis × factor^(n−1), afgerond op 5. Volgorde zoals in het spel.
export const BUILDINGS = {
  woodcutter: { c: [40, 100, 50, 60], k: 1.67, max: 20 },
  claypit: { c: [80, 40, 80, 50], k: 1.67, max: 20 },
  ironmine: { c: [100, 80, 30, 60], k: 1.67, max: 20 },
  cropland: { c: [70, 90, 70, 20], k: 1.67, max: 21 },
  sawmill: { c: [520, 380, 290, 90], k: 1.8, max: 5 },
  brickyard: { c: [440, 480, 320, 50], k: 1.8, max: 5 },
  foundry: { c: [200, 450, 510, 120], k: 1.8, max: 5 },
  grainmill: { c: [500, 440, 380, 1240], k: 1.8, max: 5 },
  bakery: { c: [1200, 1480, 870, 1600], k: 1.8, max: 5 },
  warehouse: { c: [130, 160, 90, 40], k: 1.28, max: 20 },
  granary: { c: [80, 100, 70, 20], k: 1.28, max: 20 },
  smithy: { c: [180, 250, 500, 160], k: 1.28, max: 20 },
  tournament: { c: [1750, 2250, 1530, 240], k: 1.28, max: 20 },
  main: { c: [70, 40, 60, 20], k: 1.28, max: 20 },
  rally: { c: [110, 160, 90, 70], k: 1.28, max: 20 },
  market: { c: [80, 70, 120, 70], k: 1.28, max: 20 },
  embassy: { c: [180, 130, 150, 80], k: 1.28, max: 20 },
  barracks: { c: [210, 140, 260, 120], k: 1.28, max: 20 },
  stable: { c: [260, 140, 220, 100], k: 1.28, max: 20 },
  workshop: { c: [460, 510, 600, 320], k: 1.28, max: 20 },
  academy: { c: [220, 160, 90, 40], k: 1.28, max: 20 },
  cranny: { c: [40, 50, 30, 10], k: 1.28, max: 10 },
  townhall: { c: [1250, 1110, 1260, 600], k: 1.28, max: 20 },
  residence: { c: [580, 460, 350, 180], k: 1.28, max: 20 },
  palace: { c: [550, 800, 750, 250], k: 1.28, max: 20 },
  treasury: { c: [2880, 2740, 2580, 990], k: 1.26, max: 20 },
  tradeoffice: { c: [1400, 1330, 1200, 400], k: 1.28, max: 20 },
  greatbarracks: { c: [630, 420, 780, 360], k: 1.28, max: 20 },
  greatstable: { c: [780, 420, 660, 300], k: 1.28, max: 20 },
  citywall: { c: [70, 90, 170, 70], k: 1.28, max: 20 },
  earthwall: { c: [120, 200, 0, 80], k: 1.28, max: 20 },
  palisade: { c: [160, 100, 80, 60], k: 1.28, max: 20 },
  stonemason: { c: [155, 130, 125, 70], k: 1.28, max: 20 },
  brewery: { c: [1460, 930, 1250, 1740], k: 1.4, max: 10 },
  trapper: { c: [100, 100, 100, 100], k: 1.28, max: 20 },
  heromansion: { c: [80, 120, 70, 90], k: 1.33, max: 20 },
  greatwarehouse: { c: [650, 800, 450, 200], k: 1.28, max: 20 },
  greatgranary: { c: [400, 500, 350, 100], k: 1.28, max: 20 },
  horsetrough: { c: [780, 420, 660, 540], k: 1.28, max: 20 },
  wonder: { c: [66700, 69050, 72200, 13200], k: 1.0275, max: 100 }
};

// Kosten van één niveau. Het wereldwonder kost per grondstof hoogstens een miljoen.
export function levelCost(id, level) {
  const b = BUILDINGS[id];
  if (!b || !(level >= 1) || level > b.max) return null;
  if (id === 'wonder' && level === 100) return [1e6, 1e6, 1e6, 193630];
  return b.c.map(r => {
    const n = round5(r * b.k ** (level - 1));
    return id === 'wonder' ? Math.min(n, 1e6) : n;
  });
}

// Opgetelde kosten om van niveau `from` naar niveau `to` te bouwen.
export function upgradeCost(id, from, to) {
  const b = BUILDINGS[id];
  if (!b) return null;
  const lo = Math.max(0, Math.min(b.max, Math.floor(from) || 0)), hi = Math.max(0, Math.min(b.max, Math.floor(to) || 0));
  const total = [0, 0, 0, 0];
  for (let l = lo + 1; l <= hi; l++) levelCost(id, l).forEach((n, i) => { total[i] += n; });
  return total;
}
export const resSum = r => r.reduce((a, b) => a + b, 0);

// Cultuurpunten die nodig zijn om het volgende dorp te stichten als je er nu `villages` hebt.
// Snelheid 1 en 3 volgen de spelformule; andere snelheden zijn een schatting (exact: false).
export function cpNeeded(villages, speed = 1) {
  const n = Math.max(1, Math.floor(villages) || 1);
  if (speed === 1) return { cp: 1000 * Math.round(1600 * n ** 2.3 / 1000), exact: true };
  const v = Math.max(1, Number(speed) || 1);
  return { cp: 100 * Math.round(1600 / v * n ** 2.3 / 100), exact: v === 3 };
}
// Wanneer de volgende dorpen kunnen, bij de huidige cultuurpunten en productie per dag.
export function cpPlan({ villages = 1, current = 0, perDay = 0, speed = 1, count = 5, now = serverNow() } = {}) {
  const rows = [];
  for (let k = 0; k < count; k++) {
    const { cp, exact } = cpNeeded(villages + k, speed);
    const left = Math.max(0, cp - current);
    const days = left === 0 ? 0 : perDay > 0 ? left / perDay : Infinity;
    rows.push({ village: villages + k + 1, cp, left, days, at: Number.isFinite(days) ? now + days * 86400000 : null, exact });
  }
  return rows;
}

// Graanplanner: welke uitbreiding verdient zich het snelst terug. Bonus van korenmolen en bakkerij
// (5 % per niveau) en oases telt op bij de productie van de graanakkers.
export function cropProduction({ fields = [], mill = 0, bakery = 0, oasis = 0, speed = 1 } = {}) {
  const base = fields.reduce((n, l) => n + (FIELD_PROD[l] || 0), 0) * speed;
  const bonus = (mill + bakery) * 5 + oasis;
  return { base, bonus, total: Math.round(base * (1 + bonus / 100)) };
}
export function cropPlan({ fields = [], mill = 0, bakery = 0, oasis = 0, speed = 1, capital = false, steps = 10 } = {}) {
  const st = { fields: fields.map(l => Math.max(0, Math.min(21, Math.floor(l) || 0))), mill: Math.max(0, Math.min(5, mill)), bakery: Math.max(0, Math.min(5, bakery)) };
  const maxField = capital ? 21 : 10;
  const start = cropProduction({ fields: st.fields.slice(), mill: st.mill, bakery: st.bakery, oasis, speed });
  const out = [];
  for (let s = 0; s < steps; s++) {
    const now = cropProduction({ ...st, oasis, speed });
    const opts = [];
    const low = st.fields.reduce((best, l, i) => l < maxField && (best < 0 || l < st.fields[best]) ? i : best, -1);
    if (low >= 0) {
      const l = st.fields[low];
      const gain = (FIELD_PROD[l + 1] - FIELD_PROD[l]) * speed * (1 + now.bonus / 100);
      opts.push({ kind: 'cropland', level: l + 1, field: low, cost: levelCost('cropland', l + 1), gain });
    }
    const top = Math.max(0, ...st.fields);
    if (st.mill < 5 && top >= 5) opts.push({ kind: 'grainmill', level: st.mill + 1, cost: levelCost('grainmill', st.mill + 1), gain: now.base * 0.05 });
    if (st.bakery < 5 && st.mill >= 5 && top >= 10) opts.push({ kind: 'bakery', level: st.bakery + 1, cost: levelCost('bakery', st.bakery + 1), gain: now.base * 0.05 });
    const best = opts.filter(o => o.gain > 0).map(o => ({ ...o, payback: resSum(o.cost) / o.gain })).sort((a, b) => a.payback - b.payback)[0];
    if (!best) break;
    if (best.kind === 'cropland') st.fields[best.field] = best.level;
    else if (best.kind === 'grainmill') st.mill = best.level;
    else st.bakery = best.level;
    out.push({ ...best, after: cropProduction({ ...st, oasis, speed }).total });
  }
  return { now: start, steps: out };
}

// Tegenaanval: het leger van de aanvaller is thuis zodra het even lang terugloopt als het heen liep.
// Laat de eigen troepen vlak daarna landen. enemySec: looptijd van de aanvaller in seconden.
export function counterPlan({ landing, enemySec, trips = [], offset = 1, now = serverNow() }) {
  if (!(landing > 0) || !(enemySec > 0)) return null;
  const home = landing + enemySec * 1000, hit = home + offset * 1000;
  return {
    home, hit, sentAt: landing - enemySec * 1000,
    rows: trips.map(t => ({ ...t, send: hit - t.sec * 1000, late: hit - t.sec * 1000 < now }))
  };
}
// Looptijd van een eenheid tussen twee punten, met dezelfde regels als de rest van de tool.
export const tripSec = (d, speed, opts = {}) => travelSec(d, speed, opts.ts || 0, opts.worldSpeed || 1, opts);
