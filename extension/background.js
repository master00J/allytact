// Chrome gebruikt de worker; Firefox laadt beide scripts als eventpagina.
if (typeof importScripts === 'function') importScripts('policy.js');
const api = globalThis.browser ?? chrome;
const menuId = 'allytact-selection';
const gamePages = ['dorf1.php', 'dorf2.php', 'build.php', 'berichte.php', 'karte.php', 'report', 'village/statistics'];

async function registerMenu() {
  await api.contextMenus.removeAll();
  api.contextMenus.create({
    id: menuId,
    title: 'Selectie klaarzetten in Allytact',
    contexts: ['selection'],
    documentUrlPatterns: gamePages.map(path => `https://*.travian.com/${path}*`)
  });
}
api.runtime.onInstalled.addListener(registerMenu);
api.runtime.onStartup.addListener(registerMenu);

function gameSelection(info) {
  if (info.editable !== false || info.frameUrl || (info.frameId ?? 0) !== 0 ||
      !selectionPolicy.isText(info.selectionText) || !URL.canParse(info.pageUrl)) return false;
  const url = new URL(info.pageUrl);
  // Zelfde wereldvorm als in world.mjs; geen lobby, support of accountpagina's.
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !/^(?:[a-z0-9][a-z0-9-]{0,40}\.){2,5}travian\.com$/.test(url.hostname)) return false;
  return gamePages.some(path => url.pathname === `/${path}` ||
    (!path.endsWith('.php') && url.pathname.startsWith(`/${path}/`)));
}

async function deliver(info) {
  if (!gameSelection(info)) return 'selection';
  const [{matches}] = api.runtime.getManifest().content_scripts;
  const tabs = await api.tabs.query({url: matches});
  const targets = tabs.filter(tab => tab.url && selectionPolicy.isHQ(new URL(tab.url)));
  if (!targets.length) return 'missing';
  if (targets.length !== 1) return 'multiple';
  const [target] = targets;
  if (target.discarded || target.pendingUrl || target.incognito || !Number.isInteger(target.id)) return 'unavailable';
  const reply = await api.tabs.sendMessage(target.id, {
    type: selectionPolicy.message,
    text: info.selectionText
  }, {frameId: 0});
  return reply === 'ready' || reply === 'busy' ? reply : 'unavailable';
}

api.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== menuId || !Number.isInteger(tab?.id) || tab.incognito) return;
  const result = await deliver(info).catch(() => 'unavailable');
  // Alleen een vaste statuscode op de brontab, ook als automatisch openen niet mag.
  try {
    const tabId = tab.id;
    await api.action.setPopup({tabId, popup: `help.html#${result}`});
    await api.action.setBadgeText({tabId, text: result === 'ready' ? '' : '!'});
    if (result !== 'ready') await api.action.openPopup();
  } catch {
    // De brontab is dicht of de browser vereist een klik op het extensie-icoon.
  }
});
