import { serverNow, syncClock, clockOffset } from './clock.js';
import * as C from './calc.js';
import { ROLES, LEADS, COMMAND, PRIVATE, ROUTE_EVERY, allowed, editable } from './policy.js';
import { parseReport } from './reports.js';
import { installTeam } from './team.js';
import { installCoalition } from './coalition.js';
import { installWorld } from './worldview.js';
import { installTools } from './toolsview.js';
import { installArtefacts } from './artefacts.js';
import { installSitters } from './sitters.js';
import { installLeave } from './leave.js';
import { installSettle } from './settle.js';
import { installDuals } from './duals.js';
import { installPlans } from './plans.js';
import { installCoordination } from './coordinationview.js';
import { installFarms } from './farmview.js';
import { installPaste } from './pasteview.js';
import { installAccountLink } from './accountlink.js';
import { installStart } from './start.js';
import { installProvision } from './provisionview.js';
import { installPerformance } from './performanceview.js';
import { installThreats } from './threatview.js';
import { installRoles } from './roleview.js';
import { installSearch } from './search.js';
import { installPlanner } from './planview.js';
import { installWar } from './warview.js';
import { troopBookings } from './war.js';
import { installStrike } from './strikeview.js';
import { installPush } from './pushview.js';
import { installDm } from './dmview.js';
import { installFoes } from './foeview.js';
import { installEndgame } from './endview.js';
import { strikes } from './strike.js';
import { coverage, missedDeparture } from './threats.js';
import { cropStates } from './provision.js';
import { unitArt } from './unit-art.js';
import { findTargets, TARGET_KINDS } from './insights.js';
import { MAP_MODES, ACTIVITY, MAP_TRIBES, allyColors, villageClass, villageSize, shown as mapShown, matches, viewStats, placeChanges, forceKind, TROOP_STALE_MS } from './mapview.js';
import { mapDefs, hutMarkup, markMarkup, villageIcon, rulerTicks, NEAR_PX } from './mapart.js';
import { indexWorld } from './worldstats.js';
import { labelCells } from './tables.js';
import { t, tn, onLang, setLang, langPicker, labeled, tribeLabel, roleLabel, applyDom, serverText, numberLocale } from './i18n.js';
const CLOUD = globalThis.allytact;
const DEMO = /^\/demo(\/|$)/.test(location.pathname);
const prefix = CLOUD ? CLOUD.prefix : DEMO ? 'ah.demo.' : 'ah.';

{
// ---------- kleine hulpjes ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = C.fmtNum;
const store = {
  get(k) { try { return localStorage.getItem(prefix + k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(prefix + k) : localStorage.setItem(prefix + k, v); } catch { } }
};

const IC = {
  oorlog: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="1.4"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  groepen: '<circle cx="5" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="12" cy="19" r="3"/><path d="M8 6h7M6.5 9l4 7M17 9l-4 7"/>',
  farmlijsten: '<path d="M4 4h9M4 9h6M4 14h4M4 19h4M12 21v-5m0 1c8 0 9-6 9-11-6 0-9 4-9 11Z"/>',
  coalitie: '<path d="M8.5 3l5.5 2.2v4.6c0 3.4-2.3 6-5.5 7-3.2-1-5.5-3.6-5.5-7V5.2z"/><path d="M16.5 8.2l4.5 1.8v4.4c0 3.4-2.3 6-5.5 7-1.5-.5-2.8-1.3-3.7-2.4"/>',
  rapport:'<path d="M3 20h18M5 16v-4m6 4V8m6 8V5M4 8l6-5 5 1 5-2"/>',
  wereld: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.8 5.7 3.8 9s-1.2 6.3-3.8 9c-2.6-2.7-3.8-5.7-3.8-9S9.4 5.7 12 3z"/>',
  rekenhulp: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 11h1M11.5 11h1M14.5 11h1M8.5 14h1M11.5 14h1M14.5 14h1M8.5 17h1M11.5 17h4"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18M7 15h2m4 0h3"/>',
  troepen: '<path d="M4 13V9a8 8 0 0116 0v4M2 13h20m-17 1v5l5 3v-6m9-2v5l-5 3v-6M12 2v7"/>',
  overleg: '<path d="M3 4h15v11H9l-5 4v-4H3zM8 8h6m-6 3h4m9-3v11h-2v3l-5-3h-4"/>',
  discord: '<path d="M7.5 4 5 5C3 8 2 12 2 16q2 2 5 3l1-2m8.5-13L19 5c2 3 3 7 3 11q-2 2-5 3l-1-2M6.5 15q5.5 3.5 11 0M6 7q6-2.5 12 0"/><circle cx="8.5" cy="12" r="1.15"/><circle cx="15.5" cy="12" r="1.15"/>',
  beheer: '<path d="M4 4h16v16H4zm4 5h8m-8 4h8m-8 4h4"/>',
  instellingen: '<path d="M4 6h8m4 0h4M4 12h3m4 0h9M4 18h10m4 0h2"/><circle cx="14" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
  pijl: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  klok: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  dorpen: '<path d="M3 21V10L12 3l9 7v11H3zm6 0v-8h6v8"/>',
  overzicht: '<path d="M4 20V8l3-2v3l2-1.5L11 9V6l3 2v-2l3 2V6l3 2v12z"/><path d="M10 20v-4.5a2 2 0 0 1 4 0V20"/>',
  leden: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14c2.8.2 4.5 2.4 4.5 5.5"/>',
  verdediging: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M12 7v10"/>',
  aanvallen: '<path d="M4 4l10 10M4 4h4.5M4 4v4.5"/><path d="M20 4L10 14M20 4h-4.5M20 4v4.5"/><path d="M7.5 15.5l-3 3 1 1 3-3M16.5 15.5l3 3-1 1-3-3"/>',
  kaart: '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  grondstoffen: '<path d="M6.5 9h11l1.8 11H4.7z"/><path d="M9 9c0-2.5.7-4 3-5 2.3 1 3 2.5 3 5"/>',
  diplomatie: '<path d="M2.5 11.5l4-4.5 4.5 2.5 2-1.5 3.5 0 5 4.5-4.5 4.5-3-2-3 2.5-3-2.5z"/><path d="M11 9.5l-2.5 3"/>',
  doelen: '<path d="M5 21V4"/><path d="M5 4.5h13l-3.5 4.5 3.5 4.5H5"/>',
  prikbord: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  meer: '<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>',
  doel: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  taak: '<path d="M5 12.5l4 4 10-10"/>',
  bericht: '<path d="M4 5h16v11H9l-5 4z"/>',
  persoon: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  min: '<path d="M5 12h14"/>',
  mij: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
  download: '<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>',
  dicht: '<path d="M6 6l12 12M18 6L6 18"/>',
  scherm: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  start: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.5"/>',
  terug: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  zoek: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  eindspel: '<path d="M12 3l2 3h-4zM10 6h4v4h-4zM7 10h10v5H7zM4 15h16v6H4zm6 6v-3a2 2 0 014 0v3"/>',
  ster: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  kopie: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'
};
const icon = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;

const RES_KEYS = ['wood', 'clay', 'iron', 'crop'];
const RES = () => RES_KEYS.map(k => [k, t('res.' + k)]);
const KINDS = labeled('kind');
const NEEDS = labeled('need');
const WAVES = labeled('wave');
const DIPLO = labeled('diplo', { bondgenoot: 'var(--ally)', nap: 'var(--nap)', vijand: 'var(--alarm)', gesprek: 'var(--muted)' });
const STATUS = labeled('status');
const MARKT = labeled('mark');
const METRICS = labeled('metric');
const STEP_IDS = ['emb3', 'name', 'found', 'code', 'rights', 'rules', 'naps', 'grow'];
const STEPS = () => STEP_IDS.map(k => [k, t('step.' + k + '.h'), t('step.' + k + '.p')]);
const VS_CHOICE = { get mix() { return t('vs.mix'); }, get inf() { return t('vs.inf'); }, get cav() { return t('vs.cav'); } };

// ---------- toestand ----------
const S = {
  token: CLOUD ? (DEMO ? null : 'account') : store.get('token'), me: null, rev: 0, docs: {}, booted: false, online: true,
  world: null, idx: null, view: 'overzicht', dirty: false,
  map: { cx: 0, cy: 0, span: 26, sel: null, centered: false, mode: 'rel', minPop: 0, idleOnly: false, focus: null, anchor: null, reach: { unit: -1, hours: 2, ox: null, oy: null },
    layers: { ours: 1, ally: 1, nap: 1, enemy: 1, other: 1, natar: 1, claims: 1, marks: 1, coal: 1, changes: 1, intel: 1, troops: 1 } },
  mini: { cx: 0, cy: 0, span: 46 },
  radius: Number(store.get('radius')) || 25,
  targets: { kind: 'inactive', dist: 25, pop: 'any' },
  expanded: new Set()
};
try { Object.assign(S.map.layers, JSON.parse(store.get('layers') || '{}')); } catch { }
// Kleurmodus, filters en bereik blijven per apparaat bewaard; markering en meting niet.
try {
  const m = JSON.parse(store.get('mapview') || '{}');
  if (MAP_MODES.includes(m.mode)) S.map.mode = m.mode;
  S.map.minPop = Math.max(0, Number(m.minPop) || 0);
  S.map.idleOnly = !!m.idleOnly;
  if (m.reach) S.map.reach = {
    unit: Number.isInteger(m.reach.unit) ? m.reach.unit : -1,
    hours: Number(m.reach.hours) || 2,
    ox: Number.isFinite(m.reach.ox) ? m.reach.ox : null,
    oy: Number.isFinite(m.reach.oy) ? m.reach.oy : null
  };
} catch { }
const saveMapView = () => store.set('mapview', JSON.stringify({ mode: S.map.mode, minPop: S.map.minPop, idleOnly: S.map.idleOnly, reach: S.map.reach }));
try { Object.assign(S.targets, JSON.parse(store.get('targets') || '{}')); } catch { }

const list = c => Object.entries(S.docs[c] || {}).map(([id, d]) => ({ ...d.data, id, _v: d.v }));
const doc = (c, id) => { const d = S.docs[c] && S.docs[c][id]; return d ? { ...d.data, id, _v: d.v } : null; };
const settings = () => doc('settings', 'alliance') || {};
const tz = () => Number(settings().tzOffset) || 0;
const me = () => doc('members', S.me) || {};
const role = () => S.dual ? 'lid' : me().role || 'lid';
const isLead = () => LEADS.includes(role());
const canCreate = c => !(S.dual && PRIVATE.includes(c)) && allowed(c, role());
const canEdit = (c,d) => editable(c,role(),S.me,d);
const when = ms => C.fmtWhen(ms, tz());
const cd = (ms, past) => `<span class="num" data-cd="${Number(ms)}"${past ? ` data-past="${esc(past)}"` : ''}>${esc(C.fmtDuration((ms - serverNow()) / 1000))}</span>`;
const xy = (x, y) => C.fmtXY({ x, y });
function mapGo(x, y, label = xy(x, y)) {
  const nx = Number(x), ny = Number(y);
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return esc(label);
  return `<a href="#kaart" data-act="goto" data-x="${nx}" data-y="${ny}">${esc(label)}</a>`;
}
function game(type,x,y) {
  const url = C.gameLink(S.gameHost,type,x,y);
  const title = {tile:t('game.tile'),market:t('game.market'),rally:t('game.rally')}[type];
  return url ? `<a class="btn small game-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(t('game.opens',{host:S.gameHost,xy:xy(x,y)}))}">${title} ↗</a>` : '';
}
// Opent de verzamelplaats van de speler zelf, met vertrekdorp, doel, soort beweging en de
// vastgelegde troepen ingevuld. Versturen gebeurt in het spel, door de speler.
// Spelnummer van het vertrekdorp (newdid), alleen als het dorp volgens de kaart van dit lid is.
function ownDid(memberId, x, y) {
  const m = doc('members', memberId);
  const own = x != null && S.idx?.byXY.get(x + '|' + y);
  return own && m?.uid && Number(own.uid) === Number(m.uid) ? Number(own.vid) : 0;
}
function sendBtn(p, x, y, move) {
  const did = ownDid(p.memberId || p.by, p.fx, p.fy);
  const units = C.plannedUnits(p);
  const url = C.sendLink(S.gameHost, { x, y, move, units: units || [], hero: p.hero, did });
  if (!url) return '';
  const hint = t(units ? 'game.sendExact' : 'game.sendPlain', { from: p.fromName || xy(p.fx, p.fy) });
  return `<a class="btn small primary game-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(hint)}" aria-label="${esc(t('game.openSend') + ' · ' + hint)}">${t('game.openSend')} ↗</a> `;
}
// Marktplaats met het doel ingevuld en het eigen vertrekdorp gekozen. Versturen doet de speler zelf.
function marketBtn(p, x, y) {
  const url = C.marketLink(S.gameHost, { x, y, did: ownDid(p.memberId || p.by, p.fx, p.fy) });
  if (!url) return '';
  const hint = t('game.marketFrom', { from: p.fromName || (p.fx != null ? xy(p.fx, p.fy) : t('common.activeVillage')) });
  return `<a class="btn small primary game-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(hint)}">${t('game.market')} ↗</a> `;
}
const unitFields = (counts, hero) => ({ ...Object.fromEntries(counts.map((n, i) => ['u' + (i + 1), n]).filter(([, n]) => n > 0)), ...(hero ? { hero: 1 } : {}) });
const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const hue = n => { let h = 0; for (const ch of String(n)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const avatar = n => `<span class="av" style="background:hsl(${hue(n)} 42% 33%)">${esc(initials(n))}</span>`;
function ago(ms) {
  if (!ms) return '–';
  const s = (serverNow() - ms) / 1000;
  if (s < 600) return t('common.now');
  if (s < 3600) return Math.round(s / 60) + ' ' + t('time.min');
  if (s < 86400) return Math.round(s / 3600) + ' ' + t('time.h');
  return Math.round(s / 86400) + ' ' + t('time.d');
}
function dateLabel(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
  if (!m) return '';
  return Number(m[3]) + ' ' + t('month.' + (Number(m[2]) - 1));
}
function todayStr() { return C.toLocalInput(serverNow(),tz()).slice(0,10); }

// ---------- server ----------
async function api(path, body) {
  try { return await request(path, body); }
  catch (e) { if (e && typeof e.message === 'string') e.message = await serverText(e.message); throw e; }
}
async function request(path, body) {
  if (CLOUD) return CLOUD.api(path,body);
  const r = await fetch((DEMO ? '/demo' : '') + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  let j = {};
  try { j = await r.json(); } catch { }
  if (!r.ok) { const e = new Error(j.error || t('err.generic', { status: r.status })); e.status = r.status; throw e; }
  return j;
}

async function write(ops, quiet, joinCode) {
  try {
    const r = await api('/api/write', { ops, joinCode });
    if (syncing) await syncing;
    await sync();
    CO.touched(ops);
    return r;
  } catch (e) {
    if (!quiet) toast(e.message, 'err');
    if (e.status === 409) await sync();
    throw e;
  }
}
const add = (col, data, id, quiet) => write([{ op: 'set', col, id, data }], quiet);
const patch = (col, d, data, quiet) => write([{ op: 'merge', col, id: d.id, data, ifV: d._v }], quiet);
async function remove(col, d, text) {
  if (!d || !await confirmBox(t('action.confirmDel'), text || t('action.goneAll'), t('action.delete'))) return;
  try {
    await write([{ op: 'delete', col, id: d.id, ifV: d._v }]);
    toast(t('action.deleted'));
  } catch { }
}

let syncing = null, syncedAt = 0, loadedAt = 0;
// Alles hieronder telt met performance.now(): dat loopt door als iemand de computerklok verzet.
const since = at => performance.now() - at;
// Staat er iets op het spel, dan haalt het dashboard elke vijf seconden het nieuws op, anders elke vijftien.
function pace() {
  if (!S.online) return 15000;
  // Wie op toelating wacht, zit naar het scherm te kijken.
  if (!S.booted || !me().approved) return 5000;
  // Een open gesprek hoort vlot heen en weer te gaan.
  if (DMS.live()) return 4000;
  const now = serverNow(), calls = openDefense(), ops = openOps();
  const watching = S.view === 'oorlog' || S.view === 'verdediging' && calls.length || S.view === 'aanvallen' && ops.length;
  return watching || calls.some(d => d.arrival - now < 1800000) || ops.some(o => o.landing > now && o.landing - now < 1800000) ? 5000 : 15000;
}
function sync() {
  if (!S.token) return Promise.resolve();
  if (syncing) return syncing;
  const token = S.token;
  syncing = (async () => {
    try {
      // Kent dit scherm de laatste stand al, dan antwoordt de server met alleen zijn klok. Eén keer per minuut toch volledig.
      const known = S.rev && S.row && S.online && since(loadedAt) < 60000 ? '&row=' + S.row : '';
      const sent = Date.now();
      const r = await api('/api/sync?since=' + S.rev + '&scope=' + encodeURIComponent(S.scope || '') + known);
      if (token !== S.token) return;
      if (syncClock(r.now, sent, Date.now()) !== S.offset) { S.offset = clockOffset(); renderClock(); tick(); }
      if (r.unchanged) return;
      S.row = r.row || 0;
      loadedAt = performance.now();
      if (r.reset) {
        if (S.booted) {
          if (dlg.open) dlg.close();
          $('#menu').hidden = true;
          S.channel = 'alliantie';
          S.drafts = {};
        }
        S.docs = {}; S.activity = [];
      }
      S.me = r.me; S.dual = r.dual; S.scope = r.scope; S.legacy=!r.scope;
      if (r.activity) S.activity = r.activity;
      const chatChanged=!!r.discordChat!==!!S.discordChat || (r.discordPending || 0)!==(S.discordPending || 0);
      S.discordPending=r.discordPending || 0;
      S.discordChat=!!r.discordChat;
      S.discordLang=r.discordLang;
      S.gameHost = r.gameHost || '';
      for (const ch of r.changes) {
        const c = (S.docs[ch.col] ||= {});
        if (ch.deleted) delete c[ch.id]; else c[ch.id] = { v: ch.v, data: ch.data };
      }
      if (S.booted && r.worldAt && S.world?.fetchedAt !== r.worldAt && !S.loadingWorld) loadWorld(false);
      const changed = chatChanged || r.changes.length > 0 || !S.booted || !S.online || r.reset || r.activity;
      S.rev = r.rev;
      S.online = true;
      if (changed) {
        S.booted = true;
        if (r.reset) render(); else { DMS.update(); rerender(); }
        if (CLOUD && r.reset && me().approved && !S.world) loadWorld(false);
        if (CLOUD && r.reset && me().approved) CO.load(true);
        T.notify(serverNow(),true);
      }
    } catch (e) {
      if (token !== S.token) return;
      if (CLOUD && !DEMO && [401,402,403].includes(e.status)) { location.replace('/account/'); return; }
      if (e.status === 401) { logout(true); return; }
      if (CLOUD && !S.booted) {
        $('#main').innerHTML = `<section class="band"><div class="empty"><b>${t('err.syncFail')}</b>${t('err.syncRetry', { link: `<a href="/account/">${t('err.backAccount')}</a>` })}</div></section>`;
      }
      if (!e.status && !(e instanceof TypeError && e.message.includes('fetch'))) console.error(e);
      if (S.online) { S.online = false; renderNav(); toast(t('err.retryConn'), 'err'); }
    } finally { syncing = null; syncedAt = performance.now(); }
  })();
  return syncing;
}

async function loadWorld(refresh) {
  if (S.loadingWorld) return;
  S.loadingWorld = true;
  try {
    const w = await api('/api/world' + (refresh ? '?refresh=1' : ''));
    const warn = w.warning ? await serverText(w.warning) : '';
    if (w.unavailable) throw new Error(warn || w.warning);
    if (!S.token && $('#g-world') && $('#g-world').value!==w.source) { S.loadingWorld=false;return; }
    S.world = w;
    S.worldError = warn;
    S.idx = indexWorld(w);
    fillDatalists();
    // De server koppelt leden met precies dezelfde naam in de alliantie en ziet wie vertrok; haal dat meteen op.
    if (CLOUD && !DEMO && me().approved && (!me().uid || isLead())) sync();
    if (refresh) toast(warn || t('toast.worldLoaded'), warn ? 'err' : '');
  } catch (e) {
    S.worldError = await serverText(e.message);
    if (refresh) toast(S.worldError, 'err');
  }
  S.loadingWorld=false;
  if (S.booted) rerender();
}

function fillDatalists() {
  let dl = $('#dl-players');
  if (!dl) { dl = document.createElement('datalist'); dl.id = 'dl-players'; document.body.append(dl); }
  const names = S.idx ? [...S.idx.byUid.values()].filter(p => p.tid !== 5).map(p => p.player).sort((a, b) => a.localeCompare(b)) : [];
  if (S.idx) names.push(...[...S.idx.byAid.values()].filter(a => a.tag).sort((a, b) => b.pop - a.pop).map(a => '[' + a.tag + ']'));
  dl.innerHTML = names.map(n => `<option value="${esc(n)}"></option>`).join('');
}

// ---------- afgeleide gegevens ----------
function minfo(m) {
  const p = m.uid && S.idx ? S.idx.byUid.get(Number(m.uid)) : null;
  const vills = p ? p.villages.map(v => ({ x: v.x, y: v.y, name: v.name, pop: v.pop, cap: v.cap })) : [];
  for (const v of (m.villages || [])) if (!vills.some(w => w.x === v.x && w.y === v.y)) vills.push({ ...v, manual: true });
  vills.sort((a, b) => (b.cap || 0) - (a.cap || 0) || (b.pop || 0) - (a.pop || 0));
  const g = p && S.world && S.world.growth ? S.world.growth[p.uid] : null;
  return { ...m, vills, pop: vills.reduce((s, v) => s + (Number(v.pop) || 0), 0), tribe: Number(m.tribe) || (p && p.tid) || null, g, player: p };
}
let rosterCache;
function members() {
  if (!rosterCache || rosterCache.docs!==S.docs || rosterCache.rev!==S.rev || rosterCache.idx!==S.idx) {
    const rows=list('members').filter(m=>m.approved).map(minfo).sort((a,b)=>b.pop-a.pop || String(a.name).localeCompare(String(b.name)));
    rosterCache={docs:S.docs,rev:S.rev,idx:S.idx,rows};
  }
  return rosterCache.rows.slice();
}
const mname = id => { const m = doc('members', id); return m ? m.name : t('common.formerMember'); };
const meInfo = () => minfo(me());

function center() {
  const pts = members().flatMap(m => m.vills.slice(0, 1));
  if (!pts.length) return { x: 0, y: 0 };
  return { x: Math.round(pts.reduce((s, p) => s + p.x, 0) / pts.length), y: Math.round(pts.reduce((s, p) => s + p.y, 0) / pts.length) };
}

function relations() {
  const uids = new Map();
  for (const m of list('members')) if (m.approved && m.uid) uids.set(Number(m.uid), m.id);
  const byAid = new Map(), byTag = new Map();
  for (const d of list('diplo')) { if (d.aid) byAid.set(Number(d.aid), d.status); if (d.tag) byTag.set(String(d.tag).toLowerCase(), d.status); }
  const ownAid = Number(settings().aid) || 0;
  const myUid = Number(me().uid) || 0;
  // Coalitiepartners zijn bondgenoten, tenzij de diplomatie iets anders vastlegt.
  const partners = CO.partnerAids();
  return v => {
    if (uids.has(v.uid)) return v.uid === myUid ? 'me' : 'ours';
    if (ownAid && v.aid === ownAid) return 'ours';
    if (v.tid === 5) return 'natar';
    const st = (v.aid && byAid.get(v.aid)) || (v.tag && byTag.get(String(v.tag).toLowerCase())) || (v.aid && partners.has(v.aid) && 'bondgenoot');
    return st === 'bondgenoot' ? 'ally' : st === 'nap' ? 'nap' : st === 'vijand' ? 'enemy' : 'other';
  };
}

function openDefense() {
  const now = serverNow();
  return list('defense').filter(d => d.status !== 'gesloten' && d.arrival > now - 30 * 60000).sort((a, b) => a.arrival - b.arrival);
}
function booked(now = serverNow()) {
  return troopBookings(list, { now, worldSpeed: settings().worldSpeed || 1, pledges: CO.ownPledges() });
}
function openOps() {
  const now = serverNow();
  return list('ops').filter(o => o.status !== 'afgerond' && o.landing > now - 60 * 60000).sort((a, b) => a.landing - b.landing);
}
function openReqs() { return list('resreq').filter(r => r.status !== 'klaar').sort((a, b) => (a.deadline || 9e15) - (b.deadline || 9e15)); }
function myTasks() { return list('tasks').filter(task => !T.completed(task,S.me) && (task.assignee === S.me || task.assignee === 'iedereen')); }
// Wie de alliantie verliet, staat apart bij de vertrokken leden (leave.js) en geldt niet als nieuwe aanmelding.
function pending() { return list('members').filter(m => !m.approved && !m.left); }
const toAdmit = () => role() === 'leider' ? pending().length + LEAVE.waiting() : 0;

function partTimes(op, p) {
  const sec = C.estimateTrip(C.dist({ x: p.fx, y: p.fy }, { x: op.tx, y: op.ty }),p,settings().worldSpeed || 1);
  return { sec, landing: op.landing + (p.offset || 0) * 1000, send: op.landing + (p.offset || 0) * 1000 - sec * 1000, d: C.dist({ x: p.fx, y: p.fy }, { x: op.tx, y: op.ty }) };
}

function badges() {
  return {
    verdediging: openDefense().length,
    aanvallen: strikes(openOps()).length,
    leden: toAdmit() + SIT.open().length,
    discord:role()==='leider'?S.discordPending || 0:0,
    grondstoffen: openReqs().length,
    prikbord: myTasks().length + T.unread().length, overleg: T.newMessages(),
    coalitie: CO.badge(),
    wereld: WV.badge(),
    eindspel: EG.badge()
  };
}

// ---------- weergave ----------
const VIEW_KEYS = [
  ['overzicht','nav.overview'],['start','nav.start'],['agenda','nav.agenda'],['prikbord','nav.board'],['overleg','nav.chat'],
  ['verdediging','nav.defense'],['oorlog','nav.war'],['aanvallen','nav.attacks'],['troepen','nav.troops'],['kaart','nav.map'],['wereld','nav.world'],['eindspel','nav.endgame'],['rekenhulp','nav.tools'],
  ['farmlijsten','nav.farms'],
  ['leden','nav.members'],['grondstoffen','nav.resources'],['diplomatie','nav.diplo'],['coalitie','nav.coalition'],['doelen','nav.goals'],['discord','nav.discord'],['beheer','nav.log']
];
// Tabbladen binnen een pagina, met een eigen adres zoals #aanvallen/doelwitten. Zonder
// tabblad in het adres opent het eerste. Elke rij: [naam, label, aantal open zaken?].
const PAGE_TABS = {
  aanvallen: () => [['operaties', t('tab.ops'), strikes(openOps()).length], ['groepsplannen', t('nav.plans')], ['inlichtingen', t('intel.title')], ['vijanden', t('foe.title')], ['doelwitten', t('tab.targets')], ...(ART.shown() ? [['artefacten', t('art.title')]] : [])],
  eindspel: () => EG.tabs(),
  leden: () => [['lijst', t('tab.roster'), toAdmit()], ['sitters', t('sit.title'), SIT.open().length], ['nachtwacht', t('eg.watch'), EG.freeShifts()], ['deelname', t('tab.part')], ['werving', t('mem.recruit')]],
  kaart: () => [['kaart', t('nav.map')], ['dorpen', t('nv.title'), SET.live().filter(r => r.state === 'free').length]],
  wereld: () => WV.tabs(),
  rekenhulp: () => TV.tabs()
};
// Pagina's die een tabblad zijn geworden. Oude links en bladwijzers blijven werken.
const MOVED = { groepen: 'aanvallen/groepsplannen', rapport: 'wereld/dagrapport' };
const narrow = () => matchMedia('(max-width:600px)').matches;
function firstRows(rows, key, wide, phone = 10) {
  const n = S.expanded.has(key) ? Infinity : narrow() ? phone : wide;
  return { rows: rows.slice(0, n), more: rows.length > n ? `<button class="btn quiet show-all" type="button" data-act="show-all" data-key="${key}">${t('common.showAll', { n: N(rows.length) })}</button>` : '' };
}
const pageTab = view => { const tabs = PAGE_TABS[view](); return (tabs.find(([k]) => k === S.tab) || tabs[0])[0]; };
function tabNav(view, label) {
  const on = pageTab(view);
  return `<nav class="wtabs" aria-label="${label}">${PAGE_TABS[view]().map(([k, l, n], i) => `<a href="#${view}${i ? '/' + k : ''}"${k === on ? ' aria-current="page"' : ''}>${l}${n ? ` <span class="badge" aria-label="${t('count.openBadge', { n })}">${n}</span>` : ''}</a>`).join('')}</nav>`;
}
const VIEWS = () => VIEW_KEYS.map(([k, key]) => [k, t(key)]);
// Kopjes in het menu: hoofdkwartier, operaties en alliantie beginnen bij deze pagina's.
const NAV_GROUPS = { overzicht: 'nav.hqGroup', verdediging: 'nav.opsGroup', leden: 'nav.allyGroup' };
// Coalities verbinden allianties online; de lokale Windows-versie kent er maar één.
const availableViews = () => VIEWS().filter(([k]) => (!S.dual || !['discord','farmlijsten'].includes(k))
  && (k!=='oorlog' || COMMAND.includes(role())) && (k!=='start' || START.shown()) && (!CLOUD || CLOUD.discord || k!=='discord') && (CLOUD || k!=='coalitie') && (k !== 'beheer' || role() === 'leider'));
const BOTTOM = ['overzicht','agenda','verdediging','overleg'];
const V = {};
// Het hele scherm voor de War Room en de operaties: zonder menu, met de servertijd in beeld.
function setFocus(on) {
  S.focus = on;
  document.body.classList.toggle('focus', on);
  if (on) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
const focusButton = () => `<button type="button" class="btn" data-act="focus-mode" aria-pressed="${!!S.focus}">${icon('scherm')}${t(S.focus ? 'war.exitFull' : 'war.full')}</button>`;
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && S.focus) { setFocus(false); render(); } });

function renderHeader() {
  const s = settings(), m = me();
  $('#b-tag').textContent = s.tag || t('common.alliance');
  $('#b-name').textContent = s.name || t('common.hq');
  document.title = (DMS.unread() ? `(${DMS.unread()}) ` : '') + (s.tag ? s.tag + ' · ' : '') + (CLOUD ? 'Allytact' : t('app.title'));
  const btn = $('#me-btn');
  btn.hidden = !S.token || !m.name;
  const find = $('#find-btn');
  find.hidden = !m.approved;
  find.setAttribute('aria-label', t('find.title'));
  find.title = t('find.title') + ' (Ctrl+K)';
  find.innerHTML = icon('zoek');
  const paste = $('#paste-btn');
  paste.hidden = !m.approved;
  paste.setAttribute('aria-label', t('pa.button'));
  paste.title = t('pa.button');
  paste.innerHTML = `${icon('kopie')}<span class="long">${t('pa.button')}</span><span class="short">${t('pa.short')}</span>`;
  $('#me-name').textContent = m.name || '';
  $('#me-role').textContent = S.dual ? `Dual · ${S.dual}` : roleLabel(m.role);
  $('#me-av').innerHTML = avatar(m.name);
  document.body.classList.toggle('inside',!!m.approved);
  const demoRoles = [['lea','roles.leider'],['luna','roles.lid'],['max','roles.aanvalsleider'],['ida','roles.verdedigingsleider'],['finn','roles.diplomaat']];
  $('#demo-tools').innerHTML = DEMO && m.approved ? `<select id="demo-role" aria-label="${t('demo.role')}" data-chg="demo">${demoRoles.map(([id,k]) => opt(id,t('demo.prefix',{role:t(k)}),S.me)).join('')}</select><a href="/">${t('demo.close')}</a>` : CLOUD && m.approved ? `<a href="/account/">${t('action.account')}</a>` : '';
  const slot = $('#lang-slot');
  if (slot) slot.innerHTML = langPicker();
  const clockLabel = $('#clock-label');
  if (clockLabel) clockLabel.textContent = t('common.serverTimeCap');
  $('#crumb').textContent = m.approved ? (availableViews().find(([k]) => S.view === k)?.[1] || t('nav.overview')) : '';
  applyDom(document);
}

// Favorieten bovenaan, daaronder drie groepen die je kunt dichtklappen. Een dichte groep houdt de open pagina en de telling.
const folded = () => (store.get('nav.fold') || '').split(',').filter(Boolean);

function navHTML(b) {
  const badge = n => n ? ` <span class="badge" aria-label="${t('count.openBadge', { n })}">${n}</span>` : '';
  const groups = [], fold = folded(), pins = FIND.pins();
  for (const [k, l] of availableViews()) {
    if (NAV_GROUPS[k]) groups.push({ id: k, rows: [] });
    groups.at(-1).rows.push([k, l]);
  }
  return (pins.length ? `<small>${t('find.pins')}</small>${pins.map(p => `<button type="button" data-act="find-go" data-key="${esc(p.key)}">${icon(p.ic)}<span>${esc(p.title)}</span></button>`).join('')}` : '') +
    groups.map(g => {
      const shut = fold.includes(g.id), hidden = shut ? g.rows.reduce((n, [k]) => n + (k === S.view ? 0 : b[k] || 0), 0) : 0;
      return `<button type="button" class="nav-group" data-act="nav-fold" data-id="${g.id}" aria-expanded="${!shut}">${t(NAV_GROUPS[g.id])}${badge(hidden)}<i aria-hidden="true"></i></button>` +
        g.rows.filter(([k]) => !shut || k === S.view).map(([k, l]) => `<a href="#${k}"${S.view === k ? ' aria-current="page"' : ''}>${icon(k)}${l}${badge(b[k])}</a>`).join('');
    }).join('');
}

function renderNav() {
  const show = S.token && me().approved;
  const b = show ? badges() : {};
  $('#tabs').innerHTML = show ? navHTML(b) : '';
  $('#rail-bottom').innerHTML = show ? `${role() === 'leider' ? `<button type="button" data-act="settings">${icon('instellingen')}${t('nav.settings')}</button>` : ''}
    <div class="server-label${S.online ? '' : ' offline'}"><i></i>${S.online ? (DEMO ? t('server.demo') : CLOUD ? 'Allytact' : t('server.local')) : t('server.offline')}</div>` : '';
  const rest = availableViews().filter(([k]) => !BOTTOM.includes(k)).reduce((s, [k]) => s + (b[k] || 0), 0);
  $('#bottom').innerHTML = show ? BOTTOM.map(k => `<a href="#${k}"${S.view === k ? ' aria-current="page"' : ''}>${icon(k)}${VIEWS().find(v => v[0] === k)[1]}${b[k] ? `<span class="badge">${b[k]}</span>` : ''}</a>`).join('') +
    `<button type="button" data-act="more"${BOTTOM.includes(S.view) ? '' : ' aria-current="page"'}>${icon('meer')}${t('nav.more')}${rest ? `<span class="badge">${rest}</span>` : ''}</button>` : '';
}

// Loopt de klok van dit apparaat merkbaar anders dan die van de server, dan zeggen we dat. De tijden kloppen al.
function renderClock() {
  const box = $('#clock-note'), off = S.offset || 0;
  if (!box) return;
  box.hidden = Math.abs(off) < 10000 || !S.token;
  box.textContent = box.hidden ? '' : t(off < 0 ? 'clock.ahead' : 'clock.behind', { dur: C.fmtDuration(Math.abs(off) / 1000) });
}

function render() {
  DMS.update();
  // Wie nog moet beginnen, komt bij het openen van de website eerst bij Aan de slag. Een link naar een pagina gaat voor.
  if (CLOUD && S.token && S.booted && !location.hash && START.due()) { history.replaceState(null,'','#start'); S.view = 'start'; }
  renderHeader();
  renderClock();
  renderNav();
  if (!S.token) return renderGate();
  if (!S.booted) return;
  if (!me().approved) return renderWaiting();
  if (!availableViews().some(([k]) => k === S.view)) S.view = 'overzicht';
  const fn = V[S.view] || V.overzicht;
  const opened = new Set($$('details[open]').map(d => d.dataset.key).filter(Boolean));
  $('#main').innerHTML = (S.legacy?olderServer():'') + fn();
  for (const d of $$('details[data-key]')) d.open = opened.has(d.dataset.key);
  labelCells($('#main'));
  T.mounted();
  CO.mounted();
  if (S.view === 'rekenhulp') TV.mounted();
  mountMaps();
  tick();
}

function rerender() {
  const a = document.activeElement;
  if (a?.id === 'chat-text' && S.view === 'overleg') { T.refreshChat(); renderNav(); return; }
  if (a?.id === 'coal-text' && S.view === 'coalitie') { CO.refreshChat(); renderNav(); return; }
  if ((a && $('#main').contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) || S.dragging) {
    S.dirty = true; renderHeader(); renderNav(); return;
  }
  render();
}

function tick() {
  const now = serverNow();
  $('#clock').textContent = C.fmtClock(now, tz());
  if (S.booted && me().approved && (!S.lastMinute || S.lastMinute !== Math.floor(now/60000))) {
    const previous = S.lastMinute;
    S.lastMinute = Math.floor(now/60000);
    if (previous && !dlg.open && ['overzicht','agenda','verdediging','oorlog','aanvallen','overleg'].includes(S.view)) rerender();
  }
  for (const el of $$('[data-cd]')) {
    const s = (Number(el.dataset.cd) - now) / 1000;
    if (s < 0 && el.dataset.past) el.textContent = el.dataset.past;
    else el.textContent = C.fmtDuration(s);
    el.classList.toggle('late', s < 0);
  }
}

// ---------- overzicht ----------
function feedItems() {
  const out = [], now = serverNow(), resp = list('defense_resp');
  for (const d of openDefense()) {
    const helpers = resp.filter(r => r.callId === d.id).length + CO.externalHelp(d.id).length;
    out.push({ cls: 'alarm', ic: 'verdediging', href: '#verdediging/' + d.id, t: d.arrival, title: t('dash.feedAttack', { name: d.vName || t('common.village'), xy: xy(d.x, d.y) }), sub: `${mname(d.memberId)} · ${KINDS[d.kind] || t('common.unknown')} · ${helpers ? tn(helpers, 'count.helper', 'count.helpers') : t('count.noHelp')}`, small: when(d.arrival), past: t('common.now') });
  }
  const parts = list('ops_part');
  for (const o of openOps()) {
    const pending = parts.filter(p => p.opId === o.id && p.memberId === S.me && !p.sent);
    if (pending.length) for (const mine of pending) {
      const times = partTimes(o, mine);
      out.push({ ic: 'aanvallen', href: '#aanvallen', t: times.send, title: t('feed.departFor', { name: o.name }), sub: t('feed.fromLanding', { unit: mine.unit || t('feed.troopsWord'), place: mine.fromName || xy(mine.fx, mine.fy), clock: C.fmtClock(times.landing, tz()) }), small: t('feed.departSmall', { when: when(times.send) }), past: t('common.late') });
    } else {
      const n = parts.filter(p => p.opId === o.id).length;
      out.push({ ic: 'aanvallen', href: '#aanvallen', t: o.landing, title: t('feed.opTitle', { name: o.name }), sub: t('feed.opSub', { target: o.target || '', xy: xy(o.tx, o.ty), n: tn(n, 'common.participantOne', 'common.participants') }), small: t('feed.landingSmall', { when: when(o.landing) }), past: t('common.landed') });
    }
  }
  const pl = list('respledge');
  for (const r of openReqs()) {
    const need = RES().reduce((s, [k]) => s + (Number(r[k]) || 0), 0);
    const got = pl.filter(p => p.reqId === r.id).reduce((s, p) => s + RES().reduce((a, [k]) => a + (Number(p[k]) || 0), 0), 0);
    out.push({ ic: 'grondstoffen', href: '#grondstoffen', t: r.deadline || null, title: t('feed.resFor', { name: mname(r.memberId || r.by) }), sub: t('feed.resSub', { got: N(got), need: N(need) }) + (r.reason ? ' · ' + r.reason : ''), small: r.deadline ? t('common.until') + when(r.deadline) : t('feed.noRush') });
  }
  // Verouderde opgaven tellen niet mee in hulpvoorstellen. Herinner het lid zelf eraan.
  const mineStale = list('troops').filter(r => r.memberId === S.me && r.available && now - (r.upd || r.at) > 48 * 3600000);
  if (mineStale.length && me().status === 'actief') out.push({ ic: 'troepen', href: '#troepen', t: null, title: t('feed.updateTroops'), sub: mineStale.length === 1 ? t('feed.staleOne', { name: mineStale[0].vName || t('feed.oneVillage') }) : t('feed.staleMany', { n: mineStale.length }), small: t('nav.troops') });
  for (const task of myTasks()) out.push({ ic: 'taak', href: '#prikbord', t: null, title: task.title, sub: task.assignee === 'iedereen' ? t('task.everyone') : t('task.yours'), small: task.due ? t('form.before') + dateLabel(task.due) : '' });
  if (role() === 'leider' && pending().length) out.push({ ic: 'leden', href: '#leden', t: null, title: tn(pending().length, 'feed.waitOne', 'feed.waitMany'), sub: t('feed.seeMembers'), small: '' });
  out.push(...LEAVE.feed());
  out.push(...CO.feed());
  out.push(...WV.feed());
  out.push(...PLANS.feed());
  return out;
}

// ---------- verdediging ----------
// Hoeveel graan er ligt in de dorpen waarvan iemand een meting deelde.
const cropNow = () => cropStates([...list('supply'), ...list('resreq')]);
// In één zin wat er nog ontbreekt, voor regels en lijsten.
function gapText(d, help = helpFor(d)) {
  const open = help.targets.filter(g => g.missing);
  if (!help.targets.length) return t('def.unknownNeed');
  return open.length ? t('def.gap', { what: open.map(g => `${g.key === 'crop' ? t('need.graan') : targetLabel(d, g.key)} <b>${N(g.missing)}</b>`).join(' · ') }) : t('def.enough');
}
// Het bovenste blok van een oproep: wat ontbreekt, en meteen de knop om te helpen.
function needsHTML(d, done) {
  const help = helpFor(d), crop = !done && cropNow().get(d.x + '|' + d.y);
  const goals = help.targets.map(({ key, target, total, sent, missing }) => `<div class="goal"><div class="gt"><b>${targetLabel(d, key)}</b><span>${N(total)} / ${N(target)}</span></div>
    ${done ? '' : `<strong class="gap${missing ? '' : ' ok'}">${missing ? t('def.short', { n: N(missing) }) : t('def.enough')}</strong>`}
    <div class="meter"><i style="width:${Math.min(100, total * 100 / target)}%"></i></div><small>${t('def.onWay', { n: N(sent) })}</small></div>`).join('');
  const missed = done ? [] : [...list('defense_resp').filter(r => r.callId === d.id).map(r => ({ ...r, who: mname(r.memberId || r.by) })), ...CO.externalHelp(d.id).map(r => ({ ...r, who: r.who + (r.tag ? ' [' + r.tag + ']' : '') }))]
    .filter(r => missedDeparture(r, serverNow()));
  const empty = crop && crop.net < 0 && crop.emptyAt != null && crop.emptyAt < d.arrival + 24 * 3600000;
  return `${goals ? `<div class="needs">${goals}</div>` : done ? '' : `<p class="muted">${t('def.unknownNeed')}</p>`}
    ${empty ? `<p class="call-warn">${icon('grondstoffen')}<span>${crop.emptyAt <= serverNow() ? t('def.cropNow') : t('def.cropEmpty', { when: `<b>${esc(when(crop.emptyAt))}</b>` })}${crop.old ? ' ' + t('def.cropOld') : ''}</span></p>` : ''}
    ${missed.length ? `<p class="call-warn">${icon('klok')}<span>${t('def.missedLine', { names: `<b>${esc([...new Set(missed.map(r => r.who))].join(', '))}</b>` })}</span></p>` : ''}
    ${done ? '' : `<div class="row call-act"><button class="btn primary" type="button" data-act="def-help" data-id="${d.id}">${t('action.iHelp')}</button>
      <button class="btn small" type="button" data-act="copy-call" data-id="${d.id}">${icon('kopie')}${t('def.helpMsg')}</button>${CO.shareButton('defense', d)}</div>`}`;
}

// Eén aanval op het hele scherm: #verdediging/<oproep>, ook voor een oproep van een coalitiepartner.
function defenseFocus(id, open) {
  const d = doc('defense', id), partner = d ? '' : CO.partnerCard(id);
  if (!d && !partner) return '';
  THREATS.prepare(open);
  const same = d ? open.filter(o => o.id !== d.id && sameSpot(o, d)) : [];
  return `<section class="band"><div class="wrap call-focus"><h1 class="vh">${t('nav.defense')}</h1>
    <a class="back" href="#verdediging">${icon('terug')}${t('def.all')} <span class="counter">${open.length}</span></a>
    ${d ? PLAN.mine(d.id) : ''}
    ${d ? callHTML(d) : partner}
    ${same.length ? `<h2>${t('def.alsoHere')}</h2>${same.map(callHTML).join('')}` : ''}
  </div></section>`;
}
V.verdediging = () => {
  const open = openDefense(), focus = S.tab && defenseFocus(S.tab, open);
  if (focus) return focus;
  const closed = list('defense').filter(d => !open.includes(d) && !open.some(o => o.id === d.id)).sort((a, b) => b.arrival - a.arrival).slice(0, 15);
  return `<section class="band"><div class="wrap">
    ${EG.alarms()}<div class="head"><h1>${t('nav.defense')}</h1>${EG.alarmButton()}<button class="btn" type="button" data-act="paste-incoming">${t('troops.paste')}</button><button class="btn alarm" type="button" data-act="def-new">${icon('verdediging')}${t('dash.reportAttack')}</button>
    ${COORD.exportsButton()}<p>${t('def.lead')}</p></div>
    ${PLAN.mine()}
    ${narrow() && open.length < 2 ? (THREATS.prepare(open), '') : THREATS.summary(open, narrow())}
    <div class="grid2">${open.length ? open.map(callHTML).join('') : `<div class="empty"><b>${t('def.emptyH')}</b>${t('def.emptyP')}</div>`}</div>
    ${closed.length ? `<details style="margin-top:22px"><summary class="btn quiet">${t('def.pastCalls', { n: closed.length })}</summary><div class="grid2" style="margin-top:12px">${closed.map(callHTML).join('')}</div></details>` : ''}
    ${CO.partnerSection('defense')}
  </div></section>`;
};

function callHTML(d) {
  const now = serverNow(), resp = list('defense_resp').filter(r => r.callId === d.id).sort((a, b) => a.eta - b.eta);
  // Hulp van coalitiepartners op de gedeelde kopie telt mee in de tijdlijn en de dekking.
  const ext = CO.externalHelp(d.id);
  const done = d.status === 'gesloten' || d.arrival < now - 30 * 60000;
  const end = Math.max(d.arrival, ...resp.map(r => r.eta || 0), ...ext.map(r => r.eta || 0)) + 1;
  const span = Math.max(60000, end - now);
  const pos = at => Math.min(97, Math.max(3, ((at - now) / span) * 94 + 3));
  const tl = done ? '' : `<div class="tl" aria-hidden="true"><div class="axis"></div><span class="mk now">${t('common.now')}</span>
    <span class="mk hit" style="left:${pos(d.arrival)}%"><i></i></span>
    ${resp.map(r => `<span class="mk ${r.eta > d.arrival ? 'late' : ''}" style="left:${pos(r.eta)}%" title="${esc(mname(r.memberId || r.by))}">${esc(initials(mname(r.memberId || r.by)))}<i></i></span>`).join('')}
    ${ext.map(r => `<span class="mk coal ${r.eta > d.arrival ? 'late' : ''}" style="left:${pos(r.eta)}%" title="${esc(r.who + ' [' + (r.tag || '') + ']')}">${esc(initials(r.who))}<i></i></span>`).join('')}</div>`;
  const rows = resp.map(r => {
    const st = replyTag(d, r);
    const own = [r.memberId || r.by, r.via].includes(S.me), mine = own || canEdit('defense_resp',r);
    return `<tr class="${mine ? 'mine' : ''}"><td><div class="who">${avatar(mname(r.memberId || r.by))}${esc(mname(r.memberId || r.by))}</div></td><td>${unitLabel(r.unit, r.memberId || r.by, troopText(r) || unitName(r.unit, r.memberId || r.by))}<br>${r.units || r.crop ? t('def.defendersCrop', { n: N(r.units || 0), crop: N(r.crop || 0) })+'<br>' : ''}${(p => p.defInf || p.defCav ? `<span class="small">${t('def.ptsLine', { inf: N(p.defInf), cav: N(p.defCav) })}</span><br>` : '')(C.helpPoints(r, tribeOfMember(r.memberId || r.by)))}<span class="muted small">${t('def.from', { place: esc(r.fromName || ''), xy: xy(r.fx, r.fy) })}</span></td>
      <td>${r.sent ? t('def.eta', { clock: esc(C.fmtClock(r.eta, tz())) }) : t('def.sendsAt', { clock: esc(C.fmtClock(r.sendAt, tz())) })}<br>${st}</td>
      <td class="r">${own && !r.sent && !done ? sendBtn(r, d.x, d.y, 'reinforce') : ''}${mine && !r.sent ? `<button class="btn small" type="button" data-act="resp-sent" data-id="${r.id}">${t('action.sent')}</button>` : r.sent ? `<span class="tag dim">${t('common.sent')}</span>` : ''}${canEdit('defense_resp', r) ? ` <button class="btn small quiet" type="button" data-act="resp-del" data-id="${r.id}">${t('action.remove')}</button>` : ''}</td></tr>`;
  }).join('');

  const mayEdit = canEdit('defense', d) || d.memberId === S.me;
  return `<article class="call">
    <div class="call-head ${done ? 'calm' : ''}"><div><h3>${esc(d.vName || t('common.village'))} ${mapGo(d.x, d.y)}</h3><p>${esc(mname(d.memberId))} · ${esc(KINDS[d.kind] || t('common.unknown'))}${d.waves ? ' · ' + tn(Number(d.waves), 'count.wave', 'count.waves') : ''}</p></div>
    <div class="big">${done ? t('common.past') : cd(d.arrival, t('common.now'))}<small>${esc(when(d.arrival))}</small></div></div>
    <div class="call-body">
      ${needsHTML(d, done)}
      <div class="facts"><span>${t('def.attacker', { name: `<b>${d.attacker ? `<a href="#${FOES.linkFor({ player: d.attacker })}">${esc(d.attacker)}</a>` : t('form.unknown')}</b>` })}${d.ax != null && d.ay != null && d.ax !== '' ? ' ' + mapGo(d.ax, d.ay) : ''}</span><span>${t('def.need', { need: `<b>${esc(NEEDS[d.need] || t('need.def'))}</b>` })}</span>${d.vs && d.vs !== 'mix' ? `<span>${t('def.with', { vs: `<b>${t(d.vs === 'inf' ? 'vs.infWord' : 'vs.cavWord')}</b>` })}</span>` : ''}</div>
      ${CO.sharedNote('defense', d)}
      ${THREATS.call(d)}
      ${d.note ? `<div class="note">${esc(d.note)}</div>` : ''}
      ${done?'':T.helpPanel(d)}${tl}
      ${resp.length || ext.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('common.helper')}</th><th>${t('form.sends')}</th><th>${t('common.time')}</th><th></th></tr></thead><tbody>${rows}${CO.defenseRows(d)}</tbody></table></div>` : done ? '' : `<p class="muted">${t('def.noHelp')}</p>`}
      <div class="row" style="margin-top:12px">
      ${game('tile',d.x,d.y)}${done ? '' : game('rally',d.x,d.y)}${!done && d.need !== 'def' ? game('market',d.x,d.y) : ''}
      ${!done && ['leider','verdedigingsleider'].includes(role()) ? delegateButton('defense',d.id,t('action.noteHelp')) : ''}
      ${mayEdit ? `<button class="btn" type="button" data-act="def-edit" data-id="${d.id}">${t('action.edit')}</button>${done ? '' : `<button class="btn quiet" type="button" data-act="def-close" data-id="${d.id}">${t('action.finish')}</button>`}<button class="btn quiet" type="button" data-act="def-del" data-id="${d.id}">${t('action.delete')}</button>` : ''}</div>
    </div></article>`;
}

// ---------- aanvallen ----------
const ATTACK_TABS = {
  operaties() {
    const open = openOps();
    const past = list('ops').filter(o => !open.some(x => x.id === o.id)).sort((a, b) => b.landing - a.landing).slice(0, 10);
    return `${STRIKE.mine()}<div class="stack-sm">${open.length ? strikes(open).map(strikeHTML).join('') : `<div class="empty"><b>${t('op.emptyH')}</b>${canCreate('ops') ? t('op.emptyLead') : t('op.emptyWait')}</div>`}</div>
    ${past.length ? `<details style="margin-top:22px"><summary class="btn quiet">${t('op.past', { n: past.length })}</summary><div class="stack-sm" style="margin-top:12px">${strikes(past).map(strikeHTML).join('')}</div></details>` : ''}
    ${CO.partnerSection('op')}`;
  },
  groepsplannen: () => PLANS.html(),
  inlichtingen: () => `<div class="panel intel">${intelHTML()}</div>`,
  vijanden: () => FOES.html(),
  doelwitten: () => `<div class="panel targets">${targetsHTML()}</div>`,
  artefacten: () => ART.html()
};
V.aanvallen = () => {
  const tab = pageTab('aanvallen'), ops = tab === 'operaties';
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>${t('nav.attacks')}</h1>${ops ? focusButton() : ''}${ops && canCreate('ops') ? `<button class="btn primary" type="button" data-act="op-new">${icon('plus')}${t('quick.op')}</button>` : ''}
    ${ops ? STRIKE.newButton() : ''}${ops ? `<button type="button" class="btn" data-act="ts-advice">${t('coord.ts')}</button>` : ''}${COORD.exportsButton()}
    ${ops ? `<p>${t('op.lead')}</p>` : ''}</div>
    ${tabNav('aanvallen', t('nav.attacks'))}
    ${ATTACK_TABS[tab]()}
  </div></section>`;
};

// Doelwitten uit de openbare dagkaart, gemeten vanaf het dichtstbijzijnde dorp van de alliantie.
const POP_RANGES = { any: [0, Infinity], small: [0, 199], mid: [200, 600], big: [601, Infinity] };
function targetsHTML() {
  const f = S.targets;
  const sel = (k, label, opts) => `<label class="row" style="margin:0;font-weight:600">${esc(label)} <select data-chg="targets" data-k="${k}" style="width:auto">${opts.map(([v, l]) => `<option value="${v}"${String(f[k]) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const head = `<div class="section-title"><h3>${t('tgt.title')}</h3></div><p class="muted small">${t('tgt.lead')}</p>
    <div class="row" style="flex-wrap:wrap;gap:10px 16px;margin:10px 0">${sel('kind', t('tgt.kind'), TARGET_KINDS.map(k => [k, t('tgt.kind.' + k)]))}${sel('dist', t('tgt.within'), [10, 15, 25, 40, 60].map(n => [n, t('tgt.fields', { n })]))}${sel('pop', t('form.pop'), Object.keys(POP_RANGES).map(k => [k, t('tgt.pop.' + k)]))}</div>`;
  const filters = head + FARMS.filters();
  if (!S.idx) return filters + `<p class="muted">${S.worldError ? esc(S.worldError) : t('common.loading')}</p>`;
  const ours = members().flatMap(m => m.vills.map(v => ({ ...v, owner: m.name })));
  const [minPop, maxPop] = POP_RANGES[f.pop] || POP_RANGES.any;
  const { rows: found, total } = findTargets(S.idx.byXY.values(), { rel: relations(), ours, growth: S.world?.growth || {}, kind: f.kind, minPop, maxPop, maxDist: Number(f.dist) || 25, ...FARMS.options() });
  const { rows, more } = firstRows(found, 'targets', 25);
  if (!rows.length) return filters + `<p class="muted">${ours.length ? t('tgt.none') : t('tgt.noVillages')}</p>`;
  const km = d => d.toLocaleString(numberLocale(), { maximumFractionDigits: 1 });
  return filters + `<div class="tbl"><table class="stack"><thead><tr><th>${t('map.village')}</th><th class="r">${t('form.pop')}</th><th class="r">${t('mem.distance')}</th><th>${t('map.activity')}</th><th></th></tr></thead><tbody>${rows.map(({ v, d, home, g }) => `<tr>
    <td><a href="#kaart" data-act="goto" data-x="${v.x}" data-y="${v.y}">${esc(v.name)}</a> <span class="muted">${xy(v.x, v.y)}</span><br><span class="muted small">${esc(v.player)}${v.tag ? ' · ' + esc(v.tag) : ''} · ${esc(tribeLabel(v.tid))}</span></td>
    <td class="r num">${N(v.pop)}</td>
    <td class="r num">${km(d)}<br><span class="muted small">${esc(t('tgt.from', { village: home.name || xy(home.x, home.y), owner: home.owner }))}</span></td>
    <td>${activityTag(g)}${intelTag(v.x, v.y)}</td>
    <td class="r">${game('tile', v.x, v.y)}
      ${canCreate('farms') ? `<button class="btn small" type="button" data-act="farm-target" data-x="${v.x}" data-y="${v.y}">${t('farm.addTarget')}</button>` : ''}
      ${FARMS.ignoreButton(v)}
      ${canCreate('ops') ? ` <button class="btn small" type="button" data-act="op-new" data-x="${v.x}" data-y="${v.y}">${t('tgt.op')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
    ${more}${total > found.length ? `<p class="muted small">${t('tgt.more', { n: found.length, total: N(total) })}</p>` : ''}`;
}

// ---------- inlichtingen ----------
// Wat rapporten over dorpen buiten de alliantie lieten zien. Het nieuwste rapport per dorp telt.
const INTEL_KINDS = ['scout', 'battle', 'manual'];
function latestIntel(x, y) {
  let best = null;
  for (const i of list('intel')) if (i.x === x && i.y === y && i.side !== 'army' && (!best || i.seen > best.seen)) best = i;
  return best;
}
const intelTribe = i => Number(i.tribe) || S.idx?.byXY.get(i.x + '|' + i.y)?.tid || 0;
function intelSummary(i) {
  const tribe = intelTribe(i), parts = [];
  if (i.u1 != null) parts.push(C.TRIBES[tribe]?.units ? C.describeTroops(tribe, C.troopUnits(i), i.hero) : C.troopUnits(i).join(' / '));
  else if (i.kind !== 'manual') parts.push(t('intel.unknownUnits'));
  if (i.extra) parts.push(t('intel.extraN', { n: N(i.extra) }));
  if (i.wall != null) parts.push(t('intel.wallN', { n: i.wall }));
  return parts.join(' · ');
}
function intelTag(x, y) {
  const i = latestIntel(x, y);
  return i ? `<br><span class="tag dim" title="${esc(intelSummary(i))}">${esc(t('intel.tag', { when: when(i.seen) }))}</span>` : '';
}
function intelHTML() {
  const rows = list('intel').sort((a, b) => b.seen - a.seen);
  const head = `<div class="section-title"><h3>${t('intel.title')}</h3>${canCreate('intel') ? `<div class="row"><button class="btn small primary" type="button" data-act="intel-paste">${icon('plus')}${t('intel.paste')}</button><button class="btn small" type="button" data-act="intel-new">${t('intel.manual')}</button></div>` : ''}</div><p class="muted small">${t('intel.lead')}</p>`;
  return THREATS.archive(rows,head);
}
function intelRow(i) {
  const v = S.idx?.byXY.get(i.x + '|' + i.y), tribe = intelTribe(i);
  const combat = i.u1 != null && C.TRIBES[tribe]?.units ? C.describeCombat(C.troopCombat(tribe, C.troopUnits(i)), { short: true }) : '';
  const res = RES().filter(([k]) => i[k] != null).map(([k, l]) => l + ' ' + N(i[k])).join(' · ');
  return `<tr><td><a href="#kaart" data-act="goto" data-x="${i.x}" data-y="${i.y}">${esc(v?.name || i.vName || t('common.village'))}</a> <span class="muted">${xy(i.x, i.y)}</span><br><span class="muted small">${esc(v?.player || i.player || '')}${tribe ? ' · ' + esc(tribeLabel(tribe)) : ''}</span></td>
    <td><span class="tag ${i.side === 'army' ? 'alarm' : 'dim'}">${t('intel.side.' + i.side)}</span><br><span class="muted small">${t('intel.kind.' + i.kind)} · ${esc(mname(i.by))}</span></td>
    <td class="num">${esc(when(i.seen))}${i.personal ? `<br><span class="tag dim">${t('intel.private')}</span> <button type="button" class="btn small" data-act="intel-share" data-id="${i.id}">${t('intel.share')}</button>` : ''}</td>
    <td class="small">${esc(intelSummary(i))}${combat ? `<br><span class="muted">${esc(combat)}</span>` : ''}${res ? `<br><span class="muted">${esc(res)}</span>` : ''}${i.note ? `<br><span class="muted">${esc(i.note)}</span>` : ''}</td>
    <td class="r">${game('tile', i.x, i.y)}${i.side === 'home' && canCreate('ops') ? ` <button class="btn small" type="button" data-act="op-new" data-x="${i.x}" data-y="${i.y}">${t('tgt.op')}</button>` : ''}${canEdit('intel', i) ? ` <button class="btn small quiet" type="button" data-act="intel-del" data-id="${i.id}">${t('action.remove')}</button>` : ''}</td></tr>`;
}
function intelPaste() {
  openForm({
    title: t('intel.pasteTitle'), submit: t('intel.read'),
    body: `<p class="muted small">${t('intel.pasteHint')}</p><textarea id="f-report" name="text" rows="10" required aria-label="${esc(t('intel.pasteTitle'))}"></textarea>`,
    onSubmit(fd) { readReport(fd.text); return false; }
  });
}
function readReport(text) {
  const rel = relations();
  const r = parseReport(text, { villages: S.idx ? S.idx.byXY.values() : [], ours: v => ['me', 'ours', 'ally'].includes(rel(v)), tz: tz() });
  const msg = [r.rows ? t('intel.found', { n: r.rows }) : t('intel.notFound'), r.target ? '' : t('intel.noTarget')].filter(Boolean).join(' ');
  intelForm({ x: r.target?.x, y: r.target?.y, tribe: r.target?.tid, side: r.side, kind: r.kind, seen: r.seen, units: r.units, hero: r.hero, unknown: !r.units, extra: r.extra, res: r.res, wall: r.wall, msg });
}
function intelForm(pre = {}) {
  const fromMap = pre.x != null ? S.idx?.byXY.get(pre.x + '|' + pre.y) : null;
  let tribe = Number(pre.tribe) || fromMap?.tid || 0;
  if (!C.PLAYABLE.includes(tribe)) tribe = Number(meInfo().tribe) || 1;
  const values = pre.units || [];
  const unitBox = (tr, vals) => C.units(tr).slice(0, 10).map((_, i) => helpUnitField(tr, i, vals[i])).join('');
  const num = (name, label, value, max = 1000000000) => fld('f-' + name, label, `<input id="f-${name}" name="${name}" type="number" min="0" max="${max}" step="1" inputmode="numeric" value="${value ?? ''}">`);
  openForm({
    title: t('intel.formTitle'),
    body: `${pre.msg ? `<p class="note small">${esc(pre.msg)}</p>` : ''}
      <div class="fgrid">${fld('f-txy', t('intel.village'), `<input id="f-txy" name="txy" required placeholder="x|y" value="${pre.x != null ? pre.x + '|' + pre.y : ''}">`, '<span id="f-tname"></span>')}
      ${fld('f-seen', t('intel.seen'), `<input id="f-seen" name="seen" type="datetime-local" step="1" required value="${C.toLocalInput(pre.seen || serverNow(), tz())}">`)}</div>
      <div class="fgrid">${fld('f-side', t('intel.side'), `<select id="f-side" name="side">${['home', 'army'].map(k => opt(k, t('intel.side.' + k), pre.side || 'home')).join('')}</select>`)}
      ${fld('f-kind', t('intel.kind'), `<select id="f-kind" name="kind">${INTEL_KINDS.map(k => opt(k, t('intel.kind.' + k), pre.kind || 'manual')).join('')}</select>`)}
      ${fld('f-tribe', t('intel.tribe'), `<select id="f-tribe" name="tribe">${C.PLAYABLE.map(tr => opt(tr, tribeLabel(tr), tribe)).join('')}</select>`)}</div>
      <label class="check"><input type="checkbox" name="unknown" ${pre.unknown ?? !pre.units ? 'checked' : ''}>${t('intel.unknown')}</label>
      <div id="f-units"><div class="fgrid unit-fields">${unitBox(tribe, values)}</div>
      <label class="check"><input type="checkbox" name="hero" ${pre.hero ? 'checked' : ''}>${t('unit.hero')}</label></div>
      <div class="fgrid">${num('extra', t('intel.extra'), pre.extra || '')}${num('wall', t('intel.wall'), pre.wall, 20)}</div>
      <p class="small"><b>${t('intel.res')}</b></p>
      <div class="fgrid">${RES().map(([k, l]) => num(k, l, pre.res?.[k])).join('')}</div>
      ${fld('f-note', t('form.note'), '<textarea id="f-note" name="note" rows="2" maxlength="300"></textarea>')}
      ${S.dual ? '' : `<label class="check"><input type="checkbox" name="personal">${t('intel.private')}</label>`}`,
    onInput(fd, f) {
      const p = C.parseXY(fd.txy), v = p && S.idx?.byXY.get(p.x + '|' + p.y);
      $('#f-tname', f).textContent = v ? v.name + ' · ' + v.player + (v.tag ? ' · ' + v.tag : '') : '';
      const tr = Number(fd.tribe);
      if (tr && tr !== tribe) {
        const vals = Array.from({ length: 10 }, (_, i) => fd['h' + i]);
        tribe = tr;
        $('#f-units .unit-fields', f).innerHTML = unitBox(tr, vals);
      }
      $('#f-units', f).hidden = !!fd.unknown;
    },
    async onSubmit(fd) {
      const p = C.parseXY(fd.txy);
      if (!p) throw new Error(t('intel.needXY'));
      const v = S.idx?.byXY.get(p.x + '|' + p.y);
      const seen = C.fromLocalInput(fd.seen.length === 16 ? fd.seen + ':00' : fd.seen, tz());
      if (!Number.isFinite(seen)) throw new Error(t('intel.needTime'));
      const data = { x: p.x, y: p.y, vName: v?.name || '', player: v?.player || '', tribe: Number(fd.tribe) || null, kind: fd.kind, side: fd.side, seen, note: fd.note?.trim() || '' };
      if (v?.uid) data.uid = Number(v.uid);
      if (!fd.unknown) {
        for (let i = 0; i < 10; i++) data['u' + (i + 1)] = Math.max(0, Math.round(Number(fd['h' + i]) || 0));
        data.hero = fd.hero ? 1 : 0;
      }
      for (const k of ['extra', 'wall', ...RES_KEYS]) if (String(fd[k] ?? '').trim() !== '') data[k] = Math.max(0, Math.round(Number(fd[k]) || 0));
      if (data.side === 'army') delete data.extra;
      if (fd.personal) data.personal = true;
      await add('intel', data, null, true);
      toast(t('intel.saved'));
    }
  });
}

// Klein portret naast een opgeslagen eenheidsnaam, zoals bij golven en hulp.
// Opgeslagen eenheidsnamen en troepenlijsten in de taal van wie kijkt, niet van wie ze invoerde.
const OWN_SPEED = ['Eigen snelheid', 'Custom speed', 'Eigene Geschwindigkeit', 'Velocità propria', 'Velocidad propia'];
function unitName(name, memberId) {
  const s = String(name || '');
  if (OWN_SPEED.includes(s)) return t('common.ownSpeed');
  if (s === 'Handelaren') return t('def.merchants');
  if (s === 'Exacte looptijd') return t('form.exact');
  const u = C.findUnit(s, Number(members().find(m => m.id === memberId)?.tribe) || 0);
  return u ? C.unitSpec(u.tribe, u.i).name : s;
}
function troopText(p) {
  const id = p.memberId || p.by, tribe = Number(members().find(m => m.id === id)?.tribe) || 0, u = C.plannedUnits(p);
  return u && C.PLAYABLE.includes(tribe) ? C.describeTroops(tribe, u, p.hero) : p.troops || '';
}
function unitLabel(name, memberId, text = unitName(name, memberId)) {
  const u = C.findUnit(name, Number(members().find(m => m.id === memberId)?.tribe) || 0);
  return u ? `<span class="unit-inline">${unitArt(u.tribe, u.i, 'unit-art unit-art-xs')}<span>${esc(text || '')}</span></span>` : esc(text || '');
}

// Volk met het heldenportret als embleem.
function tribeBadge(tribeId) {
  if (!tribeId) return '–';
  return C.PLAYABLE.includes(Number(tribeId)) ? `<span class="unit-inline">${unitArt(Number(tribeId), 'hero', 'unit-art unit-art-xs')}<span>${esc(tribeLabel(tribeId))}</span></span>` : esc(tribeLabel(tribeId));
}

// Eén doel houdt de gewone kaart. Meerdere doelen staan samen in één kaart, met een uitklapper per doel.
const strikeHTML = g => g.ops.length > 1 ? STRIKE.card(g, o => opBody(o, true)) : opHTML(g.ops[0], STRIKE.board(g));
function opHTML(o, board = '') {
  const done = o.status === 'afgerond' || o.landing < serverNow() - 3600000;
  return `<article class="call">
    <div class="call-head ${done ? 'calm' : 'op'}"><div><h3>${esc(o.name)}</h3><p>${t('op.targetLine', { target: esc(o.target || ''), xy: mapGo(o.tx, o.ty), kind: t('op.kind.' + (o.kind === 'nep' || o.kind === 'mix' ? o.kind : 'echt')) })}${o.secret ? ` · ${t('sk.isSecret')}` : ''}</p></div>
    <div class="big">${done ? t('common.finished') : cd(o.landing, t('common.landed'))}<small>${t('op.landing', { when: esc(when(o.landing)) })}</small></div></div>
    <div class="call-body">${board}${opBody(o)}</div></article>`;
}
function opBody(o, grouped) {
  const done = o.status === 'afgerond' || o.landing < serverNow() - 3600000;
  const parts = list('ops_part').filter(p => p.opId === o.id).map(p => ({ ...p, ...partTimes(o, p) })).sort((a, b) => a.send - b.send);
  const mine = parts.find(p => p.memberId === S.me && !p.sent);
  const rows = parts.map(p => `<tr class="${p.memberId === S.me ? 'mine' : ''}"><td><div class="who">${avatar(mname(p.memberId))}${esc(mname(p.memberId))}</div></td>
    <td>${esc(p.fromName || '')} ${mapGo(p.fx, p.fy)}</td><td>${unitLabel(p.unit, p.memberId)}${troopText(p) ? `<br><span class="muted small">${esc(troopText(p))}</span>` : ''}</td><td>${esc(WAVES[p.wave] || '')} +${Number(p.offset || 0)}s<br><small>${esc(when(p.landing))}</small></td>
    <td class="r num">${C.fmtDuration(p.sec)}</td><td class="r num"><b>${esc(when(p.send))}</b><br><span class="muted small">${p.sent ? t('common.sent') : cd(p.send, t('common.late'))}</span>${done ? '' : STRIKE.tag(p)}${done || p.sent ? '' : COORD.availability(p.memberId,p.send)}</td>
    <td class="r">${p.memberId === S.me && !p.sent && !done ? sendBtn(p, o.tx, o.ty, 'attack') : ''}${canEdit('ops_part',p) && !p.sent && !done ? `<button class="btn small" type="button" data-act="part-sent" data-id="${p.id}">${t('action.sent')}</button>` : ''}${canEdit('ops_part', p) ? ` <button class="btn small quiet" type="button" data-act="part-del" data-id="${p.id}">${t('action.remove')}</button>` : ''}</td></tr>`).join('');
  return `${CO.sharedNote('op', o)}
      ${done ? '' : PERF.operation(o)}
      ${o.note && !grouped ? `<div class="note">${esc(o.note)}</div>` : ''}
      ${(() => { const i = latestIntel(o.tx, o.ty); return i ? `<p class="muted small">${t('intel.opLine', { when: esc(when(i.seen)), what: esc(intelSummary(i) || t('intel.kind.' + i.kind)) })}</p>` : ''; })()}
      ${mine && !done ? `<div class="calc ${mine.send < serverNow() && !mine.sent ? 'late' : ''}">${t('op.yourDepart', { when: `<b>${esc(when(mine.send))}</b>`, status: mine.sent ? t('common.sent') : t('op.overCd', { cd: cd(mine.send, t('common.late')) }), unit: esc(unitName(mine.unit, mine.memberId)), place: esc(mine.fromName || xy(mine.fx, mine.fy)) })}</div>` : ''}
      ${(ext => parts.length || ext ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('common.player')}</th><th>${t('common.from')}</th><th>${t('def.slowest')}</th><th>${t('form.wave')}</th><th class="r">${t('common.travel')}</th><th class="r">${t('common.depart')}</th><th></th></tr></thead><tbody>${rows}${ext}</tbody></table></div>` : `<p class="muted">${t('op.noParts')}</p>`)(CO.waveRows(o))}
      <div class="row" style="margin-top:12px">${!done ? `<button class="btn primary" type="button" data-act="op-join" data-id="${o.id}">${parts.some(p => p.memberId===S.me) ? t('action.extraWave') : t('action.iJoin')}</button>` : ''}
      ${parts.length ? `<button class="btn" type="button" data-act="op-copy" data-id="${o.id}">${icon('kopie')}${t('action.copySched')}</button>` : ''}${done ? '' : CO.shareButton('op', o)}
      ${game('tile',o.tx,o.ty)}${done?'':game('rally',o.tx,o.ty)}
      ${!done && canEdit('ops',o) ? delegateButton('ops',o.id,t('action.assignWave')) : ''}
      ${canCreate('ops') && !grouped ? `<button class="btn small quiet" type="button" data-act="op-repeat" data-id="${o.id}">${t('coord.repeat')}</button>` : ''}
      ${canEdit('ops', o) ? `<button class="btn" type="button" data-act="op-edit" data-id="${o.id}">${t('action.edit')}</button>${done ? '' : `<button class="btn quiet" type="button" data-act="op-done" data-id="${o.id}">${t('action.done')}</button>`}<button class="btn quiet" type="button" data-act="op-del" data-id="${o.id}">${t('action.delete')}</button>` : ''}</div>`;
}

// ---------- kaart ----------
const zoomSpan = span => Math.min(401, Math.max(7, span));
const detailSpan = () => zoomSpan(Math.min(26, Math.floor(($('#map-full')?.clientWidth || 624) / 24)));
function mapBox(kind) {
  const full = kind === 'full';
  return `<div class="mapwrap${full ? ' full' : ''}"><svg class="map${full ? '' : ' static'}" id="map-${kind}" role="img" aria-label="${t('map.aria')}"${full ? ` tabindex="0" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + - Escape c"` : ''}></svg>
    ${full ? `<div class="mapctl"><button type="button" data-act="zoom" data-d="-1" aria-label="${t('map.zoomIn')}">${icon('plus')}</button><button type="button" data-act="zoom" data-d="1" aria-label="${t('map.zoomOut')}">${icon('min')}</button><button type="button" data-act="map-me" aria-label="${t('map.toMine')}">${icon('mij')}</button><button type="button" data-act="map-png" aria-label="${t('map.png')}" title="${t('map.png')}">${icon('download')}</button><button type="button" data-act="map-full" aria-label="${t('map.fullscreen')}" title="${t('map.fullscreen')}">${icon('scherm')}</button></div>
    <div class="ruler rx" aria-hidden="true"></div><div class="ruler ry" aria-hidden="true"></div><div class="ruler rc" aria-hidden="true"></div>
    <form class="mapjump" data-form="map-xy" aria-label="${t('map.jump')}"><label>X <input name="x" type="number" min="-200" max="200" step="1" inputmode="numeric" required></label><label>Y <input name="y" type="number" min="-200" max="200" step="1" inputmode="numeric" required></label><button type="submit">${t('map.jumpGo')}</button></form>
    <div class="maphud" aria-hidden="true"><div class="compass"><b>${esc(t('map.north'))}</b></div><div class="map-scale"><i data-map-bar></i><span data-map-scale></span></div></div>
    <div class="minimap" hidden><svg id="map-nav" role="img" aria-label="${t('map.minimap')}" viewBox="-200.5 -200.5 401 401"></svg></div>` : ''}
    <div class="maptip" role="status" hidden></div>
    <div class="mapinfo" id="mapinfo-${kind}">${S.world ? '' : S.worldError ? t('map.local') : t('common.loading')}</div></div>`;
}

// Kleuren per alliantie: één berekening per dagkaart en eigen alliantie.
let colorCache;
function mapColors() {
  const own = Number(settings().aid) || 0;
  if (!S.idx) return new Map();
  if (colorCache?.idx !== S.idx || colorCache.own !== own) colorCache = { idx: S.idx, own, map: allyColors(S.idx.byAid.values(), own) };
  return colorCache.map;
}
const mapGrowth = () => S.world?.growth || {};
const mapFilter = () => ({ layers: S.map.layers, minPop: S.map.minPop, idleOnly: S.map.idleOnly, growth: mapGrowth() });
const myTribe = () => Number(me().tribe) || (meInfo().tribe) || 0;
function pinReach(p) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
  S.map.reach.ox = p.x;
  S.map.reach.oy = p.y;
  saveMapView();
}
function reachOrigin() {
  const sel = S.map.sel;
  if (sel) return sel;
  const R = S.map.reach;
  if (Number.isFinite(R.ox) && Number.isFinite(R.oy)) return { x: R.ox, y: R.oy };
  const v = meInfo().vills[0];
  return v ? { x: v.x, y: v.y } : null;
}
function troopAt(x, y) {
  let best = null;
  for (const r of list('troops')) {
    if (r.x !== x || r.y !== y) continue;
    if (!best || (r.upd || r.at) > (best.upd || best.at)) best = r;
  }
  return best;
}
function reachSelects() {
  const tribeId = myTribe(), us = C.units(tribeId), R = S.map.reach;
  if (!us.length) return '';
  return `<label class="mapopt">${t('map.reach')} <select data-chg="map-reach" data-k="unit">${opt(-1, t('map.reachOff'), R.unit)}${us.map((u, i) => opt(i, C.unitSpec(tribeId, i).name, R.unit)).join('')}</select></label>${us[R.unit] ? `<label class="mapopt"><select data-chg="map-reach" data-k="hours" aria-label="${t('map.reach')}">${[1, 2, 3, 4, 6, 8, 12, 24].map(h => opt(h, t('map.hoursN', { n: h }), R.hours)).join('')}</select></label>` : ''}`;
}
function mapLegend() {
  const mode = S.map.mode, f = S.map.focus;
  const item = (cls, label, act = '') => act ? `<button type="button" class="leg${act.on ? ' on' : ''}" data-act="map-focus" data-aid="${act.aid}"><i class="sw ${cls}"></i>${label}</button>` : `<span class="leg"><i class="sw ${cls}"></i>${label}</span>`;
  let html = '';
  if (mode === 'ally' && S.idx) {
    const own = Number(settings().aid) || 0;
    const top = [...mapColors()].map(([aid, i]) => [S.idx.byAid.get(aid), i]).filter(([a]) => a);
    html = `<div class="mapleg">${item('ours', esc(settings().tag ? '[' + settings().tag + ']' : t('map.ours')), own && S.idx.byAid.get(own) ? { aid: own, on: f?.aid === own } : '')}${top.map(([a, i]) => item('p' + i, esc('[' + a.tag + ']'), { aid: a.aid, on: f?.aid === a.aid })).join('')}${item('rest', t('map.restAllies'))}${item('solo', t('map.noAlly'))}${item('natar', t('map.natars'))}</div>`;
  } else if (mode === 'act') html = `<div class="mapleg">${ACTIVITY.map(k => item('act-' + k, t('map.act.' + k))).join('')}</div>`;
  else if (mode === 'tribe') html = `<div class="mapleg tribes" role="group" aria-label="${t('map.tribe')}">${MAP_TRIBES.map(id =>
    `<button type="button" class="leg" data-act="map-tribe" data-tid="${id}" aria-pressed="${f?.tid === id}">${villageIcon(id)}<i class="sw t${id}"></i>${esc(tribeLabel(id))}</button>`).join('')}</div>`;
  if (S.map.layers.troops && list('troops').length) html += `<div class="mapleg">${['off', 'def', 'mix', 'stale'].map(k => item('force-' + k, t('map.force.' + k))).join('')}</div>`;
  return html;
}
function focusCount(f) {
  if (!f) return 0;
  if (f.type === 'tribe') {
    let count = 0;
    for (const v of S.idx?.byXY.values() || []) if (matches(v, f)) count++;
    for (const m of list('members')) {
      if (!m.approved || Number(m.tribe) !== f.tid) continue;
      for (const v of m.villages || []) if (!S.idx?.byXY.has(v.x + '|' + v.y)) count++;
    }
    return count;
  }
  if (!S.idx) return 0;
  return f.type === 'ally' ? S.idx.byAid.get(f.aid)?.villages.length || 0 : S.idx.byUid.get(f.uid)?.villages.length || 0;
}
// Wat er in het zichtbare deel van de kaart staat. Wordt na schuiven of zoomen bijgewerkt.
function statsHTML(box) {
  if (!S.idx) return `<h3>${t('map.inView')}</h3><p class="muted small">${t('common.loading')}</p>`;
  const filter = mapFilter();
  const st = viewStats(S.idx.byXY.values(), { rel: relations(), box, growth: filter.growth, filter: (v, r) => mapShown(v, r, filter) });
  const rels = [['ours', 'var(--lapis)', 'map.ours'], ['ally', 'var(--ally)', 'map.allies'], ['nap', 'var(--nap)', 'map.nap'], ['enemy', 'var(--alarm)', 'map.enemies'], ['other', 'var(--map-other)', 'map.others'], ['natar', 'var(--natar)', 'map.natars']]
    .filter(([k]) => st.byRel[k]);
  return `<h3>${t('map.inView')}</h3><p class="small">${t('map.inViewLine', { n: N(st.villages), pop: N(st.pop), idle: N(st.idle) })}</p>
    ${rels.length ? `<div class="mapleg small">${rels.map(([k, c, l]) => `<span class="leg"><i class="sw" style="background:${c}"></i>${t(l)} · ${N(st.byRel[k])}</span>`).join('')}</div>` : ''}
    ${st.allies.length ? `<p class="muted small" style="margin-top:8px">${t('map.topAllies')}</p><div class="mapleg small">${st.allies.map(a => `<button type="button" class="leg${S.map.focus?.aid === a.aid ? ' on' : ''}" data-act="map-focus" data-aid="${a.aid}">${esc('[' + a.tag + ']')} · ${t('map.nVillages', { n: N(a.villages) })}</button>`).join('')}</div>` : ''}`;
}

V.kaart = () => {
  if (pageTab('kaart') === 'dorpen') return `<section class="band"><div class="wrap"><div class="head"><h1>${t('nav.map')}</h1></div>${tabNav('kaart', t('nav.map'))}${SET.html()}</div></section>`;
  const L = S.map.layers, f = S.map.focus;
  const chip = (k, label, color) => `<label><input type="checkbox" data-chg="layer" data-k="${k}"${L[k] ? ' checked' : ''}><i style="background:${color}"></i>${label}</label>`;
  const marks = list('marks').sort((a, b) => b.at - a.at);
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>${t('nav.map')}</h1>
      <form class="row" data-form="map-go"><input class="search" id="map-q" name="q" placeholder="${t('map.searchPh')}" list="dl-players" aria-label="${t('map.searchAria')}"><button class="btn" type="submit">${t('action.search')}</button></form>
      <p>${S.world ? t('map.fetched', { source: DEMO ? t('server.demo') : esc(S.world.source), when: esc(when(S.world.fetchedAt)), warn: esc(S.worldError || '') }) : S.worldError ? t('map.localManual') : t('map.loadingData')}${t('map.valleysNote')}${isLead() ? ` <button class="btn small quiet" type="button" data-act="world-refresh">${t('action.refreshMap')}</button>` : ''}</p></div>
    ${tabNav('kaart', t('nav.map'))}
    ${S.gameHost ? `<details class="rules" data-key="map-rules"><summary>${t('map.syncQ')}</summary>
      <p>${t('map.syncA1', { map: `<a href="https://support.travian.com/en/articles/156-what-is-mapsql" target="_blank" rel="noopener noreferrer">${t('map.publicMap')}</a>` })}</p>
      <p>${t('map.syncA2', { btns: `<a href="https://support.travian.com/en/articles/157-in-game-links-you-can-use" target="_blank" rel="noopener noreferrer">${t('map.gameBtns')}</a>` })}</p></details>` : ''}
    <div class="maptools">
      <label class="mapopt">${t('map.mode')} <select data-chg="map-mode">${MAP_MODES.map(m => opt(m, t('map.mode.' + m), S.map.mode)).join('')}</select></label>
      <label class="mapopt">${t('map.minPop')} <input type="number" min="0" step="50" inputmode="numeric" placeholder="0" value="${S.map.minPop || ''}" data-chg="map-pop"></label>
      <label class="mapopt"><input type="checkbox" data-chg="map-idle"${S.map.idleOnly ? ' checked' : ''}>${t('map.idleOnly')}</label>
      ${reachSelects()}
    </div>
    <div class="layers">${chip('ours', t('map.ours'), 'var(--lapis)')}${chip('ally', t('map.allies'), 'var(--ally)')}${chip('nap', t('map.nap'), 'var(--nap)')}${chip('enemy', t('map.enemies'), 'var(--alarm)')}${chip('other', t('map.others'), 'var(--map-other)')}${chip('natar', t('map.natars'), 'var(--natar)')}${chip('claims', t('nv.title'), 'var(--lapis)')}${chip('marks', t('map.marks'), 'var(--alarm)')}${CLOUD ? chip('coal', t('nav.coalition'), 'var(--ally)') : ''}${chip('changes', t('map.changes'), 'var(--chg-new)')}${chip('intel', t('intel.title'), 'var(--intel)')}${chip('troops', t('map.troops'), 'var(--lapis)')}</div>
    ${mapLegend()}
    ${f ? `<div class="mapfocus"><span>${t('map.focus', { name: '<b>' + esc(f.label) + '</b>', n: N(focusCount(f)) })}</span><button class="btn small quiet" type="button" data-act="map-unfocus">${t('map.focusClear')}</button></div>` : ''}
    <div class="mapbox${S.map.big ? ' big' : ''}">${mapBox('full')}<div class="mapside"><aside class="panel tile" id="tile">${tileHTML()}</aside><div class="panel" id="mapstats"></div></div></div>
  </div></section>
  <section class="band alt"><div class="wrap grid2">
    ${SET.panel()}
    <div class="panel"><h3>${t('map.marks')}</h3>${marks.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('map.spot')}</th><th>${t('map.kind')}</th><th>${t('map.note')}</th><th></th></tr></thead><tbody>${marks.map(m => `<tr><td><a href="#kaart" data-act="goto" data-x="${m.x}" data-y="${m.y}">${xy(m.x, m.y)}</a></td><td>${esc(MARKT[m.kind] || '')}</td><td>${esc(m.label || '')}</td><td class="r">${canEdit('marks', m) ? `<button class="btn small quiet" type="button" data-act="mark-del" data-id="${m.id}">${t('action.remove')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">${t('map.noMarks')}</p>`}</div>
  </div></section>`;
};

function nearestMine(p) {
  const vs = meInfo().vills;
  let best = null;
  for (const v of vs) { const d = C.dist(v, p); if (!best || d < best.d) best = { v, d }; }
  return best;
}

function tileHTML() {
  const sel = S.map.sel;
  if (!sel) return `<h3>${t('map.pickTile')}</h3><p class="muted">${t('map.pickP')}</p>`;
  const manual = members().flatMap(m => m.vills.filter(v => v.manual && v.x === sel.x && v.y === sel.y).map(v => ({...v,member:m,player:m.name,tid:m.tribe,tag:settings().tag}))).at(0);
  const v = S.idx?.byXY.get(sel.x + '|' + sel.y) || manual;
  const claim = SET.tile(sel, v);
  const mark = list('marks').find(m => m.x === sel.x && m.y === sel.y);
  const near = nearestMine(sel);
  const m = v ? (v.member || list('members').find(mm => mm.approved && mm.uid && Number(mm.uid) === v.uid)) : null;
  let html = `<h3><button type="button" class="link-button tile-xy" data-act="copy-xy" data-x="${sel.x}" data-y="${sel.y}" aria-label="${t('map.copyXy', { xy: xy(sel.x, sel.y) })}">${xy(sel.x, sel.y)}</button></h3>${hoodHTML(sel.x, sel.y)}`;
  if (v) {
    const p = S.idx?.byUid.get(v.uid);
    html += `<dl class="kv"><dt>${t('map.village')}</dt><dd>${esc(v.name)}${v.cap ? ' (' + t('common.capital') + ')' : ''}</dd><dt>${t('map.player')}</dt><dd>${esc(v.player)}${m ? ' · ' + t('common.member') : ''}</dd><dt>${t('map.tribe')}</dt><dd>${esc(tribeLabel(v.tid))}</dd><dt>${t('map.ally')}</dt><dd>${v.tag ? esc(v.tag) : t('common.noAlly')}</dd><dt>${t('map.pop')}</dt><dd>${N(v.pop)} ${t('map.playerPop', { n: N(p ? p.pop : v.pop) })}</dd>${growthDD(v.uid)}</dl>`;
  } else {
    html += `<p class="muted">${t('map.emptyTile')}</p>`;
  }
  const report = troopAt(sel.x, sel.y);
  if (report) {
    const tribe = tribeOfMember(report.memberId);
    const c = C.hasTroopDetail(report) ? C.troopCombat(tribe, C.troopUnits(report)) : null;
    const old = serverNow() - (report.upd || report.at) > TROOP_STALE_MS;
    html += `<p class="small" style="margin-top:8px"><span class="tag ${old ? 'alarm' : 'ally'}">${t('map.troops')}</span> ${esc(mname(report.memberId))}${c ? ' · ' + esc(C.describeCombat(c, { short: true })) : C.hasTroopDetail(report) ? '' : ' · ' + t('troops.bucketsOnly')}<br><a href="#troepen">${esc(when(report.upd || report.at))}</a></p>`;
  }
  for (const d of openDefense().filter(d => d.x === sel.x && d.y === sel.y)) {
    html += `<p class="small" style="margin-top:8px"><a class="tag alarm" href="#verdediging/${d.id}">${t('nav.defense')}</a> ${cd(d.arrival, t('common.now'))} · ${gapText(d)}</p>`;
  }
  for (const o of openOps().filter(o => o.tx === sel.x && o.ty === sel.y)) {
    html += `<p class="small" style="margin-top:8px"><a class="tag" href="#aanvallen">${esc(o.name)}</a></p>`;
  }
  html += claim.info;
  if (mark) html += `<p style="margin-top:8px"><span class="tag alarm">${esc(MARKT[mark.kind] || '')}</span> ${esc(mark.label || '')}</p>`;
  html += CO.tileInfo(sel);
  for (const c of placeChanges(S.world?.changes).filter(c => c.x === sel.x && c.y === sel.y)) {
    html += `<p style="margin-top:8px"><span class="tag ${c.type === 'gone' ? 'alarm' : c.type === 'owner' ? '' : 'grow'}">${t('map.changes')}</span> ${esc(t('map.chg.' + c.type, { name: c.type === 'owner' ? c.otherName || '' : c.name || '', village: c.village || '' }))}</p>`;
  }
  const intel = latestIntel(sel.x, sel.y);
  if (intel) html += `<p class="small" style="margin-top:8px"><span class="tag dim">${t('intel.title')}</span> ${esc(t('map.intelLine', { when: when(intel.seen), what: intelSummary(intel) || t('intel.kind.' + intel.kind) }))}</p>`;
  const tribeId = myTribe();
  const us = C.units(tribeId), ts = Number(me().ts) || 0, ws = settings().worldSpeed || 1;
  const pick = us.length ? [0, 5, 6, 7, 9].map(i => us[i] ? [i, us[i][1]] : null).filter(Boolean) : [];
  const trips = d => pick.length ? `<dl class="kv small">${pick.map(([i, sp]) => `<dt>${esc(C.unitSpec(tribeId, i).name)}</dt><dd class="num">${C.fmtDuration(C.travelSec(d, sp, ts, ws))}</dd>`).join('')}</dl>` : '';
  const fields = d => `<b class="num">${C.fmtDec(d)}</b>`;
  const a = S.map.anchor, measuring = a && (a.x !== sel.x || a.y !== sel.y);
  if (measuring) {
    const d = C.dist(a, sel);
    html += `<p class="small" style="margin-top:8px">${t('map.measureFrom', { xy: xy(a.x, a.y), dist: fields(d) })}</p>${trips(d)}`;
  } else if (near && near.d > 0) {
    html += `<p class="small muted" style="margin-top:8px">${t('map.fromMine', { name: esc(near.v.name || t('map.yourVillage')), xy: xy(near.v.x, near.v.y), dist: fields(near.d) })}</p>${trips(near.d)}`;
  }
  if (a && !measuring) html += `<p class="muted small" style="margin-top:8px">${t('map.measureHint')}</p>`;
  const R = S.map.reach, unit = us[R.unit];
  if (unit) html += `<p class="small" style="margin-top:8px">${t('map.reachLine', { h: t('map.hoursN', { n: R.hours }), n: fields(C.reachFields(R.hours * 3600, unit[1], ts, ws)) })}</p>`;
  const acts = [];
  if (game('tile',sel.x,sel.y)) acts.push(game('tile',sel.x,sel.y),game('market',sel.x,sel.y),game('rally',sel.x,sel.y));
  acts.push(...claim.acts);
  if (v && !m && !v.aid && v.tid !== 5 && !list('recruits').some(r => Number(r.uid) === v.uid)) acts.push(`<button class="btn" type="button" data-act="rec-add" data-uid="${v.uid}">${t('action.recruitList')}</button>`);
  if (canCreate('marks') && !mark) acts.push(`<button class="btn" type="button" data-act="mark-new">${t('action.mark')}</button>`);
  acts.push(CO.tileAction(sel));
  if (v) acts.push(`<button type="button" class="btn" data-act="plan-new" data-x="${sel.x}" data-y="${sel.y}">${t('plan.new')}</button>`);
  if (v && !m && S.idx?.byXY.get(sel.x + '|' + sel.y)) acts.push(WV.tileAction(v));
  if (v && !m && v.tid !== 5 && !['me', 'ours'].includes(relations()(v))) acts.push(`<a class="btn" href="#${FOES.linkFor({ uid: v.uid, player: v.player })}">${t('foe.open')}</a>`);
  if (canCreate('ops') && v && !m) acts.push(`<button class="btn" type="button" data-act="op-new" data-x="${sel.x}" data-y="${sel.y}">${t('action.opOnTarget')}</button>`);
  if (v && m && m.id === S.me) acts.push(`<button class="btn alarm" type="button" data-act="def-new" data-x="${sel.x}" data-y="${sel.y}">${t('action.reportHere')}</button>`);
  if (v && !m) acts.push(`<button class="btn" type="button" data-act="map-focus" ${v.aid ? `data-aid="${v.aid}">${esc(t('map.focusAlly', { tag: v.tag }))}` : `data-uid="${v.uid}">${t('map.focusPlayer')}`}</button>`);
  acts.push(measuring || !a ? `<button class="btn quiet" type="button" data-act="map-anchor">${t('map.measure')}</button>` : '', a ? `<button class="btn quiet" type="button" data-act="map-unanchor">${t('map.measureClear')}</button>` : '');
  return html + (acts.some(Boolean) ? `<div class="row" style="margin-top:12px">${acts.join('')}</div>` : '');
}

function tipHTML(tile) {
  const v = S.idx?.byXY.get(tile.x + '|' + tile.y);
  const from = S.map.anchor || nearestMine(tile)?.v;
  const d = from && (from.x !== tile.x || from.y !== tile.y) ? C.dist(from, tile) : null;
  const line = xy(tile.x, tile.y) + (d != null ? ' · ' + t('map.tipDist', { d: C.fmtDec(d) }) : '');
  return v ? `<b>${esc(v.name)}</b><span>${esc(v.player)}${v.tag ? ' [' + esc(v.tag) + ']' : ''}</span><span>${esc(tribeLabel(v.tid))} · ${N(v.pop)} ${t('map.popShort')}</span><span>${line}</span>`
    : `<b>${t('map.tipEmpty')}</b><span>${line}</span>`;
}
function growthDD(uid) {
  const g = S.world && S.world.growth && S.world.growth[uid];
  if (!g) return '';
  return `<dt>${t('map.activity')}</dt><dd>${activityTag(g)}</dd>`;
}
function activityTag(g) {
  if (!g || g.d1 == null) return `<span class="tag dim" title="${t('map.growthSoon')}">${t('map.unknownYet')}</span>`;
  if (g.d1 > 0) return `<span class="tag grow">${t('map.plusDay', { n: N(g.d1) })}</span>`;
  if (g.still >= 3) return `<span class="tag alarm">${t('map.stillDays', { n: g.still })}</span>`;
  if (g.d1 < 0) return `<span class="tag alarm">${t('map.inDay', { n: N(g.d1) })}</span>`;
  return `<span class="tag dim">${t('map.noGrowth')}</span>`;
}

// Ondergrond van de kaart: de wereld als licht vlak op de nachtlucht van de kaartrand, met een dunne
// ring rond het midden. Rustig, zodat de dorpen en alliantienamen het beeld bepalen.
function mapGround(kind) {
  return `${mapDefs(kind)}<rect class="land" x="-200.5" y="-200.5" width="401" height="401" rx="2"/>
  <rect class="wash" x="-200.5" y="-200.5" width="401" height="401" fill="url(#meadow-${kind})"/>
  <rect class="soil" x="-200.5" y="-200.5" width="401" height="401" fill="url(#grass-${kind})"/>
  <circle class="basin" cx="0" cy="0" r="20"/>
  <text class="origin" x="1.1" y="-1.1">0|0</text>`;
}
// Alliantienamen midden in hun gebied, zoals op een politieke kaart: per alliantie de drukste vakken
// van 20 bij 20 velden. Eigen alliantie, bondgenoten, NAP's, vijanden en de grootste allianties.
function allyTags(rel, filter) {
  if (!S.idx) return [];
  const own = Number(settings().aid) || 0, colors = mapColors(), out = [];
  for (const a of S.idx.byAid.values()) {
    if (!a.tag || !a.villages.length) continue;
    const r = rel(a.villages[0]);
    const prio = a.aid === own || r === 'ours' || r === 'me' ? 0 : ['ally', 'nap', 'enemy'].includes(r) ? 1 : colors.has(a.aid) ? 2 : -1;
    if (prio < 0) continue;
    const cells = new Map();
    for (const v of a.villages) {
      if (filter && !mapShown(v, rel(v), filter)) continue;
      const k = Math.floor(v.x / 20) + '|' + Math.floor(v.y / 20);
      const c = cells.get(k) || { n: 0, x: 0, y: 0 };
      c.n++; c.x += v.x; c.y += v.y;
      cells.set(k, c);
    }
    // Meerdere kandidaten per alliantie, drukste eerst. De labelindeling toont er één: de eerste die in beeld past.
    const best = [...cells.values()].filter(c => c.n >= 2).sort((p, q) => q.n - p.n).slice(0, 6);
    for (const c of best) out.push(`<text class="lbl tag${prio === 0 ? ' own' : ''}" data-owner="a${a.aid}" data-order="${prio}" x="${(c.x / c.n).toFixed(1)}" y="${(-c.y / c.n).toFixed(1)}" text-anchor="middle">[${esc(a.tag)}]</text>`);
  }
  return out;
}
function hoodHTML(x, y) {
  const look = { mode: S.map.mode, colors: mapColors(), growth: mapGrowth() };
  const rel = relations();
  const cells = [];
  for (let dy = 1; dy >= -1; dy--) for (let dx = -1; dx <= 1; dx++) {
    const vx = x + dx, vy = y + dy, here = !dx && !dy;
    const v = S.idx?.byXY.get(vx + '|' + vy);
    const cls = v ? villageClass(v, rel(v), look) : 'void';
    const label = xy(vx, vy) + (v ? ' · ' + v.player + ' · ' + tribeLabel(v.tid) : '');
    cells.push(`<button type="button" class="hood-cell ${esc(cls)}${here ? ' on' : ''}" data-act="goto" data-x="${vx}" data-y="${vy}" aria-label="${esc(label)}"${here ? ' aria-current="true"' : ''}>${v ? villageIcon(v.tid) : ''}</button>`);
  }
  return `<div class="hood" role="group" aria-label="${t('map.hood')}">${cells.join('')}</div>`;
}
// Dorpen per kaart. drawVillages tekent alleen wat in en rond het beeld ligt.
const villageRows = {};
function mapContent(rel, kind) {
  const out = [mapGround(kind)], L = S.map.layers, full = kind === 'full', war = kind === 'war', rows = [];
  villageRows[kind] = rows;
  // De volledige kaart volgt kleurmodus, filters en markering; de kleine kaart toont altijd relaties.
  const look = full ? { mode: S.map.mode, colors: mapColors(), growth: mapGrowth() } : null;
  const filter = full ? mapFilter() : null, focus = full ? S.map.focus : null;
  for (let i = -200; i <= 200; i += 10) {
    out.push(`<line class="${i === 0 ? 'gl0' : 'gl'}" x1="${i - 0.5}" y1="-200.5" x2="${i - 0.5}" y2="200.5"/><line class="${i === 0 ? 'gl0' : 'gl'}" x1="-200.5" y1="${-i + 0.5}" x2="200.5" y2="${-i + 0.5}"/>`);
  }
  const labels = allyTags(rel, filter);
  if (S.idx) {
    for (const v of S.idx.byXY.values()) {
      const r = rel(v);
      if (filter && !mapShown(v, r, filter)) continue;
      const hit = focus && matches(v, focus);
      const cls = (look ? villageClass(v, r, look) : r) + (focus ? hit ? ' hi' : ' fade' : '');
      rows.push({ x: v.x, y: v.y, pop: v.pop, tid: v.tid, cls, size: villageSize(v.pop), cap: v.cap && (!focus || hit) && S.idx.byUid.get(v.uid)?.villages.length > 1 });
      if (r === 'me' || r === 'ours') labels.push(`<text class="lbl ours" data-owner="${esc(v.uid)}" data-order="${(r==='me'?0:3)+(v.cap?0:1)}" x="${v.x}" y="${-v.y}" text-anchor="middle">${esc(v.player)}</text>`);
      else if (hit && focus.type !== 'tribe') labels.push(`<text class="lbl" data-owner="${esc(v.uid)}" data-order="${v.cap ? 3 : 4}" x="${v.x}" y="${-v.y}" text-anchor="middle">${esc(v.player)}</text>`);
    }
  }
  for (const m of list('members')) {
    if (!m.approved || full && !L.ours) continue;
    for (const v of (m.villages || [])) {
      if (S.idx && S.idx.byXY.has(v.x + '|' + v.y)) continue;
      const tid = Number(m.tribe) || 0;
      const r = m.id === S.me ? 'me' : 'ours';
      let cls = look ? villageClass({ tid, uid: m.uid }, r, look) : r;
      if (focus?.type === 'tribe') cls += tid === focus.tid ? ' hi' : ' fade';
      rows.push({ x: v.x, y: v.y, pop: 0, tid, cls, size: 0.8 });
      labels.push(`<text class="lbl ours" data-owner="${esc(m.uid || m.id)}" data-order="${m.id===S.me?0:3}" x="${v.x}" y="${-v.y}" text-anchor="middle">${esc(m.name)}</text>`);
    }
  }
  out.push('<g data-marks></g><g class="huts" data-huts></g>');
  if (!war && (L.claims || !full)) for (const c of list('claims')) {
    const spot = SET.mark(c);
    if (!spot) continue;
    out.push(spot.svg);
    labels.push(`<text class="lbl" data-order="5" x="${c.x}" y="${-c.y}" text-anchor="middle">${esc(c.for ? initials(spot.label) : spot.label)}</text>`);
  }
  if (L.marks || !full) {
    for (const m of list('marks')) out.push(`<circle class="mark" cx="${m.x}" cy="${-m.y}" r=".75"/><path class="mark" d="M${m.x - 1.1} ${-m.y}h.6M${m.x + 0.5} ${-m.y}h.6M${m.x} ${-m.y - 1.1}v.6M${m.x} ${-m.y + 0.5}v.6"/>`);
    for (const o of openOps()) {
      out.push(`<circle class="mark" cx="${o.tx}" cy="${-o.ty}" r=".95"/><circle class="mark" cx="${o.tx}" cy="${-o.ty}" r=".3"/>`);
      labels.push(`<text class="lbl" data-order="2" x="${o.tx}" y="${-o.ty}" text-anchor="middle">${esc(o.name)}</text>`);
    }
  }
  // Gedeelde markeringen van coalitiepartners.
  const shared = CO.mapSvg(L.coal || !full);
  out.push(...shared.shapes);
  labels.push(...shared.labels);
  for (const d of openDefense()) {
    if (d.ax !== '' && d.ax != null && d.ay !== '' && d.ay != null) out.push(`<line class="atk" x1="${d.ax}" y1="${-d.ay}" x2="${d.x}" y2="${-d.y}"/>`);
    if (!war) out.push(`<circle class="ring" cx="${d.x}" cy="${-d.y}" r="1.2"/>`);
  }
  if (war) out.push(WAR.mapSvg());
  if (full && L.changes) for (const c of placeChanges(S.world?.changes)) {
    const tip = `<title>${esc(t('map.chg.' + c.type, { name: c.type === 'owner' ? c.otherName || '' : c.name || '', village: c.village || '' }))} ${xy(c.x, c.y)}</title>`;
    if (c.type === 'new') out.push(`<circle class="chg new" cx="${c.x}" cy="${-c.y}" r=".75">${tip}</circle>`);
    else if (c.type === 'owner') out.push(`<path class="chg owner" d="M${c.x} ${-c.y - 0.85}l.85 .85-.85 .85-.85-.85z">${tip}</path>`);
    else out.push(`<path class="chg gone" d="M${c.x - 0.45} ${-c.y - 0.45}l.9 .9m0-.9-.9 .9">${tip}</path>`);
  }
  if (full && L.intel) {
    const seen = new Set();
    for (const i of list('intel')) {
      const k = i.x + '|' + i.y;
      if (i.side === 'army' || seen.has(k)) continue;
      seen.add(k);
      out.push(`<rect class="intel" x="${i.x - 0.8}" y="${-i.y - 0.8}" width="1.6" height="1.6" rx=".8"><title>${esc(t('intel.title'))} · ${xy(i.x, i.y)}</title></rect>`);
    }
  }
  if (full && L.troops) {
    for (const r of list('troops')) {
      const c = C.hasTroopDetail(r) ? C.troopCombat(tribeOfMember(r.memberId), C.troopUnits(r)) : null;
      const f = forceKind(c, r.upd || r.at);
      out.push(`<circle class="force ${f.kind}" cx="${r.x}" cy="${-r.y}" r="${f.r}"><title>${esc(mname(r.memberId))} · ${esc(r.vName || xy(r.x, r.y))}</title></circle>`);
    }
  }
  if (full) {
    const sel = S.map.sel, a = S.map.anchor, origin = reachOrigin(), R = S.map.reach;
    const unit = C.units(myTribe())[R.unit];
    if (unit && origin) {
      const r = C.reachFields(R.hours * 3600, unit[1], Number(me().ts) || 0, settings().worldSpeed || 1);
      if (r > 0) {
        out.push(`<circle class="reach" cx="${origin.x}" cy="${-origin.y}" r="${r}"/>`);
        if (!sel || sel.x !== origin.x || sel.y !== origin.y) out.push(`<circle class="reach-origin" cx="${origin.x}" cy="${-origin.y}" r=".4"/>`);
      }
    }
    if (a) {
      out.push(`<circle class="anchor" cx="${a.x}" cy="${-a.y}" r=".7"/>`);
      if (sel && (a.x !== sel.x || a.y !== sel.y)) out.push(`<line class="measure" x1="${a.x}" y1="${-a.y}" x2="${sel.x}" y2="${-sel.y}"/>`);
    }
    if (sel) out.push(`<rect class="sel" x="${sel.x - 0.5}" y="${-sel.y - 0.5}" width="1" height="1"/>`);
    out.push(`<rect class="hov" x="0" y="0" width="1" height="1" visibility="hidden"/>`);
  }
  return out.join('') + labels.join('');
}

// Plaats één naam per speler bij het belangrijkste zichtbare dorp.
// Reken in schermpixels zodat labels ook bij zoomen en op mobiel leesbaar blijven.
function mapLabels(svg) {
  const full=svg.id==='map-full';
  const labels=$$('.lbl',svg).map(el=>({el,owner:el.dataset.owner,priority:Number(el.dataset.order),x:Number(el.getAttribute('x')),y:Number(el.getAttribute('y'))}))
    .sort((a,b)=>a.priority-b.priority);
  const measure=document.createElement('canvas').getContext('2d');
  measure.font='bold 11px Segoe UI, sans-serif';
  for (const l of labels) {
    l.tag=l.el.classList.contains('tag');
    l.width=Math.ceil(measure.measureText(l.el.textContent).width*(l.tag?1.25:1))+10;
  }
  return (st,w,h)=>{
    if (!labels.length) return;
    const far=st.span>90;
    const px=w/st.span;
    const boxes=[],owners=new Set();
    const points=labels.map(l=>({x:(l.x-st.cx)*px+w/2,y:(l.y+st.cy)*px+h/2}));
    const radius=Math.max(5,px*.56);
    // Kijk ook naar dorpen zonder naamlabel, via de bestaande index per veld.
    const coversVillage=(cx,cy,half)=>{
      if (px<NEAR_PX || !S.idx) return false;
      const x=st.cx+(cx-w/2)/px,y=st.cy-(cy-h/2)/px;
      const dx=half/px+.45,dy=7/px+.45;
      for(let col=Math.ceil(x-dx);col<=x+dx;col++) {
        for(let row=Math.ceil(y-dy);row<=y+dy;row++) if(S.idx.byXY.has(col+'|'+row)) return true;
      }
      return false;
    };
    svg.style.setProperty('--label-size',11/px+'px');
    svg.style.setProperty('--label-stroke',2.8/px+'px');
    for (const [i,l] of labels.entries()) {
      const {x,y}=points[i],half=l.width/2;
      if (far && !l.tag || l.tag && px >= NEAR_PX || x<0 || y<0 || x>w || y>h || l.owner && owners.has(l.owner)) {l.el.style.display='none';continue;}
      const gap=radius+8;
      const candidates=l.tag?[[0,0],[0,-16],[0,16]]:[[0,-gap],[0,gap],[-half-radius,0],[half+radius,0],[half*.65,-gap],[-half*.65,-gap],[half*.65,gap],[-half*.65,gap]];
      const found=candidates.find(([dx,dy])=>{
        const cx=x+dx,cy=y+dy;
        return cx-half>(full?36:1) && cx+half<w-1 && cy>8 && cy<h-(full?29:8) &&
          !(full && cx+half>w-58 && cy<266) && !coversVillage(cx,cy,half) &&
          !boxes.some(b=>Math.abs(cx-b.cx)<half+b.half && Math.abs(cy-b.cy)<(l.tag?18:15)) &&
          (l.tag || !points.some((p,j)=>j!==i && !labels[j].tag && Math.abs(p.x-cx)<half+radius*.55 && Math.abs(p.y-cy)<6+radius*.6));
      });
      if (!found) {l.el.style.display='none';continue;}
      const [dx,dy]=found;
      boxes.push({cx:x+dx,cy:y+dy,half});
      if (l.owner) owners.add(l.owner);
      l.el.style.display='';
      l.el.setAttribute('x',l.x+dx/px);
      l.el.setAttribute('y',l.y+(dy+3.5)/px);
    }
  };
}

// Het zichtbare deel van de kaart als PNG, met de kleuren van het huidige thema. Alles blijft in de browser.
async function exportMap() {
  const svg = $('#map-full');
  if (!svg) return;
  const w = svg.clientWidth || 800, h = svg.clientHeight || 600;
  const clone = svg.cloneNode(true), cache = new Map();
  const from = [...svg.querySelectorAll('*')], to = [...clone.querySelectorAll('*')];
  const props = ['color', 'fill', 'fill-opacity', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-dasharray', 'stroke-linejoin', 'vector-effect', 'opacity', 'paint-order', 'font-size', 'font-weight', 'font-family', 'display'];
  const keep = new Set(['defs', 'radialGradient', 'linearGradient', 'pattern', 'stop', 'symbol']);
  from.forEach((el, i) => {
    if (el.tagName === 'title') return to[i].remove();
    if (el.classList.contains('hov')) return to[i].remove();
    // Laat presentatieregels in de symbolen intact: de vlag erft currentColor van elk afzonderlijk dorp.
    if (keep.has(el.tagName) || el.closest('symbol')) return;
    const key = [el.tagName, el.getAttribute('class'), el.getAttribute('style'), el.getAttribute('fill'), el.getAttribute('stroke'), el.getAttribute('opacity'), el.getAttribute('fill-opacity')].join('|');
    let style = cache.get(key);
    if (!style) {
      const cs = getComputedStyle(el);
      style = props.map(p => p + ':' + cs.getPropertyValue(p)).join(';');
      cache.set(key, style);
    }
    to[i].setAttribute('style', style);
    to[i].removeAttribute('class');
  });
  const [vx, vy, vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
  const back = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  Object.entries({ x: vx, y: vy, width: vw, height: vh, fill: getComputedStyle(svg.parentElement).backgroundColor }).forEach(([k, v]) => back.setAttribute(k, v));
  clone.prepend(back);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', w);
  clone.setAttribute('height', h);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  await img.decode();
  const canvas = document.createElement('canvas'), scale = Math.min(2, window.devicePixelRatio || 1) || 1;
  canvas.width = w * scale; canvas.height = h * scale;
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `allytact-${(settings().tag || t('nav.map')).replace(/[^\w-]+/g, '')}-${Math.round(S.map.cx)}_${Math.round(S.map.cy)}.png`;
  document.body.append(a);
  a.click();
  a.remove();
}

const observers = [];
function mountMaps() {
  while (observers.length) observers.pop().disconnect();
  for (const kind of ['mini', 'full', 'war']) {
    const svg = $('#map-' + kind);
    if (!svg) continue;
    const st = kind === 'full' ? S.map : kind === 'war' ? WAR.view() : S.mini;
    if (kind === 'full' && !st.opened) {
      // Begin ook op mobiel met herkenbare dorpen. Respecteer een eerdere zoekopdracht.
      if (!st.focus) st.span = Math.min(st.span, detailSpan());
      st.opened = true;
    }
    if (!S.map.centered && !S.map.sel && (S.idx || meInfo().vills.length)) {
      const c = meInfo().vills[0] || center();
      S.map.cx = S.mini.cx = c.x; S.map.cy = S.mini.cy = c.y;
      S.map.centered = true;
    }
    svg.innerHTML = mapContent(relations(), kind);
    const layoutLabels=mapLabels(svg);
    const info = $('#mapinfo-' + kind);
    const scale = kind === 'full' ? svg.parentElement.querySelector('[data-map-scale]') : null;
    const bar = kind === 'full' ? svg.parentElement.querySelector('[data-map-bar]') : null;
    const nav = kind === 'full' ? $('#map-nav') : null;
    if (nav) {
      const box = nav.parentElement;
      if (!S.idx) box.hidden = true;
      else {
        box.hidden = false;
        const dots = [], rel = relations();
        for (const v of S.idx.byXY.values()) { const cls = rel(v); if (cls !== 'other') dots.push({ x: v.x, y: v.y, cls, size: 1.8 }); }
        nav.innerHTML = `<rect class="nav-land" x="-200.5" y="-200.5" width="401" height="401"/>${markMarkup(dots, { x0: -200, x1: 200, y0: -200, y1: 200 }, { plain: true })}<rect id="map-nav-view" class="nav-view"/>`;
      }
    }
    let statsTimer, drawn = null;
    const wrap = svg.parentElement, huts = svg.querySelector('[data-huts]'), marks = svg.querySelector('[data-marks]');
    const rulers = kind === 'full' ? [wrap.querySelector('.ruler.rx'), wrap.querySelector('.ruler.ry')] : null;
    const jump = kind === 'full' ? wrap.querySelector('.mapjump') : null;
    // Dorpen in en rond het beeld: dichtbij als huizen, verder weg als vlakjes. Pas opnieuw tekenen
    // als het beeld buiten die rand komt of van schaal wisselt.
    const drawVillages = (w, h, near, far) => {
      const sx = st.span, sy = st.span * h / w, mode = near ? 'near' : far ? 'far' : 'mid';
      const x0 = st.cx - sx / 2, x1 = st.cx + sx / 2, y0 = st.cy - sy / 2, y1 = st.cy + sy / 2;
      if (drawn?.mode === mode && x0 >= drawn.x0 && x1 <= drawn.x1 && y0 >= drawn.y0 && y1 <= drawn.y1) return;
      const mx = sx * 0.35 + 1, my = sy * 0.35 + 1, rows = villageRows[kind] || [];
      drawn = { mode, x0: x0 - mx, x1: x1 + mx, y0: y0 - my, y1: y1 + my };
      marks.innerHTML = markMarkup(rows, drawn, { squares: !near, rings: !far, plain: far });
      huts.innerHTML = near ? hutMarkup(rows, drawn, kind) : '';
    };
    const setVB = () => {
      const w = svg.clientWidth || 600, h = svg.clientHeight || 400;
      const sx = st.span, sy = st.span * h / w;
      svg.setAttribute('viewBox', `${st.cx - sx / 2} ${-st.cy - sy / 2} ${sx} ${sy}`);
      const far = st.span > 90, near = w / st.span >= NEAR_PX;
      svg.classList.toggle('far', far);
      svg.classList.toggle('near', near);
      drawVillages(w, h, near, far);
      if (rulers) {
        const tk = rulerTicks(st, w, h);
        rulers[0].innerHTML = tk.xs.map(r => `<span style="left:${r.at.toFixed(1)}px">${r.v}</span>`).join('');
        rulers[1].innerHTML = tk.ys.map(r => `<span style="top:${r.at.toFixed(1)}px">${r.v}</span>`).join('');
      }
      if (jump && !jump.contains(document.activeElement)) { jump.x.value = Math.round(st.cx); jump.y.value = Math.round(st.cy); }
      layoutLabels(st,w,h);
      if (kind === 'full') {
        clearTimeout(statsTimer);
        statsTimer = setTimeout(() => { const el = $('#mapstats'); if (el) el.innerHTML = statsHTML({ x0: st.cx - sx / 2, x1: st.cx + sx / 2, y0: st.cy - sy / 2, y1: st.cy + sy / 2 }); }, 150);
        const view = $('#map-nav-view');
        if (view) {
          view.setAttribute('x', st.cx - sx / 2);
          view.setAttribute('y', -st.cy - sy / 2);
          view.setAttribute('width', sx);
          view.setAttribute('height', sy);
        }
        const px = w / sx;
        const nice = [1, 2, 5, 10, 20, 25, 50, 100].find(n => n * px >= 52) || 100;
        if (scale) scale.textContent = nice === 1 ? t('map.scaleOne') : t('map.scale', { n: nice });
        if (bar) bar.style.width = Math.round(nice * px) + 'px';
      }
      if (info) {
        // De grote kaart toont het midden in de coördinatenbalk; hier alleen nog laden of lokaal.
        info.textContent = kind === 'full' ? (!S.world ? (S.worldError ? t('map.local') : t('common.loading')) : '')
          : `${!S.world ? (S.worldError ? t('map.localDot') : t('map.loadDot')) : ''}${t('map.center', { xy: xy(Math.round(st.cx), Math.round(st.cy)) })}`;
        info.hidden = !info.textContent;
      }
    };
    setVB();
    const ro = new ResizeObserver(setVB);
    ro.observe(svg);
    observers.push(ro);
    const toTile = e => {
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      return { x: Math.round(p.x), y: -Math.round(p.y) };
    };
    const pts = new Map();
    const tip = wrap.querySelector('.maptip'), hov = svg.querySelector('.hov');
    let tipFrame = 0, tipKey = '';
    const hideTip = () => { cancelAnimationFrame(tipFrame); tipKey = ''; if (tip) tip.hidden = true; hov?.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || pts.size || !tip) return hideTip();
      const cx = e.clientX, cy = e.clientY;
      cancelAnimationFrame(tipFrame);
      tipFrame = requestAnimationFrame(() => {
        const tile = toTile({ clientX: cx, clientY: cy });
        if (Math.abs(tile.x) > 200 || Math.abs(tile.y) > 200) return hideTip();
        const key = tile.x + '|' + tile.y;
        if (key !== tipKey) {
          tipKey = key;
          tip.innerHTML = tipHTML(tile);
          hov?.setAttribute('x', tile.x - 0.5); hov?.setAttribute('y', -tile.y - 0.5); hov?.setAttribute('visibility', 'visible');
        }
        tip.hidden = false;
        const r = wrap.getBoundingClientRect();
        const left = Math.min(cx - r.left + 16, r.width - tip.offsetWidth - 8), top = cy - r.top + 18 + tip.offsetHeight > r.height - 26 ? cy - r.top - tip.offsetHeight - 12 : cy - r.top + 18;
        tip.style.left = Math.max(kind === 'full' ? 40 : 6, left) + 'px'; tip.style.top = Math.max(6, top) + 'px';
      });
    });
    svg.addEventListener('pointerleave', hideTip);
    svg.addEventListener('pointerdown', hideTip);
    if (kind === 'mini') {
      svg.addEventListener('click', e => { const tile = toTile(e); S.map.sel = tile; pinReach(tile); S.map.cx = tile.x; S.map.cy = tile.y; location.hash = 'kaart'; });
      continue;
    }
    let start = null, moved = false, pinch = null;
    svg.addEventListener('pointerdown', e => {
      svg.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      start = { x: e.clientX, y: e.clientY, cx: st.cx, cy: st.cy };
      moved = false; S.dragging = true;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), span: st.span }; }
    });
    svg.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const k = st.span / (svg.clientWidth || 600);
      if (pts.size >= 2 && pinch) {
        const [a, b] = [...pts.values()];
        st.span = zoomSpan(pinch.span * pinch.d / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)));
        moved = true;
      } else if (start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
        if (moved) { st.cx = Math.max(-200, Math.min(200, start.cx - dx * k)); st.cy = Math.max(-200, Math.min(200, start.cy + dy * k)); svg.classList.add('drag'); }
      }
      setVB();
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size) return;
      svg.classList.remove('drag');
      S.dragging = false;
      if (!moved && e.type === 'pointerup' && kind === 'war') return WAR.pick(toTile(e));
      if (!moved && e.type === 'pointerup') { const tile = toTile(e); S.map.sel = tile; pinReach(tile); render(); return; }
      if (S.dirty) { S.dirty = false; render(); }
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', e => {
      // De oorlogskaart staat midden in een lange pagina: daar zoomt het wiel alleen met Ctrl of op het hele scherm.
      if (kind === 'war' && !S.focus && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const before = toTile(e);
      const f = e.deltaY > 0 ? 1.15 : 1 / 1.15;
      const ns = zoomSpan(st.span * f);
      st.cx = before.x + (st.cx - before.x) * ns / st.span;
      st.cy = before.y + (st.cy - before.y) * ns / st.span;
      st.span = ns;
      setVB();
    }, { passive: false });
    svg.addEventListener('keydown', e => {
      const step = st.span * 0.14;
      const pan = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      if (pan) {
        e.preventDefault();
        st.cx = Math.max(-200, Math.min(200, st.cx + pan[0]));
        st.cy = Math.max(-200, Math.min(200, st.cy + pan[1]));
        setVB();
        return;
      }
      if (e.key === 'Escape' && kind !== 'war') {
        e.preventDefault();
        S.map.sel = null;
        S.map.focus = null;
        render();
        return;
      }
      if ((e.key === 'c' || e.key === 'C') && kind !== 'war' && S.map.sel && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        copyText(xy(S.map.sel.x, S.map.sel.y));
        return;
      }
      if (e.key !== '+' && e.key !== '=' && e.key !== '-' && e.key !== '_') return;
      e.preventDefault();
      const f = e.key === '-' || e.key === '_' ? 1.15 : 1 / 1.15;
      st.span = zoomSpan(st.span * f);
      setVB();
    });
    if (nav) nav.addEventListener('click', e => {
      const pt = nav.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(nav.getScreenCTM().inverse());
      st.cx = Math.max(-200, Math.min(200, Math.round(p.x)));
      st.cy = Math.max(-200, Math.min(200, -Math.round(p.y)));
      setVB();
    });
  }
}

// ---------- leden ----------
V.eindspel = () => `<section class="band eg"><div class="wrap"><div class="head"><h1>${t('nav.endgame')}</h1><p>${t('eg.lead')}</p></div>
  ${tabNav('eindspel', t('nav.endgame'))}${EG.html(pageTab('eindspel'))}</div></section>`;
V.leden = () => {
  const tab = pageTab('leden');
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>${t('nav.members')}</h1>${tab === 'lijst' ? `<p>${t('mem.lead')}</p>` : ''}</div>
    ${tabNav('leden', t('nav.members'))}
    ${tab === 'sitters' ? SIT.html() : tab === 'nachtwacht' ? EG.night() : tab === 'deelname' ? PERF.membersPanel() : tab === 'werving' ? recruitHTML() : rosterHTML()}
  </div></section>`;
};
function rosterHTML() {
  const ms = members(), waiting = role() === 'leider' ? pending() : [];
  const s = settings();
  const inGame = s.aid && S.idx && S.idx.byAid.get(Number(s.aid));
  // Een aanvraag heeft alleen een naam. Bestaat daar al een beheerprofiel voor, dan krijgt deze speler dat profiel.
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const asks = m => {
    const own = ms.find(x => x.managed && same(x.name, m.name)), uid = own?.uid || m.uid;
    const p = S.idx && (uid ? S.idx.byUid.get(Number(uid)) : [...S.idx.byUid.values()].find(x => x.tid !== 5 && same(x.player, m.name)));
    return [own ? t('mem.takesOver', { role: roleLabel(own.role) }) : '', p ? t('mem.popLine', { tribe: tribeLabel(p.tid), pop: N(p.pop), n: p.villages.length, word: tn(p.villages.length, 'common.villageOne', 'common.villagesWord') }) + (p.tag ? t('mem.nowIn', { tag: esc(p.tag) }) : '') : own ? '' : t('mem.notOnMap')].filter(Boolean).join('<br>');
  };
  const missing = inGame ? [...inGame.players].filter(uid => !list('members').some(m => Number(m.uid) === uid)).map(uid => S.idx.byUid.get(uid)) : [];
  return `${LINK.card()}${START.team()}${T.memberTools()}
    ${waiting.length ? `<div class="panel" style="margin-bottom:18px"><h3>${t('mem.waitAdmit')}</h3>${waiting.map(m => `<div class="task"><span>${avatar(m.name)}</span><span><b>${esc(m.name)}</b><small>${asks(m)}</small></span><span class="row"><button class="btn primary small" type="button" data-act="approve" data-id="${m.id}">${t('action.admit')}</button><button class="btn small quiet" type="button" data-act="reject" data-id="${m.id}">${t('action.refuse')}</button></span></div>`).join('')}</div>` : ''}
    ${LEAVE.panel()}
    <div class="panel"><div class="tbl"><table class="stack"><thead><tr><th>${t('mem.csvPlayer')}</th><th>${t('form.role')}</th><th>${t('form.tribe')}</th><th class="r">${t('mem.csvVillages')}</th><th class="r">${t('form.pop')}</th><th>${t('mem.inGame')}</th><th>${t('form.inTool')}</th><th>${t('form.status')}</th></tr></thead>
    <tbody>${ms.map(m => `<tr class="click${m.id === S.me ? ' mine' : ''}" data-act="member" data-id="${m.id}" tabindex="0"><td><div class="who">${avatar(m.name)}<span>${esc(m.name)}${m.managed ? `<br><span class="tag dim">${t('common.managed')}</span>` : m.uid ? '' : `<br>${LINK.cell(m)}`}</span></div></td>
      <td><span class="tag ${m.role === 'leider' ? 'role-leider' : ''}">${esc(roleLabel(m.role) || t('roles.lid'))}</span></td><td>${tribeBadge(m.tribe)}</td>
      <td class="r num">${m.vills.length || '–'}</td><td class="r num">${m.pop ? N(m.pop) : '–'}</td><td>${m.uid ? activityTag(m.g) : '–'}</td><td>${esc(ago(m.lastSeen))}</td>
      <td>${esc(STATUS[m.status] || t('status.actief'))}${m.activeHours ? `<br><span class="muted small">${esc(m.activeHours)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div></div>
    ${missing.length ? `<div class="panel" style="margin-top:18px"><h3>${t('mem.inAllyNotTool')}</h3><p class="muted small">${t('mem.sendCode')}</p><p style="margin-top:8px">${missing.filter(Boolean).map(p => `<span class="tag" style="margin:3px">${esc(p.player)}</span>`).join('')}</p></div>` : ''}`;
}

function recruitHTML() {
  const c = center(), R = S.radius;
  const memberUids = new Set(list('members').map(m => Number(m.uid)).filter(Boolean));
  const listed = new Set(list('recruits').map(r => Number(r.uid)));
  let near = [];
  if (S.idx) {
    for (const p of S.idx.byUid.values()) {
      if (p.aid || p.tid === 5 || memberUids.has(p.uid)) continue;
      const v = p.cap || p.villages[0];
      const d = C.dist(v, c);
      if (d <= R) near.push({ p, d, g: S.world.growth && S.world.growth[p.uid] });
    }
    near.sort((a, b) => ((b.g && b.g.d1 > 0) ? 1 : 0) - ((a.g && a.g.d1 > 0) ? 1 : 0) || b.p.pop - a.p.pop);
    near = near.slice(0, 30);
  }
  const shown = firstRows(near, 'recruits', 30);
  const recs = list('recruits').sort((a, b) => b.at - a.at);
  const RS = { benaderen: t('rec.benaderen'), benaderd: t('rec.benaderd'), ja: t('rec.ja'), nee: t('rec.nee') };
  return `<div class="head"><h2>${t('mem.recruit')}</h2><button class="btn small" type="button" data-act="recruit-new">${t('mem.recruitNew')}</button>
    <label class="row" style="margin:0;font-weight:600">${t('mem.within')} <select data-chg="radius" style="width:auto">${[10, 15, 25, 40, 60].map(r => `<option${r === R ? ' selected' : ''}>${r}</option>`).join('')}</select> ${t('mem.fieldsOf', { xy: xy(c.x, c.y) })}</label>
    <p>${t('mem.recruitP')}</p></div>
  <div class="grid-wide">
    <div class="panel"><h3>${t('mem.candidates')}</h3>${near.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('common.player')}</th><th class="r">${t('form.pop')}</th><th class="r">${t('mem.distance')}</th><th>${t('map.activity')}</th><th></th></tr></thead><tbody>${shown.rows.map(n => `<tr><td><a href="#kaart" data-act="goto" data-x="${(n.p.cap || n.p.villages[0]).x}" data-y="${(n.p.cap || n.p.villages[0]).y}">${esc(n.p.player)}</a><br><span class="muted small">${esc(tribeLabel(n.p.tid))}</span></td><td class="r num">${N(n.p.pop)}</td><td class="r num">${C.fmtDec(n.d)}</td><td>${activityTag(n.g)}</td><td class="r">${listed.has(n.p.uid) ? `<span class="tag dim">${t('common.onList')}</span>` : `<button class="btn small" type="button" data-act="rec-add" data-uid="${n.p.uid}">${t('action.onList')}</button>`}</td></tr>`).join('')}</tbody></table></div>${shown.more}` : `<p class="muted">${S.idx ? t('mem.noNear') : S.worldError ? t('mem.addManual') : t('common.loading')}</p>`}</div>
    <div class="panel"><h3>${t('mem.recruitList')}</h3>${recs.length ? recs.map(r => `<div class="task"><span>${avatar(r.name)}</span><span><b>${esc(r.name)}</b><small>${r.x != null ? xy(r.x, r.y) + ' · ' : ''}${t('mem.by', { name: esc(mname(r.owner || r.by)) })}${r.followup ? t('mem.followOn', { date: esc(dateLabel(r.followup)) }) : ''}${r.note ? ' · ' + esc(r.note) : ''}</small></span>
      <span class="row">${canEdit('recruits', r) ? `<select data-chg="rec-status" data-id="${r.id}" aria-label="${t('mem.statusOf', { name: esc(r.name) })}" style="width:auto">${Object.entries(RS).map(([k, l]) => `<option value="${k}"${r.status === k ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="btn small quiet" type="button" data-act="recruit-edit" data-id="${r.id}">${t('action.follow')}</button><button class="btn small quiet" type="button" data-act="rec-del" data-id="${r.id}">${t('action.remove')}</button>` : `<span class="tag">${esc(RS[r.status] || '')}</span>`}</span></div>`).join('') : `<p class="muted">${t('mem.listEmpty')}</p>`}</div>
  </div>`;
}

// ---------- grondstoffen ----------
V.grondstoffen = () => {
  const open = openReqs(), done = list('resreq').filter(r => r.status === 'klaar').sort((a, b) => b.at - a.at).slice(0, 10);
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>${t('nav.resources')}</h1><button class="btn primary" type="button" data-act="req-new">${icon('plus')}${t('quick.req')}</button>
    ${COORD.exportsButton()}<p>${t('res.lead')}</p></div>
    <div class="grid2">${open.length ? open.map(reqHTML).join('') : `<div class="empty"><b>${t('res.emptyH')}</b>${t('res.emptyP')}</div>`}</div>
    ${done.length ? `<details style="margin-top:22px"><summary class="btn quiet">${t('res.done', { n: done.length })}</summary><div class="grid2" style="margin-top:12px">${done.map(reqHTML).join('')}</div></details>` : ''}
    ${suppliesHTML()}
  </div></section>`;
};

function shipmentStatus(r,p) {
  if (p.received) return `<span class="tag grow">${t('common.inside')}</span>`;
  const owner=doc('members',p.memberId || p.by);
  const trip=C.shipment(r,p,owner && minfo(owner).tribe,settings().worldSpeed);
  const badge=p.sent?`<span class="tag">${t('common.enroute')}</span>`:`<span class="tag dim">${t('common.pledged')}</span>`;
  const eta=trip?.eta,latest=trip?.latest;
  const from=p.fx!=null?`<br><small class="muted">${t('res.fromXY', { xy: xy(p.fx,p.fy) })}</small>`:'';
  const timing=eta?`<br><small>${t('res.expect', { when: esc(when(eta)), cd: cd(eta, t('common.checkReceipt')) })}</small>`:
    latest && !p.sent?`<br><small>${t('res.leaveBy', { when: esc(when(latest)), cd: cd(latest, t('common.late')) })}</small>`:'';
  return badge+from+timing;
}

function reqHTML(r) {
  const pl = list('respledge').filter(p => p.reqId === r.id).sort((a, b) => a.at - b.at);
  const mineReq = (r.memberId || r.by) === S.me;
  const bars = RES().filter(([k]) => Number(r[k]) > 0).map(([k, l]) => {
    const need = Number(r[k]) || 0;
    const pledged = pl.reduce((s, p) => s + (Number(p[k]) || 0), 0);
    const sent = pl.filter(p => p.sent || p.received).reduce((s, p) => s + (Number(p[k]) || 0), 0);
    const pc = v => Math.min(100, need ? v / need * 100 : 0);
    return `<div class="bar"><span>${l}</span><span class="tr"><i class="p" style="width:${pc(pledged)}%"></i><i class="s" style="width:${pc(sent)}%"></i></span><span class="num">${N(pledged)} / ${N(need)}</span></div>`;
  }).join('');
  return `<article class="call"><div class="call-head ${r.status === 'klaar' ? 'calm' : 'op'}"><div><h3>${esc(mname(r.memberId || r.by))}</h3><p>${esc(r.vName || '')} ${r.x != null ? mapGo(r.x, r.y) : ''}${r.reason ? ' · ' + esc(r.reason) : ''}</p></div>
    <div class="big">${r.deadline && r.status !== 'klaar' ? cd(r.deadline, t('common.expired')) : ''}<small>${r.deadline ? t('common.until') + esc(when(r.deadline)) : t('common.noDeadline')}</small></div></div>
    <div class="call-body"><div class="bars">${bars}</div><p class="muted small" style="margin:8px 0 12px">${t('res.legend')}</p>
    ${PROVISION.request(r)}
    ${pl.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('form.from')}</th><th>${t('form.sends')}</th><th>${t('form.stand')}</th><th></th></tr></thead><tbody>${pl.map(p => `<tr class="${p.by === S.me ? 'mine' : ''}"><td><div class="who">${avatar(mname(p.memberId || p.by))}${esc(mname(p.memberId || p.by))}</div></td><td class="small">${RES().filter(([k]) => Number(p[k]) > 0).map(([k, l]) => `${l} ${N(p[k])}`).join(' · ')}</td>
      <td>${shipmentStatus(r,p)}</td>
      <td class="r">${(p.memberId || p.by) === S.me && !p.sent && !p.received && r.x != null && r.status !== 'klaar' ? marketBtn(p, r.x, r.y) : ''}${canEdit('respledge',p) && !p.sent && !p.received ? `<button class="btn small" type="button" data-act="pl-sent" data-id="${p.id}">${t('action.sent')}</button>` : ''}${(mineReq || role()==='leider') && !p.received ? ` <button class="btn small" type="button" data-act="pl-recv" data-id="${p.id}">${t('common.inside')}</button>` : ''}${canEdit('respledge', p) && (!p.received || role()==='leider') ? ` <button class="btn small quiet" type="button" data-act="pl-del" data-id="${p.id}">${t('action.remove')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="row" style="margin-top:12px">${r.status !== 'klaar' && !mineReq ? `<button class="btn primary" type="button" data-act="req-give" data-id="${r.id}">${t('action.iSend')}</button>` : ''}
    ${canEdit('resreq',r) && r.status !== 'klaar' ? `<button class="btn" type="button" data-act="req-edit" data-id="${r.id}">${t('action.edit')}</button>` : ''}
    ${r.status==='klaar' ? '' : game('market',r.x,r.y)}
    ${r.status!=='klaar' && role()==='leider' ? delegateButton('resreq',r.id,t('action.notePledge')) : ''}
    ${canEdit('resreq', r) ? `${r.status !== 'klaar' ? `<button class="btn" type="button" data-act="req-done" data-id="${r.id}">${t('action.finish')}</button>` : ''}<button class="btn quiet" type="button" data-act="req-del" data-id="${r.id}">${t('action.delete')}</button>` : ''}</div></div></article>`;
}

// ---------- vaste bevoorrading ----------
// Handelsroutes (Gold Club) naar een wereldwonder- of artefactdorp. De tool plant en telt;
// de route maakt de speler zelf aan in de marktplaats, via de officiële link.
const pad2 = n => String(n).padStart(2, '0');
const routeWhen = r => t('sup.schedule', { times: r.times, every: r.every, mode: t('sup.mode.' + r.mode), time: pad2(r.hour) + ':' + pad2(r.minute) });
function suppliesHTML() {
  const rows = list('supply').sort((a, b) => (a.status === 'gestopt') - (b.status === 'gestopt') || a.at - b.at);
  if (!rows.length && !canCreate('supply')) return '';
  return `<div class="section-title" style="margin-top:34px"><h2>${t('sup.title')}</h2>${canCreate('supply') ? `<button class="btn" type="button" data-act="sup-new">${icon('plus')}${t('sup.new')}</button>` : ''}</div>
    <p class="muted">${t('sup.lead')}</p>
    ${rows.length ? `<div class="grid2" style="margin-top:12px">${rows.map(supplyHTML).join('')}</div>` : `<div class="empty" style="margin-top:12px"><b>${t('sup.emptyH')}</b>${t('sup.empty')}</div>`}`;
}
function routeBtn(s, r) {
  const target = S.idx?.byXY.get(s.x + '|' + s.y);
  if (!S.gameHost) return '';
  if (!target) return `<span class="muted small">${t('sup.noMap')}</span> `;
  const url = C.tradeRouteLink(S.gameHost, { dest: Number(target.vid), res: RES_KEYS.map(k => r[k]), hour: r.hour, minute: r.minute, times: r.times, every: r.every, mode: r.mode, did: ownDid(r.memberId, r.fx, r.fy) });
  return url ? `<a class="btn small primary game-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(t('sup.createHint'))}">${t('sup.create')} ↗</a> ` : '';
}
function supplyHTML(s) {
  const v = S.idx?.byXY.get(s.x + '|' + s.y), stopped = s.status === 'gestopt';
  const routes = list('supply_route').filter(r => r.supplyId === s.id).sort((a, b) => a.at - b.at);
  const day = (k, only) => routes.filter(r => !only || r.active).reduce((n, r) => n + C.routePerDay(r)[k], 0);
  const bars = RES().filter(([k]) => Number(s[k]) > 0 || day(k) > 0).map(([k, l]) => {
    const goal = Number(s[k]) || 0, plan = day(k), set = day(k, true);
    const pc = n => goal ? Math.min(100, n / goal * 100) : plan ? n / plan * 100 : 0;
    return `<div class="bar"><span>${l}</span><span class="tr"><i class="p" style="width:${pc(plan)}%"></i><i class="s" style="width:${pc(set)}%"></i></span><span class="num">${N(plan)}${goal ? ' / ' + N(goal) : ''}</span></div>`;
  }).join('');
  const body = routes.map(r => `<tr class="${r.memberId === S.me ? 'mine' : ''}"><td><div class="who">${avatar(mname(r.memberId))}${esc(mname(r.memberId))}</div><span class="muted small">${esc(r.fromName || '')} ${mapGo(r.fx, r.fy)}</span></td>
    <td class="small">${RES().filter(([k]) => Number(r[k]) > 0).map(([k, l]) => l + ' ' + N(r[k])).join(' · ')}<br><span class="muted">${esc(routeWhen(r))}</span></td>
    <td>${r.active ? `<span class="tag grow">${t('sup.active')}</span>` : `<span class="tag dim">${t('sup.todo')}</span>`}</td>
    <td class="r">${r.memberId === S.me && !stopped ? routeBtn(s, r) : ''}${canEdit('supply_route', r) && !stopped ? `<button class="btn small" type="button" data-act="route-active" data-id="${r.id}">${r.active ? t('sup.markOff') : t('sup.markActive')}</button> <button class="btn small quiet" type="button" data-act="route-edit" data-id="${r.id}">${t('action.edit')}</button> ` : ''}${canEdit('supply_route', r) ? `<button class="btn small quiet" type="button" data-act="route-del" data-id="${r.id}">${t('action.remove')}</button>` : ''}</td></tr>`).join('');
  return `<article class="call"><div class="call-head ${stopped ? 'calm' : 'op'}"><div><h3>${esc(s.name)}</h3><p>${t('sup.kind.' + s.kind)} · ${esc(v?.name || s.vName || '')} ${mapGo(s.x, s.y)}${v?.player ? ' · ' + esc(v.player) : ''}</p></div>
    <div class="big">${stopped ? t('sup.stopped') : N(RES_KEYS.reduce((n, k) => n + day(k), 0))}<small>${stopped ? '' : t('sup.perDay')}</small></div></div>
    <div class="call-body">${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}
    ${PROVISION.supply(s)}
    ${bars ? `<div class="bars">${bars}</div><p class="muted small" style="margin:8px 0 12px">${t('sup.legend')}</p>` : ''}
    ${routes.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('common.player')}</th><th>${t('sup.perTrip')}</th><th>${t('form.stand')}</th><th></th></tr></thead><tbody>${body}</tbody></table></div>` : `<p class="muted">${t('sup.noRoutes')}</p>`}
    <div class="row" style="margin-top:12px">${stopped ? '' : `<button class="btn primary" type="button" data-act="route-new" data-id="${s.id}">${t('sup.join')}</button><a class="btn" href="#eindspel/wonder/${esc(s.id)}">${t('eg.open')}</a>`}${game('tile', s.x, s.y)}
    ${canEdit('supply', s) ? `<button class="btn" type="button" data-act="sup-edit" data-id="${s.id}">${t('action.edit')}</button><button class="btn quiet" type="button" data-act="sup-stop" data-id="${s.id}">${stopped ? t('sup.resume') : t('sup.stop')}</button><button class="btn quiet" type="button" data-act="sup-del" data-id="${s.id}">${t('action.delete')}</button>` : ''}</div></div></article>`;
}
function supplyForm(s) {
  openForm({
    title: s ? t('sup.editTitle') : t('sup.new'),
    body: `<p class="note small">${t('sup.rule')}</p>
      ${fld('f-name', t('sup.name'), `<input id="f-name" name="name" maxlength="60" required value="${esc(s?.name || '')}">`)}
      <div class="fgrid">${fld('f-txy', t('intel.village'), `<input id="f-txy" name="txy" required placeholder="x|y" value="${s ? s.x + '|' + s.y : ''}">`, '<span id="f-tname"></span>')}
      ${fld('f-kind', t('sup.kind'), `<select id="f-kind" name="kind">${['ww', 'artifact'].map(k => opt(k, t('sup.kind.' + k), s?.kind || 'ww')).join('')}</select>`)}</div>
      <p class="small"><b>${t('sup.goal')}</b></p>
      <div class="fgrid">${RES().map(([k, l]) => fld('f-' + k, l, `<input id="f-${k}" name="${k}" type="number" min="0" step="1" inputmode="numeric" value="${Number(s?.[k]) || ''}">`)).join('')}</div>
      ${fld('f-note', t('form.note'), `<textarea id="f-note" name="note" rows="2" maxlength="300">${esc(s?.note || '')}</textarea>`)}`,
    onInput(fd, f) {
      const p = C.parseXY(fd.txy), v = p && S.idx?.byXY.get(p.x + '|' + p.y);
      $('#f-tname', f).textContent = v ? v.name + ' · ' + v.player + (v.tag ? ' · ' + v.tag : '') : '';
    },
    async onSubmit(fd) {
      const p = C.parseXY(fd.txy);
      if (!p) throw new Error(t('intel.needXY'));
      const v = S.idx?.byXY.get(p.x + '|' + p.y);
      const data = { name: fd.name.trim(), x: p.x, y: p.y, vName: v?.name || '', kind: fd.kind, note: fd.note?.trim() || '' };
      for (const k of RES_KEYS) data[k] = Math.max(0, Math.round(Number(fd[k]) || 0));
      if (s) await patch('supply', s, data, true); else await add('supply', { ...data, status: 'actief' }, null, true);
      toast(t('sup.savedTarget'));
    }
  });
}
function routeForm(s, r) {
  if (!s) return;
  const memberId = r?.memberId || S.me, mi = minfo(doc('members', memberId));
  const vills = [...mi.vills].sort((a, b) => C.dist(a, s) - C.dist(b, s));
  const sel = r ? r.fx + '|' + r.fy + '|' + (r.fromName || '') : vills[0] ? vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || '') : '';
  const at = r ? pad2(r.hour) + ':' + pad2(r.minute) : C.toLocalInput(serverNow() + 3600000, tz()).slice(11, 13) + ':00';
  openForm({
    title: t('sup.routeTitle', { name: s.name }),
    body: `<p class="note small">${t('sup.formHint')}</p>
      ${vills.length ? fld('f-from', t('op.from'), villageSelect('from', vills, sel)) : ''}
      ${fld('f-fromXY', t('res.otherFrom'), '<input id="f-fromXY" name="fromXY" placeholder="x|y">')}
      <p class="small"><b>${t('sup.perTrip')}</b></p>
      <div class="fgrid">${RES().map(([k, l]) => fld('f-' + k, l, `<input id="f-${k}" name="${k}" type="number" min="0" max="10000000" step="1" inputmode="numeric" value="${Number(r?.[k]) || ''}">`)).join('')}</div>
      <div class="fgrid">${fld('f-times', t('sup.times'), `<select id="f-times" name="times">${[1, 2, 3].map(n => opt(n, n + '×', r?.times || 1)).join('')}</select>`)}
      ${fld('f-every', t('sup.every'), `<select id="f-every" name="every">${ROUTE_EVERY.map(n => opt(n, t('sup.everyN', { n }), r?.every || 24)).join('')}</select>`)}
      ${fld('f-at', t('sup.at'), `<input id="f-at" name="at" type="time" required value="${at}">`)}
      ${fld('f-mode', t('sup.mode'), `<select id="f-mode" name="mode">${['deliver', 'send'].map(k => opt(k, t('sup.mode.' + k), r?.mode || 'deliver')).join('')}</select>`)}</div>
      <div class="calc" id="f-calc"></div>`,
    onInput(fd, f) {
      const day = C.routePerDay(fd), trips = Number(fd.times) * 24 / Number(fd.every);
      const total = RES_KEYS.reduce((n, k) => n + (Math.max(0, Number(fd[k]) || 0)), 0), merch = C.merchants(mi.tribe, total);
      const listText = RES().filter(([k]) => day[k] > 0).map(([k, l]) => l + ' ' + N(day[k])).join(' · ');
      $('#f-calc', f).innerHTML = listText ? t('sup.calc', { list: esc(listText), n: N(trips) }) + (merch ? t('sup.merchants', { n: `<b>${N(merch.count)}</b>` }) : '') : '';
    },
    async onSubmit(fd) {
      const from = pickVillage(fd, 'from');
      if (!from) throw new Error(t('sup.errFrom'));
      const m = /^(\d{1,2}):(\d{2})/.exec(fd.at || '');
      if (!m) throw new Error(t('sup.errTime'));
      const data = { supplyId: s.id, memberId, fromName: from.name || '', fx: from.x, fy: from.y, hour: Number(m[1]), minute: Number(m[2]), times: Number(fd.times), every: Number(fd.every), mode: fd.mode };
      for (const k of RES_KEYS) data[k] = Math.max(0, Math.round(Number(fd[k]) || 0));
      if (!RES_KEYS.some(k => data[k] > 0)) throw new Error(t('err.sendRes'));
      if (r) await patch('supply_route', r, data, true); else await add('supply_route', { ...data, active: false }, null, true);
      toast(t('sup.saved'));
    }
  });
}

// ---------- diplomatie ----------
V.diplomatie = () => {
  const ds = list('diplo');
  const c = center();
  let near = [];
  if (S.idx) {
    for (const al of S.idx.byAid.values()) {
      if (Number(settings().aid) === al.aid) continue;
      const d = Math.min(...al.villages.map(v => C.dist(v, c)));
      if (d <= 60) near.push({ al, d });
    }
    near.sort((a, b) => b.al.pop - a.al.pop);
    near = near.slice(0, 12);
  }
  const known = new Set(ds.map(d => Number(d.aid)).filter(Boolean));
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>${t('nav.diplo')}</h1>${canCreate('diplo') ? `<button class="btn primary" type="button" data-act="dip-new">${icon('plus')}${t('dip.addAlly')}</button>` : ''}
    <p>${t('dip.lead')}</p></div>
    <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))">${Object.entries(DIPLO).map(([k, [label, color]]) => {
      const items = ds.filter(d => d.status === k);
      return `<div class="dcol"><h3><i style="background:${color}"></i>${label} <span class="muted">${items.length}</span></h3>${items.length ? items.map(d => dipHTML(d, color)).join('') : `<p class="muted small">${t('dip.noneYet')}</p>`}</div>`;
    }).join('')}</div>
  </div></section>
  <section class="band alt"><div class="wrap"><div class="head"><h2>${t('dip.nearH')}</h2><p>${t('dip.nearP', { xy: xy(c.x, c.y) })}</p></div>
    ${near.length ? `<div class="panel tbl"><table class="stack"><thead><tr><th>${t('dip.tag')}</th><th class="r">${t('common.player')}</th><th class="r">${t('form.pop')}</th><th class="r">${t('dip.closest')}</th><th></th></tr></thead><tbody>${near.map(n => `<tr><td><b>${esc(n.al.tag)}</b></td><td class="r num">${n.al.players.size}</td><td class="r num">${N(n.al.pop)}</td><td class="r num">${C.fmtDec(n.d)}</td><td class="r">${known.has(n.al.aid) ? `<span class="tag dim">${t('common.inList')}</span>` : canCreate('diplo') ? `<button class="btn small" type="button" data-act="dip-new" data-aid="${n.al.aid}">${t('action.add')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><b>${t('dip.noneNearH')}</b>${t('dip.noneNearP')}</div>`}
  </div></section>`;
};

function dipHTML(d, color) {
  const al = S.idx && d.aid ? S.idx.byAid.get(Number(d.aid)) : null;
  return `<div class="dcard" style="--c:${color}"><div class="t">${esc(d.tag || '?')}</div>${d.name ? `<b>${esc(d.name)}</b>` : ''}
    <p>${al ? t('dip.popLine', { n: al.players.size, pop: N(al.pop) }) : t('mem.notOnMap')}${d.since ? t('dip.since', { date: esc(dateLabel(d.since)) }) : ''}${d.contact ? t('dip.contact', { name: esc(d.contact) }) : ''}</p>
    ${d.review ? `<span class="tag ${d.review <= todayStr() ? 'alarm' : 'dim'}">${t('dip.review', { date: esc(dateLabel(d.review)) })}</span>` : ''}
    ${d.note ? `<div class="note" style="margin:8px 0 0">${esc(d.note)}</div>` : ''}
    ${canEdit('diplo', d) ? `<div class="row" style="margin-top:8px"><button class="btn small" type="button" data-act="dip-edit" data-id="${d.id}">${t('action.edit')}</button><button class="btn small quiet" type="button" data-act="dip-del" data-id="${d.id}">${t('action.remove')}</button></div>` : ''}</div>`;
}

// ---------- doelen ----------
function metricValue(g) {
  const ms = members();
  if (g.metric === 'pop') return ms.reduce((a, m) => a + m.pop, 0);
  if (g.metric === 'members') return ms.length;
  if (g.metric === 'villages') return ms.reduce((a, m) => a + m.vills.length, 0);
  if (g.metric==='donation') return T.bonusTotal(g);
  return Number(g.current) || 0;
}

function goalsHTML(short) {
  const gs = list('goals').sort((a, b) => String(a.deadline || '9').localeCompare(String(b.deadline || '9')));
  const s = settings(), ms = members();
  const cap = C.embassyCapacity(s.embassy);
  const capHTML = `<div class="goal"><div class="gt"><b>${t('goal.room')}</b><span class="big num">${ms.length} / ${cap || '?'}</span></div><div class="meter"><i style="width:${cap ? Math.min(100, ms.length / cap * 100) : 0}%"></i></div><span class="muted small">${cap ? t('goal.embassyN', { n: Number(s.embassy), cap }) : t('goal.setEmbassy')}</span></div>`;
  if (!gs.length) return capHTML + (short ? `<p class="muted" style="margin-top:8px">${t('goal.noneYet')}</p>` : '');
  return capHTML + gs.slice(0, short ? 3 : 99).map(g => {
    const v = metricValue(g), target = Number(g.target) || 0, pc = target ? Math.min(100, v / target * 100) : 0;
    return `<div class="goal"><div class="gt"><b>${esc(g.title)}</b><span class="big num">${N(v)} / ${N(target)}</span></div><div class="meter"><i style="width:${pc}%"></i></div>
      <span class="muted small">${esc(METRICS[g.metric] || '')}${g.deadline ? ' · ' + t('form.before') + esc(dateLabel(g.deadline)) : ''}${pc >= 100 ? t('form.hit') : ''}</span>
      ${!short && g.metric==='donation' ? T.bonusDetail(g) : ''}
      ${!short && canEdit('goals', g) ? `<div class="row"><button class="btn small" type="button" data-act="goal-edit" data-id="${g.id}">${t('action.edit')}</button><button class="btn small quiet" type="button" data-act="goal-del" data-id="${g.id}">${t('action.remove')}</button></div>` : ''}</div>`;
  }).join('');
}

function stepsHTML(short) {
  const ck = settings().checklist || {}, lead = role() === 'leider';
  const all = STEPS();
  const done = all.filter(([k]) => ck[k]).length;
  const items = short ? all.filter(([k]) => !ck[k]).slice(0, 4) : all;
  return `<p class="muted small" style="margin-bottom:4px">${t('count.stepsDone', { n: done, total: all.length })}</p><div class="meter" style="margin-bottom:6px"><i style="width:${done / all.length * 100}%"></i></div>
    <ul class="steps">${items.map(([k, title, sub]) => `<li class="${ck[k] ? 'done' : ''}"><input type="checkbox" id="st-${k}" data-chg="step" data-k="${k}"${ck[k] ? ' checked' : ''}${lead ? '' : ' disabled'}><span><label for="st-${k}" style="font-weight:600;font-size:15px;margin:0">${esc(title)}</label></span><small>${esc(sub)}</small></li>`).join('')}</ul>
    ${short ? `<p><a href="#doelen">${t('dash.allSteps')}</a></p>` : ''}`;
}

V.doelen = () => `<section class="band"><div class="wrap">
  <div class="head"><h1>${t('nav.goals')}</h1>${canCreate('goals') ? `<button class="btn" type="button" data-act="bonus-new">${t('dc.topic.goals')}</button><button class="btn primary" type="button" data-act="goal-new">${icon('plus')}${t('action.add')}</button>` : ''}
  <p>${t('goal.lead')}</p></div>
  <div class="grid2"><div class="panel"><h3>${t('dash.goals')}</h3>${goalsHTML(false)}</div><div class="panel"><h3>${t('form.foundToFull')}</h3>${stepsHTML(false)}</div></div>
</div></section>`;

// ---------- toegang ----------
function olderServer() {
  return `<p class="note">${t('gate.oldServer', { link: `<a href="http://127.0.0.1:38951/" rel="noreferrer">${t('gate.oldServerLink')}</a>` })}</p>`;
}
async function renderGate() {
  if (DEMO) { $('#main').innerHTML = `<div class="band">${t('common.demoLoad')}</div>`; return; }
  let st;
  try { st = await api('/api/state'); } catch {
    $('#main').innerHTML = `<div class="band"><div class="empty"><b>${t('err.offline')}</b>${t('err.offlineP')}</div></div>`; return;
  }
  if (S.token) return;
  const setup = !st.setup;
  const label = setup ? t('gate.startBtn') : t('gate.joinBtn');
  $('#main').innerHTML = `<section class="welcome">
    <div class="entry">
      <div class="landscape">
        <div class="wordmark"><img width="42" src="vaandel.svg" alt="">Allytact <span>/</span> HQ</div>
        <div><h1>${setup ? t('gate.startHq') : esc(st.name)}</h1>
          <p>${setup ? t('gate.startLead') : t('gate.joinLead')}</p>
          <a href="${st.tool?'/demo/':'http://127.0.0.1:38951/'}" class="demo-link">${st.tool?t('gate.demo'):t('gate.newDiscord')} ${icon('pijl')}</a>
        </div>
      </div>
      <div class="gate-form">
        ${st.tool?'':olderServer()}<div class="eyebrow"><i></i> ${t('server.local')}</div>
        <h2>${setup ? t('gate.createAlly') : t('gate.welcome', { name: esc(st.tag || st.name) })}</h2>
        <p class="muted">${setup ? t('gate.firstLead') : t('gate.leaderApproves')}</p>
        <form data-form="${setup ? 'setup' : 'join'}">
          ${setup ? `<div class="entry-name">${fld('g-name',t('gate.allyName'),`<input id="g-name" name="name" required maxlength="40" placeholder="${t('gate.allyPh')}" autocomplete="off">`)}${fld('g-tag',t('account.tagField'),'<input id="g-tag" name="tag" maxlength="8" placeholder="ABC" autocomplete="off">')}</div>` : ''}
          ${fld('g-player',t('gate.player'),`<input id="g-player" name="playerName" required minlength="2" maxlength="40" list="dl-players" autocomplete="off" placeholder="${t('gate.playerPh')}">`,
            st.offline ? t('gate.profileLater') : `<span id="world-host">${esc(st.world)}</span>${st.canChoose?` · <button class="link-button" type="button" data-act="world-choice">${t('gate.changeWorld')}</button>`:' · '+t('gate.manualOk')}`)}
          ${setup && st.canChoose?`<input type="hidden" name="worldHost" id="g-world" value="${esc(st.world)}">`:''}
          ${fld('g-code',t('gate.code'),`<input id="g-code" name="joinCode" type="password" required minlength="6" maxlength="128" autocomplete="off" placeholder="${t('gate.codePh')}">`,setup ? t('gate.codeHint') : '')}
          <p class="err" role="alert" hidden></p>
          <button class="btn primary" type="submit">${label} ${icon('pijl')}</button>
        </form>
        ${setup ? '' : `<details class="login-link"><summary>${t('gate.alreadyMember')}</summary>
          <form data-form="link"><div class="field"><label for="g-link">${t('gate.linkLabel')}</label><input id="g-link" name="code" type="password" required autocomplete="off"><small>${t('gate.linkHint')}</small></div><p class="err" role="alert" hidden></p><button class="btn" type="submit">${t('gate.linkBtn')}</button></form></details>`}
      </div>
    </div>
  </section>`;
}

function renderWaiting() {
  const m = me(), [head, text, tip] = m.left ? ['left.youH', 'left.youP', 'left.youTip'] : ['gate.waitingH', 'gate.waitingP', 'gate.waitingTip'];
  $('#main').innerHTML = `<section class="band gate"><div class="gate-in"><h1>${t(head)}</h1>
    <p class="lead">${t(text, { name: esc(m.name) })}</p>
    <div class="panel"><p>${t(tip)}</p><div class="row" style="margin-top:12px"><button class="btn" type="button" data-act="logout">${t('dash.logout')}</button></div></div></div></section>`;
}

function playerByName(n) { return S.idx ? S.idx.byName.get(String(n || '').trim().toLowerCase()) : null; }

async function gateSubmit(kind, f) {
  const fd = Object.fromEntries(new FormData(f));
  const err = $('.err', f);
  try {
    let r;
    if (kind === 'link') r = await api('/api/link', { code: fd.code });
    else {
      const p = playerByName(fd.playerName);
      const body = { ...fd, uid: p ? p.uid : null, tribe: p ? p.tid : null };
      r = await api(kind === 'setup' ? '/api/setup' : '/api/join', body);
    }
    S.token = r.token; store.set('token', r.token);
    S.rev = 0; S.docs = {}; S.booted = false;
    await sync();
  } catch (e) {
    if (err) { err.textContent = e.message; err.hidden = false; } else toast(e.message, 'err');
  }
}

async function logout(silent) {
  if (DEMO) { location.href = '/'; return; }
  if (CLOUD) return CLOUD.logout();
  if (!silent && me().approved && !await confirmBox(t('dash.logoutQ'), t('dash.logoutP'), t('dash.logoutOk'))) return;
  if (dlg.open) dlg.close();
  $('#menu').hidden = true; S.drafts = {}; S.channel = 'alliantie'; S.activity = [];
  if (!silent && S.token) api('/api/logout', {}).catch(() => { });
  S.token = null; store.set('token', null);
  rosterCache=null; S.replyIndex=null; S.discordPending=0; S.discordChat=false;
  S.me = null; S.scope = ''; S.docs = {}; S.rev = 0; S.booted = false;
  render();
}

// ---------- dialogen ----------
const dlg = $('#dlg'), dform = $('#dlg-form');
let formCtx = null;

function openForm({ title, body, submit, danger = false, onSubmit, onInput }) {
  if (submit === undefined) submit = t('action.save');
  dform.innerHTML = `<div class="dh"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="btn quiet" data-close aria-label="${t('action.close')}">${icon('dicht')}</button></div>
    <div class="db">${body}<p class="err" id="f-err" hidden></p></div>
    <div class="df"><button type="button" class="btn" data-close>${t('action.cancel')}</button>${submit ? `<button type="submit" class="btn ${danger ? 'alarm' : 'primary'}">${esc(submit)}</button>` : ''}</div>`;
  formCtx = { onSubmit, onInput };
  if (!dlg.open) dlg.showModal();
  if (onInput) onInput(Object.fromEntries(new FormData(dform)), dform);
  const first = $('input:not([type=hidden]):not([type=radio]),select,textarea', dform);
  if (first) first.focus();
  tick();
}

dform.addEventListener('submit', async e => {
  e.preventDefault();
  if (!formCtx || !formCtx.onSubmit) { dlg.close(); return; }
  const btn = $('button[type=submit]', dform), err = $('#f-err', dform);
  err.hidden = true;
  if (btn) btn.disabled = true;
  try {
    const r = await formCtx.onSubmit(Object.fromEntries(new FormData(dform)), dform);
    if (r !== false) dlg.close();
  } catch (x) {
    err.textContent = x.message; err.hidden = false; err.scrollIntoView({block:'nearest'});
  } finally { if (btn) btn.disabled = false; }
});
dform.addEventListener('input', () => { if (formCtx && formCtx.onInput) formCtx.onInput(Object.fromEntries(new FormData(dform)), dform); });
// Een tekstveld meldde elke toets al. Nog eens bij het verlaten zou net aangeklikte zoekresultaten vervangen, en dan gaat de klik verloren.
dform.addEventListener('change', e => { if (e.target.matches('textarea,input:not([type=checkbox],[type=radio],[type=file])')) return; if (formCtx && formCtx.onInput) formCtx.onInput(Object.fromEntries(new FormData(dform)), dform); });
dform.addEventListener('click', e => { if (e.target.closest('[data-close]')) dlg.close(); });
dlg.addEventListener('close', () => { if ($('#dc-token') || $('#dc-code') || $('#dual-code')) dform.replaceChildren(); formCtx = null; if (S.dirty) { S.dirty = false; render(); } });

function confirmBox(title, text, ok) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><div class="dh"><h2>${esc(title)}</h2></div><div class="db"><p>${esc(text)}</p></div><div class="df"><button class="btn" value="no">${t('action.cancel')}</button><button class="btn alarm" value="yes">${esc(ok)}</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { res(d.returnValue === 'yes'); d.remove(); });
    d.showModal();
  });
}

function toast(text, kind = '', action) {
  const node = document.createElement('div');
  node.className = 'toast ' + kind;
  node.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) $('button', node).addEventListener('click', () => { action.run(); node.remove(); });
  $('#toasts').append(node);
  setTimeout(() => node.remove(), action ? 8000 : 4500);
}

// formulieronderdelen
const fld = (id, label, input, hint) => `<div class="field"><label for="${id}">${label}</label>${input}${hint ? `<small>${hint}</small>` : ''}</div>`;
const opt = (v, l, sel) => `<option value="${esc(v)}"${String(sel) === String(v) ? ' selected' : ''}>${esc(l)}</option>`;

function villageSelect(name, vills, sel) {
  return `<select id="f-${name}" name="${name}">${vills.map(v => opt(v.x + '|' + v.y + '|' + (v.name || ''), `${v.name || t('common.village')} ${xy(v.x, v.y)}${v.owner ? ' · ' + v.owner : ''}`, sel)).join('')}${opt('', t('common.otherVillage'), sel)}</select>`;
}
function pickVillage(fd, name) {
  const manual = C.parseXY(fd[name + 'XY']);
  if (fd[name + 'XY']?.trim() && !manual) return null;
  if (manual) { const w = S.idx && S.idx.byXY.get(manual.x + '|' + manual.y); return { ...manual, name: w ? w.name : '' }; }
  const m = /^(-?\d+)\|(-?\d+)\|(.*)$/.exec(fd[name] || '');
  return m ? { x: +m[1], y: +m[2], name: m[3] } : null;
}
function unitSelect(sel, player=meInfo()) {
  const tribe = Number(player.tribe) || 0;
  const tribes = tribe && C.TRIBES[tribe] && C.TRIBES[tribe].units ? [tribe] : C.PLAYABLE;
  return `<select id="f-unit" name="unit">${tribes.map(tr => `<optgroup label="${esc(tribeLabel(tr))}">${C.units(tr).map(([n, sp], i) => opt(n + '|' + sp, `${C.unitSpec(tr, i).name} · ${sp} ${t('common.fieldsHourShort')}`, sel)).join('')}</optgroup>`).join('')}</select>`;
}
function timingFields(seconds = 0) {
  const select = (name,label,values,unit) => fld('f-'+name,label,`<select id="f-${name}" name="${name}">${values.map(v=>opt(v,v+unit)).join('')}</select>`);
  const exact = seconds ? `${Math.floor(seconds/3600)}:${pad2(Math.floor(seconds/60)%60)}:${pad2(seconds%60)}` : '';
  return `<details class="rules"${exact ? ' open' : ''}><summary>${t('form.heroBonus')}</summary>
    <div class="fgrid">${select('boots',t('form.boots'),[0,25,50,75],'%')}${select('standard',t('form.standard'),[0,15,20,25,30,40,50],'%')}${select('artefact',t('form.artefact'),[1,1.5,2],'×')}</div>
    ${fld('f-exact',t('form.exact'),`<input id="f-exact" name="exact" value="${esc(exact)}" placeholder="${t('form.exactPh')}">`,t('form.exactHint'))}</details>`;
}
function unitOf(fd) {
  const [n, sp] = String(fd.unit || '').split('|');
  const own = Number(String(fd.speed || '').replace(',', '.'));
  const exact = fd.exact?.trim() ? C.parseDuration(fd.exact) : 0;
  const valid = (!fd.exact?.trim() || exact>0) && (!fd.speed?.trim() || own>0);
  return {unit:own>0||!n?'Eigen snelheid':n,speed:valid ? (own>0 ? own : Number(sp)) : NaN,
    exact,boots:Number(fd.boots)||0,standard:Number(fd.standard)||0,artefact:Number(fd.artefact)||1};
}
const tsInput = v => `<input id="f-ts" name="ts" type="number" min="0" max="20" inputmode="numeric" value="${Number(v) || 0}">`;

// ---------- formulieren ----------
const qty = (key,label,v) => fld('f-'+key,label,`<input type="number" min="0" step="1" id="f-${key}" name="${key}" placeholder="0" value="${Number(v)||''}">`);
function defForm(d, preset = {}) {
  const lead = ['leider', 'verdedigingsleider'].includes(role());
  const mine = meInfo().vills.map(v => ({ ...v }));
  const others = lead ? members().filter(m => m.id !== S.me).flatMap(m => m.vills.map(v => ({ ...v, owner: m.name, memberId: m.id }))) : [];
  const vills = [...mine, ...others];
  const sel = d ? d.x + '|' + d.y + '|' + (d.vName || '') : preset.x != null ? (vills.find(v => v.x === preset.x && v.y === preset.y) ? `${preset.x}|${preset.y}|${vills.find(v => v.x === preset.x && v.y === preset.y).name || ''}` : '') : (vills[0] ? vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || '') : '');
  let lastDuration, enteredAt=serverNow();
  openForm({
    title: d ? t('form.editCall') : t('form.reportAttack'),
    submit: d ? t('action.save') : t('form.postCall'),
    danger: !d,
    body: `${fld('f-target', t('form.targetVillage'), villageSelect('target', vills, sel))}
      ${fld('f-targetXY', t('form.orCoords'), `<input id="f-targetXY" name="targetXY" placeholder="x|y" value="${!sel && preset.x != null ? esc(preset.x + '|' + preset.y) : ''}">`)}
      <label>${t('form.arrival')}</label>
      <div class="seg" role="radiogroup"><label><input type="radio" name="mode" value="in"${d ? '' : ' checked'}>${t('form.over')}</label><label><input type="radio" name="mode" value="at"${d ? ' checked' : ''}>${t('form.at')}</label></div>
      <div class="fgrid"><div class="field"><input id="f-in" name="in" placeholder="${t('form.inPh')}" aria-label="${t('form.arrivalOver')}" ></div><div class="field"><input id="f-at" name="at" type="datetime-local" step="1" aria-label="${t('form.arrivalAt')}" value="${d ? C.toLocalInput(d.arrival, tz()) : ''}"></div></div>
      <div class="fgrid">${fld('f-attacker', t('form.attacker'), `<input id="f-attacker" name="attacker" list="dl-players" value="${esc(d ? d.attacker : '')}" autocomplete="off">`)}${fld('f-axy', t('form.fromVillage'), `<input id="f-axy" name="axy" placeholder="${t('form.emptyCap')}" value="${d && d.ax != null && d.ax !== '' ? esc(d.ax + '|' + d.ay) : ''}">`)}</div>
      <div class="fgrid">${fld('f-kind', t('form.kind'), `<select id="f-kind" name="kind">${Object.entries(KINDS).map(([k, l]) => opt(k, l, d ? d.kind : 'onbekend')).join('')}</select>`)}${fld('f-waves', t('form.waves'), `<input id="f-waves" name="waves" type="number" min="1" max="99" inputmode="numeric" value="${d ? Number(d.waves) || 1 : 1}">`)}${fld('f-need', t('form.need'), `<select id="f-need" name="need">${Object.entries(NEEDS).map(([k, l]) => opt(k, l, d ? d.need : 'def')).join('')}</select>`)}</div>
      <div class="fgrid">${fld('f-needDef',t('form.needPts'),`<input type="number" min="0" step="1" id="f-needDef" name="needDef" placeholder="0" value="${Number(d?.needDef)||''}">`,t('form.phalanxHint'))}${fld('f-vs',t('form.attackWith'),`<select id="f-vs" name="vs">${Object.entries(VS_CHOICE).map(([k,l]) => opt(k,l,d?.vs || 'mix')).join('')}</select>`)}${qty('needCrop',t('form.needCrop'),d?.needCrop)}</div>
      ${d?.needUnits && !d?.needDef ? `<p class="muted small">${t('form.oldNeed', { n: N(d.needUnits) })}</p>` : ''}
      ${fld('f-note', t('form.explain'), `<textarea id="f-note" name="note" placeholder="${t('form.explainPh')}">${esc(d ? d.note : '')}</textarea>`)}
      <div class="calc" id="f-calc" hidden></div>`,
    onInput(fd, f) {
      const box = $('#f-calc', f);
      $('#f-in', f).closest('.field').hidden = fd.mode !== 'in';
      $('#f-at', f).closest('.field').hidden = fd.mode !== 'at';
      if (fd.in !== lastDuration) { lastDuration=fd.in; enteredAt=serverNow(); }
      const arr = arrivalOf(fd,enteredAt);
      box.hidden = !isFinite(arr);
      if (isFinite(arr)) box.innerHTML = t('form.arrivalLine', { when: `<b>${esc(when(arr))}</b>`, cd: cd(arr, t('common.now')) });
    },
    async onSubmit(fd) {
      const v = pickVillage(fd, 'target');
      if (!v) throw new Error(t('err.attackVillage'));
      const arrival = arrivalOf(fd,enteredAt);
      if (!d && arrival<=serverNow()) throw new Error(t('err.arrivalPast'));
      if (!isFinite(arrival)) throw new Error(t('err.needArrival'));
      // Een naam zegt niet uit welk dorp de aanval komt. Laat bij ontbrekende
      // coördinaten de analyse alleen op de speler koppelen.
      const a = C.parseXY(fd.axy);
      if (!a && fd.axy.trim()) throw new Error(t('intel.needXY'));
      const owner = members().find(m => m.vills.some(w => w.x === v.x && w.y === v.y));
      const data = { memberId: owner ? owner.id : (d ? d.memberId : S.me), vName: v.name, x: v.x, y: v.y, arrival, attacker: String(fd.attacker || '').trim(), ax: a ? a.x : null, ay: a ? a.y : null, kind: fd.kind, waves: Number(fd.waves) || 1, need: fd.need, needDef:Number(fd.needDef)||0, vs:fd.vs || 'mix', needUnits:Number(fd.needDef)>0 ? 0 : Number(d?.needUnits)||0, needCrop:Number(fd.needCrop)||0, note: fd.note };
      if (d) await patch('defense', d, data, true); else await add('defense', { ...data, status: 'open' }, null, true);
      toast(d ? t('toast.callUpdated') : t('toast.callPosted'));
    }
  });
}
function arrivalOf(fd, enteredAt) {
  if (fd.mode === 'at') return C.fromLocalInput(fd.at, tz());
  const s = C.parseDuration(fd.in);
  return isFinite(s) && s > 0 ? enteredAt + s * 1000 : NaN;
}

// Hulp per eenheid: de tool kiest de traagste eenheid en rekent de verdedigingspunten uit.
const tribeOfMember = id => Number(members().find(m => m.id === id)?.tribe) || 0;
const helpValue = (r, vs) => C.helpWorth(r, vs, tribeOfMember);
const defLabel = vs => vs && vs !== 'mix' ? t('def.vs.'+vs) : t('need.def');
const targetLabel = (d, key) => key === 'points' ? defLabel(d.vs) : key === 'units' ? t('common.defenders') : t('need.graan');
// Eén telling voor de kaart, het hulpbericht, de hulpvoorstellen en het oorlogsscherm: eigen hulp en die van partners samen.
const helpFor = d => coverage(d, [...list('defense_resp').filter(r => r.callId === d.id), ...CO.externalHelp(d.id)], serverNow(), helpValue);
// Op tijd, te laat, of gepland en niet bevestigd. Dat laatste telt niet meer mee, ook niet als het van een partner komt.
function replyTag(d, r) {
  if (missedDeparture(r, serverNow())) return `<span class="tag alarm">${t('def.missed')}</span>`;
  const diff = (d.arrival - r.eta) / 1000;
  return diff >= 0 ? `<span class="tag ally">${t('def.onTime', { dur: C.fmtDuration(diff) })}</span>` : `<span class="tag alarm">${t('def.lateBy', { dur: C.fmtDuration(-diff) })}</span>`;
}
const sameSpot = (a, b) => !!a && a.x === b.x && a.y === b.y;
function helpUnitField(tribe, i, value) {
  const name = C.unitSpec(tribe, i).name;
  return `<div class="field unit-field"><button type="button" class="unit-ico-btn" data-act="unit-info" data-tribe="${tribe}" data-i="${i}" aria-haspopup="dialog" aria-label="${esc(t('def.unitSpecs', { name }))}">${unitArt(tribe, i)}</button>
    <div><label for="f-h${i}">${esc(name)}</label><input type="number" id="f-h${i}" name="h${i}" inputmode="numeric" min="0" max="1000000000" step="1" placeholder="0" value="${Number(value) || ''}"></div></div>`;
}
function helpPick(fd, tribe) {
  if (!tribe) return null;
  const list = C.units(tribe);
  const counts = Array.from({ length: 10 }, (_, i) => i < 6 ? Math.max(0, Math.floor(Number(fd['h' + i]) || 0)) : 0);
  let slow = null;
  counts.forEach((n, i) => { if (n > 0 && (!slow || list[i][1] < slow[1])) slow = list[i]; });
  return { counts, units: counts.reduce((a, b) => a + b, 0), ...C.defensePoints(tribe, counts), unit: slow ? slow[0] + '|' + slow[1] : '' };
}
// Alleen graan: de handelaren bepalen de reistijd en het toernooiveld telt niet.
function withUnit(fd, pick, tribe) {
  if (!pick) return fd;
  if (pick.unit) return { ...fd, unit: pick.unit };
  return { ...fd, unit: 'Handelaren|' + (C.merchants(tribe, 1)?.speed || 6), ts: 0 };
}
// Zonder save gaat de hulp naar de eigen oproep; de coalitie geeft een eigen save mee.
function helpForm(d, memberId=S.me, suggestion, save) {
  const mi = minfo(doc('members',memberId));
  const tribe = C.PLAYABLE.includes(Number(mi.tribe)) ? Number(mi.tribe) : 0;
  const report = suggestion?.r;
  // Versterking komt nooit uit het aangevallen dorp zelf.
  const vills = (report ? [{x:report.x,y:report.y,name:report.vName},...mi.vills.filter(v=>v.x!==report.x || v.y!==report.y)] : mi.vills).filter(v => !sameSpot(v, d));
  const preset = {};
  if (report && tribe && C.hasTroopDetail(report)) {
    const { free: def } = C.freeTroops(report, tribe, booked());
    const total = def.reduce((a, b) => a + b, 0), share = total ? Math.min(1, (suggestion.amount || total) / total) : 0;
    def.forEach((n, i) => { if (n && i < 6) preset[i] = Math.max(1, Math.round(n * share)); });
  }
  const speed = report ? (tribe ? C.manualSpeed(report, tribe) : C.reportSpeed(report, 0)) || '' : '';
  openForm({
    title: t('def.helpTo', { name: mi.name, place: d.vName || t('common.villageWord'), xy: xy(d.x, d.y) }),
    submit: t('action.pledge'),
    body: `${report?`<p class="note">${t('def.suggestNote')}</p>`:''}${vills.length ? fld('f-from', t('op.from'), villageSelect('from', vills, vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || ''))) : ''}
      ${fld('f-fromXY', vills.length ? t('form.orCoords') : t('op.fromXY'), `<input id="f-fromXY" name="fromXY" placeholder="x|y">`)}
      ${tribe ? `<label>${t('def.whatSend')}</label><div class="fgrid unit-fields">${[0, 1, 2, 3, 4, 5].map(i => helpUnitField(tribe, i, preset[i])).join('')}</div>
      <div class="fgrid">${qty('crop',t('def.cropAmt'))}${fld('f-ts', t('def.ts'), tsInput(report?.ts ?? mi.ts))}</div>`
      : `<div class="fgrid">${fld('f-unit', t('def.slowest'), unitSelect('',mi))}${fld('f-ts', t('def.ts'), tsInput(report?.ts ?? mi.ts))}</div>
      <div class="fgrid">${qty('units',t('def.unitCount'),suggestion?.amount)}${qty('crop',t('def.cropAmt'))}</div>`}
      ${fld('f-speed', t('def.otherSpeed'), `<input id="f-speed" name="speed" inputmode="decimal" value="${speed}" placeholder="${t('def.speedPh')}">`)}
      ${timingFields()}
      ${fld('f-troops', t('def.specOpt'), `<input id="f-troops" name="troops" placeholder="${tribe ? t('def.specPh') : t('def.specPhGeneric')}">`)}
      <div class="seg" role="radiogroup"><label><input type="radio" name="mode" value="now"${report || memberId!==S.me?'':' checked'}>${t('def.alreadySent')}</label><label><input type="radio" name="mode" value="later"${report || memberId!==S.me?' checked':''}>${t('def.plannedAt')}</label></div>
      <div class="field"><input id="f-sendAt" name="sendAt" type="datetime-local" step="1" aria-label="${t('def.sendTime')}" value="${C.toLocalInput(serverNow()+60000,tz())}"></div>
      <div class="calc" id="f-calc"></div>`,
    onInput(fd, f) {
      $('#f-sendAt',f).closest('.field').hidden=fd.mode!=='later';
      const pick = helpPick(fd, tribe);
      const box = $('#f-calc', f);
      if (sameSpot(pickVillage(fd, 'from'), d)) { box.className = 'calc late'; box.innerHTML = t('err.sameVillage'); return; }
      if (pick && !pick.units && !(Number(fd.crop) > 0)) { box.className = 'calc'; box.innerHTML = t('def.fillThenCalc'); return; }
      const r = helpCalc(d, withUnit(fd, pick, tribe));
      if (!r) { box.className = 'calc'; box.innerHTML = t('def.pickThenCalc'); return; }
      const late = r.eta > d.arrival;
      const pts = pick || C.helpPoints({ unit: r.unit, units: Number(fd.units) }, tribe);
      const slow = pick?.unit ? t('def.slowestIs', { name: `<b>${esc(pick.unit.split('|')[0])}</b>` }) : '';
      box.className = 'calc' + (late ? ' late' : '');
      box.innerHTML = `${slow}${t('def.calcLine', { dist: C.fmtDec(r.d), dur: `<b>${C.fmtDuration(r.sec)}</b>` })}<br>${t('def.leaveAt', { clock: `<b>${esc(C.fmtClock(r.latest, tz()))}</b>`, when: r.latest > serverNow() ? t('common.over') + cd(r.latest) : t('common.alreadyPast') })}<br>${late ? t('def.lateCalc', { dur: `<b>${C.fmtDuration((r.eta - d.arrival) / 1000)}</b>` }) : t('def.earlyCalc', { dur: `<b>${C.fmtDuration((d.arrival - r.eta) / 1000)}</b>` })}`
        + (pts.defInf || pts.defCav ? `<br>${t('def.ptsCall', { inf: `<b>${N(pts.defInf)}</b>`, cav: `<b>${N(pts.defCav)}</b>` })}${d.needDef ? t('def.countsAs', { n: `<b>${N(C.defenseValue(pts, d.vs))}</b>` }) : ''}.` : '');
    },
    async onSubmit(fd) {
      const pick = helpPick(fd, tribe), fx = withUnit(fd, pick, tribe);
      if (sameSpot(pickVillage(fd, 'from'), d)) throw new Error(t('err.sameVillage'));
      const r = helpCalc(d, fx);
      if (!r || !Number.isFinite(r.sec)) throw new Error(t('err.needVillageSpeed'));
      if (!isFinite(r.sendAt)) throw new Error(t('err.needSendAt'));
      const units = pick ? pick.units : Number(fd.units) || 0;
      const troops = fd.troops.trim() || (pick?.units ? C.describeTroops(tribe, pick.counts) : '');
      if (!(units>0 || Number(fd.crop)>0 || troops)) throw new Error(t('err.needCounts'));
      const pts = pick || C.helpPoints({ unit: r.unit, units }, tribe);
      const data = { ...(pick ? unitFields(pick.counts, 0) : {}), units, crop:Number(fd.crop)||0, defInf:pts.defInf, defCav:pts.defCav, fromName: r.from.name || '', fx: r.from.x, fy: r.from.y, unit: r.unit, speed:r.speed, exact:r.exact, boots:r.boots, standard:r.standard, artefact:r.artefact, ts: Number(fx.ts) || 0, troops, sendAt: r.sendAt, eta: r.eta, sent: fd.mode === 'now' };
      if (save) await save(data); else await add('defense_resp', { ...data, callId: d.id, memberId }, null, true);
      toast(r.eta > d.arrival ? t('toast.lateHelp') : t('toast.helpOk'));
    }
  });
}
function helpCalc(d, fd) {
  const from = pickVillage(fd, 'from');
  const u = unitOf(fd);
  if (!from || !(u.speed > 0)) return null;
  const dd = C.dist(from, d), sec = C.estimateTrip(dd, {...u,ts:fd.ts}, settings().worldSpeed || 1);
  const sendAt = fd.mode === 'later' ? C.fromLocalInput(fd.sendAt, tz()) : serverNow();
  return { from, ...u, d: dd, sec, sendAt, eta: sendAt + sec * 1000, latest: d.arrival - sec * 1000 };
}

function opForm(o, preset = {}) {
  const tx = o ? o.tx : preset.x, ty = o ? o.ty : preset.y;
  const template = o || preset.template;
  const tv = tx != null && S.idx ? S.idx.byXY.get(tx + '|' + ty) : null;
  openForm({
    title: o ? t('op.edit') : t('op.new'),
    body: `${fld('f-name', t('op.name'), `<input id="f-name" name="name" required maxlength="40" value="${esc(o ? o.name : preset.name || '')}" placeholder="${t('op.namePh')}">`)}
      <div class="fgrid">${fld('f-txy', t('op.targetXY'), `<input id="f-txy" name="txy" required value="${tx != null ? esc(tx + '|' + ty) : ''}">`)}${fld('f-target', t('op.targetName'), `<input id="f-target" name="target" value="${esc(template ? template.target : tv ? tv.player + ' – ' + tv.name : '')}">`)}</div>
      ${fld('f-landing', t('op.landingAt'), `<input id="f-landing" name="landing" type="datetime-local" step="1" required value="${o ? C.toLocalInput(o.landing, tz()) : preset.landing ? C.toLocalInput(preset.landing, tz()) : ''}">`, t('op.landingHint'))}
      ${fld('f-kind', t('form.kind'), `<select id="f-kind" name="kind">${['echt','nep','mix'].map(k => opt(k,t('op.kindForm.'+k),template?.kind || 'echt')).join('')}</select>`)}
      ${fld('f-note', t('op.instr'), `<textarea id="f-note" name="note" placeholder="${t('op.instrPh')}">${esc(template?.note)}</textarea>`)}`,
    async onSubmit(fd) {
      const xyTarget = C.parseXY(fd.txy);
      if (!xyTarget) throw new Error(t('err.needTargetXY'));
      const landing = C.fromLocalInput(fd.landing, tz());
      if (!isFinite(landing)) throw new Error(t('err.needLanding'));
      const data = { name: fd.name.trim(), tx: xyTarget.x, ty: xyTarget.y, target: fd.target, landing, kind: fd.kind, note: fd.note };
      if (!data.name) throw new Error(t('err.needOpName'));
      if (!o && landing<=serverNow()) throw new Error(t('err.landingFuture'));
      const village = S.idx?.byXY.get(xyTarget.x+'|'+xyTarget.y);
      const target = village ? relations()(village) : members().some(m=>m.vills.some(v=>v.x===xyTarget.x && v.y===xyTarget.y)) ? 'ours' : 'other';
      if (['ours','me','nap','ally'].includes(target)) {
        const warning = target==='nap' ? t('op.aNap') : target==='ally' ? t('op.anAlly') : t('op.ownAlly');
        if (!await confirmBox(t('op.checkTarget'), t('op.checkP', { who: warning }), t('op.include'))) return false;
      }
      if (o) await patch('ops', o, data, true); else await add('ops', { ...data, status: 'gepland' }, null, true);
      toast(t('toast.opSaved'));
    }
  });
}

// Exacte troepen voor een golf: de traagste eenheid volgt daaruit en de spellink vult ze in.
function wavePick(fd, tribe) {
  if (!tribe) return null;
  const list = C.units(tribe);
  const counts = Array.from({ length: 10 }, (_, i) => Math.max(0, Math.floor(Number(fd['h' + i]) || 0)));
  const hero = fd.hero ? 1 : 0;
  if (!counts.some(n => n > 0) && !hero) return null;
  let slow = null;
  counts.forEach((n, i) => { if (n > 0 && (!slow || list[i][1] < slow[1])) slow = list[i]; });
  return { counts, hero, unit: slow ? slow[0] + '|' + slow[1] : '' };
}
function joinForm(o, memberId=S.me, save) {
  const mi = minfo(doc('members',memberId));
  const vills = mi.vills;
  const tribe = C.PLAYABLE.includes(Number(mi.tribe)) ? Number(mi.tribe) : 0;
  const withPick = fd => { const pick = wavePick(fd, tribe); return { pick, fd: pick?.unit && !String(fd.speed || '').trim() ? { ...fd, unit: pick.unit } : fd }; };
  openForm({
    title: `${mi.name} · ${o.name}`,
    submit: memberId===S.me ? t('action.joinWave') : t('action.assignWave'),
    body: `${vills.length ? fld('f-from', t('op.from'), villageSelect('from', vills, vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || ''))) : ''}
      ${fld('f-fromXY', vills.length ? t('form.orCoords') : t('op.fromXY'), `<input id="f-fromXY" name="fromXY" placeholder="x|y">`)}
      <div class="fgrid">${fld('f-unit', t('def.slowest'), unitSelect('',mi))}${fld('f-ts', t('def.ts'), tsInput(mi.ts))}</div>
      ${fld('f-speed', t('def.otherSpeed'), `<input id="f-speed" name="speed" inputmode="decimal" placeholder="${t('def.speedPh')}">`)}
      ${timingFields()}
      ${fld('f-offset',t('op.delay'), '<input id="f-offset" type="number" min="0" max="3600" step="1" name="offset" value="0">')}
      <div class="fgrid">${fld('f-wave', t('form.wave'), `<select id="f-wave" name="wave">${Object.entries(WAVES).map(([k, l]) => opt(k, l, o.kind === 'nep' ? 'nep' : 'opruimen')).join('')}</select>`)}${fld('f-troops', t('form.troops'), `<input id="f-troops" name="troops" placeholder="${t('form.troopsPh')}">`)}</div>
      ${tribe ? `<details class="rules"><summary>${t('op.exactTroops')}</summary><p class="muted small">${t('op.exactTroopsHint')}</p>
        <div class="fgrid unit-fields">${[...Array(10).keys()].map(i => helpUnitField(tribe, i)).join('')}</div>
        <label><input type="checkbox" name="hero" value="1"> ${esc(t('unit.hero'))}</label></details>` : ''}
      <div class="calc" id="f-calc"></div>`,
    onInput(raw, f) {
      const { pick, fd } = withPick(raw);
      if (pick?.unit && $('#f-unit', f)) $('#f-unit', f).value = pick.unit;
      const from = pickVillage(fd, 'from'), u = unitOf(fd), box = $('#f-calc', f);
      if (!from || !(u.speed > 0)) { box.innerHTML = t('op.pickVillageUnit'); return; }
      const times = partTimes(o, { fx: from.x, fy: from.y, ...u, offset:Number(fd.offset), ts: Number(fd.ts) || 0 });
      box.className = 'calc' + (times.send < serverNow() ? ' late' : '');
      box.innerHTML = `${t('op.calcLine', { dist: C.fmtDec(times.d), dur: `<b>${C.fmtDuration(times.sec)}</b>`, when: `<b>${esc(when(times.landing))}</b>` })}<br>${t('op.leaveLine', { when: `<b>${esc(when(times.send))}</b>`, extra: times.send < serverNow() ? t('op.missLanding') : t('op.overLeave', { cd: cd(times.send) }) })}`;
    },
    async onSubmit(raw) {
      const { pick, fd } = withPick(raw);
      const from = pickVillage(fd, 'from'), u = unitOf(fd);
      if (!from || !(u.speed > 0)) throw new Error(t('err.villageSpeedExact'));
      const troops = fd.troops.trim() || (pick ? C.describeTroops(tribe, pick.counts, pick.hero) : '');
      const data = { fromName: from.name || '', fx: from.x, fy: from.y, ...u, ts: Number(fd.ts) || 0, wave: fd.wave, offset:Number(fd.offset), troops, sent: false, ...(pick ? unitFields(pick.counts, pick.hero) : {}) };
      if (save) await save(data); else await add('ops_part', { opId: o.id, memberId, ...data }, null, true);
      toast(t('toast.waveFor', { name: mi.name }));
    }
  });
}

function reqForm(r, memberId=r?.memberId || r?.by || S.me) {
  const mi = minfo(doc('members',memberId));
  const vills = mi.vills;
  openForm({
    title: (r ? t('res.editReq') : t('res.askFor'))+' · '+mi.name,
    submit: r ? t('action.save') : t('action.ask'),
    body: `${vills.length ? fld('f-to', t('res.forVillage'), villageSelect('to', vills, r ? r.x + '|' + r.y + '|' + (r.vName || '') : vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || ''))) : ''}
      ${fld('f-toXY', vills.length ? t('form.orCoords') : t('res.forXY'), `<input id="f-toXY" name="toXY" placeholder="x|y" value="${r?.x!=null && !vills.some(v => v.x===r.x && v.y===r.y) ? xy(r.x,r.y) : ''}">`)}
      <div class="fgrid">${RES().map(([k, l]) => fld('f-' + k, l, `<input id="f-${k}" name="${k}" type="number" min="0" step="1" inputmode="numeric" value="${r ? Number(r[k]) || '' : ''}">`)).join('')}</div>
      ${fld('f-reason', t('res.why'), `<input id="f-reason" name="reason" maxlength="80" value="${esc(r ? r.reason : '')}" placeholder="${t('res.whyPh')}">`)}
      ${fld('f-deadline', t('res.deadlineOpt'), `<input id="f-deadline" name="deadline" type="datetime-local" step="1" value="${r && r.deadline ? C.toLocalInput(r.deadline, tz()) : ''}">`)}`,
    async onSubmit(fd) {
      const v = pickVillage(fd, 'to');
      const data = { memberId, vName: v ? v.name : '', x: v ? v.x : null, y: v ? v.y : null, reason: fd.reason, deadline: fd.deadline ? C.fromLocalInput(fd.deadline, tz()) : null };
      for (const [k] of RES()) data[k] = Math.max(0, Math.round(Number(fd[k]) || 0));
      if (!RES().some(([k]) => data[k] > 0)) throw new Error(t('err.needRes'));
      if (r) await patch('resreq', r, data, true); else await add('resreq', { ...data, status: 'open' }, null, true);
      toast(t('toast.reqPosted'));
    }
  });
}

function delegateButton(col,id,label) {
  return `<button class="btn" type="button" data-act="delegate" data-id="${id}" data-col="${col}">${label}</button>`;
}

function delegate(el) {
  const {col,id} = el.dataset;
  const row = doc(col,id);
  const target = col==='resreq' ? row.memberId || row.by : col==='defense' ? row.memberId : null;
  const options = members().filter(m => m.id !== target);
  if (!options.length) return toast(t('err.needMember'));
  openForm({title:t('pick.member'),submit:t('action.next'),body:fld('f-speler',t('common.player'),`<select id="f-speler" name="member">${options.map(m => opt(m.id,m.name+(m.managed?' · '+t('common.managed'):''))).join('')}</select>`),
    onSubmit(fd) {
      if (col==='ops') joinForm(row,fd.member);
      if (col==='defense') helpForm(row,fd.member);
      if (col==='resreq') giveForm(row,fd.member);
      return false;
    }});
}

function giveForm(r, memberId=S.me) {
  const pl = list('respledge').filter(p => p.reqId === r.id);
  const rest = k => Math.max(0, (Number(r[k]) || 0) - pl.reduce((s, p) => s + (Number(p[k]) || 0), 0));
  const mi = minfo(doc('members',memberId));
  const vills = mi.vills.filter(v => !sameSpot(v, r));
  if (r.x!=null) vills.sort((a,b)=>C.dist(a,r)-C.dist(b,r));
  openForm({
    title: t('res.to', { from: mi.name, to: mname(r.memberId || r.by) }),
    submit: t('action.pledge'),
    body: `<p class="muted small" style="margin-bottom:10px">${t('res.stillOpen', { list: RES().filter(([k]) => Number(r[k]) > 0).map(([k, l]) => `${l} ${N(rest(k))}`).join(' · ') })}</p>
      <div class="fgrid">${RES().filter(([k]) => Number(r[k]) > 0).map(([k, l]) => fld('f-' + k, l, `<input id="f-${k}" name="${k}" type="number" min="0" step="1" inputmode="numeric" value="${rest(k) || ''}">`)).join('')}</div>
      ${vills.length ? fld('f-from',t('op.from'),villageSelect('from',vills,vills[0].x+'|'+vills[0].y+'|'+(vills[0].name || '')),r.x!=null?t('res.nearestHint'):'') : ''}
      ${fld('f-fromXY',t('res.otherFrom'),'<input id="f-fromXY" name="fromXY" placeholder="x|y">')}
      <div class="fgrid">${fld('f-capacity',t('res.perMerchant'),`<input type="number" step="1" min="1" name="capacity" id="f-capacity" value="${C.merchants(mi.tribe,1)?.capacity || ''}">`,t('res.bonusHint'))}
      ${fld('f-journey',t('res.marketTime'),`<input id="f-journey" name="exact" placeholder="${t('res.marketPh')}">`,t('res.emptyEst'))}</div>
      <div class="calc" id="f-calc"></div>`,
    onInput(fd, f) {
      const total = RES().reduce((s, [k]) => s + (Number(fd[k]) || 0), 0);
      const tribeId = Number(mi.tribe) || 0, merch = C.merchants(tribeId, total), from = pickVillage(fd, 'from');
      const box = $('#f-calc', f);
      const capacity=Number(fd.capacity) || merch?.capacity;
      const count=capacity && total?Math.ceil(total/capacity):0;
      const exact=fd.exact?C.parseDuration(fd.exact):0;
      const trip=C.shipment(r,{fx:from?.x,fy:from?.y,exact},tribeId,settings().worldSpeed);
      box.classList.toggle('late',!!trip?.latest && trip.latest<serverNow());
      box.innerHTML=`${t('res.totalLine', { n: `<b>${N(total)}</b>`, merchants: count ? t('res.merchantPart', { n: `<b>${N(count)}</b>`, word: tn(count, 'common.merchantOne', 'common.merchants') }) : '' })}
        ${trip?`<br>${t(exact?'res.tripExact':'res.tripEst', { dur: `<b>${C.fmtDuration(trip.sec)}</b>`, when: esc(when(serverNow()+trip.sec*1000)) })}
        ${trip.latest?`<br>${t('res.leaveLatest', { when: esc(when(trip.latest)) })}${trip.latest<serverNow()?' · '+t('common.late'):''}`:''}`:''}`;
    },
    async onSubmit(fd) {
      const data = { reqId: r.id, memberId, sent: false, received: false };
      for (const [k] of RES()) data[k] = Math.max(0, Math.round(Number(fd[k]) || 0));
      if (!RES().some(([k]) => data[k] > 0)) throw new Error(t('err.sendRes'));
      const from = pickVillage(fd, 'from');
      if (fd.fromXY?.trim() && !from) throw new Error(t('err.fromSpot'));
      if (sameSpot(from, r)) throw new Error(t('err.sameVillage'));
      if (fd.exact?.trim()) {
        data.exact=C.parseDuration(fd.exact);
        if (!(data.exact>0)) throw new Error(t('err.travelHms'));
      }
      if (from) Object.assign(data, { fromName: from.name || '', fx: from.x, fy: from.y });
      await add('respledge', data, null, true);
      toast(t('toast.pledgeMerchants'));
    }
  });
}

function dipForm(d, aid) {
  const al = aid && S.idx ? S.idx.byAid.get(Number(aid)) : null;
  openForm({
    title: d ? t('dip.editAlly') : t('dip.addAlly'),
    body: `<div class="fgrid">${fld('f-tag', t('dip.tag'), `<input id="f-tag" name="tag" required maxlength="12" value="${esc(d ? d.tag : al ? al.tag : '')}">`)}${fld('f-status', t('form.status'), `<select id="f-status" name="status">${Object.entries(DIPLO).map(([k, [l]]) => opt(k, l, d ? d.status : 'gesprek')).join('')}</select>`)}</div>
      ${fld('f-name', t('dip.fullName'), `<input id="f-name" name="name" maxlength="40" value="${esc(d ? d.name : '')}">`)}
      <div class="fgrid">${fld('f-since', t('dip.sinceField'), `<input id="f-since" name="since" type="date" value="${esc(d ? d.since : todayStr())}">`)}${fld('f-contact', t('dip.contactField'), `<input id="f-contact" name="contact" list="dl-players" value="${esc(d ? d.contact : '')}">`)}</div>
      ${fld('f-review', t('dip.reviewOn'), `<input type="date" name="review" id="f-review" value="${esc(d?.review)}">`)}
      ${fld('f-note', t('dip.deals'), `<textarea id="f-note" name="note" placeholder="${t('dip.dealsPh')}">${esc(d ? d.note : '')}</textarea>`)}`,
    async onSubmit(fd) {
      const tag = fd.tag.trim();
      if (!tag) throw new Error(t('err.needTag'));
      let foundAid = al ? al.aid : d ? d.aid : null;
      if (!foundAid && S.idx) for (const a of S.idx.byAid.values()) if (String(a.tag).toLowerCase() === tag.toLowerCase()) foundAid = a.aid;
      const data = { tag, name: fd.name, status: fd.status, since: fd.since, review:fd.review, contact: fd.contact, note: fd.note, aid: foundAid || null };
      if (d) await patch('diplo', d, data, true); else await add('diplo', data, null, true);
    }
  });
}

function goalForm(g) {
  openForm({
    title: g ? t('goal.edit') : t('goal.add'),
    body: `${fld('f-title', t('labels.goals'), `<input id="f-title" name="title" required maxlength="60" value="${esc(g ? g.title : '')}" placeholder="${t('goal.titlePh')}">`)}
      <div class="fgrid">${fld('f-metric', t('form.metric'), `<select id="f-metric" name="metric">${Object.entries(METRICS).map(([k, l]) => opt(k, l, g ? g.metric : 'pop')).join('')}</select>`)}${fld('f-target', t('form.target'), `<input id="f-target" name="target" type="number" min="1" required inputmode="numeric" value="${g ? Number(g.target) || '' : ''}">`)}</div>
      <div class="fgrid">${fld('f-current', t('goal.current'), `<input id="f-current" name="current" type="number" min="0" inputmode="numeric" value="${g ? Number(g.current) || '' : ''}">`, t('goal.currentHint'))}${fld('f-deadline', t('goal.by'), `<input id="f-deadline" name="deadline" type="date" value="${esc(g ? g.deadline : '')}">`)}</div>`,
    async onSubmit(fd) {
      if (!fd.title.trim() || !(Number(fd.target) > 0)) throw new Error(t('err.needGoal'));
      const data = { title: fd.title.trim(), metric: fd.metric, target: Number(fd.target), current: Number(fd.current) || 0, deadline: fd.deadline };
      if (g) await patch('goals', g, data, true); else await add('goals', data, null, true);
    }
  });
}

function annForm(a, preset = {}) {
  openForm({
    title: a ? t('board.editAnn') : t('board.newAnn'),
    submit: a ? t('action.save') : t('action.post'),
    body: `${fld('f-title', t('board.titleField'), `<input id="f-title" name="title" required maxlength="80" value="${esc(a ? a.title : preset.title || '')}">`)}
      ${fld('f-body', t('board.post'), `<textarea id="f-body" name="body" rows="6">${esc(a ? a.body : preset.body || '')}</textarea>`)}
      <label class="check"><input type="checkbox" name="pinned"${a && a.pinned ? ' checked' : ''}>${t('board.pinTop')}</label>`,
    async onSubmit(fd) {
      if (!fd.title.trim()) throw new Error(t('err.needTitle'));
      const data = { title: fd.title.trim(), body: fd.body, pinned: !!fd.pinned };
      if (a) await patch('announcements', a, data, true); else await add('announcements', data, null, true);
    }
  });
}

function taskForm(task) {
  openForm({
    title: task ? t('board.editTask') : t('board.newTask'),
    body: `${fld('f-title', t('board.task'), `<input id="f-title" name="title" required maxlength="80" value="${esc(task ? task.title : '')}" placeholder="${t('board.taskPh')}">`)}
      <div class="fgrid">${fld('f-assignee', t('map.for'), `<select id="f-assignee" name="assignee">${opt('iedereen', t('board.everyone'), task ? task.assignee : 'iedereen')}${members().map(m => opt(m.id, m.name, task ? task.assignee : '')).join('')}</select>`)}${fld('f-due', t('board.dueDate'), `<input id="f-due" name="due" type="date" value="${esc(task ? task.due : '')}">`)}</div>
      ${fld('f-repeat',t('board.repeat'),`<select id="f-repeat" name="repeat">${opt('',t('board.once'),task?.repeat)}${opt('daily',t('board.daily'),task?.repeat)}${opt('weekly',t('board.weekly'),task?.repeat)}</select>`,t('board.repeatHint'))}
      ${fld('f-note', t('form.explain'), `<input id="f-note" name="note" maxlength="120" value="${esc(task ? task.note : '')}">`)}`,
    async onSubmit(fd) {
      if (!fd.title.trim()) throw new Error(t('err.needTask'));
      const data = { title: fd.title.trim(), assignee: fd.assignee, due: fd.due, repeat:fd.repeat, note: fd.note };
      if (task) await patch('tasks', task, data, true); else await add('tasks', data, null, true);
    }
  });
}


function markForm(sel) {
  openForm({
    title: t('map.markTitle', { xy: xy(sel.x, sel.y) }),
    body: `${fld('f-kind', t('form.kind'), `<select id="f-kind" name="kind">${Object.entries(MARKT).map(([k, l]) => opt(k, l, 'doel')).join('')}</select>`)}${fld('f-label', t('form.note'), `<input id="f-label" name="label" maxlength="80">`)}`,
    async onSubmit(fd) {
      const id = ('m_' + sel.x + '_' + sel.y).replace(/-/g, 'm');
      await add('marks', { x: sel.x, y: sel.y, kind: fd.kind, label: fd.label }, id, true);
    }
  });
}

function profileForm(id = S.me) {
  if (S.dual) return memberDialog(S.me);
  const m = id ? doc('members',id) : { name:'',status:'actief' };
  const mi = minfo(m);
  const manual = (m.villages || []).map(v => `${v.name || t('common.village')} ${xy(v.x, v.y)}`).join('\n');
  openForm({
    title: !id ? t('mem.add') : id === S.me ? t('prof.my') : t('prof.editName', { name: m.name }),
    body: `${!id ? `<p class="note">${t('prof.addNote')}</p>` : ''}
      ${fld('f-name', t('prof.nameInTool'), `<input id="f-name" name="name" required maxlength="40" value="${esc(m.name)}">`)}
      ${fld('f-player', t('prof.playerOnMap'), `<input id="f-player" name="player" list="dl-players" value="${esc(mi.player ? mi.player.player : '')}" autocomplete="off">`, mi.player ? t('prof.linked', { n: mi.player.villages.length, word: tn(mi.player.villages.length, 'common.villageOne', 'common.villages'), pop: N(mi.player.pop) }) : t('prof.pickName'))}
      <div class="fgrid">${fld('f-tribe', t('form.tribe'), `<select id="f-tribe" name="tribe">${opt('', t('prof.fromMap'), m.tribe || '')}${C.PLAYABLE.map(tr => opt(tr, tribeLabel(tr), m.tribe || '')).join('')}</select>`)}${fld('f-ts', t('prof.tsCap'), tsInput(m.ts))}</div>
      <div class="fgrid">${fld('f-status', t('form.status'), `<select id="f-status" name="status">${Object.entries(STATUS).map(([k, l]) => opt(k, l, m.status || 'actief')).join('')}</select>`)}${fld('f-hours', t('form.online'), `<input id="f-hours" name="activeHours" maxlength="40" value="${esc(m.activeHours || '')}" placeholder="${t('form.onlinePh')}">`)}</div>
      ${fld('f-sitter', t('form.sitter'), `<input id="f-sitter" name="sitter" list="dl-players" maxlength="40" value="${esc(m.sitter || '')}">`, t('prof.sitterHint'))}
      ${id === S.me && m.approved ? `<div class="row">${SIT.button()}${DUALS.button(id)}</div>` : ''}
      ${fld('f-villages', t('prof.manualVills'), `<textarea id="f-villages" name="villages" rows="3" placeholder="${t('prof.villPh')}">${esc(manual)}</textarea>`, t('prof.villHint'))}
      ${fld('f-note', t('prof.noteAlly'), `<input id="f-note" name="note" maxlength="120" value="${esc(m.note || '')}">`)}`,
    async onSubmit(fd) {
      let uid = m.uid || null;
      if (!id && !fd.player.trim() && playerByName(fd.name)) fd.player=fd.name;
      if (fd.player.trim()) { const p = playerByName(fd.player); if (!p) throw new Error(t('err.playerNotOnMap')); uid = p.uid; } else if (mi.player) uid = null;
      const villages = fd.villages.split('\n').map(l => { const p = C.parseXY(l); return p ? { x: p.x, y: p.y, name: l.replace(/[‭‬]/g, '').replace(/\(?\s*[-−]?\d{1,3}\s*\|\s*[-−]?\d{1,3}\s*\)?\s*$/, '').trim().slice(0, 40) } : null; }).filter(Boolean).slice(0, 30);
      if (villages.length !== fd.villages.split('\n').filter(l => l.trim()).length) throw new Error(t('err.checkVillages'));
      S.map.centered = false;
      const data = { name: fd.name.trim(), uid, tribe: Number(fd.tribe) || null, ts: Number(fd.ts) || 0, status: fd.status, activeHours: fd.activeHours, sitter: fd.sitter, villages, note: fd.note };
      if (id) await patch('members',m,data,true); else await add('members',data,null,true);
      toast(t('toast.profileSaved'));
    }
  });
}

function memberDialog(id) {
  const m = members().find(x => x.id === id) || minfo(doc('members', id) || {});
  if (!m.id) return;
  const lead = role() === 'leider';
  openForm({
    title: m.name,
    submit: lead ? t('action.save') : '',
    body: `<dl class="kv"><dt>${t('form.role')}</dt><dd>${esc(roleLabel(m.role) || t('roles.lid'))}</dd><dt>${t('form.tribe')}</dt><dd>${tribeBadge(m.tribe)}</dd><dt>${t('form.pop')}</dt><dd>${m.pop ? N(m.pop) : '–'}</dd><dt>${t('form.status')}</dt><dd>${esc(STATUS[m.status] || t('status.actief'))}${m.activeHours ? ' · ' + esc(m.activeHours) : ''}</dd><dt>${t('form.sitter')}</dt><dd>${esc(m.sitter || '–')}</dd><dt>${t('form.inTool')}</dt><dd>${esc(ago(m.lastSeen))}</dd>${m.note ? `<dt>${t('note.label')}</dt><dd>${esc(m.note)}</dd>` : ''}</dl>
      ${m.vills.length ? `<div class="tbl"><table><thead><tr><th>${t('common.village')}</th><th>${t('mem.spot')}</th><th class="r">${t('form.pop')}</th></tr></thead><tbody>${m.vills.map(v => `<tr><td>${esc(v.name || t('common.village'))}${v.cap ? ` <span class="tag">${t('common.capital')}</span>` : ''}${v.manual ? ` <span class="tag dim">${t('common.manualFill')}</span>` : ''}</td><td><a href="#kaart" data-act="goto" data-x="${v.x}" data-y="${v.y}">${xy(v.x, v.y)}</a></td><td class="r num">${v.pop ? N(v.pop) : '–'}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">${t('mem.noVillages')}</p>`}
      ${PERF.profile(m.id)}
      <div class="row">${DMS.button(m.id, 'small primary')}${m.approved && !m.managed ? DUALS.button(m.id) : ''}${canCreate('ops') || role()==='verdedigingsleider' ? `<button type="button" class="btn small" data-act="member-troops" data-id="${m.id}">${t('quick.troops')}</button>` : ''}
        ${lead ? `<button type="button" class="btn small" data-act="member-res" data-member="${m.id}">${t('res.askFor')}</button>` : ''}</div>
      ${lead ? `<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">${fld('f-role', t('form.roleAlly'), `<select id="f-role" name="role">${Object.keys(ROLES).map(k => opt(k, roleLabel(k), m.role)).join('')}</select>`)}
        <div class="row"><button class="btn" type="button" data-act="member-edit" data-id="${m.id}">${t('action.editProfile')}</button>
        ${!CLOUD || m.managed && !DEMO ? `<button class="btn" type="button" data-act="linkcode" data-id="${m.id}">${CLOUD?t('action.linkAccount'):t('action.linkCodeDevice')}</button>` : ''}${m.id !== S.me ? `<button class="btn quiet" type="button" data-act="kick" data-id="${m.id}">${t('action.kick')}</button>` : ''}</div><p class="muted small" id="lc-out" style="margin-top:8px"></p>` : ''}`,
    async onSubmit(fd) {
      if (!lead) return;
      const d = doc('members', id);
      if (fd.role !== d.role) await patch('members', d, { role: fd.role }, true);
    }
  });
}

async function settingsForm() {
  const s = settings();
  let code = '';
  if (!CLOUD) {
    try { code = (await api('/api/joincode')).joinCode; } catch { }
  }
  const tzs = [];
  for (let h = -12; h <= 14; h += 0.5) tzs.push(h);
  openForm({
    title: t('action.allySettings'),
    body: `<div class="fgrid">${fld('f-name', t('form.name'), `<input id="f-name" name="name" required maxlength="40" value="${esc(s.name || '')}">`)}${fld('f-tag', t('dip.tag'), `<input id="f-tag" name="tag" maxlength="8" value="${esc(s.tag || '')}">`)}</div>
      ${fld('f-aid', t('set.aid'), `<input id="f-aid" name="aid" inputmode="numeric" value="${esc(s.aid || '')}" placeholder="${t('set.aidPh')}">`, t('set.aidHint'))}
      <div class="fgrid">${fld('f-embassy', t('set.embassy'), `<input id="f-embassy" name="embassy" type="number" min="0" max="20" inputmode="numeric" value="${Number(s.embassy) || 0}">`)}${fld('f-tz', t('set.tz'), `<select id="f-tz" name="tz">${tzs.map(h => opt(h * 60, (h >= 0 ? 'UTC+' : 'UTC−') + String(Math.abs(h)).replace('.5', ':30'), Number(s.tzOffset) || 0)).join('')}</select>`)}${fld('f-speed', t('set.speed'), `<select id="f-speed" name="worldSpeed">${[1,2,3,5,10].map(v=>opt(v,t('set.speedOpt',{n:v,move:C.movementFactor(v)}),s.worldSpeed)).join("")}</select>`)}</div>
      <label class="check"><input type="checkbox" name="autoRoster"${s.autoRoster ? ' checked' : ''}>${t('set.autoRoster')}</label>
      <p class="muted small">${t('set.autoHint')}</p>
      <label class="check"><input type="checkbox" name="founded"${s.founded ? ' checked' : ''}>${t('set.founded')}</label>
      ${CLOUD ? `<p class="muted small">${t('set.codeCloud')}</p>` : fld('f-code', t('set.joinCode'), `<input id="f-code" name="joinCode" minlength="6" value="${esc(code)}" autocomplete="off">`, t('set.joinHint'))}`,
    async onSubmit(fd) {
      let aid = fd.aid.trim();
      if (fd.joinCode && fd.joinCode.trim().length < 6) throw new Error(t('err.codeMin'));
      if (aid && !/^\d+$/.test(aid) && !S.idx) throw new Error(t('err.needAidNum'));
      if (aid && !/^\d+$/.test(aid) && S.idx) { const a = [...S.idx.byAid.values()].find(x => String(x.tag).toLowerCase() === aid.toLowerCase()); if (!a) throw new Error(t('err.tagNotOnMap')); aid = a.aid; }
      await write([{ op: 'merge', col: 'settings', id: 'alliance', ifV: s._v, data: { name: fd.name.trim(), tag: fd.tag.trim(), aid: aid ? Number(aid) : null, embassy: Number(fd.embassy) || 0, tzOffset: Number(fd.tz) || 0, worldSpeed: Number(fd.worldSpeed) || 1, founded: !!fd.founded,autoRoster:!!fd.autoRoster } }], true, fd.joinCode && fd.joinCode !== code ? fd.joinCode : undefined);
      toast(t('toast.settingsSaved'));
    }
  });
}

function personalKey() {
  openForm({title:t('action.personalKey'),submit:t('action.newKey'),body:`<p>${t('key.p')}</p>
    <label class="check"><input type="checkbox" name="others">${t('key.others')}</label>
    <label class="check"><input type="checkbox" name="revoke">${t('key.revokeOnly')}</label>`,
    async onSubmit(fd) {
      const r = await api('/api/personal',{revoke:!!fd.revoke,logoutOthers:!!fd.others});
      if (!r.code) { toast(t('toast.keyRevoked')); return; }
      openForm({title:t('key.saveTitle'),submit:'',body:`<p>${t('key.once')}</p><input aria-label="${esc(t('action.personalKey'))}" id="own-key" readonly value="${esc(r.code)}"><p class="muted small">${t('key.keep')}</p>`});
      $('#own-key').select();
      return false;
    }
  });
}

async function linkDevice(memberId) {
  try {
    const r = await api('/api/linkcode', memberId ? { memberId } : {});
    const out = dlg.open && $('#lc-out');
    const text = CLOUD ? t('link.cloud', { code: r.code }) : t('link.local', { code: r.code, n: r.minutes });
    if (out) out.textContent = text;
    else openForm({ title: t('action.linkDevice'), submit: '', body: `<p style="font-size:34px;font-weight:800;letter-spacing:.12em;text-align:center;margin:8px 0" class="num">${esc(r.code)}</p><p>${esc(text)}</p>` });
  } catch (e) { toast(e.message, 'err'); }
}

function copyText(text, ok = t('toast.textCopied'), title = t('action.copy')) {
  const done = () => toast(ok);
  const fallback = () => openForm({ title, submit: '', body: `<textarea rows="4" readonly>${esc(text)}</textarea>` });
  try { navigator.clipboard.writeText(text).then(done, fallback); } catch { fallback(); }
}
function copySchedule(o) {
  const parts = list('ops_part').filter(p => p.opId === o.id).map(p => ({ ...p, ...partTimes(o, p) })).sort((a, b) => a.send - b.send);
  const lines = [t('sched.head', { name: o.name, target: o.target || '', xy: xy(o.tx, o.ty) }), t('sched.landing', { when: when(o.landing) }), '', ...parts.map(p => t('sched.row', { when: when(p.send), name: mname(p.memberId), unit: unitName(p.unit, p.memberId), xy: xy(p.fx, p.fy), wave: WAVES[p.wave] || '', offset: p.offset || 0, land: when(p.landing) }))];
  copyText(lines.join('\n'), t('toast.schedCopied'), t('sched.title'));
}

// ---------- acties ----------
const A = {
  settings: () => settingsForm(),
  profile: () => profileForm(),
  'member-new': () => profileForm(null),
  'member-edit': el => profileForm(el.dataset.id),
  delegate,
  more() { const b=badges();openMenu([[t('find.title'), () => A.find()], ...FIND.pins().map(p => ['★ ' + p.title, () => A['find-go']({ dataset: { key: p.key } })]), ...availableViews().filter(([k]) => !BOTTOM.includes(k)).map(([k, l]) => [b[k]?t('menu.moreOpen',{label:l, n:b[k]}):l, () => { location.hash = k; }])], true); },
  me() {
    const items = [[t('dash.profile'), () => profileForm()]];
    if (!DEMO && me().approved && !S.dual) items.push([t('nav.start'), () => { location.hash = 'start'; }]);
    if (CLOUD && !DEMO && me().approved && !S.dual) items.push([t('dual.title'), () => DUALS.show().catch(e => toast(e.message,'err'))]);
    if (!CLOUD) items.push([t('action.linkDevice'), () => linkDevice()]);
    if (CLOUD && !DEMO) items.push([t('action.account'), () => location.assign('/account/')]);
    if (me().approved) items.push([t(PUSH.enabled ? 'push.title' : 'action.localAlerts'),() => A.reminders()]);
    if (me().approved && !DEMO && !CLOUD) items.push([t('action.personalKey'),personalKey]);
    if (role() === 'leider' && me().approved) items.push([t('action.allySettings'),settingsForm]);
    if (isLead()) items.push([t('action.refreshWorld'),() => loadWorld(true)]);
    items.push([t('dash.logout'),() => logout()]);
    openMenu(items);
  },
  logout: () => logout(),
  'member-res': el => reqForm(null,el.dataset.member),
  'def-new': el => defForm(null, { x: el.dataset.x != null ? Number(el.dataset.x) : undefined, y: el.dataset.y != null ? Number(el.dataset.y) : undefined }),
  'suggest-help': el => helpForm(doc('defense',el.dataset.id),doc('troops',el.dataset.report).memberId,{r:doc('troops',el.dataset.report),amount:Number(el.dataset.amount)}),
  'def-help': el => helpForm(doc('defense', el.dataset.id)),
  'def-edit': el => defForm(doc('defense', el.dataset.id)),
  'def-close': el => patch('defense', doc('defense', el.dataset.id), { status: 'gesloten' }).catch(() => { }),
  'def-del': el => remove('defense',doc('defense',el.dataset.id),t('del.call')),
  // De server zet het echte vertrek erbij en schuift de aankomst mee, net als bij de knop in Discord.
  'resp-sent': async el => {
    const id = el.dataset.id;
    try { await patch('defense_resp', doc('defense_resp', id), { sent: true }); } catch { return; }
    const r = doc('defense_resp', id), d = r && doc('defense', r.callId);
    if (d) toast(t(r.eta > d.arrival ? 'toast.sentLate' : 'toast.sentEta', { clock: C.fmtClock(r.eta, tz()) }), r.eta > d.arrival ? 'err' : '');
  },
  'resp-del': el => remove('defense_resp', doc('defense_resp', el.dataset.id), t('del.help')),
  'op-new': el => opForm(null, { x: el.dataset.x != null ? Number(el.dataset.x) : undefined, y: el.dataset.y != null ? Number(el.dataset.y) : undefined }),
  'op-edit': el => opForm(doc('ops', el.dataset.id)),
  'op-repeat': el => {
    const o = doc('ops',el.dataset.id);
    if (o) opForm(null,{x:o.tx,y:o.ty,name:o.name,template:o});
  },
  'op-join': el => joinForm(doc('ops', el.dataset.id)),
  'op-done': el => patch('ops', doc('ops', el.dataset.id), { status: 'afgerond' }).catch(() => { }),
  'op-del': el => remove('ops',doc('ops',el.dataset.id),t('del.op')),
  'op-copy': el => copySchedule(doc('ops', el.dataset.id)),
  'part-sent': el => patch('ops_part', doc('ops_part', el.dataset.id), { sent: true }).catch(() => { }),
  'part-del': el => remove('ops_part', doc('ops_part', el.dataset.id), t('del.part')),
  'req-new': () => reqForm(null),
  'req-edit': el => reqForm(doc('resreq',el.dataset.id)),
  'intel-paste': () => intelPaste(),
  'intel-new': () => intelForm({ unknown: true }),
  'intel-share': async el => {
    const row = doc('intel',el.dataset.id);
    if (row?.personal && await confirmBox(t('intel.share'),t('intel.shareNote'),t('intel.share'))) await patch('intel',row,{personal:false},true);
  },
  'intel-del': el => remove('intel', doc('intel', el.dataset.id), t('del.intel')),
  'sup-new': () => supplyForm(null),
  'sup-edit': el => supplyForm(doc('supply', el.dataset.id)),
  'sup-stop': el => { const s = doc('supply', el.dataset.id); if (s) patch('supply', s, { status: s.status === 'gestopt' ? 'actief' : 'gestopt' }).catch(() => { }); },
  'sup-del': el => remove('supply', doc('supply', el.dataset.id), t('del.supply')),
  'route-new': el => routeForm(doc('supply', el.dataset.id)),
  'route-edit': el => { const r = doc('supply_route', el.dataset.id); if (r) routeForm(doc('supply', r.supplyId), r); },
  'route-active': el => { const r = doc('supply_route', el.dataset.id); if (r) patch('supply_route', r, { active: !r.active }).catch(() => { }); },
  'route-del': el => remove('supply_route', doc('supply_route', el.dataset.id), t('del.route')),
  'req-give': el => giveForm(doc('resreq', el.dataset.id)),
  'req-done': el => patch('resreq', doc('resreq', el.dataset.id), { status: 'klaar' }).catch(() => { }),
  'req-del': el => remove('resreq',doc('resreq',el.dataset.id),t('del.req')),
  'pl-sent': el => patch('respledge', doc('respledge', el.dataset.id), { sent: true }).catch(() => { }),
  'pl-recv': el => patch('respledge', doc('respledge', el.dataset.id), { received: true }).catch(() => { }),
  'pl-del': el => remove('respledge', doc('respledge', el.dataset.id), t('del.help')),
  'dip-new': el => dipForm(null, el.dataset.aid),
  'dip-edit': el => dipForm(doc('diplo', el.dataset.id)),
  'dip-del': el => remove('diplo', doc('diplo', el.dataset.id)),
  'goal-new': () => goalForm(null),
  'goal-edit': el => goalForm(doc('goals', el.dataset.id)),
  'goal-del': el => remove('goals', doc('goals', el.dataset.id), t('del.goal')),
  'ann-new': () => annForm(null),
  'ann-edit': el => annForm(doc('announcements', el.dataset.id)),
  'ann-pin': el => { const a = doc('announcements', el.dataset.id); patch('announcements', a, { pinned: !a.pinned }).catch(() => { }); },
  'ann-del': el => remove('announcements', doc('announcements', el.dataset.id)),
  'task-new': () => taskForm(null),
  'task-edit': el => taskForm(doc('tasks', el.dataset.id)),
  'task-del': el => remove('tasks', doc('tasks', el.dataset.id)),
  member: el => memberDialog(el.dataset.id),
  approve: el => patch('members', doc('members', el.dataset.id), { approved: true }).then(() => toast(t('toast.admitted'))).catch(() => { }),
  reject: el => remove('members', doc('members', el.dataset.id), t('del.rejectJoin')),
  kick: el => { dlg.close(); remove('members', doc('members', el.dataset.id), t('del.kick')); },
  linkcode: el => linkDevice(el.dataset.id),
  'rec-add': el => {
    const p = S.idx && S.idx.byUid.get(Number(el.dataset.uid));
    if (!p) return;
    const v = p.cap || p.villages[0];
    add('recruits', { uid: p.uid, name: p.player, x: v.x, y: v.y, status: 'benaderen' }).then(() => toast(t('toast.onRecruit', { name: p.player }))).catch(() => { });
  },
  'rec-del': el => remove('recruits', doc('recruits', el.dataset.id)),
  zoom: el => {
    const st = el.dataset.map === 'war' ? WAR.view() : S.map;
    st.span = zoomSpan(st.span * (Number(el.dataset.d) > 0 ? 1.4 : 1 / 1.4));
    render();
  },
  'focus-mode': () => { setFocus(!S.focus); render(); $('[data-act="focus-mode"]')?.focus({ preventScroll: true }); },
  'map-me': () => { const c = meInfo().vills[0] || center(); S.map.cx = c.x; S.map.cy = c.y; S.map.span = detailSpan(); pinReach(c); render(); },
  'copy-xy': el => copyText(xy(Number(el.dataset.x), Number(el.dataset.y))),
  'map-focus': el => {
    const aid = Number(el.dataset.aid), uid = Number(el.dataset.uid);
    const next = aid ? { type: 'ally', aid, label: '[' + (S.idx?.byAid.get(aid)?.tag || aid) + ']' } : uid ? { type: 'player', uid, label: S.idx?.byUid.get(uid)?.player || String(uid) } : null;
    const same = next && S.map.focus && S.map.focus.type === next.type && (next.type === 'ally' ? S.map.focus.aid === aid : S.map.focus.uid === uid);
    S.map.focus = same ? null : next;
    render();
  },
  'map-tribe': el => {
    const tid = Number(el.dataset.tid);
    if (!MAP_TRIBES.includes(tid)) return;
    S.map.focus = S.map.focus?.tid === tid ? null : { type: 'tribe', tid, label: tribeLabel(tid) };
    render();
    $(`[data-act="map-tribe"][data-tid="${tid}"]`)?.focus({ preventScroll: true });
  },
  'map-unfocus': () => { S.map.focus = null; render(); },
  'map-anchor': () => { if (S.map.sel) S.map.anchor = { ...S.map.sel }; render(); },
  'map-unanchor': () => { S.map.anchor = null; render(); },
  'show-all': el => { S.expanded.add(el.dataset.key); render(); },
  'nav-fold': el => {
    const k = el.dataset.id, now = folded();
    store.set('nav.fold', (now.includes(k) ? now.filter(g => g !== k) : [...now, k]).join(',') || null);
    renderNav();
    $(`#tabs [data-act="nav-fold"][data-id="${k}"]`)?.focus();
  },
  'map-full': () => { S.map.big = !S.map.big; render(); requestAnimationFrame(() => $('#map-full')?.focus({ preventScroll: true })); },
  'map-png': () => exportMap().then(() => toast(t('map.pngDone'))).catch(() => toast(t('map.pngFail'), 'err')),
  goto: el => { dlg.open && dlg.close(); S.map.cx = Number(el.dataset.x); S.map.cy = Number(el.dataset.y); S.map.sel = { x: S.map.cx, y: S.map.cy }; pinReach(S.map.sel); S.map.span = Math.min(S.map.span, detailSpan()); if (location.hash !== '#kaart') location.hash = 'kaart'; else render(); },

  'mark-new': () => markForm(S.map.sel),
  'mark-del': el => remove('marks', doc('marks', el.dataset.id)),
  'world-refresh': () => loadWorld(true)
};

const CHG = {
  lang: el => { setLang(el.value); },
  layer: el => { S.map.layers[el.dataset.k] = el.checked ? 1 : 0; store.set('layers', JSON.stringify(S.map.layers)); el.blur(); render(); },
  'map-mode': el => { S.map.mode = MAP_MODES.includes(el.value) ? el.value : 'rel'; saveMapView(); el.blur(); render(); },
  'map-pop': el => { S.map.minPop = Math.max(0, Math.round(Number(el.value) || 0)); saveMapView(); render(); },
  'map-idle': el => { S.map.idleOnly = el.checked; saveMapView(); el.blur(); render(); },
  'map-reach': el => { S.map.reach[el.dataset.k] = Number(el.value); saveMapView(); el.blur(); render(); },
  radius: el => { S.radius = Number(el.value); store.set('radius', S.radius); el.blur(); render(); },
  targets: el => { S.targets[el.dataset.k] = el.value; store.set('targets', JSON.stringify(S.targets)); render(); },
  'rec-status': el => { const r = doc('recruits', el.dataset.id); el.blur(); patch('recruits', r, { status: el.value }).catch(() => { }); },
  step: el => { const s = settings(); el.blur(); write([{ op: 'merge', col: 'settings', id: 'alliance', ifV: s._v, data: { checklist: { ...(s.checklist || {}), [el.dataset.k]: el.checked } } }]).catch(() => render()); }
};

function openMenu(items, bottom) {
  const m = $('#menu');
  m.innerHTML = items.map(([l], i) => `<button type="button" role="menuitem" data-i="${i}">${esc(l)}</button>`).join('');
  m.style.top = bottom ? 'auto' : '';
  m.style.bottom = bottom ? '72px' : '';
  m.hidden = false;
  m.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; m.hidden = true; items[Number(b.dataset.i)][1](); };
  $('button', m).focus();
}

document.addEventListener('click', e => {
  const menu = $('#menu');
  if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('#me-btn,[data-act=more]')) menu.hidden = true;
  const a = e.target.closest('[data-act]');
  if (!a || !A[a.dataset.act]) return;
  if (a.tagName === 'A' && a.dataset.act !== 'goto') return;
  e.preventDefault();
  Promise.resolve(A[a.dataset.act](a)).catch(err=>toast(err.message,'err'));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    $('#menu').hidden = true;
    if (S.focus && !dlg.open && !e.target.closest('dialog')) A['focus-mode']();
    else if (S.view === 'kaart' && S.map.big && !e.target.closest('dialog')) { S.map.big = false; render(); }
    else if (S.view === 'kaart' && S.map.sel && !e.target.closest('input,select,textarea,dialog')) { S.map.sel = null; render(); }
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-act]')) { e.preventDefault(); A[e.target.dataset.act](e.target); }
});
document.addEventListener('change', e => { const el = e.target.closest('[data-chg]'); if (el && CHG[el.dataset.chg]) CHG[el.dataset.chg](el); });
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const k = f.dataset.form;
  if (k === 'setup' || k === 'join' || k === 'link') return gateSubmit(k, f);
  if (k === 'tool') return;
  if (WV.forms[k]) return WV.forms[k](f);
  if (k === 'map-xy') {
    const x = Math.round(Number(f.x.value)), y = Math.round(Number(f.y.value));
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 200 || Math.abs(y) > 200) return toast(t('intel.needXY'), 'err');
    S.map.cx = x; S.map.cy = y; S.map.sel = { x, y }; S.map.span = Math.min(S.map.span, detailSpan());
    pinReach(S.map.sel);
    return render();
  }
  if (k === 'map-go') {
    const q = $('#map-q').value.trim();
    let loc = C.parseXY(q), span = Math.min(S.map.span, detailSpan());
    const tag = q.replace(/^\[|\]$/g, '').toLowerCase();
    const pl = !loc && !/^\[.*\]$/.test(q) && playerByName(q);
    const al = !loc && !pl && tag && S.idx && [...S.idx.byAid.values()].find(a => String(a.tag).toLowerCase() === tag);
    if (pl) {
      const v = pl.cap || pl.villages[0];
      loc = { x: v.x, y: v.y };
      S.map.focus = { type: 'player', uid: pl.uid, label: pl.player };
    } else if (al) {
      // Toon de hele alliantie: het midden en de breedte van haar dorpen.
      const xs = al.villages.map(v => v.x), ys = al.villages.map(v => v.y);
      loc = { x: Math.round((Math.min(...xs) + Math.max(...xs)) / 2), y: Math.round((Math.min(...ys) + Math.max(...ys)) / 2) };
      span = Math.min(401, Math.max(40, (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 8) * 1.15));
      S.map.focus = { type: 'ally', aid: al.aid, label: '[' + al.tag + ']' };
    }
    if (!loc) return toast(t('err.notFound'), 'err');
    S.map.cx = loc.x; S.map.cy = loc.y; S.map.span = span;
    if (!al) { S.map.sel = loc; pinReach(loc); }
    render();
  }
});
$('#me-btn').addEventListener('click', () => A.me());
$('#main').addEventListener('focusout', () => setTimeout(() => {
  if (S.dirty && !S.dragging && !dlg.open && !$('#main').contains(document.activeElement)) { S.dirty = false; render(); }
}, 0));

function route() {
  const old = location.hash.replace('#', '');
  if (Object.hasOwn(MOVED, old)) history.replaceState(null, '', '#' + MOVED[old]);
  const [h, tab = '', sub = ''] = location.hash.replace('#', '').split('/');
  // Privéberichten hebben geen eigen pagina: het gesprek opent boven de pagina waar je bent.
  if (h === 'berichten') { history.replaceState(null, '', '#' + (S.view || 'overzicht') + (S.tab ? '/' + S.tab : '')); DMS.route(tab); if (S.view) return; return route(); }
  const fromTab = !!document.activeElement?.closest?.('.wtabs');
  S.view = VIEW_KEYS.some(([k]) => k === h) ? h : 'overzicht';
  S.tab = tab; S.sub = sub;
  if (S.view !== 'kaart') S.map.big = false;
  if (S.focus && !['oorlog','aanvallen'].includes(S.view)) setFocus(false);
  $('#menu').hidden = true;
  render();
  if (fromTab) $('.wtabs [aria-current]')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (CLOUD && !DEMO && S.booted) sync();
  if (S.booted && ['coalitie','verdediging','aanvallen','eindspel'].includes(S.view)) CO.load();
}
window.addEventListener('hashchange', route);

const T = installTeam({S,V,A,CHG,$,$$,store,api,esc,icon,N,avatar,list,doc,role,me,isLead,canEdit,canCreate,settings,members,meInfo,mname,tz,cd,when,xy,todayStr,dateLabel,ago,unitName,troopText,
  firstRows,add,write,patch,remove,openForm,fld,opt,toast,render,rerender,feedItems,openDefense,openOps,openReqs,partTimes,myTasks,pending,goalsHTML,stepsHTML,mapBox,villageSelect,pickVillage,annForm,taskForm,copyText,helpFor,targetLabel,booked});
const CO = installCoalition({S,V,A,CHG,$,esc,icon,N,avatar,api,store,toast,render,rerender,openForm,fld,opt,confirmBox,copyText,
  when,cd,xy,mapGo,game,sendBtn,tz,role,me,isLead,dateLabel,ago,list,helpForm,joinForm,partTimes,helpValue,replyTag,enabled:!!CLOUD,demo:DEMO});
const WV = installWorld({S,V,A,CHG,$,esc,icon,N,list,add,remove,canCreate,canEdit,settings,relations,mapGo,xy,dateLabel,toast,render,meInfo,activityTag,when,tabNav,pageTab,reportHTML:T.reportHTML});
const TV = installTools({S,V,A,$,esc,N,settings,me,meInfo,tz,when,cd,xy,mapGo,unitArt,openDefense,opForm,canCreate,render,list,booked,sendBtn});
const ART = installArtefacts({S,A,CHG,esc,N,list,doc,add,patch,write,remove,canCreate,canEdit,members,mname,settings,relations,mapGo,xy,openForm,fld,opt,toast,opForm,game,avatar,render});
const dashboard = {S,V,A,CHG,$,$$,store,esc,icon,N,list,doc,write,add,patch,remove,canCreate,canEdit,settings,relations,mapGo,xy,when,tz,
  openForm,fld,opt,confirmBox,toast,render,meInfo,members,mname,activityTag,game,copyText,role,me,cd,CO,helpValue,openDefense,openOps};
const DUALS = installDuals({...dashboard,api,enabled:!!CLOUD && !DEMO});
// Pushmeldingen horen bij de online versie. Het venster toont ze samen met de meldingen in een open dashboard.
const PUSH = installPush({...dashboard,api,store,demo:DEMO,cloud:!!CLOUD});
if (PUSH.enabled) A.reminders = async () => { try { await PUSH.load(); T.reminderForm(PUSH); } catch (e) { toast(e.message,'err'); } };
const DMS = installDm({...dashboard,avatar,todayStr,dateLabel});
T.dms = DMS;
const COORD = installCoordination({...dashboard,partTimes,todayStr});
const PLANS = installPlans({...dashboard,opForm,villageSelect,pickVillage,unitSelect,unitOf,timingFields,tsInput});
const FARMS = installFarms({...dashboard,exportsButton:COORD.exportsButton});
const PROVISION = installProvision(dashboard);
const PERF = installPerformance({...dashboard,partTimes,tribeOfMember,avatar});
const THREATS = installThreats({...dashboard,gapText,defForm,helpForm,intelRow,intelSummary,intelForm});
const FOES = installFoes({...dashboard,firstRows,ago,dateLabel,intelRow,intelForm});
const LINK = installAccountLink(dashboard);
T.link = LINK;
const SIT = installSitters(dashboard);
T.sitters = SIT;
const LEAVE = installLeave({...dashboard,avatar,cloud:!!CLOUD,refresh:() => loadWorld(false).then(sync)});
const SET = installSettle(dashboard);
T.settle = SET;
const PLAN = installPlanner({...dashboard,...T.kit,helpFor,targetLabel,troopText,unitName,booked});
T.orders = PLAN;
const STRIKE = installStrike({...dashboard,...T.kit,partTimes,unitName,troopText,sendBtn,waves:WAVES,bookings:PLAN.bookings});
T.strike = STRIKE;
T.roles = installRoles({...dashboard,...T.kit,DIPLO,PLAN,partTimes,gapText,helpFor,cropNow,sitters:SIT,todayStr,dateLabel});
const EG = installEndgame({...dashboard,...T.kit,ago,dateLabel,firstRows,helpUnitField,helpPick,unitFields,villageSelect,pickVillage,annForm});
T.endgame = EG;
const WAR = installWar({...dashboard,...T.kit,EG,partTimes,cropNow,THREATS,PLAN,pace,focusButton});
// Pagina's en hun tabbladen, voor het zoeken.
const pages = () => availableViews().flatMap(([k, l]) => [[k, l], ...(PAGE_TABS[k]?.() || []).slice(1).map(([tab, label]) => [k + '/' + tab, label, l])]);
const FIND = installSearch({...dashboard,pages,renderNav,foes:FOES.people});
const START = installStart({...dashboard,link:LINK,discord:T.discord,cloud:!!CLOUD,enabled:!DEMO});
T.start = START;
installPaste({...dashboard,readReport,provision:PROVISION,link:LINK});
A['world-choice'] = () => {
  openForm({title:t('world.choose'),submit:t('world.load'),body:
    fld('f-world',t('world.host'),`<input name="host" id="f-world" value="${esc($('#g-world').value)}" required maxlength="160" autocomplete="off" spellcheck="false">`,
      t('world.hint'))+
    `<p class="note small">${t('world.note')}</p>`,
    async onSubmit(fd) {
      const w=await api('/api/world-choice',{host:fd.host});
      S.world=w; S.idx=indexWorld(w); S.worldError=''; fillDatalists();
      $('#g-world').value=w.source;$('#world-host').textContent=w.source;
      toast(t('world.loaded',{n:N(w.villages.length)}));
    }});
};
CHG.demo = el => enterDemo(el.value);
async function enterDemo(as) {
  if (syncing) await syncing;
  const r = await api('/api/demo',{as});
  store.set('actor',r.memberId);
  S.token = r.token; S.rev = 0; S.scope = '';
  await sync();
}

// ---------- start ----------
setInterval(tick, 1000);
if (!CLOUD) setInterval(sync,4000);
else if (!DEMO) {
  setInterval(() => { if (!document.hidden && since(syncedAt) >= pace()) sync(); },1000);
  setInterval(() => { if (!document.hidden && me().approved) loadWorld(false); },1800000);
}
setInterval(() => T.notify(), 15000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    sync();
    if (CLOUD && !DEMO && me().approved && (!S.world || serverNow()-S.world.fetchedAt>1800000)) loadWorld(false);
  }
});
onLang(() => { if (document.body) render(); });
route();
(async () => {
  if (DEMO) await enterDemo(store.get('actor') || 'lea'); else await sync();
  if (CLOUD?.join && me()?.approved) T.joinDiscord(CLOUD.join);
  if (PUSH.enabled && me()?.approved) PUSH.repair();
  if (!CLOUD) await loadWorld(false);
})();
}
