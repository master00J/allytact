// Pushmeldingen aan- en uitzetten op dit apparaat, met een keuze waarvoor. De bot verstuurt ze (push/sender.mjs).
import { t, getLang } from './i18n.js';
import { PUSH_DEFAULT, PUSH_KINDS } from './push-options.js';

const bytes = key => Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
// Een korte, herkenbare naam: browser en systeem.
export function deviceName(ua) {
  const os = /iPhone|iPad/.test(ua) ? /iPad/.test(ua) ? 'iPad' : 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const app = /Edg/.test(ua) ? 'Edge' : /OPR|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [app, os].filter(Boolean).join(' · ') || 'Browser';
}
export function installPush(x) {
  const { A, S, $, esc, toast, api, store, demo, cloud, dateLabel } = x;
  if (!cloud) return { enabled: false };
  const id = new URLSearchParams(location.search).get('id'), supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const apple = /iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  // Elke alliantie heeft een eigen sleutel, dus ook een eigen bereik voor de worker.
  const scope = `/push/${id}/`, worker = () => navigator.serviceWorker.getRegistration(scope).then(r => r?.scope.endsWith(scope) ? r : null);
  let state = { devices: [] }, here = null;
  async function load() {
    if (demo) return;
    state = await api('/api/push');
    const mine = store.get('push');
    here = state.devices.find(d => d.id === mine) || null;
  }
  async function subscribe(kinds) {
    if (await Notification.requestPermission() !== 'granted') throw new Error(t('push.blocked'));
    const reg = await navigator.serviceWorker.register('/push-worker.js', { scope });
    for (let i = 0; !reg.active && i < 50; i++) await new Promise(done => setTimeout(done, 100));
    let sub = await reg.pushManager.getSubscription();
    // Een oude aanmelding met een andere sleutel is onbruikbaar.
    if (sub && sub.options.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) !== String(bytes(state.key))) { await sub.unsubscribe(); sub = null; }
    sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(state.key) });
    state = await api('/api/push', { action: 'on', sub: sub.toJSON(), kinds, lang: getLang(), name: deviceName(navigator.userAgent), replaces: store.get('push') || undefined });
    store.set('push', state.id);
  }
  async function unsubscribe() {
    state = await api('/api/push', { action: 'off', id: here.id });
    store.set('push', '');
    const reg = await worker();
    await (await reg?.pushManager.getSubscription())?.unsubscribe(); await reg?.unregister();
  }
  // De browser trok de aanmelding in, of het lid koos een andere taal: stilletjes bijwerken als dit apparaat aan stond.
  async function repair() {
    if (demo || !store.get('push') || !supported() || Notification.permission !== 'granted') return;
    try { await load(); const sub = await (await worker())?.pushManager.getSubscription(); if (here && (!sub || here.lang !== getLang())) await subscribe(here.on); } catch { /* Volgende keer opnieuw. */ }
  }
  function fields() {
    const on = here?.on || PUSH_DEFAULT, no = demo ? t('push.demo') : !supported() ? t(apple ? 'push.ios' : 'push.none') : '';
    const others = state.devices.filter(d => d !== here);
    return `<h3 class="form-part">${t('push.closed')}</h3><p class="muted small">${t('push.closedP')}</p>
      ${no ? `<p class="note">${no}</p>` : ''}
      <label class="check"><input type="checkbox" name="push" ${here ? 'checked' : ''} ${no ? 'disabled' : ''}>${t('push.on')}</label>
      <fieldset class="push-kinds"><legend>${t('push.for')}</legend>${PUSH_KINDS.filter(k => k !== 'dm' || !S.dual).map(k => `<label class="check"><input type="checkbox" name="push-${k}" ${on.includes(k) ? 'checked' : ''}>${t('push.k.' + k)}</label>`).join('')}</fieldset>
      ${here ? `<button type="button" class="btn small" data-act="push-test">${t('push.test')}</button>` : ''}
      ${others.length ? `<h4>${t('push.others')}</h4>${others.map(d => `<div class="report-row"><span><b>${esc(d.name || 'Browser')}</b><small>${t('push.since', { date: esc(dateLabel(new Date(d.at).toISOString().slice(0, 10))) })}</small></span><button type="button" class="btn small quiet" data-act="push-off" data-id="${esc(d.id)}">${t('action.remove')}</button></div>`).join('')}` : ''}
      <h3 class="form-part">${t('push.open')}</h3>`;
  }
  async function save(fd) {
    const kinds = PUSH_KINDS.filter(k => fd['push-' + k]);
    if (demo || !supported()) return;
    if (fd.push) await subscribe(kinds); else if (here) await unsubscribe();
  }
  A['push-test'] = async el => { el.disabled = true; try { await api('/api/push', { action: 'test', id: here.id }); toast(t('push.testOk')); } catch (e) { toast(e.message, 'err'); } el.disabled = false; };
  A['push-off'] = async el => { try { state = await api('/api/push', { action: 'off', id: el.dataset.id }); el.closest('.report-row').remove(); } catch (e) { toast(e.message, 'err'); } };
  if (!demo && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data?.allytact === 'open' && /^#[a-z0-9/_-]*$/i.test(e.data.hash)) location.hash = e.data.hash; });
  return { enabled: true, load, fields, save, repair };
}
