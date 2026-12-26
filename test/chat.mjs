// Privéberichten in de browser: vensters, ongelezen, gezien, afscherming en de telefoon. In de demo, zonder database of
// netwerk. Schermafdrukken: ALLYTACT_SHOTS=map.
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
const step = async (name, fn) => { await fn(); console.log('  ok  ' + name); steps++; }, errors = [];
async function open(actor, hash, { width = 1370, height = 900, lang = 'nl', touch = false } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, locale: 'nl-NL', hasTouch: touch, isMobile: touch });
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
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const win = (page, id) => page.locator(`.dm-win[data-peer=${id}]`), badge = page => page.locator('#dm-btn .badge');
const list = async page => { if (!await page.locator('.dm-panel').count()) await page.click('#dm-btn'); await page.locator('.dm-panel').waitFor(); };
const chat = async (page, id) => { await list(page); await page.click(`.dm-item[data-id=${id}]`); await win(page, id).waitFor(); };

try {
  const page = await open('lea', 'overzicht');
  await step('de knop telt ongelezen en de lijst toont het laatste gesprek bovenaan', async () => {
    assert.equal(await badge(page).innerText(), '1');
    assert.match(await page.title(), /^\(1\) /);
    await list(page);
    assert.match(await page.locator('.dm-item').first().innerText(), /Luna[\s\S]*Top!/);
    await page.fill('.dm-find', 'zeph'); assert.equal(await page.locator('.dm-item').count(), 1);
    await page.fill('.dm-find', 'niemand'); assert.match(await page.locator('.dm-list').innerText(), /Geen lid gevonden/);
    await page.fill('.dm-find', '');
  });
  await step('een gesprek openen maakt het gelezen en zet de cursor klaar', async () => {
    await chat(page, 'luna');
    await badge(page).waitFor({ state: 'detached' });
    assert.ok(!/^\(/.test(await page.title()));
    assert.ok(await win(page, 'luna').locator('textarea').evaluate(el => el === document.activeElement));
    assert.equal(await page.locator('.dm-panel').count(), 0);
  });
  await step('Enter verstuurt, Shift+Enter begint een regel, en opmaak blijft tekst', async () => {
    const area = win(page, 'luna').locator('textarea');
    await area.fill('Kijk bij (12|-7) <b>nu</b>'); await area.press('Shift+Enter'); await area.pressSequentially('https://example.org/rapport');
    await area.press('Enter');
    const mine = win(page, 'luna').locator('.dm-block.mine .dm-msg').last();
    await page.waitForFunction(() => !/verstuurd…/.test(document.querySelector('.dm-win[data-peer=luna] .dm-log').innerText));
    assert.equal(await mine.innerText(), 'Kijk bij (12|-7) <b>nu</b>\nhttps://example.org/rapport');
    assert.equal(await mine.locator('b').count(), 0); assert.equal(await mine.locator('a').count(), 2);
    assert.equal(await mine.locator('a').last().getAttribute('rel'), 'noopener noreferrer nofollow');
    assert.equal(await area.inputValue(), '');
  });
  await step('het venster en wat je typt blijven staan als je naar een andere pagina gaat', async () => {
    await win(page, 'luna').locator('textarea').fill('half bericht');
    await page.click('#tabs a[href="#grondstoffen"]'); await page.waitForFunction(() => /Grondstoffen/.test(document.querySelector('#main h1').innerText));
    assert.equal(await win(page, 'luna').locator('textarea').inputValue(), 'half bericht');
    await win(page, 'luna').locator('textarea').fill('');
  });
  await step('drie vensters naast elkaar, het oudste maakt plaats', async () => {
    for (const id of ['max', 'ida', 'finn']) await chat(page, id);
    assert.deepEqual(await page.locator('.dm-win').evaluateAll(all => all.map(el => el.dataset.peer).sort()), ['finn', 'ida', 'max']);
    const boxes = await page.locator('.dm-win').evaluateAll(all => all.map(el => el.getBoundingClientRect()).map(r => [r.left, r.right]).sort((a, b) => a[0] - b[0]));
    assert.ok(boxes.every(([l, r], i) => l >= 0 && r <= 1370 && (!i || l >= boxes[i - 1][1])), JSON.stringify(boxes));
    await shot(page, 'chat-drie');
    await win(page, 'ida').locator('[data-act=dm-fold]').click();
    assert.ok(!await win(page, 'ida').locator('.dm-log').isVisible());
    await win(page, 'finn').locator('textarea').press('Escape');
    assert.equal(await win(page, 'finn').count(), 0);
  });
  await step('de ander ziet het bericht, de afzender ziet daarna Gezien', async () => {
    await be(page, 'luna');
    assert.equal(await badge(page).innerText(), '1');
    await chat(page, 'lea'); await shot(page, 'chat-luna');
    assert.match(await win(page, 'lea').locator('.dm-log').innerText(), /example\.org/);
    await badge(page).waitFor({ state: 'detached' });
    await be(page, 'lea'); await chat(page, 'luna');
    assert.match(await win(page, 'luna').locator('.dm-block.mine').last().innerText(), /Gezien/);
  });
  await step('een ander lid krijgt er niets van, ook niet in de gegevens van de pagina', async () => {
    await be(page, 'ida');
    await list(page);
    assert.ok(!/example\.org|Top!/.test(await page.locator('body').innerText()));
    assert.equal(await page.locator('.dm-item[data-id=luna] small').filter({ hasText: 'Jij' }).count(), 0);
    await page.keyboard.press('Escape'); assert.equal(await page.locator('.dm-panel').count(), 0);
  });
  await step('een eigen bericht verwijderen haalt het bij allebei weg', async () => {
    await be(page, 'lea'); await chat(page, 'luna');
    const row = win(page, 'luna').locator('.dm-block.mine .dm-row', { hasText: 'example.org' });
    await row.hover(); await row.locator('.dm-x').click();
    await page.locator('dialog[open] button[value=yes], dialog[open] .btn.alarm').last().click();
    await row.waitFor({ state: 'detached' });
    await be(page, 'luna'); await chat(page, 'lea');
    assert.ok(!/example\.org/.test(await win(page, 'lea').innerText()));
  });
  await step('vanuit het ledenprofiel begin je een gesprek', async () => {
    await be(page, 'lea'); await page.evaluate(() => { location.hash = 'leden'; });
    await page.locator('tr[data-act=member][data-id=tor]').click();
    await page.locator('#dlg [data-act=dm-open]').click();
    await win(page, 'tor').waitFor();
    assert.ok(!await page.locator('#dlg').evaluate(d => d.open));
    assert.match(await win(page, 'tor').innerText(), /Alleen jij en Torin zien dit gesprek/);
  });
  await page.close();

  const phone = await open('lea', 'berichten/luna', { width: 360, height: 700, touch: true });
  await step('op een telefoon opent een melding het gesprek schermvullend', async () => {
    await win(phone, 'luna').waitFor();
    const box = await win(phone, 'luna').boundingBox();
    assert.deepEqual([box.x, box.y, box.width], [0, 0, 360]); assert.ok(box.height >= 690);
    await win(phone, 'luna').locator('textarea').fill('Vanaf mijn telefoon'); await win(phone, 'luna').locator('.dm-form .btn').click();
    await win(phone, 'luna').locator('.dm-msg', { hasText: 'Vanaf mijn telefoon' }).waitFor();
    await shot(phone, 'chat-telefoon');
    await phone.click('.dm-back'); await phone.locator('.dm-panel').waitFor(); assert.equal(await phone.locator('.dm-win').count(), 0);
    await phone.click('.dm-panel [data-act=dm-panel]'); assert.ok(!await phone.locator('#dms').isVisible());
    // Een link in het gesprek sluit het venster en opent de kaart.
    await chat(phone, 'luna'); await win(phone, 'luna').locator('.dm-msg a').first().click();
    await phone.waitForFunction(() => location.hash === '#kaart' && document.querySelector('#dms').hidden);
  });
  await phone.close();

  for (const [width, lang] of [[320, 'de'], [360, 'es'], [390, 'nl'], [430, 'it'], [480, 'de'], [768, 'de'], [1024, 'en']]) {
    const small = await open('lea', 'overzicht', { width, height: 800, lang });
    await step(`de knop past in de kopbalk op ${width} pixels (${lang})`, async () => {
      assert.ok(await small.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'schuift opzij');
      const [b, others] = await small.evaluate(() => { const r = el => { const x = el.getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; }; return [r(document.querySelector('#dm-btn')), [...document.querySelectorAll('.commandbar>*')].filter(el => el.id !== 'dm-btn' && el.offsetWidth).map(el => [el.id || el.className, ...r(el)])]; });
      assert.ok(b[0] >= 0 && b[2] <= width && b[3] - b[1] >= 33, JSON.stringify(b));
      const [, , meTop, , meBottom] = others.find(([name]) => name === 'me-btn');
      assert.ok(meTop < b[3] && meBottom > b[1], 'de profielknop staat op een tweede regel');
      for (const [name, l, top, r, bottom] of others) assert.ok(r <= b[0] + 1 || l >= b[2] - 1 || bottom <= b[1] || top >= b[3], `${name} overlapt: ${[l, r]} en ${b}`);
      await shot(small, 'kop-' + width);
    });
    await small.close();
  }
  assert.deepEqual(errors, []);
  console.log(`\n${steps} controles geslaagd`);
} finally { await browser.close(); server.close(); }
