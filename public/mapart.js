// Tekenwerk van de kaart in de stijl van een spelkaart: grasland, dorpen als groepjes huizen en
// coördinaatlinialen langs de rand. Eigen vectortekeningen voor de dagkaart en handmatig ingevoerde dorpen.
// Lege velden blijven gras: valleien en oases staan niet in map.sql, dus die tekenen we niet.

// Vanaf deze schaal (schermpixels per veld) tekent de kaart huizen in plaats van vlakjes.
export const NEAR_PX = 15;

// Vijf groottes, net als de vlakjes: gehucht tot stad.
export function hutSize(pop) {
  const n = Number(pop) || 0;
  return n < 50 ? 0 : n < 150 ? 1 : n < 400 ? 2 : n < 900 ? 3 : 4;
}

// Vaste pseudo-willekeur, zodat het gras er bij elke weergave hetzelfde uitziet.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const f2 = n => Math.round(n * 100) / 100;

function grass(id) {
  const r = rng(7), tufts = [], spots = [];
  for (let i = 0; i < 35; i++) {
    const x = f2(.12 + r() * 6.6), y = f2(.3 + r() * 6.6), h = f2(.08 + r() * .09);
    tufts.push(`M${x} ${y}l-.07-${h}M${f2(x + .05)} ${y}l.02-${f2(h + .05)}M${f2(x + .1)} ${y}l.09-${h}`);
  }
  // Binnen de tegelranden blijven zodat kleurvlakken niet recht worden afgesneden.
  for (let i = 0; i < 12; i++) spots.push(`<path class="gs" transform="translate(${f2(.2 + r() * 5.6)} ${f2(.4 + r() * 6.2)}) scale(${f2(.4 + r() * .65)})" d="M0 0q.26-.34.62-.17Q1-.19 1 .06.67.22.48.12.15.25 0 0"/>`);
  return `<pattern id="grass-${id}" width="7" height="7" patternUnits="userSpaceOnUse">${spots.join('')}<path class="gt" d="${tufts.join('')}"/></pattern>
    <pattern id="meadow-${id}" width="23" height="19" patternUnits="userSpaceOnUse">
      <path class="gm" d="M1 6Q2 2 7 3C13 0 17 6 10 7Q2 10 1 6M13 15C12 12 16 13 17 11Q22 9 22 14C21 18 12 19 13 15"/>
      <path class="gd" d="M1 14Q3 10 6 12C11 9 16 14 8 15Q2 19 1 14M16 4C17 1 21 0 22 5Q20 9 16 8Q12 7 16 4"/>
    </pattern>`;
}

// Eigen miniaturen op een raster van 64 × 64. Licht van linksboven. Alleen het vaandel
// en de rand van het perceel volgen de kleurmodus; ook in een andere modus blijft het volk herkenbaar.
const BUILDINGS = {
  // Onbekend volk: eenvoudig erf.
  0: `<path fill="#f5d59a" d="M10 32h44v25H10z"/>
    <path fill="#99583a" d="M4 34 29 10l31 24z"/>
    <path fill="#583528" d="M25 57V40h12v17"/>`,
  // Romeinen: villa met terracotta dak, arcade en klokkentoren.
  1: `<path fill="#f9e2b5" d="M7 30h50v25L40 60 7 56zM32 31V11h19v22z"/>
    <path fill="#b68058" stroke="none" d="M40 36l17-6v25l-17 5zM44 12h7v19h-7z"/>
    <path fill="#ce4f2b" d="M27 14 41 3l15 10-10 3zM2 34l13-15 32 2 15 12-21 6z"/>
    <path fill="#f98c49" stroke="none" d="M7 32l9-11 28 2-6 12zM33 12l8-7 3 8z"/>
    <path fill="#583128" stroke="none" d="M12 56V45a4 4 0 0 1 8 0v12zm14 2V46a4 4 0 0 1 8 0v13zM45 42l7-2v11l-7 2zM36 16h5v5h-5z"/>`,
  // Germanen: steile strogevel met gekruiste nokbalken en vakwerk.
  2: `<path fill="#a75c30" d="M9 36 25 9l30 27v18l-15 6-31-5z"/>
    <path fill="#d39b50" d="M3 43 24 8l20 3 17 29-17 5-20-27L9 45z"/>
    <path fill="#f6d37c" stroke="none" d="m28 11 15 2 13 24-12 4z"/>
    <path fill="#f1cb8d" d="M12 43 24 23l14 21z"/>
    <path fill="none" stroke-width="4" d="M17 4l11 11M31 3 20 17M24 25v16M12 54V43l26 1v13"/>
    <path fill="#45271b" d="M20 56V45h10v13M47 48l6-2v5l-6 2z"/>`,
  // Galliërs: ronde lemen woning met een taps toelopend mosdak.
  3: `<path fill="#ecc18a" d="M10 33h44v18c-5 11-39 11-44 0z"/>
    <path fill="#a26a40" stroke="none" d="M39 38h14v13q-3 5-15 6z"/>
    <path fill="#387363" d="M3 36Q24 18 27 8l-1-5 11 2-1 5q6 14 25 26-24 16-58 0z"/>
    <path fill="#83b766" stroke="none" d="M8 35q17-13 22-26l4 1-3 25-5-4-6 7-1-4-6 3z"/>
    <path fill="none" stroke="#f3cf76" d="M23 15q7 4 16 1M9 32q16 9 42 2"/>
    <path fill="#492e22" d="M22 58v-8a6 6 0 0 1 12 0v9M43 46l5-1v6l-5 1z"/>`,
  // Nataren: basaltburcht met een gloeiende poort.
  5: `<path fill="#414358" d="M6 53V20L3 8l8 5 6-8 4 13 11 7 11-7 4-13 6 8 8-5-3 12v33L32 61z"/>
    <path fill="#777c94" d="M4 17h17v7H4zM43 17h17v7H43zM18 55V31l14-16 14 16v24l-14 5z"/>
    <path fill="#27243b" d="M24 58V40l8-9 8 9v18z"/>
    <path fill="#ff9851" stroke="none" d="M29 59V43l3-5 3 5v16zM9 28h5v10H9zM50 28h5v10h-5z"/>`,
  // Egyptenaren: zandstenen pylonen, blauwe friezen en zonneschijf.
  6: `<path fill="#e1a347" d="M25 31V7l5-5 5 5v24zM3 55l6-35h16l2 13h11l2-17h15l6 38-24 6z"/>
    <path fill="#ffe394" stroke="none" d="M6 53l5-30h10l-3 31zM37 57l5-38h9l-1 36z"/>
    <path fill="#258997" d="M5 17h23v7H7zm32-4h21l-1 7H38zM22 31h19v7H22z"/>
    <path fill="#50322a" d="M26 57V39h10v20z"/>
    <circle fill="#f7bc38" cx="31" cy="30" r="5"/>`,
  // Hunnen: vilten joert met rookgat en brede rode weefband.
  7: `<path fill="#ffedc2" d="M5 35Q14 15 25 14v-4h14v4q12 2 20 21v15C51 62 12 62 5 50z"/>
    <path fill="#c9a578" stroke="none" d="M38 16q12 21 6 39 9-1 14-6V35q-6-12-20-19"/>
    <path fill="#b64237" d="M3 32q28 10 58 0v7q-28 10-58 0zM23 9h18v6H23z"/>
    <path fill="none" stroke="#a23b32" d="M25 16 13 34m20-18-6 20m11-20 11 18M6 48q19 12 52 0"/>
    <path fill="#563228" d="M21 58V42h14v17z"/>`,
  // Spartanen: breed fronton, marmeren zuilen en rood doek.
  8: `<path fill="#844735" d="M9 25h46v30H9z"/>
    <path fill="#fff0c8" d="M5 52h54v7H5zM10 27h7v25h-7zm12 0h6v25h-6zm14 0h6v25h-6zm11 0h7v25h-7z"/>
    <path fill="#b3312c" d="M3 25 32 5l29 20zM26 27h12v22l-6-5-6 5z"/>
    <path fill="none" stroke="#ffcc72" stroke-width="3" d="m25 22 7-10 7 10M5 28h54"/>`,
  // Vikingen: langhuis met blauwgrijze dakspanen en opkrullende nok.
  9: `<path fill="#bc7442" d="M9 41 22 14l34 21v18l-17 7-30-5z"/>
    <path fill="#344f75" d="M3 42q14-14 15-30L12 5q9-3 12 7l19 3q2-10 10-9l-6 10q2 13 14 21l-20 8-19-22L9 45z"/>
    <path fill="#759ac1" stroke="none" d="M26 16l16 2q2 10 13 18l-13 5z"/>
    <path fill="none" stroke="#fbd07d" stroke-width="3" d="M7 42Q20 28 21 15q7 17 22 28M20 14l25 3"/>
    <path fill="#3b2926" d="M17 56V40h11v18z"/>
    <circle fill="#edbb5f" cx="47" cy="48" r="5"/>`
};

const tribe = tid => Object.hasOwn(BUILDINGS, tid) ? tid : 0;
const facade = tid => `<g stroke="#39271f" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${BUILDINGS[tribe(tid)]}</g>`;
// Op de kaart delen legenda en buurtkaart een symbool. In de publieke gids staat de gevel los.
export function villageIcon(tid, standalone = false) {
  const content = standalone ? facade(tid) : `<use href="#house-${tribe(tid)}-full"/>`;
  return `<svg class="village-icon" viewBox="0 0 64 64" aria-hidden="true">${content}</svg>`;
}

// Per formaat: plaats van het hoofdgebouw (x, y, breedte) en de bijgebouwen.
const LAYOUTS = [
  [[25, 24, 50]],
  [[14, 16, 57], [54, 44, 32]],
  [[17, 9, 62], [7, 47, 34], [58, 43, 37]],
  [[16, 6, 66], [6, 42, 36], [58, 42, 36]],
  [[7, 25, 32], [61, 25, 32], [15, 0, 70], [8, 47, 35], [57, 47, 35]]
];
function yard(id, level) {
  const rx = [29, 37, 44, 46, 47][level];
  const stone = level === 4;
  return `<symbol id="ground-${level}-${id}" viewBox="0 0 100 100">
    <ellipse fill="#1f281f59" cx="52" cy="72" rx="${rx}" ry="${rx * .5}"/>
    <ellipse fill="#d1ac6b" stroke="#775b35" stroke-width="2" cx="50" cy="63" rx="${rx}" ry="${rx * .56}"/>
    <path fill="#f4d38a" d="M46 60h9l5 ${rx * .6}H42z"/>
    <path fill="currentColor" stroke="#392c24" stroke-width="2.5" d="M71 45V8l22 4-7 6 6 7-21-2"/>
  </symbol>${level < 3 ? '' : `<symbol id="wall-${level}-${id}" viewBox="0 0 100 100">
    <path fill="${stone ? '#a09c99' : '#97623c'}" stroke="#503b2e" stroke-width="2" d="M5 60q6 17 37 20v10Q9 86 5 71zm90 0Q89 77 58 80v10q33-4 37-19z"/>
    <path fill="none" stroke="${stone ? '#ddd8c8' : '#f2c078'}" stroke-width="5" stroke-dasharray="${stone ? '8 4' : '3 3'}" d="M6 60q6 17 36 20m52-20Q88 77 58 80"/>
  </symbol>`}`;
}

// Eén gevel per volk, vijf herbruikbare composities. Nooit losse paden per dorp.
export function mapDefs(id) {
  const yards = LAYOUTS.map((_, level) => yard(id, level));
  const houses = Object.keys(BUILDINGS).map(tid => {
    const key = `${tid}-${id}`;
    return `<symbol id="house-${key}" viewBox="0 0 64 64">${facade(tid)}</symbol>` +
      LAYOUTS.map((buildings, level) => `<symbol id="yard-${level}-${key}" viewBox="0 0 100 100">
        <use href="#ground-${level}-${id}"/>
        ${buildings.map(([x, y, w]) => `<use href="#house-${key}" x="${x}" y="${y}" width="${w}" height="${w}"/>`).join('')}
        ${level < 3 ? '' : `<use href="#wall-${level}-${id}"/>`}
      </symbol>`).join('');
  });
  return `<defs>${grass(id)}${yards.join('')}${houses.join('')}</defs>`;
}

// Alleen dorpen binnen het kader krijgen een tekening.
export function hutMarkup(rows, box, id) {
  const out = [];
  for (const v of rows) {
    if (v.x < box.x0 || v.x > box.x1 || v.y < box.y0 || v.y > box.y1) continue;
    const ref = `yard-${hutSize(v.pop)}-${tribe(v.tid)}-${id}`;
    out.push(`<rect class="plot ${v.cls}" x="${v.x - 0.46}" y="${-v.y - 0.46}" width=".92" height=".92" rx=".32"/><use class="hut ${v.cls}" href="#${ref}" x="${v.x - 0.5}" y="${-v.y - 0.5}" width="1" height="1"/>`);
  }
  return out.join('');
}

// Dorpen op afstand: vlakjes, per kleur samengevoegd tot één pad. Een volle wereld telt ruim
// vijftienduizend dorpen; losse elementen maken het overzicht en de kaart traag. Elke rij:
// {x, y, cls, size, cap}. Kapitalen krijgen een ring. Eigen en gemarkeerde dorpen liggen bovenop.
// plain tekent rechte hoeken: ver uitgezoomd zie je geen ronding, en slepen blijft vloeiend.
const layer = cls => / hi\b/.test(cls) ? 3 : /\b(me|mine)\b/.test(cls) ? 2 : /^ours\b/.test(cls) ? 1 : 0;
const shapes = new Map();
function square(size, plain) {
  const key = size + (plain ? 'p' : '');
  if (!shapes.has(key)) {
    const r = plain ? 0 : f2(Math.min(0.28, size * 0.32)), q = f2(size - 2 * r);
    shapes.set(key, { dx: f2(r - size / 2), dy: size / 2, d: plain ? `h${q}v${q}h-${q}z` : `h${q}a${r} ${r} 0 0 1 ${r} ${r}v${q}a${r} ${r} 0 0 1-${r} ${r}h-${q}a${r} ${r} 0 0 1-${r}-${r}v-${q}a${r} ${r} 0 0 1 ${r}-${r}z` });
  }
  return shapes.get(key);
}
export function markMarkup(rows, box, { squares = true, rings = true, plain = false } = {}) {
  const paths = new Map();
  let caps = '';
  for (const v of rows) {
    if (v.x < box.x0 || v.x > box.x1 || v.y < box.y0 || v.y > box.y1) continue;
    if (squares) {
      const s = square(v.size, plain);
      const list = paths.get(v.cls) || paths.set(v.cls, []).get(v.cls);
      list.push(`M${f2(v.x + s.dx)} ${f2(-v.y - s.dy)}${s.d}`);
    }
    if (rings && v.cap) { const r = f2(v.size * 0.78); caps += `M${f2(v.x - r)} ${-v.y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0`; }
  }
  return (caps ? `<path class="cap" d="${caps}"/>` : '') +
    [...paths].sort((a, b) => layer(a[0]) - layer(b[0])).map(([cls, d]) => `<path class="v ${cls}" d="${d.join('')}"/>`).join('');
}

// Getallen langs de linialen: elke zoveel velden een getal, minstens ~32 pixels uit elkaar.
export function rulerTicks({ cx, cy, span }, w, h) {
  const px = w / span, sy = span * h / w;
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find(n => n * px >= 32) || 100;
  const x0 = cx - span / 2, y1 = cy + sy / 2;
  const xs = [], ys = [];
  for (let x = Math.ceil(x0 / step) * step; x <= cx + span / 2; x += step) if (x >= -200 && x <= 200) xs.push({ v: x, at: (x - x0) * px });
  for (let y = Math.ceil((cy - sy / 2) / step) * step; y <= y1; y += step) if (y >= -200 && y <= 200) ys.push({ v: y, at: (y1 - y) * px });
  return { xs, ys, step, px };
}
