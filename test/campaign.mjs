// Aanvalsplanner met meerdere doelen, in de browser en in de demo. Zonder database of netwerk.
// Schermafdrukken: ALLYTACT_SHOTS=map.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from '../web/serve.mjs';
import { createApi } from '../api/[action].js';

const shots = process.env.ALLYTACT_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const server = serve(createApi({ env: {} }));
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
let steps = 0;
const step = async (name, fn) => { await fn(); console.log('  ok  ' + name); steps++; };
const errors = [];
async function open(actor, hash, { width = 1370, height = 900, lang = 'nl' } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, locale: 'nl-NL' });
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([l, a]) => { localStorage.setItem('allytact.lang', l); localStorage.setItem('allytact.demo.actor', JSON.stringify(a)); }, [lang, actor]);
  await page.goto(base + '/demo/#' + hash);
  await page.waitForSelector('#main .wrap');
  await be(page, actor);
  return page;
}
async function be(page, actor) {
  if (await page.locator('#demo-role').inputValue() !== actor) await page.selectOption('#demo-role', actor);
  await page.waitForFunction(a => document.querySelector('#demo-role')?.value === a, actor);
  await page.waitForTimeout(150);
}
const go = (page, hash) => page.evaluate(h => { location.hash = h; }, hash);
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });

try {
  const page = await open('max', 'aanvallen');
  const night = page.locator('.strike', { hasText: 'Operatie Nachtval' });
  await step('een operatie met vier doelen is één kaart met een tijdlijn', async () => {
    assert.match(await night.innerText(), /Operatie Nachtval[\s\S]*4 doelen · 2 nep · geheim/);
    assert.equal(await night.locator('.strike-target').count(), 4);
    assert.match(await night.locator('.strike-out').innerText(), /Torin kan niet/);
    assert.equal(await night.locator('.strike-mark').count(), 7);
    await shot(page, 'strike');
  });
  await step('een golf verschuift door te slepen en met de pijltjestoetsen', async () => {
    const mark = page.locator('[data-wave=nw5]'); await mark.scrollIntoViewIfNeeded();
    const track = await mark.locator('..').boundingBox(), at = await mark.boundingBox();
    assert.match(await mark.innerText(), /^\+4/);
    await page.mouse.move(at.x + 10, at.y + 10); await page.mouse.down();
    await page.mouse.move(at.x + 10 + track.width * 0.2, at.y + 10, { steps: 5 });
    assert.match(await mark.innerText(), /^\+6/, 'de tijd loopt mee tijdens het slepen');
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('[data-wave=nw5]')?.getAttribute('aria-label').includes('+6 s'));
    await mark.focus(); await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => document.querySelector('[data-wave=nw5]')?.getAttribute('aria-label').includes('+5 s'));
    assert.ok(await mark.evaluate(el => el === document.activeElement), 'de golf houdt de focus');
  });
  await step('de verdeler vult de vrije golven en wijst ze toe', async () => {
    await night.locator('[data-act=strike-plan]').click();
    const form = page.locator('#dlg-form');
    await form.locator('[name=k-nacht1]').selectOption('2');
    await form.locator('[name=asleep]').check();
    await form.locator('.plan-row').first().waitFor();
    const n = await form.locator('.plan-row').count();
    assert.ok(n >= 1 && n <= 2);
    assert.match(await form.locator('button[type=submit]').innerText(), new RegExp(`^${n} golf|^${n} golven`));
    await shot(page, 'strike-plan');
    await form.locator('button[type=submit]').click();
    await page.waitForFunction(k => document.querySelectorAll('.strike .strike-mark').length === k, 7 + n);
  });
  await step('een nieuwe operatie met echte doelen en voorgestelde nepdoelen', async () => {
    await page.click('[data-act=strike-new]:not(.quiet)');
    const form = page.locator('#dlg-form');
    await form.locator('[name=name]').fill('Oefenstorm');
    await form.locator('[name=landing]').fill(new Date(Date.now() + 40 * 3600000).toISOString().slice(0, 19));
    await form.locator('[name=reals]').fill('18|-6\nzomaar');
    assert.match(await form.locator('#f-targets').innerText(), /Zwarte Toren[\s\S]*Geen geldige coördinaten: zomaar/);
    await form.locator('[name=reals]').fill('18|-6');
    await form.locator('[name=many]').selectOption('3');
    await form.locator('[data-act=strike-fakes]').click();
    assert.equal((await form.locator('[name=fakes]').inputValue()).split('\n').length, 3);
    assert.equal(await form.locator('#f-targets .err').count(), 0, 'nooit een bondgenoot of pact');
    await form.locator('button[type=submit]').click();
    await page.locator('.strike h3', { hasText: 'Oefenstorm' }).waitFor();
    assert.match(await page.locator('.strike', { hasText: 'Oefenstorm' }).locator('.call-head').innerText(), /4 doelen · 3 nep · geheim/);
  });
  await step('een lid ziet alleen het eigen doel, meldt zich gereed en oefent mee', async () => {
    await night.locator('[data-act=strike-drill]').click();
    await page.locator('#dlg-form [name=wait]').selectOption('2');
    await page.locator('#dlg-form button[type=submit]').click();
    await page.locator('.strike-drill').waitFor();
    await be(page, 'luna');
    const text = await page.locator('#main').innerText();
    assert.ok(!text.includes('Oefenstorm'), 'een geheime operatie zonder eigen golf blijft verborgen');
    // Van Nachtval ziet Luna alleen de doelen waar ze zelf een golf heeft. De verdeler gaf haar misschien een tweede.
    const seen = await page.locator('.strike-target').allTextContents();
    assert.ok(seen.length < 4 && seen.every(s => s.includes('Luna')), seen.length + ' doelen');
    assert.match(text, /Je hebt (een|\d) aanvalsopdracht[\s\S]*Generale repetitie/);
    while (await page.locator('[data-act=wave-ready]').count() > 1) { const n = await page.locator('[data-act=wave-ready]').count(); await page.locator('[data-act=wave-ready]').first().click(); await page.waitForFunction(k => document.querySelectorAll('[data-act=wave-ready]').length < k, n); }
    await page.click('[data-act=wave-ready]');
    await page.waitForFunction(() => !document.querySelector('[data-act=wave-ready]'));
    await page.locator('[data-act=wave-drill]').first().click();
    await page.locator('.drill .tag', { hasText: 'te vroeg' }).first().waitFor();
    await be(page, 'max');
    assert.match(await page.locator('.strike-drill').innerText(), /1 van \d+ geklikt[\s\S]*Luna/);
    await page.click('[data-act=strike-undrill]');
    await page.waitForFunction(() => !document.querySelector('.strike-drill'));
  });
  await step('op een telefoon past alles, in vijf talen', async () => {
    for (const lang of ['nl', 'en', 'de', 'it', 'es']) {
      const phone = await open('max', 'aanvallen', { width: 390, height: 844, lang });
      await phone.locator('.strike .strike-line').first().waitFor();
      assert.ok(await fits(phone), lang);
      assert.ok(!/\b(sk|ord|op)\.[a-z]/.test(await phone.locator('#main').innerText()), lang + ': ontbrekende tekst');
      if (lang === 'de') await shot(phone, 'strike-mobiel');
      await phone.close();
    }
  });
  assert.deepEqual(errors, []);
  console.log(`\n${steps} controles geslaagd`);
} finally { await browser.close(); server.close(); }
