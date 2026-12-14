// Eigen portretten per volk en eenheid, als vectortekening voor Allytact.
// Vrij getekend naar historische uitrusting. Geen afbeeldingen, sprites of bestanden uit het spel.
import { unitKind } from './calc.js';

const PAL = {
  0: { bg: ['#465068', '#151a24'], cloth: '#5d6a82', cloth2: '#39414f', metal: '#a9b1bf', trim: '#cdb67c', skin: '#d6a27c', hair: '#4a3a2c', shield: '#4d5a72', horse: '#6b4a33', mane: '#2e1f15', fur: '#7a6450', hood: '#3d4658' },
  1: { bg: ['#962a33', '#2b0a0f'], cloth: '#b3262f', cloth2: '#741820', metal: '#d4a64c', trim: '#f2c75c', skin: '#d9a67e', hair: '#3a2618', shield: '#b3262f', horse: '#6e4327', mane: '#2a1810', fur: '#7a5a3c', hood: '#5c1c22' },
  2: { bg: ['#4c6a33', '#121b0d'], cloth: '#6a4f35', cloth2: '#3f2e1f', metal: '#a4afb6', trim: '#cfa75a', skin: '#e2b08c', hair: '#c99440', shield: '#7b5532', horse: '#5a3b24', mane: '#24160c', fur: '#8c6c4a', hood: '#3f5a2c' },
  3: { bg: ['#23786a', '#08211d'], cloth: '#2f7d5f', cloth2: '#1c5641', metal: '#cf9f4e', trim: '#ead07a', skin: '#e4b38f', hair: '#b8562a', shield: '#2b67a3', horse: '#7a5230', mane: '#3a2312', fur: '#8a6a48', hood: '#2f5d3a' },
  6: { bg: ['#2f58ad', '#0b1736'], cloth: '#efe5cd', cloth2: '#c7b893', metal: '#dcaa44', trim: '#f2c650', skin: '#b97a4c', hair: '#1d1510', shield: '#a8743f', horse: '#c9b9a0', mane: '#6d5d48', fur: '#8a6a48', hood: '#efe5cd', band: '#2a62c9' },
  7: { bg: ['#ad5e22', '#2d1207'], cloth: '#962e20', cloth2: '#5e1b13', metal: '#a7b0b8', trim: '#e6b84e', skin: '#d3a175', hair: '#1f1712', shield: '#6e4a2c', horse: '#8a5a33', mane: '#2b1a10', fur: '#6b4c33', hood: '#5e1b13' },
  8: { bg: ['#8a4418', '#220d05'], cloth: '#bd261f', cloth2: '#7d1512', metal: '#d89c42', trim: '#f3c56a', skin: '#d6a07a', hair: '#2c1d14', shield: '#d89c42', horse: '#e2dccd', mane: '#9a8f7d', fur: '#7a5a3c', hood: '#7d1512', linen: '#ece3cc' },
  9: { bg: ['#3a6888', '#0b1823'], cloth: '#3e5d78', cloth2: '#243a4d', metal: '#aab5be', trim: '#dbb55c', skin: '#ecc2a0', hair: '#d8a650', shield: '#b8332b', horse: '#4b3a2e', mane: '#1d150f', fur: '#7b6650', hood: '#2d4457' }
};

// Kleur van de balk onderaan: rood aanval, blauw verdediging, groen verkenner.
export const ROLE_COLORS = { atk: '#ef5b45', inf: '#4f94f2', cav: '#4f94f2', scout: '#45c98f', ram: '#c9a66d', cata: '#c9a66d', siege: '#c9a66d', chief: '#f3c65c', settler: '#ddd0ac', hero: '#f7d66e' };

const F = o => ({ t: 'foot', ...o });
const H = o => ({ t: 'cav', ...o });
const RAM = { t: 'ram' };
const WAGON = { t: 'wagon' };
const onager = ammo => ({ t: 'onager', ammo });

const UNITS = {
  0: [
    F({ torso: 'mail', helm: 'spangen', shield: 'round', weapon: 'spear' }),
    F({ torso: 'mail', helm: 'spangen', shield: 'round', big: true, weapon: 'spear' }),
    F({ torso: 'leather', helm: 'spangen', weapon: 'sword' }),
    H({ rider: { torso: 'leather', helm: 'hood' }, weapon: 'none' }),
    H({ rider: { torso: 'mail', helm: 'spangen' }, barding: true, weapon: 'lance' }),
    H({ rider: { torso: 'mail', helm: 'spangen' }, chamfron: true, barding: true, weapon: 'sword' }),
    RAM, onager('stone'),
    F({ torso: 'robe', helm: 'spangen', gold: true, weapon: 'banner' }),
    WAGON
  ],
  1: [
    F({ torso: 'lorica', helm: 'galea', crest: '#cf2b2b', shield: 'scutum', weapon: 'pilum' }),
    F({ torso: 'lorica', helm: 'galeaT', crest: '#6d2f8f', shield: 'scutum', big: true, weapon: 'spear' }),
    F({ torso: 'lorica', helm: 'galea', crest: '#f2c75c', shield: 'scutum', weapon: 'gladius' }),
    H({ rider: { torso: 'cloth', helm: 'galea' }, horse: '#8a5a33', weapon: 'none' }),
    H({ rider: { torso: 'lorica', helm: 'galea', crest: '#cf2b2b' }, horse: '#4a3326', barding: true, weapon: 'lance' }),
    H({ rider: { torso: 'lorica', helm: 'galea', crest: '#f2c75c', gold: true }, horse: '#e9e3d6', mane: '#b8ad98', chamfron: true, barding: true, weapon: 'sword' }),
    RAM, onager('fire'),
    F({ torso: 'toga', helm: 'laurel', weapon: 'scroll' }),
    WAGON
  ],
  2: [
    F({ torso: 'fur', helm: 'wild', beard: 'full', weapon: 'club' }),
    F({ torso: 'mail', helm: 'spangen', beard: 'full', shield: 'round', weapon: 'spear' }),
    F({ torso: 'mail', helm: 'spangen', beard: 'full', shield: 'round', weapon: 'axe' }),
    F({ torso: 'leather', helm: 'hood', beard: 'short', weapon: 'javelin' }),
    H({ rider: { torso: 'mail', helm: 'spangen', beard: 'full' }, horse: '#8c8c88', mane: '#4a4a48', barding: true, weapon: 'lance' }),
    H({ rider: { torso: 'mail', helm: 'spangen', beard: 'full', plume: '#7a2b1d' }, horse: '#2c2622', mane: '#121010', chamfron: true, barding: true, weapon: 'sword' }),
    RAM, onager('stone'),
    F({ torso: 'fur', helm: 'spangen', gold: true, beard: 'full', weapon: 'banner' }),
    WAGON
  ],
  3: [
    F({ torso: 'mail', helm: 'gallic', hair: 'long', beard: 'mustache', shield: 'oval', weapon: 'spear' }),
    F({ torso: 'mail', helm: 'gallic', hair: 'long', beard: 'mustache', shield: 'oval', weapon: 'sword' }),
    H({ rider: { torso: 'leather', helm: 'hood' }, horse: '#9a6a3c', weapon: 'none' }),
    H({ rider: { torso: 'mail', helm: 'gallicWing', beard: 'mustache' }, horse: '#e6e1d6', mane: '#b5ad9c', barding: true, weapon: 'lance', bolt: true }),
    H({ rider: { torso: 'robe', helm: 'hood', hood: '#e9e4d6', beard: 'full' }, horse: '#7a7f86', mane: '#3c4046', weapon: 'staff' }),
    H({ rider: { torso: 'mail', helm: 'gallicWing', beard: 'mustache' }, horse: '#3a2a20', chamfron: true, barding: true, weapon: 'sword' }),
    RAM, { t: 'trebuchet' },
    F({ torso: 'mail', helm: 'gallicWing', gold: true, hair: 'long', beard: 'mustache', torc: true, weapon: 'banner' }),
    WAGON
  ],
  6: [
    F({ torso: 'cloth', helm: 'khat', weapon: 'club' }),
    F({ torso: 'scale', helm: 'khat', collar: true, shield: 'egypt', weapon: 'spear' }),
    F({ torso: 'scale', helm: 'nemes', collar: true, weapon: 'khopesh' }),
    H({ rider: { torso: 'cloth', helm: 'khat' }, horse: '#b08a5c', weapon: 'none' }),
    H({ rider: { torso: 'scale', helm: 'nemes', collar: true }, horse: '#ece7dc', mane: '#b9ae9b', barding: true, weapon: 'lance' }),
    { t: 'chariot', rider: { torso: 'scale', helm: 'nemes', collar: true }, horse: '#6e4a2e', mane: '#2b1a10' },
    RAM, onager('stone'),
    F({ torso: 'scale', helm: 'nemes', gold: true, uraeus: true, collar: true, weapon: 'crook' }),
    WAGON
  ],
  7: [
    F({ torso: 'leather', helm: 'hunhat', beard: 'thin', shield: 'small', weapon: 'sword' }),
    F({ torso: 'leather', helm: 'hunhat', beard: 'thin', weapon: 'bow' }),
    H({ rider: { torso: 'leather', helm: 'hunhat', beard: 'thin' }, horse: '#a87a4a', weapon: 'none' }),
    H({ rider: { torso: 'leather', helm: 'hunhat', beard: 'thin' }, horse: '#6a4a30', weapon: 'sword' }),
    H({ rider: { torso: 'lamellar', helm: 'lamellar' }, horse: '#3b2c22', mane: '#16100c', barding: true, weapon: 'bow' }),
    H({ rider: { torso: 'lamellar', helm: 'lamellar', beard: 'thin' }, horse: '#2a211c', mane: '#100c0a', chamfron: true, barding: true, weapon: 'axe' }),
    RAM, onager('stone'),
    F({ torso: 'fur', helm: 'hunhat', gold: true, beard: 'thin', weapon: 'banner' }),
    WAGON
  ],
  8: [
    F({ torso: 'cuirass', helm: 'corinth', crest: '#c8231d', cloak: true, shield: 'hoplon', weapon: 'spear' }),
    F({ torso: 'linen', helm: 'pilos', beard: 'full', cloak: true, weapon: 'javelin' }),
    F({ torso: 'cuirass', helm: 'corinth', crest: '#c8231d', cloak: true, shield: 'hoplon', big: true, weapon: 'spear' }),
    F({ torso: 'cuirass', helm: 'corinth', crest: '#1d1a18', cloak: true, weapon: 'twin' }),
    H({ rider: { torso: 'cuirass', helm: 'corinth', crest: '#c8231d' }, horse: '#e8e2d4', mane: '#b2a998', barding: true, weapon: 'lance' }),
    H({ rider: { torso: 'cuirass', helm: 'corinth', crest: '#f3c56a' }, horse: '#2f2620', mane: '#120e0b', chamfron: true, barding: true, weapon: 'sword' }),
    RAM, { t: 'ballista' },
    F({ torso: 'robe', helm: 'olive', beard: 'full', weapon: 'staff' }),
    WAGON
  ],
  9: [
    F({ torso: 'cloth', helm: 'wild', beard: 'short', weapon: 'axe' }),
    F({ torso: 'mail', helm: 'viking', hair: 'braids', shield: 'vround', weapon: 'spear' }),
    F({ torso: 'fur', helm: 'bear', beard: 'full', weapon: 'axe', big: true }),
    F({ torso: 'leather', helm: 'hood', beard: 'full', weapon: 'horn' }),
    H({ rider: { torso: 'mail', helm: 'viking', beard: 'full' }, horse: '#6b4a33', barding: true, weapon: 'lance' }),
    H({ rider: { torso: 'mail', helm: 'vikingWing', hair: 'braids' }, horse: '#eeeae2', mane: '#c4bcab', chamfron: true, weapon: 'sword' }),
    RAM, onager('stone'),
    F({ torso: 'fur', helm: 'viking', gold: true, beard: 'full', weapon: 'banner' }),
    WAGON
  ]
};

const HEROES = {
  0: { torso: 'mail', helm: 'spangen' },
  1: { torso: 'lorica', helm: 'galea', crest: '#cf2b2b' },
  2: { torso: 'mail', helm: 'spangen', beard: 'full' },
  3: { torso: 'mail', helm: 'gallicWing', hair: 'long', beard: 'mustache' },
  6: { torso: 'scale', helm: 'nemes', uraeus: true, collar: true },
  7: { torso: 'lamellar', helm: 'lamellar', beard: 'thin' },
  8: { torso: 'cuirass', helm: 'corinth', crest: '#c8231d' },
  9: { torso: 'mail', helm: 'viking', beard: 'full' }
};

// ---------- kleur en definities ----------
const f = n => +Number(n).toFixed(2);
function rgb(c) { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mix(a, b, t) { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
const dk = (c, t = .35) => mix(c, '#000000', t);
const lt = (c, t = .35) => mix(c, '#ffffff', t);
const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((s, i) => `<stop offset="${f(i / (stops.length - 1))}" stop-color="${s}"/>`).join('')}</linearGradient>`;

function context(tribe, id) {
  const p = PAL[tribe] || PAL[0];
  const defs = new Map();
  const url = (key, body) => { if (!defs.has(key)) defs.set(key, body(id + key)); return `url(#${id}${key})`; };
  return {
    p, id, defs,
    metal: () => url('m', k => lin(k, [lt(p.metal, .6), p.metal, dk(p.metal, .45)])),
    gold: () => url('g', k => lin(k, ['#fff3c2', '#e6b94f', '#8c6416'])),
    steel: () => url('s', k => lin(k, ['#f3f6f9', '#aeb8c1', '#5b6670'])),
    wood: () => url('w', k => lin(k, ['#a27246', '#6a4527'], 1, 0)),
    fire: () => url('f', k => lin(k, ['#fff3a0', '#ffb02e', '#e0401b'])),
    shade: () => url('sh', k => `<linearGradient id="${k}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".4"/><stop offset=".32" stop-color="#000" stop-opacity="0"/><stop offset=".62" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>`),
    ring: () => url('r', k => `<pattern id="${k}" width="2.4" height="2" patternUnits="userSpaceOnUse"><path d="M0 1a1.2 1 0 0 0 2.4 0" fill="none" stroke="#000" stroke-opacity=".42" stroke-width=".5"/></pattern>`),
    scales: () => url('sc', k => `<pattern id="${k}" width="3" height="2.6" patternUnits="userSpaceOnUse"><path d="M0 0a1.5 1.7 0 0 0 3 0" fill="none" stroke="#000" stroke-opacity=".34" stroke-width=".55"/></pattern>`),
    plates: () => url('pl', k => `<pattern id="${k}" width="2.6" height="3.4" patternUnits="userSpaceOnUse"><path d="M0 0V3.4M0 3.4H2.6" fill="none" stroke="#000" stroke-opacity=".38" stroke-width=".55"/></pattern>`),
    stripes: () => url('st', k => `<pattern id="${k}" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="3" fill="${p.trim}"/><rect y="1.6" width="4" height="1.4" fill="${p.band || p.cloth2}"/></pattern>`)
  };
}

const RAYS = Array.from({ length: 16 }, (_, i) => {
  const a = i * Math.PI / 8, b = a + Math.PI / 16;
  const pt = t => f(32 + Math.cos(t) * 72) + ' ' + f(30 + Math.sin(t) * 72);
  return `M32 30L${pt(a)}L${pt(b)}Z`;
}).join('');

const STEEL_EDGE = '#3d454d';
const WOOD = '#6b4a2b';
const mirror = d => `<g transform="matrix(-1 0 0 1 64 0)">${d}</g>`;
const hand = (c, x, y) => `<ellipse cx="${x}" cy="${y}" rx="2.8" ry="2.5" fill="${c.p.skin}" stroke="${dk(c.p.skin, .38)}" stroke-width=".5"/>`;

// ---------- lichaam ----------
const TORSO = b => `M8 ${b}C8 53.5 15 48 25 46.4L39 46.4C49 48 56 53.5 56 ${b}Z`;
const SHOULDER = 'M9.2 57.4C9.8 50.8 15.6 47 23.6 46.2L25.2 51.6C18.6 52.2 13.4 54.2 9.2 57.4Z';

function torso(c, o, b) {
  const p = c.p, T = TORSO(b), k = o.torso || 'cloth';
  const base = fill => `<path d="${T}" fill="${fill}"/>`;
  const over = fill => `<path d="${T}" fill="${fill}"/>`;
  let s = '';
  if (k === 'lorica') {
    s += base(c.steel()) + over(c.shade())
      + `<path d="M10.2 55.4C20 52.8 44 52.8 53.8 55.4M9.2 60.6C20 58 44 58 54.8 60.6M32 49.6V${b}" stroke="#4c565f" stroke-width="1" fill="none"/>`
      + `<path d="M25.4 46.4C27.6 49.8 36.4 49.8 38.6 46.4Z" fill="${p.cloth}"/>`
      + `<path d="${SHOULDER}" fill="${c.steel()}" stroke="#4c565f" stroke-width=".6"/>` + mirror(`<path d="${SHOULDER}" fill="${c.steel()}" stroke="#4c565f" stroke-width=".6"/>`);
  } else if (k === 'mail') {
    s += base('#8e98a1') + over(c.ring()) + over(c.shade())
      + `<path d="M25 46.4C27.6 50.4 36.4 50.4 39 46.4Z" fill="${p.cloth}"/><path d="M9.6 60.8C20 58.4 44 58.4 54.4 60.8" stroke="${p.cloth2}" stroke-width="2.2" fill="none"/>`;
  } else if (k === 'scale') {
    s += base(o.gold ? c.gold() : c.metal()) + over(c.scales()) + over(c.shade());
  } else if (k === 'lamellar') {
    s += base(c.steel()) + over(c.plates()) + over(c.shade())
      + `<path d="M24.6 46.4L32 53L39.4 46.4" stroke="${p.trim}" stroke-width="1.6" fill="none"/><path d="M9.4 60.2C20 57.8 44 57.8 54.6 60.2" stroke="${p.cloth}" stroke-width="2" fill="none"/>`;
  } else if (k === 'cuirass') {
    s += base(o.gold ? c.gold() : c.metal()) + over(c.shade())
      + `<path d="M20.6 54.2C24.4 57.6 29.2 57.6 31.2 54.8M32.8 54.8C34.8 57.6 39.6 57.6 43.4 54.2M27 61.2C29.6 62.4 34.4 62.4 37 61.2M32 52.6V64" stroke="${dk(p.metal, .5)}" stroke-width=".9" fill="none" stroke-linecap="round"/>`
      + `<path d="M25 46.4C27.4 48.8 36.6 48.8 39 46.4" stroke="${lt(p.metal, .5)}" stroke-width="1" fill="none"/>`;
  } else if (k === 'linen') {
    s += base(p.linen || '#ece3cc') + over(c.shade())
      + `<path d="M14 54L20 50.6M50 54L44 50.6M22 58.6H42" stroke="${dk(p.linen || '#ece3cc', .3)}" stroke-width="1" fill="none"/><path d="M9.6 61.4H54.4V64H9.6Z" fill="${p.cloth}"/>`;
  } else if (k === 'fur') {
    s += base(p.cloth2) + over(c.shade())
      + `<path d="M9.6 58C10.4 51 16 47 24 46L40 46C48 47 53.6 51 54.4 58L52.6 56.6L51 58.4L49.2 56.4L47.4 58.6L45.4 56.4L43.4 58.4L41.4 56.6L39.4 58.6L37.2 56.6L35 58.4L32.8 56.6L30.6 58.4L28.4 56.6L26.4 58.6L24.4 56.6L22.4 58.4L20.4 56.4L18.4 58.6L16.4 56.4L14.4 58.4L12.6 56.6L11 58.4Z" fill="${p.fur}"/>`
      + `<path d="M15 52L17 55M21 49.6L22.4 53M28 48.4L28.6 52M36 48.4L35.4 52M43 49.6L41.6 53M49 52L47 55" stroke="${dk(p.fur, .35)}" stroke-width=".8" fill="none"/>`;
  } else if (k === 'leather') {
    s += base('#7a5333') + over(c.shade())
      + `<path d="M14.6 51.6L31 64M49.4 51.6L33 64" stroke="#4a301b" stroke-width="2" fill="none"/><path d="M14.6 51.6L31 64M49.4 51.6L33 64" stroke="${p.trim}" stroke-width=".5" stroke-dasharray="1 1.6" fill="none"/>`
      + `<path d="M25.4 46.4C27.8 49.6 36.2 49.6 38.6 46.4Z" fill="${p.cloth}"/>`;
  } else if (k === 'toga') {
    s += base('#eee6d4') + over(c.shade())
      + `<path d="M13.6 50.4C24 53.6 35.4 59.6 41.6 64L49.6 64C43.6 57.6 30 49.6 19.6 47Z" fill="${p.cloth}"/>`
      + `<path d="M22 56C26 58.4 29 61 30.4 64M44 51C46 54.4 47.4 58.6 47.6 64M14 58.6C16.4 60 18 62 18.6 64" stroke="#c4b9a2" stroke-width="1" fill="none"/>`;
  } else if (k === 'robe') {
    s += base(p.cloth) + over(c.shade())
      + `<path d="M29.4 47V64M34.6 47V64" stroke="${p.trim}" stroke-width="1.4"/><path d="M25 46.4C27.6 49.4 36.4 49.4 39 46.4" stroke="${dk(p.cloth, .3)}" stroke-width="1.2" fill="none"/>`;
  } else {
    s += base(p.cloth) + over(c.shade())
      + `<path d="M19.4 51C20.4 55.6 20 60 18.6 64M44.6 51C43.6 55.6 44 60 45.4 64" stroke="${dk(p.cloth, .3)}" stroke-width="1" fill="none"/><path d="M26.6 46.4L32 52.4L37.4 46.4" stroke="${dk(p.cloth, .35)}" stroke-width="1.3" fill="none"/>`;
  }
  if (o.collar) {
    s += `<path d="M21.6 46.4C25.6 52.2 38.4 52.2 42.4 46.4C44.2 47.6 44.8 49 44.6 50.4C38.4 56.8 25.6 56.8 19.4 50.4C19.2 49 19.8 47.6 21.6 46.4Z" fill="${c.stripes()}" stroke="${dk(p.trim, .4)}" stroke-width=".5"/>`;
  }
  return s;
}

function cloakBack(c, b) {
  return `<path d="M5 ${b}C5.6 51 12.6 44 24 42L40 42C51.4 44 58.4 51 59 ${b}Z" fill="${dk(c.p.cloth, .2)}"/>`;
}
function cloakFront(c, b) {
  const d = `<path d="M8 ${b}C8 53.5 15 48 25 46.4L26.8 48.8C19.8 51.2 14.8 56 13.6 ${b}Z" fill="${c.p.cloth}"/>`;
  return d + mirror(d) + `<circle cx="25.6" cy="48.4" r="1.6" fill="${c.p.trim}"/><circle cx="38.4" cy="48.4" r="1.6" fill="${c.p.trim}"/>`;
}

function face(c, o) {
  const p = c.p, sk = p.skin, sd = dk(sk, .22);
  let s = '';
  if (o.hair === 'long') s += `<path d="M22.4 24C20.4 32 20.6 41 23.4 47.6L40.6 47.6C43.4 41 43.6 32 41.6 24Z" fill="${p.hair}"/>`;
  s += `<path d="M27.4 36h9.2v10.2c-3 1.8-6.2 1.8-9.2 0z" fill="${sd}"/>`;
  s += `<ellipse cx="23.5" cy="31" rx="1.7" ry="2.7" fill="${sd}"/><ellipse cx="40.5" cy="31" rx="1.7" ry="2.7" fill="${sd}"/>`;
  s += `<ellipse cx="32" cy="30" rx="8.6" ry="10" fill="${sk}"/>`;
  s += `<path d="M23.6 30C24.4 36.6 27.6 40 32 40C36.4 40 39.6 36.6 40.4 30C39.4 35.4 36.4 38.4 32 38.6C27.6 38.4 24.6 35.4 23.6 30Z" fill="#000" fill-opacity=".14"/>`;
  s += `<path d="M26.9 28.3q1.7-1.1 3.4 0M33.7 28.3q1.7-1.1 3.4 0" stroke="${dk(p.hair, .1)}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  s += `<ellipse cx="28.6" cy="30.6" rx="1.05" ry=".85" fill="#1a120d"/><ellipse cx="35.4" cy="30.6" rx="1.05" ry=".85" fill="#1a120d"/>`;
  s += `<path d="M32.2 30.4L31.1 34.4L32.9 34.7" stroke="${dk(sk, .35)}" stroke-width=".8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<path d="M29.9 37.1q2.1.7 4.2 0" stroke="${dk(sk, .5)}" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
  if (o.beard === 'full' || o.beard === 'short') {
    s += `<path d="M23.6 30.6C23.8 38.6 27.4 44 32 44.4C36.6 44 40.2 38.6 40.4 30.6C39.4 34.4 37.4 36 35.4 35.6C34 35.2 33 35.4 32 36C31 35.4 30 35.2 28.6 35.6C26.6 36 24.6 34.4 23.6 30.6Z" fill="${p.hair}"${o.beard === 'short' ? ' fill-opacity=".5"' : ''}/>`;
    if (o.beard === 'full') s += `<path d="M30 37.8q2 .8 4 0" stroke="${dk(p.hair, .5)}" stroke-width=".9" fill="none" stroke-linecap="round"/><path d="M28 40L29 42.6M32 40.6V43.6M36 40L35 42.6" stroke="${dk(p.hair, .3)}" stroke-width=".6" fill="none"/>`;
  } else if (o.beard === 'mustache') {
    s += `<path d="M27.2 35.4C29.2 34.2 31 34.4 32 35.2C33 34.4 34.8 34.2 36.8 35.4C37.8 37.8 38.4 40 38.2 42C37 39.4 35.4 37.4 32 37C28.6 37.4 27 39.4 25.8 42C25.6 40 26.2 37.8 27.2 35.4Z" fill="${p.hair}"/>`;
  } else if (o.beard === 'thin') {
    s += `<path d="M27.6 35.6C29.6 34.8 31 35 32 35.6C33 35 34.4 34.8 36.4 35.6C37.6 36.8 38.4 39 38.2 41.4C37.2 39.2 35.8 37 32 36.8C28.2 37 26.8 39.2 25.8 41.4C25.6 39 26.4 36.8 27.6 35.6Z" fill="${p.hair}"/><path d="M31.1 38.6h1.8l-.3 4.2h-1.2z" fill="${p.hair}"/>`;
  }
  if (o.hair === 'braids') {
    const braid = `<path d="M23.4 27C21.6 34 21.2 42 22.4 51" stroke="${p.hair}" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M21.2 34.4l2.6 1M21 39l2.6 1M21.2 43.6l2.6 1M21.6 48.2l2.4 1" stroke="${dk(p.hair, .35)}" stroke-width=".7"/>`;
    s += braid + mirror(braid);
  }
  if (o.torc) s += `<path d="M26 44.4C28 47.4 36 47.4 38 44.4" stroke="${c.gold()}" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="26" cy="44.4" r="1.5" fill="#e6b94f"/><circle cx="38" cy="44.4" r="1.5" fill="#e6b94f"/>`;
  return s;
}

// ---------- hoofddeksels ----------
const HIGHLIGHT = '<path d="M25.8 20.6C27.2 18.2 29.2 17 31.2 16.8" stroke="#fff" stroke-opacity=".55" stroke-width="1.1" fill="none" stroke-linecap="round"/>';

function helm(c, o) {
  const p = c.p, M = o.gold ? c.gold() : c.metal(), MD = o.gold ? '#8c6416' : dk(p.metal, .5);
  const S = o.gold ? c.gold() : c.steel(), SD = o.gold ? '#8c6416' : '#4c565f';
  switch (o.helm) {
    case 'galea':
    case 'galeaT': {
      const crest = !o.crest ? '' : o.helm === 'galeaT'
        ? `<path d="M18.6 19.2C18.6 9.2 45.4 9.2 45.4 19.2C40.2 16.4 23.8 16.4 18.6 19.2Z" fill="${o.crest}"/><path d="M22 16.6L21.4 13M27 15.4L26.6 11.4M32 15V11M37 15.4L37.4 11.4M42 16.6L42.6 13" stroke="#000" stroke-opacity=".25" stroke-width=".8"/>`
        : `<path d="M24.2 17.8C24.6 9 39.4 9 39.8 17.8C36.6 15.8 27.4 15.8 24.2 17.8Z" fill="${o.crest}"/><path d="M27 15.2L26.6 11.6M30 14.4L29.8 10.4M34 14.4L34.2 10.4M37 15.2L37.4 11.6" stroke="#000" stroke-opacity=".25" stroke-width=".8"/>`;
      const cheek = `<path d="M22.4 26.6L27 27C27.4 30 27.4 33.6 26.4 36.4C25.4 38 24 38.4 23.2 38C22.4 34 22.2 30 22.4 26.6Z" fill="${M}" stroke="${MD}" stroke-width=".5"/>`;
      return crest
        + `<path d="M22.4 25.8L19.4 28.8L22.4 29.6Z" fill="${MD}"/><path d="M41.6 25.8L44.6 28.8L41.6 29.6Z" fill="${MD}"/>`
        + `<path d="M22.4 27C22.2 20 26.4 15.6 32 15.6C37.6 15.6 41.8 20 41.6 27Z" fill="${M}"/>`
        + `<path d="M22.2 25.2C27 23.6 37 23.6 41.8 25.2L41.8 27.6C37 26 27 26 22.2 27.6Z" fill="${MD}"/>`
        + cheek + mirror(cheek) + HIGHLIGHT;
    }
    case 'spangen': {
      const rivets = [24.6, 28.4, 32, 35.6, 39.4].map(x => `<circle cx="${x}" cy="26.7" r=".55" fill="${o.gold ? '#fff3c2' : '#e4e9ee'}"/>`).join('');
      const plume = o.plume ? `<path d="M32 11C30 6 31.6 2.4 35.4 1.6C34 4.4 34.2 7.6 34.6 11Z" fill="${o.plume}"/>` : '';
      return plume
        + `<path d="M22.4 27.4C22.4 20.4 26.4 14 32 10.8C37.6 14 41.6 20.4 41.6 27.4Z" fill="${S}"/>`
        + `<path d="M32 11V27M26.6 15.6C25.4 19 25 23 25.2 27M37.4 15.6C38.6 19 39 23 38.8 27" stroke="${o.gold ? '#8c6416' : p.trim}" stroke-width="1.4" fill="none"/>`
        + `<path d="M22 25.4C27 24 37 24 42 25.4L42 28.2C37 26.8 27 26.8 22 28.2Z" fill="${o.gold ? '#c99a2e' : p.trim}"/>` + rivets
        + `<path d="M30.9 27H33.1V34.2L32 35.4L30.9 34.2Z" fill="${S}" stroke="${SD}" stroke-width=".4"/>` + HIGHLIGHT;
    }
    case 'wild':
      return `<path d="M22.2 30C20.4 22.4 23.2 15.8 27.8 14.4C29.4 13 31.8 12.6 33.6 13.6C36 13.2 38.6 14.6 39.8 16.8C42.6 19.2 43.4 24 41.8 30C40.8 26.8 39.6 25 37.8 24.2C36.6 22.6 34.4 22.2 32.4 22.8C30.6 22.2 28.2 22.6 26.8 24.2C24.6 25 23.2 26.8 22.2 30Z" fill="${p.hair}"/>`
        + `<path d="M26.4 16.6C25.4 18.6 25.2 20.6 25.8 22.6M31 14.6C30 16.8 30 19.4 30.8 21.6M35.6 15C36.6 17 36.8 19.4 36.2 21.8M39.6 18.4C40.4 20.4 40.6 22.6 40 24.6" stroke="${dk(p.hair, .3)}" stroke-width=".8" fill="none" stroke-linecap="round"/>`;
    case 'hood': {
      const h = o.hood || p.hood;
      return `<path d="M20.6 33C19.6 21 24.6 13.6 32 13.6C39.4 13.6 44.4 21 43.4 33C43 38 41.6 42 40 45L38.4 44C40 38 40.4 31 39.6 27C38 23.6 35.4 22.4 32 22.4C28.6 22.4 26 23.6 24.4 27C23.6 31 24 38 25.6 44L24 45C22.4 42 21 38 20.6 33Z" fill="${h}"/>`
        + `<path d="M24.4 27C26 23.6 28.6 22.4 32 22.4C35.4 22.4 38 23.6 39.6 27C37 25.4 27 25.4 24.4 27Z" fill="#000" fill-opacity=".32"/>`
        + `<path d="M27.4 15.6C29 14.6 30.6 14.2 32 14.2" stroke="#fff" stroke-opacity=".3" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    }
    case 'gallic':
    case 'gallicWing': {
      const wing = o.helm === 'gallicWing' ? `<path d="M23.6 20C19 18.6 15.6 14.6 15.2 9.4C17.6 11.8 20.6 13.2 22.6 13.4C21.4 11.6 21.2 9.8 21.6 8.2C23.4 11.4 25 14.4 26 17.2Z" fill="#eef0f2" stroke="#9aa3ad" stroke-width=".5"/><path d="M17.6 12.6L22.6 16.6M21.8 10.4L24.4 15.4" stroke="#9aa3ad" stroke-width=".5"/>` : '';
      const cheek = `<path d="M23 27.6L26.4 28L26.2 34C25.4 35.4 24.2 35.6 23.4 35Z" fill="${M}" stroke="${MD}" stroke-width=".5"/>`;
      return wing + mirror(wing)
        + `<path d="M22.6 27C22.4 19.8 26.6 15.2 32 15.2C37.4 15.2 41.6 19.8 41.4 27Z" fill="${M}"/>`
        + `<path d="M24 22.4C28 20.6 36 20.6 40 22.4" stroke="${MD}" stroke-width=".7" fill="none"/>`
        + `<path d="M21.6 26C27 24.6 37 24.6 42.4 26L42.6 28.2C37 27 27 27 21.4 28.2Z" fill="${MD}"/>`
        + `<rect x="31" y="11.8" width="2" height="4" fill="${MD}"/><circle cx="32" cy="11.4" r="1.9" fill="${M}"/>`
        + cheek + mirror(cheek) + HIGHLIGHT;
    }
    case 'khat':
      return `<path d="M22 28C21.8 19.6 26.4 15.4 32 15.4C37.6 15.4 42.2 19.6 42 28L43.6 41L39.8 41L39.6 29.4L24.4 29.4L24.2 41L20.4 41Z" fill="${p.cloth}" stroke="${p.cloth2}" stroke-width=".5"/>`
        + `<path d="M22 25.4C27 24.2 37 24.2 42 25.4L42 27.8C37 26.6 27 26.6 22 27.8Z" fill="${p.band || p.cloth2}"/>` + HIGHLIGHT;
    case 'nemes': {
      const ur = o.uraeus ? `<path d="M31 21.6C30.6 18.6 31.6 17 32.6 17.4C33.6 17.8 33.6 19.4 32.8 20.4L33 24.6L31.2 24.6Z" fill="${c.gold()}" stroke="#8c6416" stroke-width=".4"/>` : '';
      return `<path d="M21.6 27.4C21.4 19.4 26 15 32 15C38 15 42.6 19.4 42.4 27.4L45.6 48L39.6 48L39.2 30L24.8 30L24.4 48L18.4 48Z" fill="${c.stripes()}" stroke="${dk(p.trim, .45)}" stroke-width=".6"/>`
        + `<path d="M21.8 25.2C27 23.8 37 23.8 42.2 25.2L42.2 27.8C37 26.4 27 26.4 21.8 27.8Z" fill="${o.gold ? c.gold() : p.trim}"/>` + ur;
    }
    case 'hunhat': {
      const flap = `<path d="M21.4 28C20.6 31 20.8 34.6 22.2 37.2L24.4 36.4C23.6 33.6 23.6 30.6 24 28.6Z" fill="${p.fur}"/>`;
      return `<path d="M32 7C30 3.6 27 2.8 25 4C27.6 4.2 29.6 5.4 31 7.6Z" fill="${o.gold ? '#e6b94f' : p.cloth2}"/>`
        + `<path d="M23.4 26C23.8 18.6 27.6 12.4 32 7.6C36.4 12.4 40.2 18.6 40.6 26Z" fill="${o.gold ? c.gold() : p.cloth}"/>`
        + `<path d="M32 8V25" stroke="${o.gold ? '#8c6416' : p.cloth2}" stroke-width="1" fill="none"/><circle cx="32" cy="7.4" r="1.5" fill="${p.trim}"/>`
        + flap + mirror(flap)
        + `<path d="M21.2 24.6C26 22.4 38 22.4 42.8 24.6L42.6 29L41.4 28.2L40.2 29.2L38.8 28.2L37.4 29.2L36 28.2L34.6 29.2L33.2 28.2L32 29.2L30.8 28.2L29.4 29.2L28 28.2L26.6 29.2L25.2 28.2L23.8 29.2L22.4 28.2L21.4 29Z" fill="${p.fur}"/>`
        + `<path d="M23 24.2C27 22.8 37 22.8 41 24.2" stroke="${lt(p.fur, .3)}" stroke-width=".8" fill="none"/>`;
    }
    case 'lamellar': {
      const tail = `<path d="M22.4 26L21 38.4C22.8 40.4 25 40.8 26.8 40.4L26.4 28Z" fill="#8e98a1"/><path d="M22.4 26L21 38.4C22.8 40.4 25 40.8 26.8 40.4L26.4 28Z" fill="${c.plates()}"/>`;
      return `<path d="M32 9.6V4.2" stroke="${SD}" stroke-width="1.2"/><path d="M32 4.6C29.4 5.4 28 8 28.2 10.4C29.8 9 31 8.4 32 8.4C33 8.4 34.2 9 35.8 10.4C36 8 34.6 5.4 32 4.6Z" fill="${p.cloth}"/>`
        + tail + mirror(tail)
        + `<path d="M22.6 26.6C22.8 19 26.6 13 32 9.6C37.4 13 41.2 19 41.4 26.6Z" fill="${S}"/>`
        + `<path d="M22.2 25C27 23.6 37 23.6 41.8 25L41.8 27.6C37 26.2 27 26.2 22.2 27.6Z" fill="${p.trim}"/>` + HIGHLIGHT;
    }
    case 'corinth': {
      const crest = o.crest ? `<path d="M27.4 16C25 9.6 27.4 3.4 32 2.4C36.6 3.4 39 9.6 36.6 16Z" fill="${o.crest}"/><path d="M29.6 15C28.8 10 29.8 6 32 4M34.4 15C35.2 10 34.2 6 32 4M32 4V15" stroke="#000" stroke-opacity=".22" stroke-width=".7" fill="none"/><rect x="30.2" y="14" width="3.6" height="3" rx=".6" fill="${MD}"/>` : '';
      const slit = `<path d="M24.6 27.4C26.8 26.2 29.6 26.6 31 28.6L31 31C29 30 26.4 30.4 24.8 31.4Z" fill="#140c08"/>`;
      return crest
        + `<path d="M22.2 27C22 19.2 26.2 14.8 32 14.8C37.8 14.8 42 19.2 41.8 27L41.6 38.4C39.6 40 37.4 40.6 35.4 40.4L34.4 33.4L33 33.6L33 40.8L31 40.8L31 33.6L29.6 33.4L28.6 40.4C26.6 40.6 24.4 40 22.4 38.4Z" fill="${M}" stroke="${MD}" stroke-width=".5"/>`
        + slit + mirror(slit)
        + `<path d="M24 24.6C28 22.6 36 22.6 40 24.6" stroke="${lt(p.metal, .55)}" stroke-width=".9" fill="none" opacity=".8"/>` + HIGHLIGHT;
    }
    case 'pilos':
      return `<path d="M23 27C23.4 19 27 12.4 32 9C37 12.4 40.6 19 41 27Z" fill="${M}"/>`
        + `<path d="M22.4 25.6C27 24.4 37 24.4 41.6 25.6L41.6 27.8C37 26.8 27 26.8 22.4 27.8Z" fill="${MD}"/>` + HIGHLIGHT;
    case 'viking':
    case 'vikingWing': {
      const wing = o.helm === 'vikingWing' ? `<path d="M23.4 21C19 19.4 16 15.4 15.8 10.6C18 12.8 20.8 14.2 22.6 14.4C21.6 12.6 21.4 10.8 21.8 9.4C23.6 12.4 25 15.2 25.8 18Z" fill="#f4f1ea" stroke="#a9a294" stroke-width=".5"/>` : '';
      return wing + mirror(wing)
        + `<path d="M22.8 27C22.6 19.4 26.8 14.6 32 14.6C37.2 14.6 41.4 19.4 41.2 27Z" fill="${S}"/>`
        + `<path d="M32 14.8V26M22.9 22C27 20.8 37 20.8 41.1 22" stroke="${o.gold ? '#8c6416' : SD}" stroke-width="1.2" fill="none"/>`
        + `<ellipse cx="28.6" cy="30.2" rx="2.6" ry="2" fill="#000" fill-opacity=".28"/><ellipse cx="35.4" cy="30.2" rx="2.6" ry="2" fill="#000" fill-opacity=".28"/>`
        + `<path d="M22.6 25.4H41.4V27.4C41.4 30.8 39.6 33 36.6 33C34.6 33 33.4 31.8 33 30.4H31C30.6 31.8 29.4 33 27.4 33C24.4 33 22.6 30.8 22.6 27.4ZM26 30.2a2.6 2 0 1 0 5.2 0a2.6 2 0 1 0 -5.2 0ZM32.8 30.2a2.6 2 0 1 0 5.2 0a2.6 2 0 1 0 -5.2 0Z" fill="${S}" fill-rule="evenodd" stroke="${SD}" stroke-width=".5"/>` + HIGHLIGHT;
    }
    case 'bear': {
      const ear = `<circle cx="23.4" cy="15.6" r="3.2" fill="${p.fur}"/><circle cx="23.4" cy="15.6" r="1.6" fill="${dk(p.fur, .4)}"/>`;
      return ear + mirror(ear)
        + `<path d="M20.4 34C19 22 24 14.6 32 14.2C40 14.6 45 22 43.6 34C42.6 30 41 27.6 39.6 26.4C37.4 25 35 24.8 32 24.8C29 24.8 26.6 25 24.4 26.4C23 27.6 21.4 30 20.4 34Z" fill="${p.fur}"/>`
        + `<path d="M27.4 24.8C28 20.6 36 20.6 36.6 24.8C35 26.4 29 26.4 27.4 24.8Z" fill="${dk(p.fur, .25)}"/><ellipse cx="32" cy="22.4" rx="1.7" ry="1.1" fill="#1b120c"/>`
        + `<circle cx="28.4" cy="19.4" r=".7" fill="#1b120c"/><circle cx="35.6" cy="19.4" r=".7" fill="#1b120c"/>`
        + `<path d="M22 30L23.6 28.6M42 30L40.4 28.6" stroke="${dk(p.fur, .35)}" stroke-width=".8"/>`;
    }
    case 'laurel':
    case 'olive': {
      const color = o.helm === 'olive' ? '#86a352' : '#e6b94f';
      let s = `<path d="M23.2 28C22.6 20.4 26.8 16.2 32 16.2C37.2 16.2 41.4 20.4 40.8 28C39.4 24.2 36.6 22.6 32 22.6C27.4 22.6 24.6 24.2 23.2 28Z" fill="${p.hair}"/>`;
      for (let i = 0; i <= 9; i++) {
        const deg = 200 + i * 15.5, a = deg * Math.PI / 180;
        const x = f(32 + Math.cos(a) * 9.8), y = f(25 + Math.sin(a) * 6.8);
        s += `<ellipse cx="${x}" cy="${y}" rx="2.3" ry="1.05" transform="rotate(${f(deg + 90 + (i < 5 ? -28 : 28))} ${x} ${y})" fill="${color}" stroke="${dk(color, .45)}" stroke-width=".35"/>`;
      }
      return s;
    }
    default:
      return '';
  }
}

// ---------- schilden ----------
function shield(c, o) {
  const p = c.p;
  let s = '';
  switch (o.shield) {
    case 'scutum':
      s = `<path d="M5 40C11 38 21 38 27 40L27 66L5 66Z" fill="${p.shield}" stroke="${p.trim}" stroke-width="1.4"/>`
        + `<path d="M5 40C11 38 21 38 27 40L27 66L5 66Z" fill="${c.shade()}"/>`
        + `<path d="M16 41.6V64M8.4 52.6H23.6M11 46.4L13.6 49.6M21 46.4L18.4 49.6M11 59L13.6 55.8M21 59L18.4 55.8" stroke="${p.trim}" stroke-width=".9" fill="none" opacity=".85"/>`
        + `<circle cx="16" cy="52.6" r="3.3" fill="${c.metal()}" stroke="${dk(p.metal, .5)}" stroke-width=".5"/>`;
      break;
    case 'round':
      s = `<circle cx="17" cy="53" r="12.5" fill="${p.shield}"/><path d="M11.4 41.8V64M17 40.6V66M22.6 41.8V64" stroke="${dk(p.shield, .35)}" stroke-width=".8"/>`
        + `<circle cx="17" cy="53" r="12.5" fill="${c.shade()}"/><circle cx="17" cy="53" r="12" fill="none" stroke="${c.steel()}" stroke-width="1.6"/>`
        + `<circle cx="17" cy="53" r="3.5" fill="${c.steel()}" stroke="#4c565f" stroke-width=".5"/>`;
      break;
    case 'oval':
      s = `<ellipse cx="17" cy="52" rx="10" ry="14" fill="${p.shield}" stroke="${p.trim}" stroke-width="1.2"/><ellipse cx="17" cy="52" rx="10" ry="14" fill="${c.shade()}"/>`
        + `<path d="M17 38.4V65.6" stroke="${c.metal()}" stroke-width="2"/><path d="M10.6 44C12.4 46.6 12.4 49 10.6 51.4M23.4 53C21.6 55.4 21.6 58 23.4 60.6" stroke="${p.trim}" stroke-width=".9" fill="none"/>`
        + `<ellipse cx="17" cy="52" rx="3" ry="4.6" fill="${c.metal()}" stroke="${dk(p.metal, .5)}" stroke-width=".5"/>`;
      break;
    case 'hoplon':
      s = `<circle cx="18" cy="52" r="13" fill="${c.metal()}" stroke="${dk(p.metal, .5)}" stroke-width=".6"/><circle cx="18" cy="52" r="10.6" fill="${p.cloth}"/>`
        + `<circle cx="18" cy="52" r="10.6" fill="${c.shade()}"/><path d="M12.6 58.6L18 44.6L23.4 58.6" stroke="${c.metal()}" stroke-width="2.6" fill="none" stroke-linejoin="round"/>`;
      break;
    case 'vround':
      s = `<circle cx="17" cy="53" r="12.5" fill="#e8dcc0"/><path d="M17 53V40.5A12.5 12.5 0 0 1 29.5 53ZM17 53V65.5A12.5 12.5 0 0 1 4.5 53Z" fill="${p.shield}"/>`
        + `<circle cx="17" cy="53" r="12.5" fill="${c.shade()}"/><circle cx="17" cy="53" r="12" fill="none" stroke="#5a4532" stroke-width="1.4"/>`
        + `<circle cx="17" cy="53" r="3.4" fill="${c.steel()}" stroke="#4c565f" stroke-width=".5"/>`;
      break;
    case 'egypt':
      s = `<path d="M6 42C6 36.4 28 36.4 28 42L28 66L6 66Z" fill="#eadfc4" stroke="${p.shield}" stroke-width="1.6"/>`
        + `<ellipse cx="12" cy="46" rx="3" ry="2.2" fill="#6b4a2e"/><ellipse cx="21.6" cy="52" rx="3.4" ry="2.6" fill="#6b4a2e"/><ellipse cx="11.4" cy="58" rx="2.6" ry="2" fill="#6b4a2e"/><ellipse cx="22" cy="61.6" rx="2" ry="1.6" fill="#6b4a2e"/>`
        + `<path d="M6 42C6 36.4 28 36.4 28 42L28 66L6 66Z" fill="${c.shade()}"/>`;
      break;
    case 'small':
      s = `<circle cx="16" cy="54" r="9.4" fill="${p.shield}" stroke="#3a2414" stroke-width="1"/><circle cx="16" cy="54" r="9.4" fill="${c.shade()}"/>`
        + [0, 72, 144, 216, 288].map(d => { const a = d * Math.PI / 180; return `<circle cx="${f(16 + Math.cos(a) * 6.6)}" cy="${f(54 + Math.sin(a) * 6.6)}" r=".8" fill="${p.trim}"/>`; }).join('')
        + `<circle cx="16" cy="54" r="3" fill="${c.steel()}"/>`;
      break;
    default:
      return '';
  }
  if (o.big) {
    const [x, y] = o.shield === 'hoplon' ? [18, 52] : o.shield === 'scutum' ? [16, 53] : [17, 53];
    s = `<g transform="translate(${x} ${y}) scale(1.16) translate(${-x} ${-y})">${s}</g>`;
  }
  return s;
}

// ---------- wapens ----------
function sword(c, x, y, rot, len = 24, w = 3) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">`
    + `<path d="M${-w / 2} 0V${f(-len + w)}L0 ${-len}L${w / 2} ${f(-len + w)}V0Z" fill="${c.steel()}" stroke="${STEEL_EDGE}" stroke-width=".5"/>`
    + `<path d="M0 -1.6V${f(-len + w + 1)}" stroke="#fff" stroke-opacity=".45" stroke-width=".6"/>`
    + `<rect x="-4.6" y="-.4" width="9.2" height="2.2" rx="1" fill="${c.p.trim}" stroke="${dk(c.p.trim, .5)}" stroke-width=".4"/>`
    + `<rect x="-1.2" y="1.8" width="2.4" height="5.4" fill="#4a2e1a"/><circle cy="8" r="1.7" fill="${c.p.trim}"/>`
    + hand(c, 0, 4.4) + '</g>';
}
function spear(c, x = 50.5, top = 2.5) {
  return `<path d="M${x} ${top + 9}V64" stroke="${WOOD}" stroke-width="2.2"/>`
    + `<path d="M${x} ${top}C${f(x + 2.2)} ${f(top + 3.6)} ${f(x + 2.6)} ${f(top + 6.6)} ${x} ${f(top + 10.4)}C${f(x - 2.6)} ${f(top + 6.6)} ${f(x - 2.2)} ${f(top + 3.6)} ${x} ${top}Z" fill="${c.steel()}" stroke="${STEEL_EDGE}" stroke-width=".5"/>`
    + hand(c, x, 50);
}
function axe(c, x, y, rot, scale = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">`
    + `<rect x="-1.2" y="-30" width="2.4" height="38" rx="1.1" fill="${c.wood()}"/>`
    + `<path d="M1 -29C6.6 -32 11.6 -28.6 12 -22.4C12.4 -16.2 7.8 -12.6 1 -15.4Z" fill="${c.steel()}" stroke="${STEEL_EDGE}" stroke-width=".5"/>`
    + `<path d="M-1 -27L-4.6 -24.4L-1 -22Z" fill="${c.steel()}"/><path d="M9.6 -27.6C11 -25.6 11.6 -23.6 11.4 -21" stroke="#fff" stroke-opacity=".5" stroke-width=".7" fill="none"/>`
    + hand(c, 0, 3) + '</g>';
}
function bow(c, x0 = 15, y0 = 20, y1 = 66, draw = 40) {
  const mid = (y0 + y1) / 2;
  return `<path d="M${x0} ${y0}C${x0 - 12} ${y0 + 12} ${x0 - 12} ${y1 - 12} ${x0} ${y1}" stroke="#5a3a20" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
    + `<path d="M${x0} ${y0}L${draw} ${mid}L${x0} ${y1}" stroke="#e8e0cc" stroke-width=".7" fill="none"/>`
    + `<path d="M2 ${mid}H${draw}" stroke="#7a5a3a" stroke-width="1.3"/><path d="M0 ${mid}L4.8 ${mid - 2.4}V${mid + 2.4}Z" fill="${c.steel()}"/>`
    + `<path d="M${draw - 4} ${mid}L${draw - .6} ${mid - 2.8}M${draw - 4} ${mid}L${draw - .6} ${mid + 2.8}" stroke="${c.p.trim}" stroke-width="1.2"/>`
    + hand(c, x0 - 9, mid) + hand(c, draw, mid);
}

function weapon(c, o) {
  const p = c.p;
  switch (o.weapon) {
    case 'spear': return spear(c);
    case 'javelin': return spear(c, 51, 15);
    case 'pilum':
      return `<path d="M50.5 30V64" stroke="${WOOD}" stroke-width="2.3"/><path d="M50.5 7V31" stroke="#9aa4ad" stroke-width="1.2"/><path d="M50.5 2L52.2 7.6H48.8Z" fill="${c.steel()}"/><rect x="49" y="29" width="3" height="2.6" fill="#59636d"/>` + hand(c, 50.5, 50);
    case 'gladius': return sword(c, 50, 47, 16, 20, 3.8);
    case 'sword': return sword(c, 50, 47, 16, 25, 3);
    case 'twin': return sword(c, 23, 60, 37, 36, 3) + sword(c, 41, 60, -37, 36, 3);
    case 'axe': return axe(c, 48, 51, -4, o.big ? 1.12 : 1);
    case 'club':
      return `<g transform="translate(50 50) rotate(14)"><path d="M-1.4 9L-1.9 -6C-4.2 -12 -4.8 -20 -3.2 -26C-1.2 -30.4 3.2 -30.4 4.6 -26C5.8 -20 4.8 -12 1.9 -6L1.4 9Z" fill="${c.wood()}" stroke="#3a2414" stroke-width=".6"/><circle cx="-2.2" cy="-18" r="1" fill="#3a2414"/><circle cx="2.6" cy="-22.4" r="1" fill="#3a2414"/><circle cx="1.2" cy="-13" r=".9" fill="#3a2414"/>${hand(c, 0, 4)}</g>`;
    case 'khopesh':
      return `<g transform="translate(50 50) rotate(6)"><path d="M-1.3 0V-11C-1.3 -19.6 4.6 -26.4 11.2 -24.4C13 -23.8 13.4 -22 12 -21C7.4 -22.4 2.6 -18.4 2.4 -11.4L1.3 0Z" fill="${c.gold()}" stroke="#6b4a12" stroke-width=".5"/><rect x="-1.3" y="0" width="2.6" height="7" fill="#3a2414"/>${hand(c, 0, 4)}</g>`;
    case 'bow': return bow(c);
    case 'horn':
      return `<path d="M20 54C12 50 7.6 42 8.2 31.6L13.8 31.2C13.6 40 16.6 46 22 49.6Z" fill="#efe4c8" stroke="#8a7a5a" stroke-width=".6"/><ellipse cx="11" cy="31.4" rx="2.9" ry="1.3" fill="#5a4a32"/><path d="M8.6 36.6L13.8 36.2M9.6 42.2L14.8 41.2M12.4 47L17.2 45" stroke="${p.trim}" stroke-width="1.1"/>` + hand(c, 19.4, 51.6);
    case 'staff': {
      const top = o.helm === 'olive'
        ? `<circle cx="51" cy="8" r="2.2" fill="${c.gold()}"/>`
        : `<path d="M51 9C47 6.6 46 3.4 47.4 1.6C49.6 3.4 50.6 5.6 51 9C51.4 5.6 52.4 3.4 54.6 1.6C56 3.4 55 6.6 51 9Z" fill="#86a352"/><circle cx="49" cy="7" r=".9" fill="#f4f1e8"/><circle cx="53" cy="7" r=".9" fill="#f4f1e8"/><circle cx="51" cy="5.4" r=".9" fill="#f4f1e8"/>`;
      return `<path d="M51 9V64" stroke="${WOOD}" stroke-width="2.4"/>` + top + hand(c, 51, 50);
    }
    case 'scroll':
      return `<g transform="translate(46 53) rotate(-22)"><rect x="-8" y="-3" width="16" height="6" rx="1" fill="#efe3c2"/><ellipse cx="-8" cy="0" rx="1.6" ry="3.4" fill="#d6c294"/><ellipse cx="8" cy="0" rx="1.6" ry="3.4" fill="#d6c294"/><rect x="-1.6" y="-3.2" width="3.2" height="6.4" fill="${p.cloth}"/></g>` + hand(c, 41.6, 56.6);
    case 'banner':
      return `<path d="M53 4V64" stroke="#5a3a20" stroke-width="2"/><circle cx="53" cy="3.6" r="1.7" fill="${c.gold()}"/>`
        + `<path d="M53.8 6H63.4V22L58.6 18.6L53.8 22Z" fill="${p.cloth}" stroke="${p.trim}" stroke-width=".7"/><circle cx="58.6" cy="12.4" r="2.2" fill="${p.trim}"/>` + hand(c, 53, 50);
    case 'crook':
      return `<path d="M50 64V15C50 9.6 57 9.6 57 14.4" stroke="${p.band}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M50 64V15C50 9.6 57 9.6 57 14.4" stroke="${p.trim}" stroke-width="2.6" fill="none" stroke-dasharray="2 2"/>`
        + `<path d="M14 64L19 33" stroke="${p.trim}" stroke-width="2"/><path d="M19 33C16 35 13.4 39 12.6 44M19 33C17.6 36 16.6 40 16.6 45M19 33C19.4 36.4 20 40 21 44" stroke="${p.band}" stroke-width="1.6" fill="none" stroke-dasharray="1.6 .8"/>`
        + hand(c, 50, 50) + hand(c, 15.4, 56);
    default: return '';
  }
}

// ---------- ruiter en paard ----------
function rider(c, r, bottom = 90) {
  return torso(c, r, bottom) + face(c, r) + helm(c, r);
}

const HORSE = 'M31 64C30 57 27.5 51 23.5 47.5C20.5 48.6 16.5 49.2 13.2 48.6C9.8 48 7.4 46 7 43C6.7 40.6 7.8 38.6 9.6 37L16.8 24.4C18 22 19.4 19.8 21 18L21.6 10.4L25.6 15.6C31.5 18.5 37.5 25 41 33.5C43.6 40 45.4 51 46 64Z';
function horse(c, o) {
  const p = c.p, col = o.horse || p.horse, mane = o.mane || p.mane, d = dk(col, .32);
  let s = `<path d="M25.6 15.6C32 18.2 38.2 25 41.6 33.6C44.4 40.4 46.4 51 47 64L52.4 64C51.6 50 49 38.4 45.6 30.6C42 23 35.6 16.2 27.4 13.4Z" fill="${mane}"/>`;
  s += `<path d="${HORSE}" fill="${col}"/><path d="${HORSE}" fill="${c.shade()}"/>`;
  s += `<path d="M7 43C6.7 40.6 7.8 38.6 9.6 37L12.6 31.8C14.4 34.6 14.6 39.6 13.2 48.6C9.8 48 7.4 46 7 43Z" fill="${d}" opacity=".5"/>`;
  s += `<path d="M23.5 47.5C22.6 42.6 19.6 38.4 15.4 36.6" stroke="${d}" stroke-width="1" fill="none" opacity=".8"/>`;
  s += `<path d="M22.2 12.6L24.6 15.4L22.6 16.2Z" fill="${d}"/><path d="M21.4 16C19.6 17.6 18.8 19.6 19 21.6C20.4 20.4 21.8 19.6 23.6 19.4Z" fill="${mane}"/>`;
  s += `<path d="M30 18.6C33 21 35.6 24 37.6 27.4M36.6 23.6C39.6 27.4 41.6 31.4 43 35.6M42 33C43.8 38.6 45 44 45.6 50" stroke="${lt(mane, .28)}" stroke-width=".7" fill="none" opacity=".7"/>`;
  if (o.barding) {
    s += `<path d="M23.5 47.5C28.4 43.2 34.6 38.4 41 33.5C43.6 40 45.4 51 46 64L31 64C30 57 27.5 51 23.5 47.5Z" fill="${p.cloth}"/>`
      + `<path d="M23.5 47.5C28.4 43.2 34.6 38.4 41 33.5" stroke="${p.trim}" stroke-width="1.5" fill="none"/>`
      + `<path d="M23.5 47.5C28.4 43.2 34.6 38.4 41 33.5C43.6 40 45.4 51 46 64L31 64C30 57 27.5 51 23.5 47.5Z" fill="${c.shade()}"/>`
      + `<circle cx="36.4" cy="50" r="3.2" fill="none" stroke="${p.trim}" stroke-width="1.1"/>`;
  }
  if (o.chamfron) {
    s += `<path d="M10.4 37.6L17 25C18.2 22.6 20 21 21.8 20.6L24 22.4L22.6 30.6L14.6 40.6Z" fill="${c.metal()}" stroke="${dk(p.metal, .5)}" stroke-width=".5"/>`
      + `<circle cx="15.4" cy="34.4" r=".6" fill="#fff" fill-opacity=".7"/><circle cx="20.8" cy="27.6" r=".6" fill="#fff" fill-opacity=".7"/>`
      + `<ellipse cx="19.4" cy="25.8" rx="2.3" ry="1.9" fill="${dk(p.metal, .55)}"/>`;
  }
  s += `<ellipse cx="9.8" cy="41" rx="1.1" ry="1.6" fill="#140d09" transform="rotate(-20 9.8 41)"/>`;
  s += `<ellipse cx="19.4" cy="25.8" rx="1.5" ry="1.15" fill="#120b07"/><circle cx="19.9" cy="25.4" r=".45" fill="#fff" fill-opacity=".8"/>`;
  s += `<path d="M7.6 45.2C9 46 10.4 46.2 11.8 46" stroke="#140d09" stroke-width=".7" fill="none" stroke-linecap="round"/>`;
  s += `<path d="M9.2 39.4C11.8 41 14.8 40.6 16.8 38.6M16.8 38.6L22.4 30.6L24.6 21.4M22.4 30.6L23.8 39.6" stroke="#3a2416" stroke-width="1.3" fill="none" stroke-linejoin="round"/>`;
  s += `<circle cx="12.4" cy="44.2" r="1.3" fill="none" stroke="#c9c2b4" stroke-width=".8"/><path d="M12.4 44.2C20 46 28 44 35 39.6" stroke="#3a2416" stroke-width="1" fill="none"/>`;
  return s;
}

function cavWeapon(c, o) {
  const p = c.p;
  switch (o.weapon) {
    case 'lance':
      return `<path d="M56 10V64" stroke="${WOOD}" stroke-width="2"/><path d="M56 1.4C57.8 4.8 58.2 7.8 56 11C53.8 7.8 54.2 4.8 56 1.4Z" fill="${c.steel()}" stroke="${STEEL_EDGE}" stroke-width=".5"/>`
        + `<path d="M56.8 11.6L64.4 13.6L61 15.6L64.4 17.6L56.8 19.6Z" fill="${p.cloth}" stroke="${p.trim}" stroke-width=".5"/>` + hand(c, 56, 47);
    case 'sword': return sword(c, 55, 46, 14, 26, 3);
    case 'axe': return axe(c, 55, 49, 8, .95);
    case 'bow':
      return `<path d="M55 14C63 25 63 41 55 52" stroke="#5a3a20" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M55 14V52" stroke="#e8e0cc" stroke-width=".6"/>` + hand(c, 59.4, 33);
    case 'staff':
      return `<path d="M56 9V64" stroke="${WOOD}" stroke-width="2.2"/><path d="M56 9C52 6.6 51 3.4 52.4 1.6C54.6 3.4 55.6 5.6 56 9C56.4 5.6 57.4 3.4 59.6 1.6C61 3.4 60 6.6 56 9Z" fill="#86a352"/><circle cx="54" cy="7" r=".9" fill="#f4f1e8"/><circle cx="58" cy="7" r=".9" fill="#f4f1e8"/>` + hand(c, 56, 46);
    default: return '';
  }
}

const BOLT = '<path d="M13 2L6.6 12.4H10.8L7.6 21L16.4 9.4H11.8L15.4 2Z" fill="#ffe27a" stroke="#c98d1d" stroke-width=".5"/>';

function cavalry(c, o) {
  return `<g transform="translate(22 1) scale(.72)">${rider(c, o.rider)}</g>` + cavWeapon(c, o) + horse(c, o) + (o.bolt ? BOLT : '');
}

function wheel(x, y, r) {
  let sp = '';
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 6;
    sp += `M${f(x - Math.cos(a) * r)} ${f(y - Math.sin(a) * r)}L${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r)}`;
  }
  return `<path d="${sp}" stroke="#8a6a44" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#3b2615" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="${f(r * .24)}" fill="#3b2615"/>`;
}

function chariot(c, o) {
  return `<g transform="translate(29 5) scale(.6)">${rider(c, o.rider)}</g>`
    + `<path d="M58 8V40" stroke="${WOOD}" stroke-width="1.8"/><path d="M58 1.8C59.6 4.6 59.8 7 58 9.6C56.2 7 56.4 4.6 58 1.8Z" fill="${c.steel()}"/>`
    + `<g transform="translate(-3 9) scale(.86)">${horse(c, { horse: o.horse, mane: o.mane, barding: true })}</g>`
    + `<path d="M33 37H60V54H37C34.6 54 33 52.2 33 50Z" fill="${c.gold()}" stroke="#6b4a12" stroke-width=".6"/><path d="M33 42H60V45.4H33Z" fill="${c.p.band || c.p.cloth}"/>`
    + wheel(48, 54, 9.6);
}

// ---------- belegering en kolonisten ----------
const GROUND = '<ellipse cx="32" cy="58.6" rx="27" ry="3.2" fill="#000" opacity=".35"/>';
function banner(c, x, y) {
  return `<path d="M${x} ${y}V${y - 10}" stroke="#3b2615" stroke-width="1.2"/><path d="M${x} ${y - 10}L${x + 10} ${y - 7.6}L${x} ${y - 4.8}Z" fill="${c.p.cloth}" stroke="${c.p.trim}" stroke-width=".5"/>`;
}
function ram(c) {
  return GROUND + banner(c, 32, 15)
    + `<path d="M14 46V30M50 46V30" stroke="#5a3a20" stroke-width="2.6"/>`
    + `<path d="M32 16.4L25 33M32 16.4L39 33" stroke="#c9b48a" stroke-width=".9"/>`
    + `<rect x="10" y="32" width="42" height="6.4" rx="3.2" fill="${c.wood()}" stroke="#3d2716" stroke-width=".6"/><path d="M16 32.6V37.8M46 32.6V37.8" stroke="#3d2716" stroke-width=".8"/>`
    + `<path d="M11.6 35.2C11.6 31.8 9.2 30.4 5.6 30.6C2.4 30.8 .6 32.8 .6 35.2C.6 37.6 2.4 39.6 5.6 39.8C9.2 40 11.6 38.6 11.6 35.2Z" fill="${c.steel()}" stroke="${STEEL_EDGE}" stroke-width=".5"/>`
    + `<path d="M9.6 31.6C6.4 30.6 3.6 32.6 4.2 35.6C4.8 38 8 38.2 8.6 36C9 34.4 7.4 33.6 6.6 34.8" stroke="#4c565f" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
    + `<path d="M6 30C14 24.6 23 19 32 15.4C41 19 50 24.6 58 30" stroke="#7a5434" stroke-width="7" fill="none" stroke-linejoin="round"/>`
    + `<path d="M6 30C14 24.6 23 19 32 15.4C41 19 50 24.6 58 30" stroke="#000" stroke-opacity=".18" stroke-width="7" stroke-dasharray="1 3.4" fill="none"/>`
    + `<path d="M5 33.4C13.6 27.8 22.8 22 32 18.4C41.2 22 50.4 27.8 59 33.4" stroke="${c.p.cloth}" stroke-width="1.8" fill="none"/>`
    + `<rect x="6" y="45" width="52" height="5" rx="1.2" fill="#5a3a20"/>` + wheel(18, 52, 6.4) + wheel(46, 52, 6.4);
}
function onagerArt(c, ammo) {
  const shot = ammo === 'fire'
    ? `<path d="M46.4 3C49.6 6.6 51.6 9.4 50.8 12.8C50.2 15.8 48 17.4 46 17.4C43 17.4 41.2 15 41.6 12.2C42 10 43.6 9 44.2 7C45 8.4 45.6 9.4 46.2 9.8C47 7.8 47.2 5.6 46.4 3Z" fill="${c.fire()}"/><circle cx="46" cy="13.6" r="2.4" fill="#fff6c9" opacity=".85"/>`
    : `<circle cx="45.6" cy="12.6" r="${ammo === 'big' ? 5.4 : 4.6}" fill="#9a958b" stroke="#55514a" stroke-width=".6"/><path d="M43 10.6C44 9.6 45.4 9.2 46.6 9.4" stroke="#fff" stroke-opacity=".5" stroke-width=".8" fill="none"/>`;
  return GROUND + banner(c, 43, 23)
    + `<path d="M38.6 44L40.4 24H45.6L47.4 44Z" fill="#5a3a20"/>`
    + `<rect x="31.4" y="21.4" width="18" height="4.6" rx="2.2" fill="${c.p.cloth}" stroke="#3d2716" stroke-width=".5"/>`
    + `<path d="M22.6 45L42.6 13.4L45.6 15.2L25.6 46.6Z" fill="${c.wood()}" stroke="#3d2716" stroke-width=".5"/>`
    + `<path d="M42 14.4L41 12C42.6 10.2 46.4 9.8 48.6 11.4L47.6 13.6Z" fill="#4a3220"/>` + shot
    + `<rect x="8" y="44" width="46" height="6" rx="1.4" fill="${c.wood()}" stroke="#3d2716" stroke-width=".6"/>`
    + `<ellipse cx="23" cy="44.6" rx="4.6" ry="3.6" fill="#5b4632" stroke="#2e2014" stroke-width=".6"/><path d="M19.4 43H26.6M19 45.4H27" stroke="#a48a62" stroke-width=".7"/>`
    + wheel(16, 52, 6.2) + wheel(46, 52, 6.2);
}
function trebuchet(c) {
  return GROUND
    + `<rect x="6" y="52" width="52" height="5" rx="1.2" fill="#5a3a20"/>`
    + `<path d="M14 54L32 15L50 54M21 39H43" stroke="${WOOD}" stroke-width="3.2" fill="none" stroke-linejoin="round"/>`
    + `<path d="M8 5L46 23" stroke="${WOOD}" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="16.4" r="2" fill="${c.p.trim}" stroke="#3d2716" stroke-width=".5"/>`
    + `<path d="M46 23V27.4" stroke="#c9b48a" stroke-width="1"/><rect x="40" y="27.4" width="12" height="10" rx="1.2" fill="#4a3220" stroke="#2a1a0e" stroke-width=".6"/><path d="M40 31H52M40 34.4H52" stroke="${c.steel()}" stroke-width="1"/>`
    + `<path d="M8 5C6 10 7 14 10 18" stroke="#c9b48a" stroke-width=".9" fill="none"/><circle cx="10.6" cy="19.8" r="3.2" fill="#9a958b" stroke="#55514a" stroke-width=".6"/>`
    + `<path d="M32 13V6" stroke="#3b2615" stroke-width="1.1"/><path d="M32 6L41 8.2L32 10.6Z" fill="${c.p.cloth}" stroke="${c.p.trim}" stroke-width=".5"/>`;
}
function ballista(c) {
  return GROUND
    + `<path d="M30 38L20 57M34 38L44 57M32 38V57" stroke="${WOOD}" stroke-width="2.6" stroke-linecap="round"/>`
    + `<path d="M41 22L28 11M41 45L28 56" stroke="${WOOD}" stroke-width="2.6" stroke-linecap="round"/><path d="M28 11L13 33.5L28 56" stroke="#e8e0cc" stroke-width=".8" fill="none"/>`
    + `<rect x="6" y="31" width="50" height="5" rx="1" fill="${c.wood()}" stroke="#3d2716" stroke-width=".6"/>`
    + `<rect x="38" y="19.4" width="6.4" height="28" rx="1.4" fill="${c.metal()}" stroke="${dk(c.p.metal, .5)}" stroke-width=".6"/>`
    + `<rect x="38.8" y="21" width="4.8" height="8.6" fill="#6b5a44"/><rect x="38.8" y="37.6" width="4.8" height="8.6" fill="#6b5a44"/>`
    + `<path d="M39 23H43.4M39 25.4H43.4M39 27.8H43.4M39 39.6H43.4M39 42H43.4M39 44.4H43.4" stroke="#3a2e22" stroke-width=".6"/>`
    + `<path d="M13 33.5H59" stroke="#5a3a20" stroke-width="1.6"/><path d="M58.6 31.2L63.4 33.5L58.6 35.8Z" fill="${c.steel()}"/>`
    + `<path d="M13 33.5L17 31M13 33.5L17 36" stroke="${c.p.cloth}" stroke-width="1.2"/>` + banner(c, 41, 19);
}
function wagon(c) {
  return GROUND
    + `<path d="M6 46L-2 50" stroke="${WOOD}" stroke-width="2"/>`
    + `<path d="M9 40C9 22 17 16 31 16C45 16 53 22 53 40Z" fill="#efe6cf"/><path d="M9 40C9 22 17 16 31 16C45 16 53 22 53 40Z" fill="${c.shade()}"/>`
    + `<path d="M19 40C19 25 23 19 27 17.4M31 40V16M43 40C43 25 39 19 35 17.4" stroke="#c9bb98" stroke-width="1.2" fill="none"/>`
    + `<path d="M9.6 33.6H52.4V37.4H9.4Z" fill="${c.p.cloth}"/>`
    + `<path d="M5 40H57L55 48H7Z" fill="${c.wood()}" stroke="#3d2716" stroke-width=".6"/><path d="M6 44H56" stroke="#3d2716" stroke-width=".5"/>`
    + `<ellipse cx="31" cy="37.4" rx="4.2" ry="2.6" fill="#8a6a44"/>` + wheel(16, 52, 7) + wheel(46, 52, 7);
}

const STAR = '<path d="M9.6 5L11 10L16 11.4L11 12.8L9.6 17.8L8.2 12.8L3.2 11.4L8.2 10Z" fill="#ffeaa6"/><circle cx="9.6" cy="11.4" r="1.1" fill="#fff"/>';

function foot(c, o) {
  const b = 64;
  let s = '';
  if (o.cloak) s += cloakBack(c, b);
  s += torso(c, o, b);
  if (o.cloak) s += cloakFront(c, b);
  s += face(c, o) + helm(c, o);
  if (o.shield) s += shield(c, o);
  s += weapon(c, o);
  return s;
}

// ---------- samenstellen ----------
function normTribe(t) { return PAL[t] ? Number(t) : 0; }
function slotKey(slot) { return slot === 'hero' || slot === -1 ? 'h' : String(Number(slot) || 0); }
export function unitArtId(tribe, slot) { return 'ua' + normTribe(tribe) + '-' + slotKey(slot); }

function spec(tribe, slot) {
  const t = normTribe(tribe);
  if (slotKey(slot) === 'h') return { t: 'foot', hero: true, cloak: true, gold: true, weapon: 'sword', ...HEROES[t] };
  return (UNITS[t] || UNITS[0])[Number(slot)] || UNITS[0][0];
}

function build(tribe, slot) {
  const t = normTribe(tribe), id = unitArtId(t, slot);
  const c = context(t, id);
  const o = spec(t, slot);
  const kind = slotKey(slot) === 'h' ? 'hero' : unitKind(t || 0, Number(slot));
  let body;
  switch (o.t) {
    case 'cav': body = cavalry(c, o); break;
    case 'chariot': body = chariot(c, o); break;
    case 'ram': body = ram(c); break;
    case 'onager': body = onagerArt(c, o.ammo); break;
    case 'trebuchet': body = trebuchet(c); break;
    case 'ballista': body = ballista(c); break;
    case 'wagon': body = wagon(c); break;
    default: body = foot(c, o);
  }
  if (o.hero) body += STAR;
  const p = c.p;
  const defs = `<radialGradient id="${id}bg" cx=".5" cy=".38" r=".78"><stop offset="0" stop-color="${p.bg[0]}"/><stop offset="1" stop-color="${p.bg[1]}"/></radialGradient>`
    + `<clipPath id="${id}cl"><rect width="64" height="64" rx="12"/></clipPath>` + [...c.defs.values()].join('');
  const inner = `<rect width="64" height="64" rx="12" fill="url(#${id}bg)"/>`
    + `<g clip-path="url(#${id}cl)"><path d="${RAYS}" fill="${o.hero ? '#ffe7a0' : p.trim}" opacity="${o.hero ? '.16' : '.07'}"/>${body}`
    + `<rect y="60.6" width="64" height="3.4" fill="${ROLE_COLORS[kind] || ROLE_COLORS.atk}"/></g>`
    + `<rect x=".6" y=".6" width="62.8" height="62.8" rx="11.4" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2"/>`;
  return { id, defs, inner };
}

const cache = new Map();
function built(tribe, slot) {
  const id = unitArtId(tribe, slot);
  if (!cache.has(id)) cache.set(id, build(tribe, slot));
  return cache.get(id);
}

// Een losse, zelfstandige tekening, bijvoorbeeld voor tests of een export.
export function unitArtSVG(tribe, slot, size = 64) {
  const a = built(tribe, slot);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}"><defs>${a.defs}</defs>${a.inner}</svg>`;
}

export function unitArtSymbol(tribe, slot) {
  const a = built(tribe, slot);
  return `<symbol id="${a.id}" viewBox="0 0 64 64"><defs>${a.defs}</defs>${a.inner}</symbol>`;
}

// In de browser staat elke tekening één keer in een verborgen sprite. Elk gebruik verwijst ernaar.
const placed = new Set();
function place(tribe, slot) {
  const id = unitArtId(tribe, slot);
  if (placed.has(id) || typeof document === 'undefined') return id;
  let sprite = document.getElementById('unit-sprite');
  if (!sprite) {
    sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sprite.id = 'unit-sprite';
    sprite.setAttribute('aria-hidden', 'true');
    sprite.setAttribute('focusable', 'false');
    sprite.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.prepend(sprite);
  }
  if (!sprite.querySelector('#' + id)) sprite.insertAdjacentHTML('beforeend', unitArtSymbol(tribe, slot));
  placed.add(id);
  return id;
}

export function unitArt(tribe, slot, cls = 'unit-art') {
  const id = place(tribe, slot);
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;
}

export const ART_TRIBES = [1, 2, 3, 6, 7, 8, 9];
