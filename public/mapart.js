// Tekenwerk van de kaart in de stijl van een spelkaart: grasland, dorpen als groepjes huizen en
// coördinaatlinialen langs de rand. Eigen vectortekeningen; alleen dorpen uit de openbare dagkaart.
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
  for (let i = 0; i < 46; i++) {
    const x = f2(r() * 7), y = f2(r() * 7), h = f2(0.14 + r() * 0.12);
    tufts.push(`M${x} ${y}l-.07-${h}M${f2(x + 0.06)} ${y}v-${f2(h + 0.05)}M${f2(x + 0.12)} ${y}l.07-${h}`);
  }
  for (let i = 0; i < 9; i++) spots.push(`<ellipse class="gs" cx="${f2(r() * 7)}" cy="${f2(r() * 7)}" rx="${f2(0.35 + r() * 0.5)}" ry="${f2(0.2 + r() * 0.3)}"/>`);
  const r2 = rng(31), meadow = [];
  for (let i = 0; i < 7; i++) meadow.push(`<ellipse class="${i % 2 ? 'gm' : 'gd'}" cx="${f2(r2() * 23)}" cy="${f2(r2() * 19)}" rx="${f2(2.5 + r2() * 4)}" ry="${f2(1.6 + r2() * 2.6)}"/>`);
  return `<pattern id="grass-${id}" width="7" height="7" patternUnits="userSpaceOnUse">${spots.join('')}<path class="gt" d="${tufts.join('')}"/></pattern>
    <pattern id="meadow-${id}" width="23" height="19" patternUnits="userSpaceOnUse">${meadow.join('')}</pattern>`;
}

// Stijlen staan inline: regels uit het stylesheet bereiken de kopieën van een symbool niet,
// inline stijl wel. De kleuren komen uit CSS-variabelen, dus het thema werkt gewoon door.
const ST = {
  hs: 'fill:#00000029',
  hw: 'fill:var(--hut-wall);stroke:var(--hut-line);stroke-width:1.4;stroke-linejoin:round',
  hr: 'fill:var(--hut-roof);stroke:var(--hut-line);stroke-width:1.4;stroke-linejoin:round',
  hd: 'fill:var(--hut-door)',
  hp: 'fill:none;stroke:var(--hut-line);stroke-width:1.6',
  hf: 'fill:currentColor;stroke:var(--hut-line);stroke-width:.8;stroke-linejoin:round',
  pal: 'fill:none;stroke:var(--hut-fence);stroke-width:3;stroke-dasharray:2.5 1.6',
  wall: 'fill:var(--hut-yard);stroke:var(--hut-stone);stroke-width:4.5',
  tw: 'fill:var(--hut-stone);stroke:var(--hut-line);stroke-width:1.4',
  nf: 'fill:var(--hut-dark);stroke:var(--hut-line);stroke-width:1.6;stroke-linejoin:round'
};
// Eén huis: muur, dak en deur. (cx, cy) is de onderkant van het dak; s schaalt.
function hut(cx, cy, s) {
  const p = n => f2(n * s);
  return `<path style="${ST.hw}" d="M${f2(cx - p(9))} ${f2(cy - p(3))}h${p(18)}v${p(12)}h-${p(18)}z"/>` +
    `<path style="${ST.hr}" d="M${f2(cx - p(12))} ${f2(cy - p(2))}L${cx} ${f2(cy - p(15))}L${f2(cx + p(12))} ${f2(cy - p(2))}z"/>` +
    `<path style="${ST.hd}" d="M${f2(cx - p(2.5))} ${f2(cy + p(9))}v-${p(6)}h${p(5)}v${p(6)}z"/>`;
}
// Vlag in de kleur van de relatie of kleurmodus (currentColor van het use-element).
function flag(x, y, s = 1) {
  const p = n => f2(n * s);
  return `<path style="${ST.hp}" d="M${x} ${y}v-${p(19)}"/><path style="${ST.hf}" d="M${x} ${f2(y - p(19))}l${p(13)} ${p(4)}-${p(13)} ${p(5)}z"/>`;
}

const SYMBOLS = [
  // Gehucht
  () => `<ellipse style="${ST.hs}" cx="50" cy="74" rx="22" ry="7"/>${hut(50, 58, 1.45)}${flag(50, 36, 0.9)}`,
  // Dorp
  () => `<ellipse style="${ST.hs}" cx="50" cy="74" rx="34" ry="9"/>${hut(35, 62, 1.2)}${hut(64, 56, 1.3)}${flag(64, 37, 0.9)}`,
  // Groot dorp
  () => `<ellipse style="${ST.hs}" cx="50" cy="74" rx="40" ry="11"/>${hut(50, 40, 1.15)}${hut(30, 64, 1.15)}${hut(68, 64, 1.2)}${flag(50, 23, 0.85)}`,
  // Versterkt dorp met palissade
  () => `<ellipse style="${ST.hs}" cx="50" cy="72" rx="44" ry="14"/><ellipse style="${ST.pal}" cx="50" cy="56" rx="43" ry="33"/>${hut(40, 40, 1.05)}${hut(66, 46, 1)}${hut(28, 64, 1)}${hut(56, 70, 1.05)}${flag(40, 25, 0.8)}`,
  // Stad met stenen muur en toren
  () => `<ellipse style="${ST.hs}" cx="50" cy="72" rx="46" ry="15"/><ellipse style="${ST.wall}" cx="50" cy="56" rx="45" ry="35"/>` +
    `<path style="${ST.tw}" d="M43 18h14v34H43z"/><path style="${ST.hr}" d="M40 19l10-13 10 13z"/>` +
    `${hut(26, 50, 0.95)}${hut(74, 50, 0.95)}${hut(32, 74, 1)}${hut(66, 74, 1)}${flag(50, 6, 0.85)}`,
];
// Natarendorpen: een donker stenen fort.
const NATAR = `<ellipse style="${ST.hs}" cx="50" cy="76" rx="40" ry="10"/>
  <path style="${ST.nf}" d="M18 34h10v-7h8v7h8v-7h12v7h8v-7h8v7h10v42H18z"/><path style="${ST.hd}" d="M44 76V60a6 6 0 0 1 12 0v16z"/>${flag(50, 27, 0.85)}`;

// Patronen en symbolen voor één kaart. id houdt de kleine en de grote kaart uit elkaar.
export function mapDefs(id) {
  return `<defs>${grass(id)}${SYMBOLS.map((f, i) => `<symbol id="vh${i}-${id}" viewBox="0 0 100 100">${f()}</symbol>`).join('')}
    <symbol id="vn-${id}" viewBox="0 0 100 100">${NATAR}</symbol></defs>`;
}

// Huizen voor de dorpen binnen het kader. Elke rij: {x, y, cls, pop, nat}. Een veld met een
// lichte ondergrond in de kleur van de relatie, met het huizengroepje erop.
export function hutMarkup(rows, box, id) {
  const out = [];
  for (const v of rows) {
    if (v.x < box.x0 || v.x > box.x1 || v.y < box.y0 || v.y > box.y1) continue;
    const ref = v.nat ? 'vn-' + id : 'vh' + hutSize(v.pop) + '-' + id;
    out.push(`<rect class="plot ${v.cls}" x="${v.x - 0.46}" y="${-v.y - 0.46}" width=".92" height=".92" rx=".2"/><use class="hut ${v.cls}" href="#${ref}" x="${v.x - 0.5}" y="${-v.y - 0.5}" width="1" height="1"/>`);
  }
  return out.join('');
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
