// Van begin tot eind in een echte browser, met de echte API en een database in het geheugen: iemand verlaat de alliantie en
// verliest de toegang, de leider laat hem weer toe, en een partner sluit met een link aan bij een coalitie.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { serve } from '../web/serve.mjs';
import { createApi } from '../api/[action].js';
import { addPlayer, emptyState, member, put, writeState } from '../cloud/workspace.mjs';
import { fresh as discordFresh } from '../discord/respond.mjs';
import { gameDay } from '../public/insights.js';

const shots = process.env.SHOTS, WORLD = 'ts1.x1.europe.travian.com';
const tables = { alliances: [], day_maps: [], coalitions: [], discord_guilds: [], push_devices: [] };
function database() {
  return {
    auth: { getUser: async token => ({ data: { user: { id: token, email_confirmed_at: 'ja' } }, error: null }) },
    from(name) {
      const rows = tables[name] ||= [], tests = [];
      let op = 'select', payload;
      const run = () => {
        if (op === 'insert') { const row = { id: randomUUID(), revision: 0, billing_rev: 0, created_at: new Date().toISOString(), ...structuredClone(payload) }; rows.push(row); return [row]; }
        const hit = rows.filter(r => tests.every(f => f(r)));
        if (op === 'update') for (const r of hit) Object.assign(r, structuredClone(payload));
        if (op === 'delete') for (const r of hit) rows.splice(rows.indexOf(r), 1);
        return structuredClone(hit);
      };
      const q = {
        select() { return q; }, limit() { return q; }, order() { return q; }, upsert(p) { op = 'insert'; payload = p; return q; },
        insert(p) { op = 'insert'; payload = p; return q; }, update(p) { op = 'update'; payload = p; return q; }, delete() { op = 'delete'; return q; },
        eq(k, v) { tests.push(r => r[k] === v); return q; }, in(k, v) { tests.push(r => v.includes(r[k])); return q; },
        contains(k, v) { tests.push(r => v.every(x => r[k].includes(x))); return q; },
        maybeSingle: async () => ({ data: run()[0] ?? null }), single: async () => ({ data: run()[0] }),
        then(ok, fail) { return Promise.resolve({ data: run() }).then(ok, fail); }
      };
      return q;
    }
  };
}
// Twee allianties op dezelfde wereld. Iedereen heeft een eigen account.
const user = {};
function alliance(name, tag, aid, people) {
  const state = emptyState();
  people.forEach(([player, uid], i) => {
    user[player] = randomUUID();
    const id = addPlayer(state, user[player], player, !i);
    Object.assign(state.docs.members[id].data, { uid, approved: true, tribe: 1, joined: Date.now() - 40 * 864e5 });
    if (!i) put(state, 'settings', 'alliance', { name, tag, aid, worldSpeed: 1, tzOffset: 0, embassy: 0, checklist: {}, by: id, at: Date.now() });
  });
  const row = { id: randomUUID(), owner_id: user[people[0][0]], accounts: Object.keys(state.auth), world: WORLD, name, tag, state, revision: 0, billing_rev: 0,
    invite_code: randomUUID().replaceAll('-', '').slice(0, 24).toUpperCase(), trial_until: new Date(Date.now() + 864e5).toISOString() };
  tables.alliances.push(row);
  return row;
}
const PEOPLE = [['Robin', 501], ['Selma', 502], ['Tarik', 503], ['Vera', 504], ['Wolfram', 505], ['Noor', 506], ['Bram', 507], ['Fenna', 508]];
const legio = alliance('Legio', 'LEG', 7, PEOPLE), nova = alliance('Nova Ordo', 'NOVA', 9, [['Felix', 601], ['Cassia', 602]]);
const TAGS = { 0: '', 7: 'LEG', 9: 'NOVA', 11: 'RAV', 12: 'LEG2' };
let mapAt = Date.now() - 60000;
function dayMap(moved = {}) {
  mapAt += 1000;
  const villages = [...PEOPLE.map(([n, uid]) => [n, uid, moved[n] ?? 7]), ['Felix', 601, 9], ['Cassia', 602, 9], ['Raaf', 701, 11], ['Vleugel', 702, 12]]
    .map(([n, uid, aid], i) => [i * 3, 5, 1, 900 + i, 'Dorp ' + n, uid, n, aid, TAGS[aid], 400 + i, 1]);
  const world = { day: gameDay(Date.now(), 0), source: WORLD, villages, growth: {}, fetchedAt: mapAt, changes: [] };
  tables.day_maps = [{ source: WORLD + ':0', fetched_at: mapAt, snapshot: gzipSync(JSON.stringify({ world, history: { days: {} } })).toString('base64') }];
}
const who = (row, name) => tables.alliances.find(r => r.id === row.id).state.docs.members[row.state.auth[user[name]].memberId].data;

const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_test', SUPABASE_SERVICE_ROLE_KEY: 'server-example', DISCORD_APP_ID: '700000000000000001' };
const server = serve(createApi({ env, connect: database }));
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
try {
  const errors = [];
  async function open(name, path, { size = { width: 1280, height: 900 }, login = true, lang = 'nl' } = {}) {
    user[name] ||= randomUUID();
    const page = await (await browser.newContext({ viewport: size })).newPage();
    page.setDefaultTimeout(7000);
    page.on('pageerror', e => errors.push(name + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(name + ': ' + m.text()); });
    await page.addInitScript(({ id, login, lang }) => {
      localStorage.setItem('allytact.lang', lang);
      if (!login && !localStorage.getItem('test.login')) return;
      localStorage.setItem('allytact.session', JSON.stringify({ access_token: id, refresh_token: 'example', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id, email: 'lid@example.com' } }));
    }, { id: user[name], login, lang });
    await page.goto(base + path);
    return page;
  }
  const app = (row, hash) => '/app/?id=' + row.id + hash;
  const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const shot = async (page, name) => { if (shots) await page.screenshot({ path: shots + '/' + name + '.png', fullPage: true }); };
  const submit = page => page.click('#dlg-form button[type=submit]');
  const closed = page => page.waitForSelector('#dlg', { state: 'hidden' });
  const until = async (test, what) => { for (let i = 0; i < 70; i++) { if (test()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail(what); };

  // Iedereen staat op de kaart in de alliantie. Er is nog niets te melden.
  dayMap();
  const page = await open('Robin', app(legio, '#leden'));
  await page.waitForSelector('#left-panel');
  assert.match(await page.innerText('#left-panel'), /meldt hier wie LEG verliet/);
  await until(() => tables.alliances[0].state.inside, 'de eerste kaart is verwerkt');
  assert.equal(await page.locator('#left-panel .task').count(), 0);

  // Tarik stapt over. Zonder instelling houdt hij toegang tot de leider beslist.
  dayMap({ Tarik: 11 });
  await page.reload();
  await page.waitForSelector('#left-panel .task');
  assert.match(await page.innerText('#left-panel .task'), /Tarik[\s\S]*Nu bij RAV/);
  assert.equal(who(legio, 'Tarik').approved, true);
  await shot(page, 'left-one');
  await page.evaluate(() => { location.hash = 'overzicht'; });
  await page.getByText('1 lid heeft de alliantie verlaten').first().waitFor();
  const tarik = await open('Tarik', app(legio, '#leden'));
  await tarik.waitForSelector('main tbody tr');
  assert.equal(await tarik.locator('#left-panel').count(), 0, 'gewone leden zien deze lijst niet');

  // Aanzetten: wie al weg is, staat in dezelfde lijst. Een onbekende vleugel wordt niet stil overgeslagen.
  await page.evaluate(() => { location.hash = 'leden'; });
  await page.click('[data-act=left-set]');
  assert.equal(await page.isVisible('#left-before'), false);
  await page.check('[name=autoLeave]');
  assert.match(await page.innerText('#left-before'), /Tarik/);
  await page.check('[name=kickLeft]');
  await page.fill('#f-wings', 'leg2, xyz');
  await submit(page);
  await page.getByText('xyz staat niet op de dagkaart.').waitFor();
  await page.fill('#f-wings', 'leg2');
  if (shots) await page.screenshot({ path: shots + '/left-form.png' });
  await submit(page); await closed(page);
  const s = () => tables.alliances[0].state.docs.settings.alliance.data;
  assert.deepEqual([s().autoLeave, s().kickLeft, s().wings], [true, true, [12]]);
  assert.equal(who(legio, 'Tarik').approved, false);
  await page.getByText('Geen toegang meer: 1').waitFor();
  assert.match(await page.innerText('#left-panel'), /stopt de toegang tot Allytact vanzelf[\s\S]*verwijdert dit lid ook van de Discord-server/);

  // Tarik ziet waarom, en niets anders meer.
  await tarik.reload();
  await tarik.getByRole('heading', { name: 'Je toegang is gestopt' }).waitFor();
  assert.doesNotMatch(await tarik.innerText('body'), /Selma|Vera/);
  await shot(tarik, 'left-you');

  // Een volgende kaart: Vera gaat naar de vleugel en blijft, Wolfram is weg en verliest de toegang terwijl zijn scherm openstaat.
  const wolfram = await open('Wolfram', app(legio, '#leden'), { size: { width: 390, height: 800 } });
  await wolfram.waitForSelector('main tbody tr');
  dayMap({ Tarik: 11, Vera: 12, Wolfram: 0 });
  await page.reload();
  await page.getByText('Geen toegang meer: 2').waitFor();
  assert.deepEqual([who(legio, 'Vera').approved, who(legio, 'Wolfram').approved, who(legio, 'Wolfram').left.tag], [true, false, '']);
  await wolfram.getByRole('heading', { name: 'Je toegang is gestopt' }).waitFor({ timeout: 17000 });
  assert.equal(await fits(wolfram), true);

  // Terug in de alliantie: de lijst zegt het en één klik laat hem weer toe. Zijn scherm gaat vanzelf verder.
  dayMap({ Tarik: 11, Vera: 12 });
  await page.reload();
  const back = page.locator('#left-panel .task', { hasText: 'Wolfram' });
  await back.getByText('Staat weer in LEG').waitFor();
  await shot(page, 'left-back');
  await back.locator('[data-act=approve]').click();
  await until(() => who(legio, 'Wolfram').approved, 'Wolfram is weer toegelaten');
  await page.getByText('Geen toegang meer: 1').waitFor();
  assert.ok(!who(legio, 'Wolfram').left);
  await wolfram.waitForSelector('main tbody tr', { timeout: 17000 });

  // Wie weer is toegelaten, telt mee zodra een kaart hem in de alliantie zag.
  await page.reload();
  await until(() => tables.alliances[0].state.inside.uids.includes(505), 'Wolfram telt weer mee');

  // Veel tegelijk: niemand verliest vanzelf de toegang. Op een telefoon past alles.
  dayMap({ Tarik: 11, Vera: 12, Selma: 11, Wolfram: 11, Noor: 11, Bram: 11 });
  const phone = await open('Robin', app(legio, '#leden'), { size: { width: 390, height: 844 } });
  await phone.getByText('omdat er iets ongewoons is').waitFor();
  assert.deepEqual(['Selma', 'Wolfram', 'Noor', 'Bram'].map(n => [who(legio, n).approved, who(legio, n).left.hold]), Array(4).fill([true, 'many']));
  assert.equal(await fits(phone), true);
  await shot(phone, 'left-many-phone');
  await phone.locator('#left-panel .task', { hasText: 'Noor' }).locator('[data-act=left-keep]').click();
  await phone.waitForFunction(() => !/Noor/.test(document.querySelector('#left-panel').innerText));
  await phone.getByRole('button', { name: 'Toegang van alle 3 stoppen' }).click();
  await phone.click('dialog[open] button[value=yes]');
  await phone.getByText('Geen toegang meer: 4').waitFor();
  assert.deepEqual([who(legio, 'Noor').approved, who(legio, 'Bram').approved], [true, false]);
  // Een profiel helemaal verwijderen kan ook, na een bevestiging.
  await phone.locator('#left-panel summary').click();
  await phone.locator('#left-panel .task', { hasText: 'Selma' }).locator('[data-act=left-del]').click();
  await phone.click('dialog[open] button[value=yes]');
  await phone.getByText('Verwijderd', { exact: false }).first().waitFor();
  await phone.getByText('Geen toegang meer: 3').waitFor();

  // De Discord-pagina zegt wie de bot nog moet verwijderen en welk recht ontbreekt.
  const st = tables.alliances[0], cat = (n, extra) => ({ memberId: st.state.auth[user[n]].memberId, name: n, at: Date.now(), ...extra });
  st.state.discord = { ...discordFresh(), enabled: true, guildId: '710000000000000001', lang: 'nl', kicks: { 1: cat('Tarik'), 2: cat('Bram') } };
  st.revision++;
  tables.discord_guilds.push({ guild_id: '710000000000000001', alliance_id: st.id, receipts: {}, status: { names: { 2: 'above' } }, seen_at: new Date().toISOString(),
    inventory: { guildName: 'Legioen', canNick: true, canRoles: true, channels: [], roles: [] } });
  await page.goto(base + app(legio, '#discord'));
  await page.reload();
  const box = page.locator('#dc-names');
  await box.getByText('mist hiervoor nog het recht Leden verwijderen').waitFor();
  assert.match(await box.locator('a.btn').getAttribute('href'), /permissions=402672658/);
  assert.match(await box.innerText(), /Nog op de server: Tarik, Bram\./);
  await shot(page, 'left-discord');
  tables.discord_guilds[0].inventory.canKick = true;
  await page.reload();
  await box.getByText('Bram: de rol van de bot staat te laag').waitFor();
  assert.match(await box.innerText(), /Nog op de server: Tarik\./);
  assert.equal(await box.locator('a.btn').count(), 0);

  // ---------- coalitie ----------
  await page.evaluate(() => { location.hash = 'coalitie'; });
  await page.locator('[data-act=coal-new]').first().click();
  await page.fill('#f-name', 'Noordfront');
  await submit(page); await closed(page);
  await page.click('[data-act=coal-invite]');
  const link = await page.inputValue('#dlg[open] #inv-link');
  assert.match(link.slice(base.length), /^\/c\/[0-9a-f]{56}$/);
  assert.match(await page.inputValue('#inv-text'), /^Hallo,\n\nLegio nodigt jullie uit voor de coalitie Noordfront\.[\s\S]*\[url=http/);
  if (shots) await page.screenshot({ path: shots + '/coal-link.png' });
  await page.keyboard.press('Escape');
  await page.click('[data-act=coal-invite]');
  const second = await page.inputValue('#dlg[open] #inv-link');
  assert.notEqual(second, link);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.coal-link').count(), 2);
  await shot(page, 'coal-host');

  // Een gewoon lid van de partner kan niet aansluiten, maar weet wel wie dat kan.
  const cassia = await open('Cassia', link.slice(base.length), { size: { width: 390, height: 844 } });
  await cassia.getByRole('heading', { name: 'Coalitie Noordfront' }).waitFor();
  assert.ok(cassia.url().endsWith('/account/'), 'de code verdwijnt uit de adresbalk');
  assert.match(await cassia.innerText('.box'), /Legio \[LEG\] nodigt je alliantie uit[\s\S]*Alleen de leider of diplomaat/);
  assert.equal(await cassia.locator('[data-action=partner]').count(), 0);
  assert.equal(await fits(cassia), true);
  await cassia.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await cassia.click('[data-action=copy]');
  await cassia.getByText('Link gekopieerd.').waitFor();
  assert.equal(await cassia.evaluate(() => navigator.clipboard.readText()), link);
  await shot(cassia, 'coal-ask-phone');

  // De leider opent de link zonder in te loggen, logt in en sluit met één klik aan.
  const felix = await open('Felix', link.slice(base.length), { login: false });
  await felix.waitForSelector('input[name=email]');
  assert.match(await felix.innerText('.box'), /Coalitie Noordfront[\s\S]*Legio \[LEG\] nodigt je alliantie uit/);
  await shot(felix, 'coal-login');
  await felix.evaluate(() => localStorage.setItem('test.login', 'ja'));
  await felix.reload();
  await felix.getByRole('button', { name: 'Aansluiten met [NOVA]' }).waitFor();
  await shot(felix, 'coal-join');
  await felix.click('[data-action=partner]');
  await felix.waitForURL('**/app/?id=' + nova.id + '#coalitie');
  await felix.waitForSelector('.coal-allies');
  assert.match(await felix.innerText('.coal-allies'), /LEG[\s\S]*NOVA/);
  assert.equal(await felix.locator('.coal-link').count(), 0, 'alleen de hoofdalliantie ziet de open links');
  await shot(felix, 'coal-partner');

  // Daarna brengt dezelfde link ook hun leden naar de coalitiepagina, en de eigen leden ook.
  await cassia.goto(link);
  await cassia.waitForURL('**/app/?id=' + nova.id + '#coalitie');
  await cassia.waitForSelector('.coal-allies');
  assert.equal(await fits(cassia), true);
  await page.goto(second);
  await page.waitForURL('**/app/?id=' + legio.id + '#coalitie');
  await page.waitForSelector('.coal-allies');
  assert.equal(await page.locator('.coal-link').count(), 1);

  // Iemand zonder alliantie maakt er eerst een aan, op de juiste wereld, en gaat dan verder met de uitnodiging.
  const olga = await open('Olga', second.slice(base.length));
  await olga.getByText('nog geen alliantie bij Allytact').waitFor();
  await olga.click('[data-action=new]');
  assert.equal(await olga.inputValue('[name=world]'), WORLD);
  await olga.fill('[name=name]', 'Solaris'); await olga.fill('[name=tag]', 'SOL'); await olga.fill('[name=playerName]', 'Olga');
  await olga.click('form button[type=submit]');
  await olga.getByRole('button', { name: 'Aansluiten met [SOL]' }).click();
  await olga.waitForURL('**#coalitie');
  await olga.waitForFunction(() => /LEG[\s\S]*NOVA[\s\S]*SOL/.test(document.querySelector('.coal-allies')?.innerText || ''));
  assert.deepEqual(errors, []);

  // Een gebruikte of ongeldige link zegt wat er mis is.
  const late = await open('Laat', link.slice(base.length));
  await late.getByText('al een andere alliantie aangesloten').waitFor();
  await late.goto(base + '/c/' + '0'.repeat(56));
  await late.getByText('Deze coalitielink werkt niet meer').waitFor();
  assert.match(errors.splice(0, 1)[0] || '', /404/);
  assert.deepEqual(errors, []);

  // Dezelfde schermen in het Duits, zonder ontbrekende tekst.
  const german = await open('Robin', app(legio, '#leden'), { size: { width: 390, height: 844 }, lang: 'de' });
  await german.getByText('Ausgetretene Mitglieder').first().waitFor();
  assert.doesNotMatch(await german.innerText('main'), /left\.|\{\w+\}/);
  assert.equal(await fits(german), true);
  // Een lid schrijft niet meer nadat de toegang stopte.
  const row = tables.alliances[0];
  assert.throws(() => writeState(row.state, member(row.state, row.state.auth[user.Tarik].memberId), [{ op: 'set', col: 'tasks', data: { title: 'x' } }], row.owner_id), { status: 403 });
  assert.deepEqual(errors, []);
  console.log('Vertrek en coalitielink: melden, vanzelf stoppen, vleugels, weer toelaten, veel tegelijk, Discord en aansluiten met een link geslaagd.');
} finally {
  await browser.close();
  server.close();
}
