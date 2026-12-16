import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext, runInContext} from 'node:vm';

const read = file => readFileSync(new URL('../extension/' + file, import.meta.url), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const [content] = manifest.content_scripts;
const app = {id: 8, url: 'https://www.allytact.com/app/?id=voorbeeld#aanvallen'};
const demo = {id: 9, url: 'https://www.allytact.com/demo/#verdediging'};
const selection = {
  menuItemId: 'allytact-selection', editable: false, frameId: 0,
  pageUrl: 'https://ts1.x1.europe.travian.com/build.php?gid=16',
  selectionText: ' Haven (12|-3) over 01:24:30; Raven\n(10|4)\t23:59:30 '
};
const event = () => ({addListener(fn) { this.fire = fn; }});

// Voer de echte scripts uit zoals geladen door de worker of de Firefox-eventpagina.
function background(targets, receive = () => 'ready', firefox = false) {
  const runtime = {onInstalled: event(), onStartup: event(), getManifest: () => manifest};
  const result = {queries: [], messages: []};
  const contextMenus = {
    onClicked: event(), async removeAll() {}, create(menu) { result.menu = structuredClone(menu); }
  };
  const tabs = {
    async query(query) { result.queries.push(structuredClone(query)); return targets; },
    async sendMessage(id, message, options) {
      result.messages.push(structuredClone({id, message, options}));
      return receive(message);
    }
  };
  const action = {
    async setPopup({popup}) { result.popup = popup; },
    async setBadgeText({text}) { result.badge = text; },
    async openPopup() { result.opened = true; }
  };
  const api = {runtime, contextMenus, tabs, action};
  const run = file => runInContext(read(file), context, {filename: file});
  const context = createContext(firefox ? {browser: api, URL} : {chrome: api, URL, importScripts: run});
  if (firefox) manifest.background.scripts.forEach(run);
  else run(manifest.background.service_worker);
  result.install = () => runtime.onInstalled.fire();
  result.click = (info, tab = {id: 4}) => contextMenus.onClicked.fire({...selection, ...info}, tab);
  return result;
}

test('MV3: alleen het selectiemenu en toegang tot de exacte HQ-host', async () => {
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['contextMenus']);
  assert.deepEqual(manifest.host_permissions, ['https://www.allytact.com/*']);
  assert.equal(manifest.content_scripts.length, 1);
  assert.equal(content.all_frames, false);
  assert.deepEqual(content.matches, ['app', 'demo'].flatMap(path =>
    [`https://www.allytact.com/${path}/`, `https://www.allytact.com/${path}/?*`]));
  for (const firefox of [false, true]) {
    const bg = background([app], undefined, firefox);
    await bg.install();
    assert.equal(bg.menu.id, selection.menuItemId);
    assert.deepEqual(bg.menu.contexts, ['selection']);
    assert.ok(bg.menu.documentUrlPatterns.every(p => p.startsWith('https://*.travian.com/')));
    assert.equal(bg.queries.length, 0);
    await bg.click();
    assert.equal(bg.popup, 'help.html#ready');
    assert.deepEqual(bg.queries, [{url: content.matches}]);
    assert.deepEqual(bg.messages, [{
      id: app.id, message: {type: 'allytact:selection', text: selection.selectionText}, options: {frameId: 0}
    }]);
  }
});

test('ongeldige bron, bewerkbaar veld, frame of ongeldige tekst: zelfs geen tabzoekactie', async () => {
  const bg = background([app]);
  for (const pageUrl of [
    'http://ts1.x1.europe.travian.com/build.php', 'https://ts1.x1.europe.travian.com.evil.test/build.php',
    'https://ts1.x1.europe.travian.com:8443/build.php', 'https://www.travian.com/build.php',
    'https://lobby.travian.com/', 'https://ts1.x1.europe.travian.com/account',
    'https://ts1.x1.europe.travian.com/build.php.extra', 'ongeldig'
  ]) await bg.click({pageUrl});
  for (const selectionText of ['', ' \n', 'a\0b', 23, null, 'x'.repeat(32769)]) await bg.click({selectionText});
  for (const info of [{editable: true}, {frameId: 1}, {frameUrl: selection.pageUrl}, {menuItemId: 'ander'}]) {
    await bg.click(info);
  }
  await bg.click({}, {id: 4, incognito: true});
  assert.deepEqual(bg.queries, []);
  assert.deepEqual(bg.messages, []);
});

test('weiger nul, meerdere of onbereikbare HQ-tabs met uitleg zonder selectie in de status', async () => {
  const others = [
    'https://www.allytact.com/account/', 'https://www.allytact.com/app/sub/', 'https://allytact.com/demo/',
    'https://www.allytact.com.evil.test/app/', 'http://www.allytact.com/app/', 'https://www.allytact.com:444/app/'
  ].map((url, id) => ({url, id}));
  for (const [tabs, reason] of [
    [[], 'missing'], [others, 'missing'], [[app, demo], 'multiple'], [[app, {...app, id: 22}], 'multiple'],
    [[{...demo, discarded: true}], 'unavailable'], [[{...app, pendingUrl: demo.url}], 'unavailable']
  ]) {
    const bg = background(tabs);
    await bg.click();
    assert.deepEqual(bg.messages, []);
    assert.equal(bg.popup, `help.html#${reason}`);
    assert.ok(read('help.html').includes(`id="${reason}"`));
    assert.equal(bg.badge, '!');
    assert.ok(bg.opened);
  }
  const closed = background([demo], () => { throw new Error('gesloten'); });
  await closed.click();
  assert.equal(closed.popup, 'help.html#unavailable');
});

// Kleine DOM-dubbel: focus, dialogen en tijd zijn vanuit de test bestuurbaar.
const incoming = 'textarea#import-lines[name="lines"][rows="5"]';
const report = 'textarea#f-report[name="text"][rows="10"][required]';
const artefact = 'textarea#f-text[name="text"][rows="9"][required]';
function hq(url = demo.url, framed = false) {
  let now = 0, timeout;
  const runtime = {id: 'helper', onMessage: event()};
  const location = new URL(url);
  class Element {
    listeners = new Map();
    children = [];
    value = '';
    isConnected = true;
    constructor(selector) { this.selector = selector; }
    addEventListener(name, fn) { this.listeners.set(name, fn); }
    removeEventListener(name) { this.listeners.delete(name); }
    fire(name, data) { this.listeners.get(name)?.(data); }
    focus() { document.activeElement = this; document.fire('focusin'); }
    matches(query) { return query === ':disabled' ? this.disabled : query.split(', ').includes(this.selector); }
    closest(query) { return query === 'dialog#dlg[open] > form#dlg-form > .db' && dialog.open; }
    contains(el) { return this.children.includes(el); }
    append(...nodes) { this.children.push(...nodes); }
    after(panel) { this.panel = panel; }
    remove() { this.isConnected = false; }
    setAttribute() {}
    removeAttribute() {}
    dispatchEvent(event) { this.input = event; }
  }
  const window = new Element(), dialog = new Element(), toasts = new Element(), document = new Element();
  window.top = framed ? {} : window;
  document.createElement = tag => new Element(tag);
  document.querySelector = selector => ({'dialog#dlg': dialog, '#toasts': toasts})[selector];
  document.hasFocus = () => true;
  const context = createContext({
    browser: {runtime}, window, location, document, Event, Date: {now: () => now},
    setTimeout(fn) { timeout = fn; }, clearTimeout() { timeout = null; }
  });
  for (const file of content.js) runInContext(read(file), context, {filename: file});
  return {
    dialog, toasts, window, location, document,
    expire(suspended = false) { now += 300001; if (!suspended) timeout?.(); },
    receive(message, sender = {id: runtime.id}) {
      let reply;
      runtime.onMessage.fire?.(message, sender, result => { reply = result; });
      return reply;
    },
    focus(selector, props = {}) {
      dialog.open = true;
      const field = Object.assign(new Element(selector), {form: {id: 'dlg-form', querySelector: () => null}}, props);
      field.focus();
      return field;
    }
  };
}

const message = {type: 'allytact:selection', text: '<b>letterlijk</b>\n\t12|-3'};
test('alleen het eigen achtergrondscript op een vertrouwde hoofdtab mag een selectie aanbieden', () => {
  assert.equal(hq(app.url, true).receive(message), undefined);
  assert.equal(hq('https://www.allytact.com/account/').receive(message), undefined);
  const page = hq();
  assert.equal(page.receive(message, {id: 'ander'}), undefined);
  assert.equal(page.receive(message, {id: 'helper', tab: app}), undefined);
  assert.equal(page.receive({...message, type: 'ander'}), undefined);
  assert.equal(page.receive({...message, text: {}}), undefined);
  assert.equal(page.toasts.children.length, 0);
});

test('alle zes plakdialogen: uitsluitend na echte knopdruk één invoer, geen verzenden', async () => {
  for (const selector of [incoming, report, artefact, 'textarea#th-paste[name="paste"]',
    'textarea#pv-incoming[name="incoming"]', 'textarea#farm-text[name="text"]']) {
    const page = hq();
    const bg = background([demo], page.receive);
    await bg.click({selectionText: message.text});
    assert.equal(bg.popup, 'help.html#ready');
    assert.equal(page.receive(message), 'busy');
    const [panel] = page.toasts.children;
    assert.ok(panel.children.every(el => !el.textContent.includes(message.text)));
    assert.ok(panel.children[1].hidden);
    const field = page.focus(selector);
    const [, insert] = field.panel.children;
    assert.equal(insert.hidden, false);
    assert.equal(insert.type, 'button');
    insert.focus();
    insert.fire('click', {isTrusted: false});
    assert.equal(field.value, '');
    assert.equal(field.input, undefined);
    insert.fire('click', {isTrusted: true});
    assert.equal(field.value, message.text);
    assert.equal(page.document.activeElement, field);
    assert.equal(field.input.type, 'input');
    assert.equal(field.input.bubbles, true);
    assert.equal(panel.isConnected, false);
    field.value = '';
    insert.fire('click', {isTrusted: true});
    assert.equal(field.value, '');
  }
});

test('geen vrije notities, troepenopgaven, verouderde doelen of overschrijven', () => {
  const page = hq();
  page.receive(message);
  assert.equal(page.focus('textarea#f-note').panel, undefined);
  assert.equal(page.focus(incoming.replace('"5"', '"8"')).panel, undefined);
  assert.equal(page.focus(incoming, {form: {id: 'dlg-form', querySelector: () => ({})}}).panel, undefined);
  assert.equal(page.focus(artefact, {form: null}).panel, undefined);
  assert.equal(page.focus(report, {readOnly: true}).panel, undefined);
  assert.equal(page.focus(artefact, {disabled: true}).panel, undefined);
  assert.equal(page.toasts.children.length, 1);
  const field = page.focus(report, {value: 'mijn invoer'});
  const [, insert] = field.panel.children;
  insert.fire('click', {isTrusted: true});
  assert.equal(field.value, 'mijn invoer');
  field.value = '';
  page.dialog.open = false;
  insert.fire('click', {isTrusted: true});
  assert.equal(field.value, '');
  page.dialog.open = true;
  page.location.pathname = '/account/';
  insert.fire('click', {isTrusted: true});
  assert.equal(field.value, '');
});

test('wissen, pagina verlaten en verlopen blokkeren ook een late knopdruk', () => {
  for (const action of ['discard', 'pagehide', 'expire', 'suspended']) {
    const page = hq(app.url);
    const field = page.focus(report);
    page.receive(message);
    const [, insert, discard] = field.panel.children;
    if (action === 'discard') discard.fire('click', {isTrusted: true});
    else if (action === 'pagehide') page.window.fire('pagehide');
    else page.expire(action === 'suspended');
    insert.fire('click', {isTrusted: true});
    assert.equal(field.value, '');
    assert.equal(field.panel.isConnected, false);
    assert.equal(page.receive(message), 'ready');
  }
});
