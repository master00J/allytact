// Maakt de deelafbeeldingen (1200×630, één per taal) en de app-pictogrammen in web/assets.
// Draai eerst `npm run build`: de afbeeldingen gebruiken het lettertype en de burcht uit dist/.
// Opnieuw draaien na een tekstwijziging: `npm run og`.
import { chromium } from 'playwright';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { catalogs } from '../public/locales.js';
import { LANGS } from '../public/i18n.js';
import { TOPICS } from './topics.mjs';

if (!existsSync('dist/assets/serif.woff2')) throw new Error('Draai eerst npm run build');
const file = path => pathToFileURL(resolve(path)).href;
const esc = v => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const crest = file('web/assets/crest.svg');
const base = `<meta charset="utf-8"><style>
@font-face{font-family:Source;src:url('${file('dist/assets/serif.woff2')}') format('woff2')}
*{box-sizing:border-box;margin:0}
body{background:#090f19;color:#f7f8fb;font-family:system-ui,'Segoe UI',sans-serif}
</style>`;

const ogHtml = lang => {
  const t = catalogs[lang];
  const chips = ['attack', 'defense', 'discord', 'map'].map(id => '<span>' + esc(TOPICS[id].short[lang]) + '</span>').join('');
  return base + `<style>
.og{position:relative;width:1200px;height:630px;overflow:hidden;padding:64px 72px;display:flex;flex-direction:column}
.bg{position:absolute;inset:0;z-index:-1;background:
  linear-gradient(90deg,#090f19 0%,#090f19f2 34%,#090f1999 58%,#090f1940 80%),
  linear-gradient(0deg,#090f19 0%,transparent 40%),
  url('${file('web/assets/citadel.webp')}') 70% 20% / cover no-repeat}
.brand{display:flex;align-items:center;gap:16px;font:600 44px/1 Source,Georgia,serif;letter-spacing:-.035em}
.pill{margin-top:58px;align-self:flex-start;padding:8px 16px;border:1px solid #e2b36655;border-radius:999px;background:#e5b26318;color:#edc47a;font-weight:650;font-size:20px;letter-spacing:.02em}
h1{margin-top:22px;font:600 86px/1.02 Source,Georgia,serif;letter-spacing:-.04em;color:#fffcf6;max-width:780px}
h1 em{font-style:normal;color:#edc47a}
.chips{margin-top:auto;display:flex;flex-wrap:wrap;gap:12px;max-width:820px}
.chips span{padding:10px 16px;border-radius:10px;border:1px solid #ffffff22;background:#111b2bcc;font-size:20px;font-weight:600;color:#dfe4ec}
.url{position:absolute;right:72px;bottom:64px;font-size:22px;font-weight:650;color:#edc47a;letter-spacing:.01em}
</style><div class="og"><div class="bg"></div>
<div class="brand"><img src="${crest}" width="52" height="58" alt="">Allytact</div>
<div class="pill">${esc(t['home.eyebrow'])}</div>
<h1>${esc(t['home.hero1'])}<br><em>${esc(t['home.hero2'])}</em></h1>
<div class="chips">${chips}</div><div class="url">allytact.com</div></div>`;
};

const iconHtml = size => base + `<style>
.icon{width:${size}px;height:${size}px;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#1d2c45,#090f19 70%)}
.icon img{height:${Math.round(size * .66)}px}
</style><div class="icon"><img src="${crest}" alt=""></div>`;

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
const page = await browser.newPage();
// Een echt bestand als pagina, zodat het de lokale lettertypes en afbeeldingen mag laden.
const temp = join(tmpdir(), 'allytact-og.html');
async function shoot(html, width, height, out) {
  await page.setViewportSize({ width, height });
  await writeFile(temp, html);
  await page.goto(pathToFileURL(temp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width, height } });
  console.log(out);
}
await mkdir('web/assets/og', { recursive: true });
for (const lang of Object.keys(LANGS)) await shoot(ogHtml(lang), 1200, 630, 'web/assets/og/og-' + lang + '.png');
for (const size of [180, 192, 512]) await shoot(iconHtml(size), size, size, 'web/assets/icon-' + size + '.png');
await browser.close();
await rm(temp, { force: true });
