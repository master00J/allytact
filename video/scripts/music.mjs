// Eigen filmische muziek voor de video, volledig in code gemaakt: geen samples, geen licenties.
// D mineur, 120 slagen per minuut: één maat duurt precies 2 seconden (60 beelden bij 30 fps).
// De scènewissels in src/timeline.js vallen op maatgrenzen; daar klinkt telkens een slag.
// Gebruik: node scripts/music.mjs  →  public/music.wav
import { writeFileSync, mkdirSync } from 'node:fs';
import { BARS, HITS, START } from '../src/timeline.js';
const HOOK = START.hook, OVERVIEW = START.overview, DEFENSE = START.defense, MAP = START.map;
const DISCORD = START.discord, PROMISES = START.promises, CTA = START.cta;

const SR = 44100, BAR = 2, BEAT = 0.5, S16 = 0.125;
const LENGTH = BARS * BAR;
const N = Math.ceil(LENGTH * SR);
const dryL = new Float32Array(N), dryR = new Float32Array(N), wet = new Float32Array(N);

// Vaste toevalsreeks: elke keer dezelfde muziek.
let seed = 20261215;
const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const noise = () => rand() * 2 - 1;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

function add(start, len, fn, pan = 0, send = 0.25) {
  const s0 = Math.round(start * SR), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < len * SR; i++) {
    const j = s0 + i;
    if (j < 0) continue;
    if (j >= N) break;
    const v = fn(i / SR, i);
    dryL[j] += v * gl; dryR[j] += v * gr; wet[j] += v * send;
  }
}
// Toestandsvariabel filter (Chamberlin) met laag- en bandpas.
function svf() {
  let low = 0, band = 0;
  return (x, fc, q = 0.7) => {
    const f = 2 * Math.sin(Math.PI * Math.min(fc, SR / 6.5) / SR);
    low += f * band;
    const high = x - low - q * band;
    band += f * high;
    return { low, band, high };
  };
}
// Zaagtand met polyBLEP tegen scherpe bijtonen.
function saw(freq) {
  let phase = rand();
  const dt = freq / SR;
  return () => {
    phase += dt;
    if (phase >= 1) phase -= 1;
    let v = 2 * phase - 1;
    if (phase < dt) { const t = phase / dt; v -= t + t - t * t - 1; }
    else if (phase > 1 - dt) { const t = (phase - 1) / dt; v -= t * t + t + t + 1; }
    return v;
  };
}
const supersaw = (freq, voices, cents) => Array.from({ length: voices }, (_, i) => saw(freq * 2 ** (((i / Math.max(1, voices - 1)) * 2 - 1) * cents / 1200)));

// ---- instrumenten ----
function taiko(at, vel = 1, pitch = 1, pan = 0) {
  const lp = svf();
  let ph = 0;
  add(at, 1.2, t => {
    const f = 52 * pitch + 95 * pitch * Math.exp(-t * 28);
    ph += 2 * Math.PI * f / SR;
    const body = Math.sin(ph) * Math.exp(-t * 5.5);
    const skin = lp(noise(), 900 * pitch).low * Math.exp(-t * 45) * 1.4;
    return Math.tanh((body + skin) * 1.6) * 0.55 * vel;
  }, pan, 0.3);
}
function boom(at, vel = 1) {
  const lp = svf();
  let ph = 0;
  add(at, 4, t => {
    const f = 28 + 70 * Math.exp(-t * 7);
    ph += 2 * Math.PI * f / SR;
    const sub = Math.sin(ph) * Math.exp(-t * 1.1);
    const rumble = lp(noise(), 120 + 1800 * Math.exp(-t * 6)).low * Math.exp(-t * 2.2) * 1.2;
    return Math.tanh((sub * 1.3 + rumble) * 1.5) * 0.75 * vel;
  }, 0, 0.5);
}
function crash(at, vel = 1) {
  for (const pan of [-0.5, 0.5]) {
    const f = svf();
    add(at, 3.5, t => f(noise(), 7000, 0.9).high * Math.exp(-t * 1.6) * 0.16 * vel, pan, 0.6);
  }
}
function reverseCymbal(end, len = 2, vel = 1) {
  for (const pan of [-0.4, 0.4]) {
    const f = svf();
    add(end - len, len, t => f(noise(), 5000, 0.9).high * (t / len) ** 3 * 0.22 * vel, pan, 0.4);
  }
}
function riser(end, len, vel = 1) {
  const f = svf();
  let ph = 0;
  add(end - len, len, t => {
    const p = t / len;
    const fc = 300 * 20 ** p;
    ph += 2 * Math.PI * (180 * 4 ** p) / SR;
    return (f(noise(), fc, 0.35).band * 0.5 + Math.sin(ph) * 0.08) * p ** 2 * 0.5 * vel;
  }, 0, 0.5);
}
function tick(at, vel = 1, pan = 0.3) {
  let ph = 0;
  add(at, 0.05, t => { ph += 2 * Math.PI * 3200 / SR; return Math.sin(ph) * Math.exp(-t * 160) * 0.12 * vel; }, pan, 0.15);
}
function snare(at, vel = 1) {
  const f = svf();
  add(at, 0.25, t => f(noise(), 1800, 0.8).band * Math.exp(-t * 22) * 0.35 * vel, -0.1, 0.3);
}
function pad(at, len, notes, vel = 1) {
  notes.forEach((midi, n) => {
    const oscs = supersaw(hz(midi), 5, 14), f = svf();
    const pan = (n / Math.max(1, notes.length - 1)) * 1.2 - 0.6;
    add(at, len + 1, t => {
      const env = Math.min(1, t / 0.5) * (t > len ? Math.exp(-(t - len) * 4) : 1);
      let v = 0;
      for (const o of oscs) v += o();
      return f(v / oscs.length, 700 + 250 * Math.sin(t * 1.3 + n), 0.8).low * env * 0.1 * vel;
    }, pan, 0.55);
  });
}
function pluck(at, midi, vel = 1, pan = 0, bright = 1) {
  const oscs = supersaw(hz(midi), 3, 9), f = svf();
  add(at, 0.35, t => {
    let v = 0;
    for (const o of oscs) v += o();
    const fc = 500 + 2600 * bright * Math.exp(-t * 22);
    return f(v / 3, fc, 0.6).low * Math.min(1, t / 0.003) * Math.exp(-t * 14) * 0.2 * vel;
  }, pan, 0.25);
}
function bass(at, midi, len = 0.25, vel = 1) {
  const osc = saw(hz(midi)), sub = saw(hz(midi) / 2), f = svf();
  add(at, len + 0.1, t => {
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 6) * (t > len ? Math.exp(-(t - len) * 40) : 1);
    return f(osc() * 0.6 + sub() * 0.5, 180 + 500 * Math.exp(-t * 18), 0.7).low * env * 0.32 * vel;
  }, 0, 0.05);
}
function brass(at, notes, len = 1.2, vel = 1) {
  notes.forEach((midi, n) => {
    const oscs = supersaw(hz(midi), 4, 10), f = svf();
    add(at, len + 0.6, t => {
      let v = 0;
      for (const o of oscs) v += o();
      const open = 350 + 2800 * Math.min(1, t / 0.06) * Math.exp(-t * 2.2);
      const env = Math.min(1, t / 0.02) * Math.exp(-t * 1.3) * (t > len ? Math.exp(-(t - len) * 6) : 1);
      return Math.tanh(f(v / 4, open, 0.5).low * 2) * env * 0.11 * vel;
    }, (n % 2 ? 0.25 : -0.25), 0.5);
  });
}

// ---- akkoorden ----
const CH = { Dm: [50, 53, 57], Bb: [46, 50, 53], F: [53, 57, 60], C: [48, 52, 55], A: [45, 49, 52], Gm: [55, 58, 62] };
const LOOP = ['Dm', 'Bb', 'F', 'C'];
const chordAt = bar => {
  if (bar < HOOK || bar >= CTA) return 'Dm';
  if (bar === DISCORD - 1) return 'A';
  if (bar === PROMISES) return 'Bb';
  if (bar === PROMISES + 1) return 'C';
  if (bar === PROMISES + 2) return 'A';
  return LOOP[(bar - HOOK) % 4];
};
const voicing = name => {
  const tones = CH[name].map(m => { while (m < 50) m += 12; while (m >= 62) m -= 12; return m; }).sort((a, b) => a - b);
  return [CH[name][0] - 12, ...tones];
};

// ---- arrangement per maat ----
for (let bar = 0; bar < BARS; bar++) {
  const t0 = bar * BAR, name = chordAt(bar), root = CH[name][0], tones = CH[name];
  const final = bar >= CTA;
  // Pad onder alles, zacht in het intro en aan het einde.
  const padVel = bar < HOOK ? 0.35 + bar * 0.25 : final ? 1.1 - (bar - CTA) * 0.18 : bar >= PROMISES ? 1.1 : 0.85;
  if (bar < BARS - 1) pad(t0, BAR, voicing(name), padVel);

  // Intro: hartslag en een tikkende klok.
  if (bar < HOOK) {
    taiko(t0, 0.8, 0.8);
    taiko(t0 + 0.35, 0.45, 0.8);
    if (bar >= 1) for (let b = 0; b < 4; b++) tick(t0 + b * BEAT, 0.6 + bar * 0.2);
  }
  // Haak: rustige pauken en achtsten.
  if (bar >= HOOK && bar < OVERVIEW) {
    taiko(t0, 1, 0.9); taiko(t0 + 2 * BEAT, 0.7, 0.9); taiko(t0 + 3.5 * BEAT, 0.45, 1.3, 0.3);
    for (let i = 0; i < 8; i++) pluck(t0 + i * 0.25, (i % 4 === 2 ? tones[2] : tones[0]) + 12, 0.55, i % 2 ? 0.4 : -0.4, 0.6);
  }
  // Hoofddeel: zestienden, bas, volle pauken.
  const groove = (bar >= OVERVIEW && bar < DISCORD - 1) || (bar >= DISCORD && bar < PROMISES);
  if (groove) {
    const pattern = [0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 3, 0, 2, 1];
    const up = bar >= DISCORD + 3;
    for (let i = 0; i < 16; i++) {
      const deg = pattern[i], midi = (deg === 3 ? tones[0] + 12 : tones[deg]) + 12;
      const accent = i % 4 === 0 ? 1 : 0.7;
      pluck(t0 + i * S16, midi, accent * (bar >= DISCORD ? 1 : 0.85), i % 2 ? 0.35 : -0.35, bar >= DISCORD ? 1.2 : 0.9);
      if (up) pluck(t0 + i * S16, midi + 12, accent * 0.45, i % 2 ? -0.5 : 0.5, 1.3);
    }
    for (let i = 0; i < 8; i++) bass(t0 + i * 0.25, root - 12 - (root > 50 ? 12 : 0), 0.2, i % 2 ? 0.75 : 1);
    for (const [pos, vel, pitch] of [[0, 1, 1], [6, 0.6, 1], [8, 0.9, 1], [11, 0.5, 1.4], [12, 0.8, 1], [14, 0.6, 1.5]]) taiko(t0 + pos * S16, vel, pitch, pitch > 1 ? 0.3 : 0);
    if (bar >= DISCORD) { for (const pos of [3, 7, 15]) taiko(t0 + pos * S16, 0.4, 1.8, -0.3); snare(t0 + 4 * S16, 0.6); snare(t0 + 12 * S16, 0.8); }
    if (bar >= DISCORD && bar % 2 === 0 && !HITS.includes(bar)) brass(t0, voicing(name).slice(1), 0.8, 0.6);
  }
  // De klok tikt onder de verdediging en de aanvallen (aftellen tot de landing).
  if (bar >= DEFENSE && bar < MAP) for (let b = 0; b < (bar >= START.attack ? 8 : 4); b++) tick(t0 + b * (bar >= START.attack ? 0.25 : BEAT), 0.7, b % 2 ? 0.4 : -0.2);
  // Opbouw naar Discord: roffel en dominant.
  if (bar === DISCORD - 1) {
    for (let i = 0; i < 32; i++) snare(t0 + i * 0.0625, 0.2 + (i / 32) * 0.9);
    for (let i = 0; i < 8; i++) { taiko(t0 + i * 0.25, 0.4 + i * 0.08, 1); bass(t0 + i * 0.25, root - 12, 0.2, 0.9); }
  }
  // Drie zware slagen voor de beloftes, dan de finale.
  if (bar >= PROMISES && bar < CTA) { taiko(t0, 1.2, 0.85); taiko(t0 + 0.25, 0.7, 0.85); taiko(t0 + 1.5, 0.6, 1.2); }
}
for (const bar of HITS) {
  const t = bar * BAR, name = chordAt(bar), big = bar === CTA || bar === DISCORD || bar === HOOK;
  boom(t, big ? 1.1 : 0.75);
  brass(t, voicing(name), big ? 2 : 1, big ? 1.1 : 0.8);
  if (big || bar === OVERVIEW) crash(t, big ? 1 : 0.7);
}
reverseCymbal(HOOK * BAR, 2); reverseCymbal(OVERVIEW * BAR, 1); reverseCymbal(DISCORD * BAR, 2); reverseCymbal(CTA * BAR, 2);
riser(HOOK * BAR, 3); riser(OVERVIEW * BAR, 1, 0.6); riser(DISCORD * BAR, 4, 1); riser(PROMISES * BAR, 2, 0.8); riser(CTA * BAR, 2, 1);
boom((CTA + 2) * BAR, 0.5);

// ---- galm (Freeverb) ----
function freeverb(input, spread) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(d => ({ buf: new Float32Array(d + spread), i: 0, store: 0 }));
  const alls = [556, 441, 341, 225].map(d => ({ buf: new Float32Array(d + spread), i: 0 }));
  const out = new Float32Array(N), fb = 0.86, damp = 0.25;
  for (let n = 0; n < N; n++) {
    const x = input[n] * 0.015;
    let y = 0;
    for (const c of combs) {
      const o = c.buf[c.i];
      c.store = o * (1 - damp) + c.store * damp;
      c.buf[c.i] = x + c.store * fb;
      c.i = (c.i + 1) % c.buf.length;
      y += o;
    }
    for (const a of alls) {
      const b = a.buf[a.i];
      a.buf[a.i] = y + b * 0.5;
      a.i = (a.i + 1) % a.buf.length;
      y = b - y;
    }
    out[n] = y;
  }
  return out;
}
const wetL = freeverb(wet, 0), wetR = freeverb(wet, 23);

// ---- mix: zachte begrenzing, laatste seconden uitfaden, normaliseren ----
const L = new Float32Array(N), R = new Float32Array(N);
let peak = 0;
for (let n = 0; n < N; n++) {
  const t = n / SR, fade = Math.min(1, t / 0.02, (LENGTH - t) / 3);
  L[n] = Math.tanh((dryL[n] + wetL[n] * 0.9) * 1.1) * fade;
  R[n] = Math.tanh((dryR[n] + wetR[n] * 0.9) * 1.1) * fade;
  peak = Math.max(peak, Math.abs(L[n]), Math.abs(R[n]));
}
const gain = 0.89 / peak;
const data = Buffer.alloc(44 + N * 4);
data.write('RIFF', 0); data.writeUInt32LE(36 + N * 4, 4); data.write('WAVE', 8);
data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22);
data.writeUInt32LE(SR, 24); data.writeUInt32LE(SR * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34);
data.write('data', 36); data.writeUInt32LE(N * 4, 40);
for (let n = 0; n < N; n++) {
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[n] * gain)) * 32767), 44 + n * 4);
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[n] * gain)) * 32767), 46 + n * 4);
}
mkdirSync('public', { recursive: true });
writeFileSync('public/music.wav', data);
console.log('public/music.wav', LENGTH + ' s', 'piek', peak.toFixed(2));
