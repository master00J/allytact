// Gedeelde tijdlijn voor beeld en muziek. 120 slagen per minuut: één maat = 2 s = 60 beelden.
// De muziek (scripts/music.mjs) zet op elke scènegrens een slag, dus beeld en klank lopen gelijk.
export const FPS = 30;
export const BAR_FRAMES = 60;
export const SCENES = [
  ['intro', 3], ['hook', 3], ['overview', 3], ['defense', 4], ['attack', 4],
  ['map', 3], ['arsenal', 6], ['access', 4], ['discord', 8], ['promises', 3], ['cta', 4]
];
export const BARS = SCENES.reduce((n, [, bars]) => n + bars, 0);
export const START = {};
let at = 0;
for (const [id, bars] of SCENES) { START[id] = at; at += bars; }
// Slagen in de muziek: elke scènewissel, plus de drie beloftes (één per maat).
export const HITS = [...new Set([
  ...SCENES.slice(1).map(([id]) => START[id]),
  START.promises + 1,
  START.promises + 2
])].sort((a, b) => a - b);
export const DURATION_SEC = BARS * (BAR_FRAMES / FPS);
