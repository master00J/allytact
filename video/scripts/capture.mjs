// Maakt schermafbeeldingen van de echte demo en de voorbeeldschermen van de website, voor de video.
// Draai vanuit de projectmap, na `npm run build`: node video/scripts/capture.mjs
import { chromium } from 'playwright';
import { mkdir, copyFile } from 'node:fs/promises';
import { serve } from '../../web/serve.mjs';
import { createApi } from '../../api/[action].js';

const server = serve(createApi({ env: {} }));
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
const errors = [];
// Lettertypes en beelden van de website, zodat de video dezelfde stijl heeft.
await mkdir('video/public/fonts', { recursive: true });
for (const font of ['inter', 'serif']) await copyFile('dist/assets/' + font + '.woff2', 'video/public/fonts/' + font + '.woff2');
for (const file of ['crest.svg', 'citadel.webp']) await copyFile('web/assets/' + file, 'video/public/' + file);
const VIEWS = ['overzicht', 'agenda', 'prikbord', 'verdediging', 'aanvallen', 'troepen', 'leden', 'grondstoffen', 'diplomatie', 'doelen', 'rapport', 'farmlijsten', 'groepen', 'rekenhulp'];
try {
  for (const lang of ['en', 'nl']) {
    const out = 'video/public/shots/' + lang + '/';
    await mkdir(out, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, colorScheme: 'dark' });
    await ctx.addInitScript(l => localStorage.setItem('allytact.lang', l), lang);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(lang + ': ' + e.message));
    await page.goto(base + '/demo/', { waitUntil: 'networkidle' });
    await page.waitForSelector('#map-mini .v');
    // De demokeuze bovenaan hoort niet in de video.
    await page.addStyleTag({ content: '#demo-tools{visibility:hidden}' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: out + 'overzicht.png' });
    for (const view of VIEWS.slice(1)) {
      await page.evaluate(v => { location.hash = v; }, view);
      await page.waitForTimeout(700);
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: out + view + '.png' });
    }
    await page.evaluate(() => { location.hash = 'kaart'; });
    await page.waitForSelector('#map-full :is(.v,.hut)', { state: 'attached' });
    for (const mode of ['rel', 'ally', 'act', 'tribe']) {
      await page.selectOption('[data-chg=map-mode]', mode);
      await page.waitForTimeout(600);
      await page.screenshot({ path: out + 'kaart-' + mode + '.png' });
      await page.locator('.mapwrap:has(#map-full)').screenshot({ path: out + 'map-' + mode + '.png' });
    }
    await page.selectOption('[data-chg=map-mode]', 'ally');
    await page.fill('#map-q', '[RAV]');
    await page.press('#map-q', 'Enter');
    await page.waitForSelector('.mapfocus');
    await page.waitForTimeout(500);
    await page.screenshot({ path: out + 'kaart-focus.png' });
    await page.locator('.mapwrap:has(#map-full)').screenshot({ path: out + 'map-focus.png' });
    await page.fill('#map-q', '18|-6');
    await page.press('#map-q', 'Enter');
    await page.selectOption('[data-chg=map-reach][data-k=unit]', '0');
    await page.waitForSelector('#map-full circle.reach');
    await page.waitForTimeout(500);
    await page.screenshot({ path: out + 'kaart-reach.png' });
    await page.locator('.mapwrap:has(#map-full)').screenshot({ path: out + 'map-reach.png' });
    await ctx.close();
    // Voorbeeldschermen van de website, scherp genoeg om in te zoomen.
    const site = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    await site.goto(base + (lang === 'en' ? '/' : '/' + lang + '/'), { waitUntil: 'networkidle' });
    await site.locator('#functies .tabs').scrollIntoViewIfNeeded();
    await site.waitForTimeout(4800);
    await site.locator('#pane-def .mock').screenshot({ path: out + 'mock-def.png' });
    for (const id of ['atk', 'map', 'dc']) {
      await site.click('#tab-' + id);
      await site.waitForTimeout(id === 'dc' ? 4500 : 1200);
      await site.locator('#pane-' + id + ' .mock').screenshot({ path: out + 'mock-' + id + '.png' });
    }
    await site.close();
    console.log(lang, 'klaar');
  }
} finally {
  await browser.close();
  server.close();
}
console.log(errors.length ? 'Fouten:\n' + errors.join('\n') : 'geen fouten');
