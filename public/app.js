import * as C from './calc.js';
import { ROLES, LEADS, allowed, editable } from './policy.js';
import { installTeam } from './team.js';
import { unitArt } from './unit-art.js';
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
  rapport: '<path d="M3 20h18M5 16v-4m6 4V8m6 8V5M4 8l6-5 5 1 5-2"/>',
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
  dicht: '<path d="M6 6l12 12M18 6L6 18"/>',
  kopie: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'
};
const icon = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;

const RES = [['wood', 'Hout'], ['clay', 'Klei'], ['iron', 'IJzer'], ['crop', 'Graan']];
const KINDS = { onbekend: 'Onbekend', nep: 'Waarschijnlijk nep', echt: 'Echte aanval', kata: 'Katapulten', verovering: 'Veroveringspoging' };
const NEEDS = { def: 'Verdediging', graan: 'Graan', beide: 'Verdediging en graan' };
const WAVES = { opruimen: 'Opruimen', kata: 'Katapulten', verovering: 'Verovering', nep: 'Nep' };
const DIPLO = { bondgenoot: ['Bondgenoten', 'var(--ally)'], nap: ['Niet-aanvalspact', 'var(--nap)'], vijand: ['Vijanden', 'var(--alarm)'], gesprek: ['In gesprek', 'var(--muted)'] };
const STATUS = { actief: 'Actief', weg: 'Even weg', vakantie: 'Vakantie' };
const CLAIMT = { '15c': '15-graan', '9c': '9-graan', '7c': '7-graan', normaal: 'Gewone vallei', anders: 'Anders' };
const MARKT = { doel: 'Doel', gevaar: 'Gevaar', oase: 'Oase', notitie: 'Notitie' };
const METRICS = { pop: 'Inwoners van alle leden', members: 'Aantal leden', villages: 'Aantal dorpen', donation:'Bijdragen aan de alliantie', custom: 'Zelf bijhouden' };
const STEPS = [
  ['emb3', 'Ambassade op niveau 3 in je hoofddorp', 'Nodig om een alliantie op te richten.'],
  ['name', 'Naam en tag kiezen', 'Kort, herkenbaar en nog vrij op deze wereld.'],
  ['found', 'Alliantie oprichten in de ambassade', 'Zet daarna het alliantie-id in de instellingen van deze tool.'],
  ['code', 'Toegangscode van deze tool delen met de eerste leden', 'Via een bericht in het spel, niet in het openbare forum.'],
  ['rights', 'Rechten in het spel geven aan diplomaat en aanvalsleider', 'Zelfde rollen als hier in de tool.'],
  ['rules', 'Afspraken op het prikbord zetten', 'Bijvoorbeeld: wanneer melden, hoe snel helpen, niet farmen bij leden.'],
  ['naps', "Buren benaderen voor NAP's", 'Rust aan de randen geeft ruimte om te groeien.'],
  ['grow', 'Ambassade verder uitbouwen', 'Elk niveau geeft ruimte aan drie extra leden, tot 60.']
];

// ---------- toestand ----------
const S = {
  token: CLOUD ? (DEMO ? null : 'account') : store.get('token'), me: null, rev: 0, docs: {}, booted: false, online: true,
  world: null, idx: null, view: 'overzicht', dirty: false,
  map: { cx: 0, cy: 0, span: 60, sel: null, centered: false, layers: { ours: 1, ally: 1, nap: 1, enemy: 1, other: 1, natar: 1, claims: 1, marks: 1 } },
  mini: { cx: 0, cy: 0, span: 46 },
  radius: Number(store.get('radius')) || 25
};
try { Object.assign(S.map.layers, JSON.parse(store.get('layers') || '{}')); } catch { }

const list = c => Object.entries(S.docs[c] || {}).map(([id, d]) => ({ ...d.data, id, _v: d.v }));
const doc = (c, id) => { const d = S.docs[c] && S.docs[c][id]; return d ? { ...d.data, id, _v: d.v } : null; };
const settings = () => doc('settings', 'alliance') || {};
const tz = () => Number(settings().tzOffset) || 0;
const me = () => doc('members', S.me) || {};
const role = () => me().role || 'lid';
const isLead = () => LEADS.includes(role());
const canCreate = c => allowed(c, role());
const canEdit = (c,d) => editable(c,role(),S.me,d);
const when = ms => C.fmtWhen(ms, tz());
const cd = (ms, past) => `<span class="num" data-cd="${Number(ms)}"${past ? ` data-past="${esc(past)}"` : ''}>${esc(C.fmtDuration((ms - Date.now()) / 1000))}</span>`;
const xy = (x, y) => C.fmtXY({ x, y });
function game(type,x,y) {
  const url = C.gameLink(S.gameHost,type,x,y);
  const title = {tile:'Veld in Travian',market:'Marktplaats',rally:'Verzamelplaats'}[type];
  return url ? `<a class="btn small game-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="Opent ${esc(S.gameHost)} met ${xy(x,y)}. Controleer en bevestig zelf in het spel.">${title} ↗</a>` : '';
}
const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const hue = n => { let h = 0; for (const ch of String(n)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const avatar = n => `<span class="av" style="background:hsl(${hue(n)} 42% 38%)">${esc(initials(n))}</span>`;
function ago(ms) {
  if (!ms) return '–';
  const s = (Date.now() - ms) / 1000;
  if (s < 600) return 'nu';
  if (s < 3600) return Math.round(s / 60) + ' min';
  if (s < 86400) return Math.round(s / 3600) + ' u';
  return Math.round(s / 86400) + ' d';
}
function dateLabel(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
  if (!m) return '';
  return Number(m[3]) + ' ' + ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][Number(m[2]) - 1];
}
function todayStr() { return C.toLocalInput(Date.now(),tz()).slice(0,10); }

// ---------- server ----------
async function api(path, body) {
  if (CLOUD) return CLOUD.api(path,body);
  const r = await fetch((DEMO ? '/demo' : '') + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  let j = {};
  try { j = await r.json(); } catch { }
  if (!r.ok) { const e = new Error(j.error || 'Er ging iets mis (' + r.status + ').'); e.status = r.status; throw e; }
  return j;
}

async function write(ops, quiet, joinCode) {
  try {
    const r = await api('/api/write', { ops, joinCode });
    if (syncing) await syncing;
    await sync();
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
  if (!d || !await confirmBox('Verwijderen?', text || 'Dit verdwijnt voor iedereen.', 'Verwijderen')) return;
  try {
    await write([{ op: 'delete', col, id: d.id, ifV: d._v }]);
    toast('Verwijderd.');
  } catch { }
}

let syncing = null;
function sync() {
  if (!S.token) return Promise.resolve();
  if (syncing) return syncing;
  const token = S.token;
  syncing = (async () => {
    try {
      const r = await api('/api/sync?since=' + S.rev + '&scope=' + encodeURIComponent(S.scope || ''));
      if (token !== S.token) return;
      if (r.reset) {
        if (S.booted) {
          if (dlg.open) dlg.close();
          $('#menu').hidden = true;
          S.channel = 'alliantie';
          S.drafts = {};
        }
        S.docs = {}; S.activity = [];
      }
      S.me = r.me; S.scope = r.scope; S.legacy=!r.scope;
      if (r.activity) S.activity = r.activity;
      const chatChanged=!!r.discordChat!==!!S.discordChat || (r.discordPending || 0)!==(S.discordPending || 0);
      S.discordPending=r.discordPending || 0;
      S.discordChat=!!r.discordChat;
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
        if (r.reset) render(); else rerender();
        if (CLOUD && r.reset && me().approved && !S.world) loadWorld(false);
        T.notify(Date.now(),true);
      }
    } catch (e) {
      if (token !== S.token) return;
      if (CLOUD && !DEMO && [401,402,403].includes(e.status)) { location.replace('/account/'); return; }
      if (e.status === 401) { logout(true); return; }
      if (CLOUD && !S.booted) {
        $('#main').innerHTML = '<section class="band"><div class="empty"><b>Het laden is mislukt</b>We proberen het opnieuw. <a href="/account/">Terug naar je account</a></div></section>';
      }
      if (!e.status && !(e instanceof TypeError && e.message.includes('fetch'))) console.error(e);
      if (S.online) { S.online = false; renderNav(); toast('Geen verbinding met de server. Ik probeer het opnieuw.', 'err'); }
    } finally { syncing = null; }
  })();
  return syncing;
}

async function loadWorld(refresh) {
  if (S.loadingWorld) return;
  S.loadingWorld = true;
  try {
    const w = await api('/api/world' + (refresh ? '?refresh=1' : ''));
    if (w.unavailable) throw new Error(w.warning);
    if (!S.token && $('#g-world') && $('#g-world').value!==w.source) { S.loadingWorld=false;return; }
    S.world = w;
    S.worldError = w.warning;
    S.idx = indexWorld(w);
    fillDatalists();
    if (refresh) toast(w.warning || 'Laatste beschikbare kaart geladen.',w.warning ? 'err' : '');
  } catch (e) {
    S.worldError = e.message;
    if (refresh) toast(e.message, 'err');
  }
  S.loadingWorld=false;
  if (S.booted) rerender();
}

function indexWorld(w) {
  const byUid = new Map(), byXY = new Map(), byAid = new Map(), byName = new Map();
  for (const a of w.villages) {
    const [x, y, tid, vid, name, uid, player, aid, tag, pop, cap] = a;
    const v = { x, y, tid, vid, name, uid, player, aid, tag, pop, cap };
    byXY.set(x + '|' + y, v);
    let p = byUid.get(uid);
    if (!p) { p = { uid, player, tid, aid, tag, pop: 0, villages: [] }; byUid.set(uid, p); byName.set(String(player).toLowerCase(), p); }
    p.pop += pop;
    p.villages.push(v);
    if (cap) p.cap = v;
    if (aid) {
      let al = byAid.get(aid);
      if (!al) { al = { aid, tag, pop: 0, players: new Set(), villages: [] }; byAid.set(aid, al); }
      al.pop += pop; al.players.add(uid); al.villages.push(v);
    }
  }
  return { byUid, byXY, byAid, byName };
}

function fillDatalists() {
  let dl = $('#dl-players');
  if (!dl) { dl = document.createElement('datalist'); dl.id = 'dl-players'; document.body.append(dl); }
  const names = S.idx ? [...S.idx.byUid.values()].filter(p => p.tid !== 5).map(p => p.player).sort((a, b) => a.localeCompare(b)) : [];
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
const mname = id => { const m = doc('members', id); return m ? m.name : 'Oud lid'; };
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
  return v => {
    if (uids.has(v.uid)) return v.uid === myUid ? 'me' : 'ours';
    if (ownAid && v.aid === ownAid) return 'ours';
    if (v.tid === 5) return 'natar';
    const st = (v.aid && byAid.get(v.aid)) || (v.tag && byTag.get(String(v.tag).toLowerCase()));
    return st === 'bondgenoot' ? 'ally' : st === 'nap' ? 'nap' : st === 'vijand' ? 'enemy' : 'other';
  };
}

function openDefense() {
  const now = Date.now();
  return list('defense').filter(d => d.status !== 'gesloten' && d.arrival > now - 30 * 60000).sort((a, b) => a.arrival - b.arrival);
}
function openOps() {
  const now = Date.now();
  return list('ops').filter(o => o.status !== 'afgerond' && o.landing > now - 60 * 60000).sort((a, b) => a.landing - b.landing);
}
function openReqs() { return list('resreq').filter(r => r.status !== 'klaar').sort((a, b) => (a.deadline || 9e15) - (b.deadline || 9e15)); }
function myTasks() { return list('tasks').filter(t => !T.completed(t,S.me) && (t.assignee === S.me || t.assignee === 'iedereen')); }
function pending() { return list('members').filter(m => !m.approved); }

function partTimes(op, p) {
  const sec = C.estimateTrip(C.dist({ x: p.fx, y: p.fy }, { x: op.tx, y: op.ty }),p,settings().worldSpeed || 1);
  return { sec, landing: op.landing + (p.offset || 0) * 1000, send: op.landing + (p.offset || 0) * 1000 - sec * 1000, d: C.dist({ x: p.fx, y: p.fy }, { x: op.tx, y: op.ty }) };
}

function badges() {
  return {
    verdediging: openDefense().length,
    aanvallen: openOps().length,
    leden: role() === 'leider' ? pending().length : 0,
    discord:role()==='leider'?S.discordPending || 0:0,
    grondstoffen: openReqs().length,
    prikbord: myTasks().length + T.unread().length, overleg: T.newMessages()
  };
}

// ---------- weergave ----------
const VIEWS = [
  ['overzicht','Overzicht'],['agenda','Agenda'],['prikbord','Prikbord'],['overleg','Overleg'],
  ['verdediging','Verdediging'],['aanvallen','Aanvallen'],['troepen','Troepen'],['kaart','Kaart'],
  ['leden','Leden'],['grondstoffen','Grondstoffen'],['diplomatie','Diplomatie'],['doelen','Doelen'],['rapport','Dagrapport'],['discord','Discord'],['beheer','Logboek']
];
const availableViews = () => VIEWS.filter(([k]) => (!CLOUD || k!=='discord') && (k !== 'beheer' || role() === 'leider'));
const BOTTOM = ['overzicht','agenda','verdediging','overleg'];
const V = {};

function renderHeader() {
  const s = settings(), m = me();
  $('#b-tag').textContent = s.tag || 'Alliantie';
  $('#b-name').textContent = s.name || 'Hoofdkwartier';
  document.title = (s.tag ? s.tag + ' · ' : '') + (CLOUD ? 'Allytact' : 'Alliantie-hoofdkwartier');
  const btn = $('#me-btn');
  btn.hidden = !S.token || !m.name;
  $('#me-name').textContent = m.name || '';
  $('#me-role').textContent = ROLES[m.role] || '';
  $('#me-av').innerHTML = avatar(m.name);
  document.body.classList.toggle('inside',!!m.approved);
  $('#demo-tools').innerHTML = DEMO && m.approved ? `<select id="demo-role" aria-label="Demorol" data-chg="demo">${[['lea','Leider'],['luna','Lid'],['max','Aanvalsleider'],['ida','Verdedigingsleider'],['finn','Diplomaat']].map(([id,l]) => opt(id,'Demo · '+l,S.me)).join('')}</select><a href="/">Sluit demo</a>` : CLOUD && m.approved ? '<a href="/account/">Mijn account</a>' : '';
  $('#crumb').textContent = m.approved ? (availableViews().find(([k]) => S.view === k)?.[1] || 'Overzicht') : '';
}

function renderNav() {
  const show = S.token && me().approved;
  const b = show ? badges() : {};
  $('#tabs').innerHTML = show ? availableViews().map(([k,l],i) =>
    (i%4 === 0 && i < 12 ? `<small>${['Hoofdkwartier','Operaties','Alliantie'][i/4]}</small>` : '') +
    `<a href="#${k}"${S.view === k ? ' aria-current="page"' : ''}>${icon(k)}${l}${b[k] ? ` <span class="badge" aria-label="${b[k]} open">${b[k]}</span>` : ''}</a>`).join('') : '';
  $('#rail-bottom').innerHTML = show ? `${role() === 'leider' ? `<button type="button" data-act="settings">${icon('instellingen')}Instellingen</button>` : ''}
    <div class="server-label${S.online ? '' : ' offline'}"><i></i>${S.online ? (DEMO ? 'Oefenwereld' : CLOUD ? 'Allytact' : 'Lokale server') : 'Geen verbinding'}</div>` : '';
  const rest = availableViews().filter(([k]) => !BOTTOM.includes(k)).reduce((s, [k]) => s + (b[k] || 0), 0);
  $('#bottom').innerHTML = show ? BOTTOM.map(k => `<a href="#${k}"${S.view === k ? ' aria-current="page"' : ''}>${icon(k)}${VIEWS.find(v => v[0] === k)[1]}${b[k] ? `<span class="badge">${b[k]}</span>` : ''}</a>`).join('') +
    `<button type="button" data-act="more"${BOTTOM.includes(S.view) ? '' : ' aria-current="page"'}>${icon('meer')}Meer${rest ? `<span class="badge">${rest}</span>` : ''}</button>` : '';
}

function render() {
  renderHeader();
  renderNav();
  if (!S.token) return renderGate();
  if (!S.booted) return;
  if (!me().approved) return renderWaiting();
  if (!availableViews().some(([k]) => k === S.view)) S.view = 'overzicht';
  const fn = V[S.view] || V.overzicht;
  const opened = new Set($$('details[open]').map(d => d.dataset.key).filter(Boolean));
  $('#main').innerHTML = (S.legacy?olderServer():'') + fn();
  for (const d of $$('details[data-key]')) d.open = opened.has(d.dataset.key);
  for (const t of $$('table.stack')) {
    if (!t.tHead) continue;
    const labels = [...t.tHead.rows[0].cells].map(th => th.textContent);
    for (const row of $$('tbody tr',t)) {
      let i=0;
      for (const cell of row.cells) {cell.dataset.l=labels[i] || '';i+=cell.colSpan;}
    }
  }
  T.mounted();
  mountMaps();
  tick();
}

function rerender() {
  const a = document.activeElement;
  if (a?.id === 'chat-text' && S.view === 'overleg') { T.refreshChat(); renderNav(); return; }
  if ((a && $('#main').contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) || S.dragging) {
    S.dirty = true; renderHeader(); renderNav(); return;
  }
  render();
}

function tick() {
  const now = Date.now();
  $('#clock').textContent = C.fmtClock(now, tz());
  if (S.booted && me().approved && (!S.lastMinute || S.lastMinute !== Math.floor(now/60000))) {
    const previous = S.lastMinute;
    S.lastMinute = Math.floor(now/60000);
    if (previous && !dlg.open && ['overzicht','agenda','verdediging','aanvallen','overleg'].includes(S.view)) rerender();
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
  const out = [], now = Date.now(), resp = list('defense_resp');
  for (const d of openDefense()) {
    const helpers = resp.filter(r => r.callId === d.id).length;
    out.push({ cls: 'alarm', ic: 'verdediging', href: '#verdediging', t: d.arrival, title: `Aanval op ${d.vName || 'dorp'} ${xy(d.x, d.y)}`, sub: `${mname(d.memberId)} · ${KINDS[d.kind] || 'Onbekend'} · ${helpers ? helpers + (helpers === 1 ? ' helper' : ' helpers') : 'nog geen hulp'}`, small: when(d.arrival), past: 'nu' });
  }
  const parts = list('ops_part');
  for (const o of openOps()) {
    const pending = parts.filter(p => p.opId === o.id && p.memberId === S.me && !p.sent);
    if (pending.length) for (const mine of pending) {
      const t = partTimes(o, mine);
      out.push({ ic: 'aanvallen', href: '#aanvallen', t: t.send, title: `Vertrek voor ${o.name}`, sub: `${mine.unit || 'troepen'} uit ${mine.fromName || xy(mine.fx, mine.fy)} · landing ${C.fmtClock(t.landing, tz())}`, small: 'vertrek ' + when(t.send), past: 'te laat' });
    } else {
      const n = parts.filter(p => p.opId === o.id).length;
      out.push({ ic: 'aanvallen', href: '#aanvallen', t: o.landing, title: `Operatie ${o.name}`, sub: `Doel ${o.target || ''} ${xy(o.tx, o.ty)} · ${n} ${n === 1 ? 'deelnemer' : 'deelnemers'}`, small: 'landing ' + when(o.landing), past: 'geland' });
    }
  }
  const pl = list('respledge');
  for (const r of openReqs()) {
    const need = RES.reduce((s, [k]) => s + (Number(r[k]) || 0), 0);
    const got = pl.filter(p => p.reqId === r.id).reduce((s, p) => s + RES.reduce((a, [k]) => a + (Number(p[k]) || 0), 0), 0);
    out.push({ ic: 'grondstoffen', href: '#grondstoffen', t: r.deadline || null, title: `Grondstoffen voor ${mname(r.memberId || r.by)}`, sub: `${N(got)} van ${N(need)} toegezegd${r.reason ? ' · ' + r.reason : ''}`, small: r.deadline ? 'uiterlijk ' + when(r.deadline) : 'zonder haast' });
  }
  // Verouderde opgaven tellen niet mee in hulpvoorstellen. Herinner het lid zelf eraan.
  const mineStale = list('troops').filter(r => r.memberId === S.me && r.available && now - (r.upd || r.at) > 48 * 3600000);
  if (mineStale.length && me().status === 'actief') out.push({ ic: 'troepen', href: '#troepen', t: null, title: 'Werk je troepen bij', sub: mineStale.length === 1 ? (mineStale[0].vName || 'Eén dorp') + ' is ouder dan 48 uur en telt niet mee bij hulp' : mineStale.length + ' dorpen zijn ouder dan 48 uur en tellen niet mee bij hulp', small: 'Troepen' });
  for (const t of myTasks()) out.push({ ic: 'taak', href: '#prikbord', t: null, title: t.title, sub: t.assignee === 'iedereen' ? 'Taak voor iedereen' : 'Jouw taak', small: t.due ? 'voor ' + dateLabel(t.due) : '' });
  if (role() === 'leider' && pending().length) out.push({ ic: 'leden', href: '#leden', t: null, title: `${pending().length} ${pending().length === 1 ? 'speler wacht' : 'spelers wachten'} op toelating`, sub: 'Bekijk ze bij Leden', small: '' });
  return out;
}

// ---------- verdediging ----------
V.verdediging = () => {
  const open = openDefense();
  const closed = list('defense').filter(d => !open.includes(d) && !open.some(o => o.id === d.id)).sort((a, b) => b.arrival - a.arrival).slice(0, 15);
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>Verdediging</h1><button class="btn" type="button" data-act="paste-incoming">Meldingen plakken</button><button class="btn alarm" type="button" data-act="def-new">${icon('verdediging')}Aanval melden</button>
    <p>Meld een inkomende aanval zodra je hem ziet. Leden geven aan wat ze sturen; de tool rekent uit of het op tijd aankomt.</p></div>
    <div class="grid2">${open.length ? open.map(callHTML).join('') : `<div class="empty"><b>Geen inkomende aanvallen gemeld</b>Zie je een aanval in je verzamelplaats? Meld hem hier, ook als je denkt dat het nep is.</div>`}</div>
    ${closed.length ? `<details style="margin-top:22px"><summary class="btn quiet">Afgelopen oproepen (${closed.length})</summary><div class="grid2" style="margin-top:12px">${closed.map(callHTML).join('')}</div></details>` : ''}
  </div></section>`;
};

function callHTML(d) {
  const now = Date.now(), resp = list('defense_resp').filter(r => r.callId === d.id).sort((a, b) => a.eta - b.eta);
  const done = d.status === 'gesloten' || d.arrival < now - 30 * 60000;
  const end = Math.max(d.arrival, ...resp.map(r => r.eta || 0)) + 1;
  const span = Math.max(60000, end - now);
  const pos = t => Math.min(97, Math.max(3, ((t - now) / span) * 94 + 3));
  const tl = done ? '' : `<div class="tl" aria-hidden="true"><div class="axis"></div><span class="mk now">nu</span>
    <span class="mk hit" style="left:${pos(d.arrival)}%"><i></i></span>
    ${resp.map(r => `<span class="mk ${r.eta > d.arrival ? 'late' : ''}" style="left:${pos(r.eta)}%" title="${esc(mname(r.memberId || r.by))}">${esc(initials(mname(r.memberId || r.by)))}<i></i></span>`).join('')}</div>`;
  const rows = resp.map(r => {
    const diff = (d.arrival - r.eta) / 1000;
    const ok = diff >= 0;
    const st = ok ? `<span class="tag ally">op tijd, ${C.fmtDuration(diff)} eerder</span>` : `<span class="tag alarm">${C.fmtDuration(-diff)} te laat</span>`;
    const mine = (r.memberId || r.by) === S.me || canEdit('defense_resp',r);
    return `<tr class="${mine ? 'mine' : ''}"><td><div class="who">${avatar(mname(r.memberId || r.by))}${esc(mname(r.memberId || r.by))}</div></td><td>${unitLabel(r.unit, r.memberId || r.by, r.troops || r.unit)}<br>${r.units || r.crop ? N(r.units || 0)+' verdedigers · '+N(r.crop || 0)+' graan<br>' : ''}${(p => p.defInf || p.defCav ? `<span class="small">${N(p.defInf)} def inf · ${N(p.defCav)} def cav</span><br>` : '')(C.helpPoints(r, tribeOfMember(r.memberId || r.by)))}<span class="muted small">uit ${esc(r.fromName || '')} ${xy(r.fx, r.fy)}</span></td>
      <td>${r.sent ? 'aankomst ' + esc(C.fmtClock(r.eta, tz())) : 'stuurt om ' + esc(C.fmtClock(r.sendAt, tz()))}<br>${st}</td>
      <td class="r">${mine && !r.sent ? `<button class="btn small" type="button" data-act="resp-sent" data-id="${r.id}">Verstuurd</button>` : r.sent ? '<span class="tag dim">verstuurd</span>' : ''}${canEdit('defense_resp', r) ? ` <button class="btn small quiet" type="button" data-act="resp-del" data-id="${r.id}">Weg</button>` : ''}</td></tr>`;
  }).join('');
  const vs = d.vs || 'mix', timely = resp.filter(r => r.eta <= d.arrival && (r.sent || r.sendAt >= now));
  const targets = [d.needDef > 0 ? [defLabel(vs),d.needDef,r => helpValue(r,vs)] : d.needUnits > 0 ? ['Verdedigers',d.needUnits,r => r.units || 0] : null,
    d.needCrop > 0 ? ['Graan',d.needCrop,r => r.crop || 0] : null].filter(Boolean);
  const coverage = targets.map(([label,target,value]) => {
    const total = timely.reduce((n,r) => n + value(r),0);
    const sent = timely.filter(r => r.sent).reduce((n,r) => n + value(r),0);
    return `<div class="goal"><div class="gt"><b>${label}</b><span>${N(total)} / ${N(target)}</span></div><div class="meter"><i style="width:${Math.min(100,total*100/target)}%"></i></div><small>${N(sent)} verstuurd · ${N(Math.max(0,target-total))} nog nodig voor tijdige aankomst</small></div>`;
  }).join('');
  const mayEdit = canEdit('defense', d) || d.memberId === S.me;
  return `<article class="call">
    <div class="call-head ${done ? 'calm' : ''}"><div><h3>${esc(d.vName || 'Dorp')} ${xy(d.x, d.y)}</h3><p>${esc(mname(d.memberId))} · ${esc(KINDS[d.kind] || 'Onbekend')}${d.waves ? ' · ' + Number(d.waves) + (Number(d.waves) === 1 ? ' golf' : ' golven') : ''}</p></div>
    <div class="big">${done ? 'voorbij' : cd(d.arrival, 'nu')}<small>${esc(when(d.arrival))}</small></div></div>
    <div class="call-body">
      <div class="facts"><span>Aanvaller <b>${esc(d.attacker || 'onbekend')}</b>${d.ax != null && d.ay != null && d.ax !== '' ? ' ' + xy(d.ax, d.ay) : ''}</span><span>Nodig <b>${esc(NEEDS[d.need] || 'Verdediging')}</b></span>${d.vs && d.vs !== 'mix' ? `<span>Aanval met <b>${d.vs === 'inf' ? 'infanterie' : 'cavalerie'}</b></span>` : ''}</div>
      ${d.note ? `<div class="note">${esc(d.note)}</div>` : ''}
      ${coverage}${done?'':T.helpPanel(d)}${tl}
      ${resp.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Helper</th><th>Stuurt</th><th>Tijd</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : done ? '' : '<p class="muted">Nog niemand heeft hulp toegezegd.</p>'}
      <div class="row" style="margin-top:12px">${done ? '' : `<button class="btn primary" type="button" data-act="def-help" data-id="${d.id}">Ik stuur hulp</button>`}
      ${done?'':`<button class="btn small" type="button" data-act="copy-call" data-id="${d.id}">${icon('kopie')}Hulpbericht</button>`}
      ${game('tile',d.x,d.y)}${done ? '' : game('rally',d.x,d.y)}${!done && d.need !== 'def' ? game('market',d.x,d.y) : ''}
      ${!done && ['leider','verdedigingsleider'].includes(role()) ? delegateButton('defense',d.id,'Hulp noteren') : ''}
      ${mayEdit ? `<button class="btn" type="button" data-act="def-edit" data-id="${d.id}">Bewerken</button>${done ? '' : `<button class="btn quiet" type="button" data-act="def-close" data-id="${d.id}">Afsluiten</button>`}<button class="btn quiet" type="button" data-act="def-del" data-id="${d.id}">Verwijderen</button>` : ''}</div>
    </div></article>`;
}

// ---------- aanvallen ----------
V.aanvallen = () => {
  const open = openOps();
  const past = list('ops').filter(o => !open.some(x => x.id === o.id)).sort((a, b) => b.landing - a.landing).slice(0, 10);
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>Aanvallen</h1>${canCreate('ops') ? `<button class="btn primary" type="button" data-act="op-new">${icon('plus')}Nieuwe operatie</button>` : ''}
    <p>Plan meerdere golven per speler. Per golf kies je een dorp, snelheid en vertraging ten opzichte van de eerste landing. Verstuur elke golf zelf in het spel.</p></div>
    <div class="stack-sm">${open.length ? open.map(opHTML).join('') : `<div class="empty"><b>Geen operaties gepland</b>${canCreate('ops') ? 'Plan er een met een doel en een landingstijd.' : 'De aanvalsleider plant ze hier.'}</div>`}</div>
    ${past.length ? `<details style="margin-top:22px"><summary class="btn quiet">Eerdere operaties (${past.length})</summary><div class="stack-sm" style="margin-top:12px">${past.map(opHTML).join('')}</div></details>` : ''}
  </div></section>`;
};

// Klein portret naast een opgeslagen eenheidsnaam, zoals bij golven en hulp.
function unitLabel(name, memberId, text = name) {
  const u = C.findUnit(name, Number(members().find(m => m.id === memberId)?.tribe) || 0);
  return u ? `<span class="unit-inline">${unitArt(u.tribe, u.i, 'unit-art unit-art-xs')}<span>${esc(text || '')}</span></span>` : esc(text || '');
}

// Volk met het heldenportret als embleem.
function tribeBadge(t) {
  if (!t) return '–';
  return C.PLAYABLE.includes(Number(t)) ? `<span class="unit-inline">${unitArt(Number(t), 'hero', 'unit-art unit-art-xs')}<span>${esc(C.tribeName(t))}</span></span>` : esc(C.tribeName(t));
}

function opHTML(o) {
  const done = o.status === 'afgerond' || o.landing < Date.now() - 3600000;
  const parts = list('ops_part').filter(p => p.opId === o.id).map(p => ({ ...p, ...partTimes(o, p) })).sort((a, b) => a.send - b.send);
  const mine = parts.find(p => p.memberId === S.me && !p.sent);
  const rows = parts.map(p => `<tr class="${p.memberId === S.me ? 'mine' : ''}"><td><div class="who">${avatar(mname(p.memberId))}${esc(mname(p.memberId))}</div></td>
    <td>${esc(p.fromName || '')} ${xy(p.fx, p.fy)}</td><td>${unitLabel(p.unit, p.memberId)}${p.troops ? `<br><span class="muted small">${esc(p.troops)}</span>` : ''}</td><td>${esc(WAVES[p.wave] || '')} +${Number(p.offset || 0)}s<br><small>${esc(when(p.landing))}</small></td>
    <td class="r num">${C.fmtDuration(p.sec)}</td><td class="r num"><b>${esc(when(p.send))}</b><br><span class="muted small">${p.sent ? 'verstuurd' : cd(p.send, 'te laat')}</span></td>
    <td class="r">${canEdit('ops_part',p) && !p.sent && !done ? `<button class="btn small" type="button" data-act="part-sent" data-id="${p.id}">Verstuurd</button>` : ''}${canEdit('ops_part', p) ? ` <button class="btn small quiet" type="button" data-act="part-del" data-id="${p.id}">Weg</button>` : ''}</td></tr>`).join('');
  return `<article class="call">
    <div class="call-head ${done ? 'calm' : 'op'}"><div><h3>${esc(o.name)}</h3><p>Doel ${esc(o.target || '')} ${xy(o.tx, o.ty)} · ${o.kind === 'nep' ? 'nepaanval' : o.kind === 'mix' ? 'echt en nep' : 'echte aanval'}</p></div>
    <div class="big">${done ? 'afgerond' : cd(o.landing, 'geland')}<small>landing ${esc(when(o.landing))}</small></div></div>
    <div class="call-body">
      ${o.note ? `<div class="note">${esc(o.note)}</div>` : ''}
      ${mine && !done ? `<div class="calc ${mine.send < Date.now() && !mine.sent ? 'late' : ''}">Jouw vertrek: <b>${esc(when(mine.send))}</b> (${mine.sent ? 'verstuurd' : 'over ' + cd(mine.send, 'te laat')}) met ${esc(mine.unit)} uit ${esc(mine.fromName || xy(mine.fx, mine.fy))}.</div>` : ''}
      ${parts.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Speler</th><th>Uit</th><th>Traagste eenheid</th><th>Golf</th><th class="r">Looptijd</th><th class="r">Vertrek</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">Nog geen deelnemers.</p>'}
      <div class="row" style="margin-top:12px">${!done ? `<button class="btn primary" type="button" data-act="op-join" data-id="${o.id}">${parts.some(p => p.memberId===S.me) ? "Extra golf" : "Ik doe mee"}</button>` : ''}
      ${parts.length ? `<button class="btn" type="button" data-act="op-copy" data-id="${o.id}">${icon('kopie')}Kopieer schema</button>` : ''}
      ${game('tile',o.tx,o.ty)}${done?'':game('rally',o.tx,o.ty)}
      ${!done && canEdit('ops',o) ? delegateButton('ops',o.id,'Golf toewijzen') : ''}
      ${canEdit('ops', o) ? `<button class="btn" type="button" data-act="op-edit" data-id="${o.id}">Bewerken</button>${done ? '' : `<button class="btn quiet" type="button" data-act="op-done" data-id="${o.id}">Afronden</button>`}<button class="btn quiet" type="button" data-act="op-del" data-id="${o.id}">Verwijderen</button>` : ''}</div>
    </div></article>`;
}

// ---------- kaart ----------
function mapBox(kind) {
  const full = kind === 'full';
  return `<div class="mapwrap"><svg class="map${full ? '' : ' static'}" id="map-${kind}" role="img" aria-label="Kaart met dorpen van leden en buren"></svg>
    ${full ? `<div class="mapctl"><button type="button" data-act="zoom" data-d="-1" aria-label="Inzoomen">${icon('plus')}</button><button type="button" data-act="zoom" data-d="1" aria-label="Uitzoomen">${icon('min')}</button><button type="button" data-act="map-me" aria-label="Naar mijn dorp">${icon('mij')}</button></div>` : ''}
    <div class="mapinfo" id="mapinfo-${kind}">${S.world ? '' : S.worldError ? 'Lokale kaart' : 'Kaart laden…'}</div></div>`;
}

V.kaart = () => {
  const L = S.map.layers;
  const chip = (k, label, color) => `<label><input type="checkbox" data-chg="layer" data-k="${k}"${L[k] ? ' checked' : ''}><i style="background:${color}"></i>${label}</label>`;
  const claims = list('claims').sort((a, b) => b.at - a.at), marks = list('marks').sort((a, b) => b.at - a.at);
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>Kaart</h1>
      <form class="row" data-form="map-go"><input class="search" id="map-q" name="q" placeholder="x|y of spelernaam" list="dl-players" aria-label="Zoek coördinaten of speler"><button class="btn" type="submit">Zoek</button></form>
      <p>${S.world ? `${DEMO?'Oefenwereld':esc(S.world.source)} · kaart opgehaald ${esc(when(S.world.fetchedAt))}. ${esc(S.worldError)}` : S.worldError ? 'Lokale kaart met handmatig ingevoerde dorpen. Voeg je dorpen toe via Mijn profiel.' : 'De kaartgegevens worden geladen.'} Vrije valleien staan niet in die kaart: leden melden ze zelf als plek.${isLead() ? ` <button class="btn small quiet" type="button" data-act="world-refresh">Ververs kaart</button>` : ''}</p></div>
    ${S.gameHost ? `<details class="rules" data-key="map-rules"><summary>Wat synchroniseert automatisch?</summary>
      <p>De <a href="https://support.travian.com/en/articles/156-what-is-mapsql" target="_blank" rel="noopener noreferrer">openbare wereldkaart</a> geeft de stand van middernacht in servertijd. Dorpen, inwoners en allianties komen daaruit. Troepen, hulp en inkomende aanvallen vul je zelf in.</p>
      <p>De <a href="https://support.travian.com/en/articles/157-in-game-links-you-can-use" target="_blank" rel="noopener noreferrer">spelknoppen</a> openen uitsluitend na een klik een nieuw tabblad. Controleer je actieve dorp, soort beweging en aantallen in Travian. De tool leest je spelaccount niet uit.</p></details>` : ''}
    <div class="layers">${chip('ours', 'Onze leden', 'var(--lapis)')}${chip('ally', 'Bondgenoten', 'var(--ally)')}${chip('nap', 'NAP', 'var(--nap)')}${chip('enemy', 'Vijanden', 'var(--alarm)')}${chip('other', 'Overige spelers', 'var(--other)')}${chip('natar', 'Nataren', 'var(--natar)')}${chip('claims', 'Plekken', 'var(--lapis)')}${chip('marks', 'Doelen en notities', 'var(--alarm)')}</div>
    <div class="mapbox">${mapBox('full')}<aside class="panel tile" id="tile">${tileHTML()}</aside></div>
  </div></section>
  <section class="band alt"><div class="wrap grid2">
    <div class="panel"><h3>Plekken voor nieuwe dorpen</h3>${claims.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Plek</th><th>Soort</th><th>Voor</th><th></th></tr></thead><tbody>${claims.map(c => `<tr><td><a href="#kaart" data-act="goto" data-x="${c.x}" data-y="${c.y}">${xy(c.x, c.y)}</a>${c.note ? `<br><span class="muted small">${esc(c.note)}</span>` : ''}</td><td>${esc(CLAIMT[c.type] || '')}</td><td>${c.for ? esc(mname(c.for)) : '<span class="tag">vrij te nemen</span>'}</td><td class="r">${!c.for ? `<button class="btn small" type="button" data-act="claim-take" data-id="${c.id}">Neem ik</button>` : ''}${canEdit('claims', c) || c.for === S.me ? ` <button class="btn small quiet" type="button" data-act="claim-del" data-id="${c.id}">Vrijgeven</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nog geen plekken gemeld. Klik op een leeg veld op de kaart om er een te reserveren of als tip te delen.</p>'}</div>
    <div class="panel"><h3>Doelen en notities</h3>${marks.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Plek</th><th>Soort</th><th>Notitie</th><th></th></tr></thead><tbody>${marks.map(m => `<tr><td><a href="#kaart" data-act="goto" data-x="${m.x}" data-y="${m.y}">${xy(m.x, m.y)}</a></td><td>${esc(MARKT[m.kind] || '')}</td><td>${esc(m.label || '')}</td><td class="r">${canEdit('marks', m) ? `<button class="btn small quiet" type="button" data-act="mark-del" data-id="${m.id}">Weg</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Leiders markeren hier doelen, gevaarlijke buren en oases.</p>'}</div>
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
  if (!sel) return `<h3>Kies een veld</h3><p class="muted">Klik of tik op de kaart. Sleep om te schuiven, scroll of knijp om te zoomen.</p>`;
  const manual = members().flatMap(m => m.vills.filter(v => v.manual && v.x === sel.x && v.y === sel.y).map(v => ({...v,member:m,player:m.name,tid:m.tribe,tag:settings().tag}))).at(0);
  const v = S.idx?.byXY.get(sel.x + '|' + sel.y) || manual;
  const claim = list('claims').find(c => c.x === sel.x && c.y === sel.y);
  const mark = list('marks').find(m => m.x === sel.x && m.y === sel.y);
  const near = nearestMine(sel);
  const m = v ? (v.member || list('members').find(mm => mm.approved && mm.uid && Number(mm.uid) === v.uid)) : null;
  let html = `<h3>${xy(sel.x, sel.y)}</h3>`;
  if (v) {
    const p = S.idx?.byUid.get(v.uid);
    html += `<dl class="kv"><dt>Dorp</dt><dd>${esc(v.name)}${v.cap ? ' (hoofddorp)' : ''}</dd><dt>Speler</dt><dd>${esc(v.player)}${m ? ' · lid' : ''}</dd><dt>Volk</dt><dd>${esc(C.tribeName(v.tid))}</dd><dt>Alliantie</dt><dd>${v.tag ? esc(v.tag) : 'geen'}</dd><dt>Inwoners</dt><dd>${N(v.pop)} (speler ${N(p ? p.pop : v.pop)})</dd>${growthDD(v.uid)}</dl>`;
  } else {
    html += `<p class="muted">Geen dorp op dit veld volgens de kaart. Het kan een vrije vallei of een oase zijn; kijk in het spel welk soort.</p>`;
  }
  if (claim) html += `<p style="margin-top:8px"><span class="tag">${esc(CLAIMT[claim.type] || 'Plek')}</span> ${claim.for ? 'gereserveerd voor <b>' + esc(mname(claim.for)) + '</b>' : 'tip, nog vrij te nemen'}</p>`;
  if (mark) html += `<p style="margin-top:8px"><span class="tag alarm">${esc(MARKT[mark.kind] || '')}</span> ${esc(mark.label || '')}</p>`;
  if (near && near.d > 0) {
    const t = Number(me().tribe) || (meInfo().tribe) || 0;
    const us = C.units(t);
    const pick = us.length ? [0, 5, 6, 7, 9].map(i => us[i]).filter(Boolean) : [];
    html += `<p class="small muted" style="margin-top:8px">Vanaf ${esc(near.v.name || 'jouw dorp')} ${xy(near.v.x, near.v.y)}: <b class="num">${near.d.toFixed(1).replace('.', ',')}</b> velden</p>`;
    if (pick.length) html += `<dl class="kv small">${pick.map(([n, sp]) => `<dt>${esc(n)}</dt><dd class="num">${C.fmtDuration(C.travelSec(near.d, sp, Number(me().ts) || 0, settings().worldSpeed || 1))}</dd>`).join('')}</dl>`;
  }
  const acts = [];
  if (game('tile',sel.x,sel.y)) acts.push(game('tile',sel.x,sel.y),game('market',sel.x,sel.y),game('rally',sel.x,sel.y));
  if (!v && !claim && Math.max(Math.abs(sel.x),Math.abs(sel.y)) <= 200) acts.push(`<button class="btn primary" type="button" data-act="claim-new">Plek reserveren</button>`);
  if (v && !m && !v.aid && v.tid !== 5 && !list('recruits').some(r => Number(r.uid) === v.uid)) acts.push(`<button class="btn" type="button" data-act="rec-add" data-uid="${v.uid}">Op wervingslijst</button>`);
  if (canCreate('marks') && !mark) acts.push(`<button class="btn" type="button" data-act="mark-new">Markeren</button>`);
  if (canCreate('ops') && v && !m) acts.push(`<button class="btn" type="button" data-act="op-new" data-x="${sel.x}" data-y="${sel.y}">Operatie op dit doel</button>`);
  if (v && m && m.id === S.me) acts.push(`<button class="btn alarm" type="button" data-act="def-new" data-x="${sel.x}" data-y="${sel.y}">Aanval op dit dorp melden</button>`);
  return html + (acts.length ? `<div class="row" style="margin-top:12px">${acts.join('')}</div>` : '');
}

function growthDD(uid) {
  const g = S.world && S.world.growth && S.world.growth[uid];
  if (!g) return '';
  return `<dt>Activiteit</dt><dd>${activityTag(g)}</dd>`;
}
function activityTag(g) {
  if (!g || g.d1 == null) return '<span class="tag dim" title="De groei verschijnt zodra de tool de kaart van gisteren heeft">nog onbekend</span>';
  if (g.d1 > 0) return `<span class="tag grow">+${N(g.d1)} in 24 u</span>`;
  if (g.still >= 3) return `<span class="tag alarm">${g.still} dagen stil</span>`;
  if (g.d1 < 0) return `<span class="tag alarm">${N(g.d1)} in 24 u</span>`;
  return '<span class="tag dim">geen groei</span>';
}

function mapContent(rel, kind) {
  const out = [], L = S.map.layers, full = kind === 'full';
  for (let i = -200; i <= 200; i += 10) {
    out.push(`<line class="${i === 0 ? 'gl0' : 'gl'}" x1="${i - 0.5}" y1="-200.5" x2="${i - 0.5}" y2="200.5"/><line class="${i === 0 ? 'gl0' : 'gl'}" x1="-200.5" y1="${-i + 0.5}" x2="200.5" y2="${-i + 0.5}"/>`);
  }
  const labels = [];
  if (S.idx) {
    for (const v of S.idx.byXY.values()) {
      const r = rel(v);
      const layer = r === 'me' ? 'ours' : r;
      if (!L[layer] && full) continue;
      const s = v.pop < 60 ? 0.55 : v.pop < 200 ? 0.72 : 0.9;
      out.push(`<rect class="v ${r}" x="${v.x - s / 2}" y="${-v.y - s / 2}" width="${s}" height="${s}"><title>${esc(v.player)} · ${esc(v.name)} ${xy(v.x,v.y)}</title></rect>`);
      if (r === 'me' || r === 'ours') labels.push(`<text class="lbl ours" data-owner="${esc(v.uid)}" data-order="${(r==='me'?0:3)+(v.cap?0:1)}" x="${v.x}" y="${-v.y}" text-anchor="middle">${esc(v.player)}</text>`);
    }
  }
  for (const m of list('members')) {
    if (!m.approved || full && !L.ours) continue;
    for (const v of (m.villages || [])) {
      if (S.idx && S.idx.byXY.has(v.x + '|' + v.y)) continue;
      out.push(`<rect class="v ${m.id === S.me ? 'me' : 'ours'}" x="${v.x - 0.4}" y="${-v.y - 0.4}" width=".8" height=".8"/>`);
      labels.push(`<text class="lbl ours" data-owner="${esc(m.uid || m.id)}" data-order="${m.id===S.me?0:3}" x="${v.x}" y="${-v.y}" text-anchor="middle">${esc(m.name)}</text>`);
    }
  }
  if (L.claims || !full) for (const c of list('claims')) {
    out.push(`<rect class="claim" x="${c.x - 0.5}" y="${-c.y - 0.5}" width="1" height="1"/>`);
    labels.push(`<text class="lbl" data-order="5" x="${c.x}" y="${-c.y}" text-anchor="middle">${esc(c.for ? initials(mname(c.for)) : 'vrij')}</text>`);
  }
  if (L.marks || !full) {
    for (const m of list('marks')) out.push(`<circle class="mark" cx="${m.x}" cy="${-m.y}" r=".75"/><path class="mark" d="M${m.x - 1.1} ${-m.y}h.6M${m.x + 0.5} ${-m.y}h.6M${m.x} ${-m.y - 1.1}v.6M${m.x} ${-m.y + 0.5}v.6"/>`);
    for (const o of openOps()) {
      out.push(`<circle class="mark" cx="${o.tx}" cy="${-o.ty}" r=".95"/><circle class="mark" cx="${o.tx}" cy="${-o.ty}" r=".3"/>`);
      labels.push(`<text class="lbl" data-order="2" x="${o.tx}" y="${-o.ty}" text-anchor="middle">${esc(o.name)}</text>`);
    }
  }
  for (const d of openDefense()) {
    if (d.ax !== '' && d.ax != null && d.ay !== '' && d.ay != null) out.push(`<line class="atk" x1="${d.ax}" y1="${-d.ay}" x2="${d.x}" y2="${-d.y}"/>`);
    out.push(`<circle class="ring" cx="${d.x}" cy="${-d.y}" r="1.2"/>`);
  }
  if (full && S.map.sel) out.push(`<rect class="sel" x="${S.map.sel.x - 0.6}" y="${-S.map.sel.y - 0.6}" width="1.2" height="1.2" rx=".15"/>`);
  return out.join('') + labels.join('');
}

// Plaats één naam per speler bij het belangrijkste zichtbare dorp.
// Reken in schermpixels zodat labels ook bij zoomen en op mobiel leesbaar blijven.
function mapLabels(svg) {
  const labels=$$('.lbl',svg).map(el=>({el,owner:el.dataset.owner,priority:Number(el.dataset.order),x:Number(el.getAttribute('x')),y:Number(el.getAttribute('y'))}))
    .sort((a,b)=>a.priority-b.priority);
  const measure=document.createElement('canvas').getContext('2d');
  measure.font='bold 11px Segoe UI, sans-serif';
  for (const l of labels) l.width=Math.ceil(measure.measureText(l.el.textContent).width)+10;
  return (st,w,h)=>{
    if (!labels.length || st.span>90) return;
    const px=w/st.span;
    const boxes=[],owners=new Set();
    const points=labels.map(l=>({x:(l.x-st.cx)*px+w/2,y:(l.y+st.cy)*px+h/2}));
    const radius=Math.max(5,Math.min(28,px*.62));
    svg.style.setProperty('--label-size',11/px+'px');
    svg.style.setProperty('--label-stroke',2.8/px+'px');
    for (const [i,l] of labels.entries()) {
      const {x,y}=points[i],half=l.width/2;
      if (x<0 || y<0 || x>w || y>h || l.owner && owners.has(l.owner)) {l.el.style.display='none';continue;}
      const gap=radius+8;
      const candidates=[[0,-gap],[0,gap],[-half-radius,0],[half+radius,0],[half*.65,-gap],[-half*.65,-gap],[half*.65,gap],[-half*.65,gap]];
      const found=candidates.find(([dx,dy])=>{
        const cx=x+dx,cy=y+dy;
        return cx-half>1 && cx+half<w-1 && cy>8 && cy<h-8 &&
          !boxes.some(b=>Math.abs(cx-b.cx)<half+b.half && Math.abs(cy-b.cy)<15) &&
          !points.some((p,j)=>j!==i && Math.abs(p.x-cx)<half+radius*.55 && Math.abs(p.y-cy)<6+radius*.6);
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

const observers = [];
function mountMaps() {
  while (observers.length) observers.pop().disconnect();
  for (const kind of ['mini', 'full']) {
    const svg = $('#map-' + kind);
    if (!svg) continue;
    const st = kind === 'full' ? S.map : S.mini;
    if (!S.map.centered && !S.map.sel && (S.idx || meInfo().vills.length)) {
      const c = meInfo().vills[0] || center();
      S.map.cx = S.mini.cx = c.x; S.map.cy = S.mini.cy = c.y;
      S.map.centered = true;
    }
    svg.innerHTML = mapContent(relations(), kind);
    const layoutLabels=mapLabels(svg);
    const info = $('#mapinfo-' + kind);
    const setVB = () => {
      const w = svg.clientWidth || 600, h = svg.clientHeight || 400;
      const sx = st.span, sy = st.span * h / w;
      svg.setAttribute('viewBox', `${st.cx - sx / 2} ${-st.cy - sy / 2} ${sx} ${sy}`);
      svg.classList.toggle('far', st.span > 90);
      layoutLabels(st,w,h);
      if (info) info.textContent = `${!S.world ? (S.worldError ? 'Lokaal · ' : 'Kaart laden · ') : ''}Midden ${xy(Math.round(st.cx), Math.round(st.cy))}`;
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
    if (kind === 'mini') {
      svg.addEventListener('click', e => { const t = toTile(e); S.map.sel = t; S.map.cx = t.x; S.map.cy = t.y; location.hash = 'kaart'; });
      continue;
    }
    const pts = new Map();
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
        st.span = Math.min(401, Math.max(12, pinch.span * pinch.d / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))));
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
      if (!moved && e.type === 'pointerup') { S.map.sel = toTile(e); render(); return; }
      if (S.dirty) { S.dirty = false; render(); }
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const before = toTile(e);
      const f = e.deltaY > 0 ? 1.15 : 1 / 1.15;
      const ns = Math.min(401, Math.max(12, st.span * f));
      st.cx = before.x + (st.cx - before.x) * ns / st.span;
      st.cy = before.y + (st.cy - before.y) * ns / st.span;
      st.span = ns;
      setVB();
    }, { passive: false });
  }
}

// ---------- leden ----------
V.leden = () => {
  const ms = members(), waiting = role() === 'leider' ? pending() : [];
  const s = settings();
  const inGame = s.aid && S.idx && S.idx.byAid.get(Number(s.aid));
  const missing = inGame ? [...inGame.players].filter(uid => !list('members').some(m => Number(m.uid) === uid)).map(uid => S.idx.byUid.get(uid)) : [];
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>Leden</h1><p>Populatie, dorpen en groei komen uit de openbare kaart van de wereld. Status, actieve uren en sitter vult elk lid zelf in via zijn profiel.</p></div>
    ${T.memberTools()}
    ${waiting.length ? `<div class="panel" style="margin-bottom:18px"><h3>Wachten op toelating</h3>${waiting.map(m => { const p = m.uid && S.idx ? S.idx.byUid.get(Number(m.uid)) : null; return `<div class="task"><span>${avatar(m.name)}</span><span><b>${esc(m.name)}</b><small>${p ? `${esc(C.tribeName(p.tid))} · ${N(p.pop)} inwoners · ${p.villages.length} dorp(en)${p.tag ? ' · nu in ' + esc(p.tag) : ''}` : 'Niet gevonden op de kaart'}</small></span><span class="row"><button class="btn primary small" type="button" data-act="approve" data-id="${m.id}">Toelaten</button><button class="btn small quiet" type="button" data-act="reject" data-id="${m.id}">Weigeren</button></span></div>`; }).join('')}</div>` : ''}
    <div class="panel"><div class="tbl"><table class="stack"><thead><tr><th>Speler</th><th>Rol</th><th>Volk</th><th class="r">Dorpen</th><th class="r">Inwoners</th><th>In het spel</th><th>In de tool</th><th>Status</th></tr></thead>
    <tbody>${ms.map(m => `<tr class="click${m.id === S.me ? ' mine' : ''}" data-act="member" data-id="${m.id}" tabindex="0"><td><div class="who">${avatar(m.name)}<span>${esc(m.name)}${m.managed ? '<br><span class="tag dim">beheerprofiel</span>' : m.uid ? '' : '<br><span class="muted small">geen kaartkoppeling</span>'}</span></div></td>
      <td><span class="tag ${m.role === 'leider' ? 'role-leider' : ''}">${esc(ROLES[m.role] || 'Lid')}</span></td><td>${tribeBadge(m.tribe)}</td>
      <td class="r num">${m.vills.length || '–'}</td><td class="r num">${m.pop ? N(m.pop) : '–'}</td><td>${m.uid ? activityTag(m.g) : '–'}</td><td>${esc(ago(m.lastSeen))}</td>
      <td>${esc(STATUS[m.status] || 'Actief')}${m.activeHours ? `<br><span class="muted small">${esc(m.activeHours)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div></div>
    ${missing.length ? `<div class="panel" style="margin-top:18px"><h3>In de alliantie in het spel, nog niet in de tool</h3><p class="muted small">Stuur deze spelers de toegangscode via een bericht in het spel.</p><p style="margin-top:8px">${missing.filter(Boolean).map(p => `<span class="tag" style="margin:3px">${esc(p.player)}</span>`).join('')}</p></div>` : ''}
  </div></section>
  <section class="band alt"><div class="wrap">${recruitHTML()}</div></section>`;
};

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
  const recs = list('recruits').sort((a, b) => b.at - a.at);
  const RS = { benaderen: 'Nog benaderen', benaderd: 'Benaderd', ja: 'Zegt ja', nee: 'Zegt nee' };
  return `<div class="head"><h2>Werving</h2><button class="btn small" type="button" data-act="recruit-new">Kandidaat toevoegen</button>
    <label class="row" style="margin:0;font-weight:600">Binnen <select data-chg="radius" style="width:auto">${[10, 15, 25, 40, 60].map(r => `<option${r === R ? ' selected' : ''}>${r}</option>`).join('')}</select> velden van ${xy(c.x, c.y)}</label>
    <p>Spelers zonder alliantie in de buurt. Groeiende spelers staan bovenaan. Benaderen doe je in het spel zelf; hier houd je bij wie al gevraagd is.</p></div>
  <div class="grid-wide">
    <div class="panel"><h3>Kandidaten</h3>${near.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Speler</th><th class="r">Inwoners</th><th class="r">Afstand</th><th>Activiteit</th><th></th></tr></thead><tbody>${near.map(n => `<tr><td><a href="#kaart" data-act="goto" data-x="${(n.p.cap || n.p.villages[0]).x}" data-y="${(n.p.cap || n.p.villages[0]).y}">${esc(n.p.player)}</a><br><span class="muted small">${esc(C.tribeName(n.p.tid))}</span></td><td class="r num">${N(n.p.pop)}</td><td class="r num">${n.d.toFixed(1).replace('.', ',')}</td><td>${activityTag(n.g)}</td><td class="r">${listed.has(n.p.uid) ? '<span class="tag dim">op lijst</span>' : `<button class="btn small" type="button" data-act="rec-add" data-uid="${n.p.uid}">Op lijst</button>`}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">${S.idx ? 'Geen spelers zonder alliantie binnen deze afstand.' : S.worldError ? 'Voeg kandidaten handmatig toe zonder wereldkaart.' : 'Kaart laden…'}</p>`}</div>
    <div class="panel"><h3>Wervingslijst</h3>${recs.length ? recs.map(r => `<div class="task"><span>${avatar(r.name)}</span><span><b>${esc(r.name)}</b><small>${r.x != null ? xy(r.x, r.y) + ' · ' : ''}door ${esc(mname(r.owner || r.by))}${r.followup ? " · opvolgen "+esc(dateLabel(r.followup)) : ""}${r.note ? ' · ' + esc(r.note) : ''}</small></span>
      <span class="row">${canEdit('recruits', r) ? `<select data-chg="rec-status" data-id="${r.id}" aria-label="Status van ${esc(r.name)}" style="width:auto">${Object.entries(RS).map(([k, l]) => `<option value="${k}"${r.status === k ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="btn small quiet" type="button" data-act="recruit-edit" data-id="${r.id}">Opvolgen</button><button class="btn small quiet" type="button" data-act="rec-del" data-id="${r.id}">Weg</button>` : `<span class="tag">${esc(RS[r.status] || '')}</span>`}</span></div>`).join('') : '<p class="muted">Nog niemand op de lijst. Zet kandidaten erop met "Op lijst".</p>'}</div>
  </div>`;
}

// ---------- grondstoffen ----------
V.grondstoffen = () => {
  const open = openReqs(), done = list('resreq').filter(r => r.status === 'klaar').sort((a, b) => b.at - a.at).slice(0, 10);
  return `<section class="band"><div class="wrap">
    <div class="head"><h1>Grondstoffen</h1><button class="btn primary" type="button" data-act="req-new">${icon('plus')}Grondstoffen vragen</button>
    <p>Vraag wat je mist voor een bouwstap, troepen of feest. Leden zeggen toe wat ze sturen en zetten het op verstuurd; jij bevestigt wat binnen is. Versturen doe je zelf via de marktplaats.</p></div>
    <div class="grid2">${open.length ? open.map(reqHTML).join('') : `<div class="empty"><b>Geen open verzoeken</b>Iedereen heeft wat hij nodig heeft.</div>`}</div>
    ${done.length ? `<details style="margin-top:22px"><summary class="btn quiet">Afgeronde verzoeken (${done.length})</summary><div class="grid2" style="margin-top:12px">${done.map(reqHTML).join('')}</div></details>` : ''}
  </div></section>`;
};

function shipmentStatus(r,p) {
  if (p.received) return '<span class="tag grow">binnen</span>';
  const owner=doc('members',p.memberId || p.by);
  const trip=C.shipment(r,p,owner && minfo(owner).tribe,settings().worldSpeed);
  const badge=p.sent?'<span class="tag">onderweg</span>':'<span class="tag dim">toegezegd</span>';
  const eta=trip?.eta,latest=trip?.latest;
  const from=p.fx!=null?`<br><small class="muted">Van ${xy(p.fx,p.fy)}</small>`:'';
  const timing=eta?`<br><small>Verwacht ${esc(when(eta))} · ${cd(eta,'controleer ontvangst')}</small>`:
    latest && !p.sent?`<br><small>Uiterlijk weg ${esc(when(latest))} · ${cd(latest,'te laat')}</small>`:'';
  return badge+from+timing;
}

function reqHTML(r) {
  const pl = list('respledge').filter(p => p.reqId === r.id).sort((a, b) => a.at - b.at);
  const mineReq = (r.memberId || r.by) === S.me;
  const bars = RES.filter(([k]) => Number(r[k]) > 0).map(([k, l]) => {
    const need = Number(r[k]) || 0;
    const pledged = pl.reduce((s, p) => s + (Number(p[k]) || 0), 0);
    const sent = pl.filter(p => p.sent || p.received).reduce((s, p) => s + (Number(p[k]) || 0), 0);
    const pc = v => Math.min(100, need ? v / need * 100 : 0);
    return `<div class="bar"><span>${l}</span><span class="tr"><i class="p" style="width:${pc(pledged)}%"></i><i class="s" style="width:${pc(sent)}%"></i></span><span class="num">${N(pledged)} / ${N(need)}</span></div>`;
  }).join('');
  return `<article class="call"><div class="call-head ${r.status === 'klaar' ? 'calm' : 'op'}"><div><h3>${esc(mname(r.memberId || r.by))}</h3><p>${esc(r.vName || '')} ${r.x != null ? xy(r.x, r.y) : ''}${r.reason ? ' · ' + esc(r.reason) : ''}</p></div>
    <div class="big">${r.deadline && r.status !== 'klaar' ? cd(r.deadline, 'verlopen') : ''}<small>${r.deadline ? 'uiterlijk ' + esc(when(r.deadline)) : 'geen deadline'}</small></div></div>
    <div class="call-body"><div class="bars">${bars}</div><p class="muted small" style="margin:8px 0 12px">Licht: toegezegd · donker: verstuurd of binnen</p>
    ${pl.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Van</th><th>Stuurt</th><th>Stand</th><th></th></tr></thead><tbody>${pl.map(p => `<tr class="${p.by === S.me ? 'mine' : ''}"><td><div class="who">${avatar(mname(p.memberId || p.by))}${esc(mname(p.memberId || p.by))}</div></td><td class="small">${RES.filter(([k]) => Number(p[k]) > 0).map(([k, l]) => `${l} ${N(p[k])}`).join(' · ')}</td>
      <td>${shipmentStatus(r,p)}</td>
      <td class="r">${canEdit('respledge',p) && !p.sent && !p.received ? `<button class="btn small" type="button" data-act="pl-sent" data-id="${p.id}">Verstuurd</button>` : ''}${(mineReq || role()==='leider') && !p.received ? ` <button class="btn small" type="button" data-act="pl-recv" data-id="${p.id}">Binnen</button>` : ''}${canEdit('respledge', p) && (!p.received || role()==='leider') ? ` <button class="btn small quiet" type="button" data-act="pl-del" data-id="${p.id}">Weg</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="row" style="margin-top:12px">${r.status !== 'klaar' && !mineReq ? `<button class="btn primary" type="button" data-act="req-give" data-id="${r.id}">Ik stuur</button>` : ''}
    ${canEdit('resreq',r) && r.status !== 'klaar' ? `<button class="btn" type="button" data-act="req-edit" data-id="${r.id}">Bewerken</button>` : ''}
    ${r.status==='klaar' ? '' : game('market',r.x,r.y)}
    ${r.status!=='klaar' && role()==='leider' ? delegateButton('resreq',r.id,'Toezegging noteren') : ''}
    ${canEdit('resreq', r) ? `${r.status !== 'klaar' ? `<button class="btn" type="button" data-act="req-done" data-id="${r.id}">Afsluiten</button>` : ''}<button class="btn quiet" type="button" data-act="req-del" data-id="${r.id}">Verwijderen</button>` : ''}</div></div></article>`;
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
    <div class="head"><h1>Diplomatie</h1>${canCreate('diplo') ? `<button class="btn primary" type="button" data-act="dip-new">${icon('plus')}Alliantie toevoegen</button>` : ''}
    <p>Wie zijn vrienden, wie laten we met rust en wie is vijand. De kleuren komen terug op de kaart. Verdragen sluit de diplomaat in het spel; hier staat wat is afgesproken.</p></div>
    <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))">${Object.entries(DIPLO).map(([k, [label, color]]) => {
      const items = ds.filter(d => d.status === k);
      return `<div class="dcol"><h3><i style="background:${color}"></i>${label} <span class="muted">${items.length}</span></h3>${items.length ? items.map(d => dipHTML(d, color)).join('') : '<p class="muted small">Nog geen.</p>'}</div>`;
    }).join('')}</div>
  </div></section>
  <section class="band alt"><div class="wrap"><div class="head"><h2>Allianties in de buurt</h2><p>Binnen 60 velden van ${xy(c.x, c.y)}, grootste eerst.</p></div>
    ${near.length ? `<div class="panel tbl"><table class="stack"><thead><tr><th>Tag</th><th class="r">Spelers</th><th class="r">Inwoners</th><th class="r">Dichtstbij</th><th></th></tr></thead><tbody>${near.map(n => `<tr><td><b>${esc(n.al.tag)}</b></td><td class="r num">${n.al.players.size}</td><td class="r num">${N(n.al.pop)}</td><td class="r num">${n.d.toFixed(1).replace('.', ',')}</td><td class="r">${known.has(n.al.aid) ? '<span class="tag dim">in lijst</span>' : canCreate('diplo') ? `<button class="btn small" type="button" data-act="dip-new" data-aid="${n.al.aid}">Toevoegen</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><b>Nog geen allianties in de buurt</b>Op een jonge wereld duurt het even voordat spelers zich groeperen. De lijst vult zich vanzelf met de kaart.</div>`}
  </div></section>`;
};

function dipHTML(d, color) {
  const al = S.idx && d.aid ? S.idx.byAid.get(Number(d.aid)) : null;
  return `<div class="dcard" style="--c:${color}"><div class="t">${esc(d.tag || '?')}</div>${d.name ? `<b>${esc(d.name)}</b>` : ''}
    <p>${al ? `${al.players.size} spelers · ${N(al.pop)} inwoners` : 'Niet gevonden op de kaart'}${d.since ? ' · sinds ' + esc(dateLabel(d.since)) : ''}${d.contact ? ' · contact ' + esc(d.contact) : ''}</p>
    ${d.review ? `<span class="tag ${d.review <= todayStr() ? 'alarm' : 'dim'}">Nakijken ${esc(dateLabel(d.review))}</span>` : ''}
    ${d.note ? `<div class="note" style="margin:8px 0 0">${esc(d.note)}</div>` : ''}
    ${canEdit('diplo', d) ? `<div class="row" style="margin-top:8px"><button class="btn small" type="button" data-act="dip-edit" data-id="${d.id}">Bewerken</button><button class="btn small quiet" type="button" data-act="dip-del" data-id="${d.id}">Weg</button></div>` : ''}</div>`;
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
  const capHTML = `<div class="goal"><div class="gt"><b>Ruimte in de alliantie</b><span class="big num">${ms.length} / ${cap || '?'}</span></div><div class="meter"><i style="width:${cap ? Math.min(100, ms.length / cap * 100) : 0}%"></i></div><span class="muted small">${cap ? `Ambassade niveau ${Number(s.embassy)} geeft ruimte aan ${cap} leden.` : 'Vul het ambassadeniveau van de oprichter in bij de alliantie-instellingen.'}</span></div>`;
  if (!gs.length) return capHTML + (short ? '<p class="muted" style="margin-top:8px">Nog geen groeidoelen.</p>' : '');
  return capHTML + gs.slice(0, short ? 3 : 99).map(g => {
    const v = metricValue(g), t = Number(g.target) || 0, pc = t ? Math.min(100, v / t * 100) : 0;
    return `<div class="goal"><div class="gt"><b>${esc(g.title)}</b><span class="big num">${N(v)} / ${N(t)}</span></div><div class="meter"><i style="width:${pc}%"></i></div>
      <span class="muted small">${esc(METRICS[g.metric] || '')}${g.deadline ? ' · voor ' + esc(dateLabel(g.deadline)) : ''}${pc >= 100 ? ' · gehaald' : ''}</span>
      ${!short && g.metric==='donation' ? T.bonusDetail(g) : ''}
      ${!short && canEdit('goals', g) ? `<div class="row"><button class="btn small" type="button" data-act="goal-edit" data-id="${g.id}">Bewerken</button><button class="btn small quiet" type="button" data-act="goal-del" data-id="${g.id}">Weg</button></div>` : ''}</div>`;
  }).join('');
}

function stepsHTML(short) {
  const ck = settings().checklist || {}, lead = role() === 'leider';
  const done = STEPS.filter(([k]) => ck[k]).length;
  const items = short ? STEPS.filter(([k]) => !ck[k]).slice(0, 4) : STEPS;
  return `<p class="muted small" style="margin-bottom:4px">${done} van ${STEPS.length} stappen gedaan</p><div class="meter" style="margin-bottom:6px"><i style="width:${done / STEPS.length * 100}%"></i></div>
    <ul class="steps">${items.map(([k, t, sub]) => `<li class="${ck[k] ? 'done' : ''}"><input type="checkbox" id="st-${k}" data-chg="step" data-k="${k}"${ck[k] ? ' checked' : ''}${lead ? '' : ' disabled'}><span><label for="st-${k}" style="font-weight:600;font-size:15px;margin:0">${esc(t)}</label></span><small>${esc(sub)}</small></li>`).join('')}</ul>
    ${short ? '<p><a href="#doelen">Alle stappen</a></p>' : ''}`;
}

V.doelen = () => `<section class="band"><div class="wrap">
  <div class="head"><h1>Doelen</h1>${canCreate('goals') ? `<button class="btn" type="button" data-act="bonus-new">Alliantiebonus</button><button class="btn primary" type="button" data-act="goal-new">${icon('plus')}Doel toevoegen</button>` : ''}
  <p>Waar de alliantie naartoe werkt. Inwoners, leden en dorpen tellen vanzelf mee uit de kaart.</p></div>
  <div class="grid2"><div class="panel"><h3>Groeidoelen</h3>${goalsHTML(false)}</div><div class="panel"><h3>Van oprichting tot volle alliantie</h3>${stepsHTML(false)}</div></div>
</div></section>`;

// ---------- toegang ----------
function olderServer() {
  return '<p class="note">Deze sessie draait op de vorige server. Open de <a href="http://127.0.0.1:38951/" rel="noreferrer">bijgewerkte lokale versie met Discord</a>. Die heeft een eigen gegevensmap.</p>';
}
async function renderGate() {
  if (DEMO) { $('#main').innerHTML = '<div class="band">Oefenwereld laden…</div>'; return; }
  let st;
  try { st = await api('/api/state'); } catch {
    $('#main').innerHTML = '<div class="band"><div class="empty"><b>De lokale server is niet bereikbaar</b>Start de alliantietool en vernieuw deze pagina.</div></div>'; return;
  }
  if (S.token) return;
  const setup = !st.setup;
  const label = setup ? 'Alliantie starten' : 'Aanmelden';
  $('#main').innerHTML = `<section class="welcome">
    <div class="entry">
      <div class="landscape">
        <div class="wordmark"><img width="42" src="vaandel.svg" alt="">Alliantie <span>/</span> HQ</div>
        <div><h1>${setup ? 'Jouw hoofdkwartier' : esc(st.name)}</h1>
          <p>${setup ? 'Breng je leden samen, verdeel taken en stem je operaties af.' : 'Meld je aan met de toegangscode van je leider. Al lid? Gebruik een koppelcode.'}</p>
          <a href="${st.tool?'/demo/':'http://127.0.0.1:38951/'}" class="demo-link">${st.tool?'Verken de demo':'Nieuwe versie met Discord'} ${icon('pijl')}</a>
        </div>
      </div>
      <div class="gate-form">
        ${st.tool?'':olderServer()}<div class="eyebrow"><i></i> Lokale server</div>
        <h2>${setup ? 'Maak je alliantie aan' : 'Welkom bij ' + esc(st.tag || st.name)}</h2>
        <p class="muted">${setup ? 'Je wordt de eerste leider. Je kunt later leden toelaten en rollen toewijzen.' : 'De leider keurt je aanmelding goed.'}</p>
        <form data-form="${setup ? 'setup' : 'join'}">
          ${setup ? `<div class="entry-name">${fld('g-name','Alliantie','<input id="g-name" name="name" required maxlength="40" placeholder="Naam van je alliantie" autocomplete="off">')}${fld('g-tag','Tag','<input id="g-tag" name="tag" maxlength="8" placeholder="ABC" autocomplete="off">')}</div>` : ''}
          ${fld('g-player','Jouw spelernaam',`<input id="g-player" name="playerName" required minlength="2" maxlength="40" list="dl-players" autocomplete="off" placeholder="Naam in Travian">`,
            st.offline ? 'Dorpen voeg je straks toe via Mijn profiel.' : `<span id="world-host">${esc(st.world)}</span>${st.canChoose?' · <button class="link-button" type="button" data-act="world-choice">Wereld wijzigen</button>':' · handmatig invullen kan ook.'}`)}
          ${setup && st.canChoose?`<input type="hidden" name="worldHost" id="g-world" value="${esc(st.world)}">`:''}
          ${fld('g-code','Toegangscode',`<input id="g-code" name="joinCode" type="password" required minlength="6" maxlength="128" autocomplete="off" placeholder="Minstens 6 tekens">`,setup ? 'Kies een nieuwe code die je met leden kunt delen. Gebruik geen spelwachtwoord.' : '')}
          <p class="err" role="alert" hidden></p>
          <button class="btn primary" type="submit">${label} ${icon('pijl')}</button>
        </form>
        ${setup ? '' : `<details class="login-link"><summary>Al lid? Inloggen met een sleutel of code</summary>
          <form data-form="link"><div class="field"><label for="g-link">Inlogsleutel, koppelcode of herstelcode</label><input id="g-link" name="code" type="password" required autocomplete="off"><small>Vraag een koppelcode aan je leider of maak er een op je andere apparaat. Leider buitengesloten? Start Herstel leider.cmd in de projectmap.</small></div><p class="err" role="alert" hidden></p><button class="btn" type="submit">Koppelen</button></form></details>`}
      </div>
    </div>
  </section>`;
}

function renderWaiting() {
  const m = me();
  $('#main').innerHTML = `<section class="band gate"><div class="gate-in"><h1>Je aanmelding is binnen</h1>
    <p class="lead">${esc(m.name)}, de leider moet je nog toelaten. Deze pagina gaat vanzelf verder zodra dat gebeurd is.</p>
    <div class="panel"><p>Tip: stuur de leider een bericht in het spel dat je je hebt aangemeld.</p><div class="row" style="margin-top:12px"><button class="btn" type="button" data-act="logout">Afmelden</button></div></div></div></section>`;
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
  if (!silent && me().approved && !await confirmBox('Afmelden?', 'Bewaar eerst je persoonlijke inlogsleutel of maak een koppelcode via je profiel. Als leider kun je ook Herstel leider.cmd gebruiken om terug binnen te komen.', 'Afmelden')) return;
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

function openForm({ title, body, submit = 'Opslaan', danger = false, onSubmit, onInput }) {
  dform.innerHTML = `<div class="dh"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="btn quiet" data-close aria-label="Sluiten">${icon('dicht')}</button></div>
    <div class="db">${body}<p class="err" id="f-err" hidden></p></div>
    <div class="df"><button type="button" class="btn" data-close>Annuleren</button>${submit ? `<button type="submit" class="btn ${danger ? 'alarm' : 'primary'}">${esc(submit)}</button>` : ''}</div>`;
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
dform.addEventListener('change', () => { if (formCtx && formCtx.onInput) formCtx.onInput(Object.fromEntries(new FormData(dform)), dform); });
dform.addEventListener('click', e => { if (e.target.closest('[data-close]')) dlg.close(); });
dlg.addEventListener('close', () => { if ($('#dc-token') || $('#dc-code')) dform.replaceChildren(); formCtx = null; if (S.dirty) { S.dirty = false; render(); } });

function confirmBox(title, text, ok) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><div class="dh"><h2>${esc(title)}</h2></div><div class="db"><p>${esc(text)}</p></div><div class="df"><button class="btn" value="no">Annuleren</button><button class="btn alarm" value="yes">${esc(ok)}</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { res(d.returnValue === 'yes'); d.remove(); });
    d.showModal();
  });
}

function toast(text, kind = '', action) {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) $('button', t).addEventListener('click', () => { action.run(); t.remove(); });
  $('#toasts').append(t);
  setTimeout(() => t.remove(), action ? 8000 : 4500);
}

// formulieronderdelen
const fld = (id, label, input, hint) => `<div class="field"><label for="${id}">${label}</label>${input}${hint ? `<small>${hint}</small>` : ''}</div>`;
const opt = (v, l, sel) => `<option value="${esc(v)}"${String(sel) === String(v) ? ' selected' : ''}>${esc(l)}</option>`;

function villageSelect(name, vills, sel) {
  return `<select id="f-${name}" name="${name}">${vills.map(v => opt(v.x + '|' + v.y + '|' + (v.name || ''), `${v.name || 'Dorp'} ${xy(v.x, v.y)}${v.owner ? ' · ' + v.owner : ''}`, sel)).join('')}${opt('', 'Ander dorp (vul coördinaten in)', sel)}</select>`;
}
function pickVillage(fd, name) {
  const manual = C.parseXY(fd[name + 'XY']);
  if (fd[name + 'XY']?.trim() && !manual) return null;
  if (manual) { const w = S.idx && S.idx.byXY.get(manual.x + '|' + manual.y); return { ...manual, name: w ? w.name : '' }; }
  const m = /^(-?\d+)\|(-?\d+)\|(.*)$/.exec(fd[name] || '');
  return m ? { x: +m[1], y: +m[2], name: m[3] } : null;
}
function unitSelect(sel, player=meInfo()) {
  const t = Number(player.tribe) || 0;
  const tribes = t && C.TRIBES[t] && C.TRIBES[t].units ? [t] : C.PLAYABLE;
  return `<select id="f-unit" name="unit">${tribes.map(tr => `<optgroup label="${esc(C.tribeName(tr))}">${C.units(tr).map(([n, sp]) => opt(n + '|' + sp, `${n} · ${sp} velden/u`, sel)).join('')}</optgroup>`).join('')}</select>`;
}
function timingFields() {
  const select = (name,label,values,unit) => fld('f-'+name,label,`<select id="f-${name}" name="${name}">${values.map(v=>opt(v,v+unit)).join('')}</select>`);
  return `<details class="rules"><summary>Heldenbonussen of exacte looptijd</summary>
    <div class="fgrid">${select('boots','Laarzen na 20 velden',[0,25,50,75],'%')}${select('standard','Vaandel of standaard',[0,15,20,25,30,40,50],'%')}${select('artefact','Artefact',[1,1.5,2],'×')}</div>
    ${fld('f-exact','Exacte looptijd uit het spel','<input id="f-exact" name="exact" placeholder="uu:mm:ss">','Deze duur vervangt de berekening inclusief bonussen. Controleer hem vóór vertrek in het spel.')}</details>`;
}
function unitOf(fd) {
  const [n, sp] = String(fd.unit || '').split('|');
  const own = Number(String(fd.speed || '').replace(',', '.'));
  const exact = fd.exact?.trim() ? C.parseDuration(fd.exact) : 0;
  const valid = (!fd.exact?.trim() || exact>0) && (!fd.speed?.trim() || own>0);
  return {unit:own>0?'Eigen snelheid':n || 'Eigen snelheid',speed:valid ? (own>0 ? own : Number(sp)) : NaN,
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
  let lastDuration, enteredAt=Date.now();
  openForm({
    title: d ? 'Oproep bewerken' : 'Aanval melden',
    submit: d ? 'Opslaan' : 'Oproep plaatsen',
    danger: !d,
    body: `${fld('f-target', 'Welk dorp wordt aangevallen?', villageSelect('target', vills, sel))}
      ${fld('f-targetXY', 'Of coördinaten', `<input id="f-targetXY" name="targetXY" placeholder="x|y" value="${!sel && preset.x != null ? esc(preset.x + '|' + preset.y) : ''}">`)}
      <label>Aankomst van de aanval</label>
      <div class="seg" role="radiogroup"><label><input type="radio" name="mode" value="in"${d ? '' : ' checked'}>Over (uu:mm:ss)</label><label><input type="radio" name="mode" value="at"${d ? ' checked' : ''}>Om (servertijd)</label></div>
      <div class="fgrid"><div class="field"><input id="f-in" name="in" placeholder="bijv. 1:24:30" aria-label="Aankomst over" ></div><div class="field"><input id="f-at" name="at" type="datetime-local" step="1" aria-label="Aankomst om" value="${d ? C.toLocalInput(d.arrival, tz()) : ''}"></div></div>
      <div class="fgrid">${fld('f-attacker', 'Aanvaller', `<input id="f-attacker" name="attacker" list="dl-players" value="${esc(d ? d.attacker : '')}" autocomplete="off">`)}${fld('f-axy', 'Uit dorp (x|y)', `<input id="f-axy" name="axy" placeholder="leeg = hoofddorp" value="${d && d.ax != null && d.ax !== '' ? esc(d.ax + '|' + d.ay) : ''}">`)}</div>
      <div class="fgrid">${fld('f-kind', 'Soort', `<select id="f-kind" name="kind">${Object.entries(KINDS).map(([k, l]) => opt(k, l, d ? d.kind : 'onbekend')).join('')}</select>`)}${fld('f-waves', 'Golven', `<input id="f-waves" name="waves" type="number" min="1" max="99" inputmode="numeric" value="${d ? Number(d.waves) || 1 : 1}">`)}${fld('f-need', 'Nodig', `<select id="f-need" name="need">${Object.entries(NEEDS).map(([k, l]) => opt(k, l, d ? d.need : 'def')).join('')}</select>`)}</div>
      <div class="fgrid">${fld('f-needDef','Gevraagde verdediging (punten)',`<input type="number" min="0" step="1" id="f-needDef" name="needDef" placeholder="0" value="${Number(d?.needDef)||''}">`,'Basispunten zonder smidse. Een Phalanx telt 40 tegen infanterie.')}${fld('f-vs','Aanval met',`<select id="f-vs" name="vs">${Object.entries(VS_CHOICE).map(([k,l]) => opt(k,l,d?.vs || 'mix')).join('')}</select>`)}${qty('needCrop','Gevraagd graan',d?.needCrop)}</div>
      ${d?.needUnits && !d?.needDef ? `<p class="muted small">Eerder gevraagd: ${N(d.needUnits)} verdedigers. Vul punten in om voortaan op punten te rekenen.</p>` : ''}
      ${fld('f-note', 'Toelichting', `<textarea id="f-note" name="note" placeholder="Wat zie je? Hoeveel verdediging staat er al?">${esc(d ? d.note : '')}</textarea>`)}
      <div class="calc" id="f-calc" hidden></div>`,
    onInput(fd, f) {
      const box = $('#f-calc', f);
      $('#f-in', f).closest('.field').hidden = fd.mode !== 'in';
      $('#f-at', f).closest('.field').hidden = fd.mode !== 'at';
      if (fd.in !== lastDuration) { lastDuration=fd.in; enteredAt=Date.now(); }
      const t = arrivalOf(fd,enteredAt);
      box.hidden = !isFinite(t);
      if (isFinite(t)) box.innerHTML = `Aankomst <b>${esc(when(t))}</b> servertijd, over ${cd(t, 'nu')}.`;
    },
    async onSubmit(fd) {
      const v = pickVillage(fd, 'target');
      if (!v) throw new Error('Kies het dorp dat wordt aangevallen of vul coördinaten in.');
      const arrival = arrivalOf(fd,enteredAt);
      if (!d && arrival<=Date.now()) throw new Error('Deze aankomsttijd is al voorbij.');
      if (!isFinite(arrival)) throw new Error('Vul in wanneer de aanval aankomt.');
      let a = C.parseXY(fd.axy);
      if (!a && fd.attacker) { const p = playerByName(fd.attacker); const cv = p && (p.cap || p.villages[0]); if (cv) a = { x: cv.x, y: cv.y }; }
      const owner = members().find(m => m.vills.some(w => w.x === v.x && w.y === v.y));
      const data = { memberId: owner ? owner.id : (d ? d.memberId : S.me), vName: v.name, x: v.x, y: v.y, arrival, attacker: String(fd.attacker || '').trim(), ax: a ? a.x : null, ay: a ? a.y : null, kind: fd.kind, waves: Number(fd.waves) || 1, need: fd.need, needDef:Number(fd.needDef)||0, vs:fd.vs || 'mix', needUnits:Number(fd.needDef)>0 ? 0 : Number(d?.needUnits)||0, needCrop:Number(fd.needCrop)||0, note: fd.note };
      if (d) await patch('defense', d, data, true); else await add('defense', { ...data, status: 'open' }, null, true);
      toast(d ? 'Oproep bijgewerkt.' : 'Oproep geplaatst. De alliantie ziet hem nu.');
    }
  });
}
function arrivalOf(fd, enteredAt) {
  if (fd.mode === 'at') return C.fromLocalInput(fd.at, tz());
  const s = C.parseDuration(fd.in);
  return isFinite(s) && s > 0 ? enteredAt + s * 1000 : NaN;
}

// Hulp per eenheid: de tool kiest de traagste eenheid en rekent de verdedigingspunten uit.
const VS_CHOICE = { mix: 'Gemengd of onbekend', inf: 'Vooral infanterie', cav: 'Vooral cavalerie' };
const tribeOfMember = id => Number(members().find(m => m.id === id)?.tribe) || 0;
const helpValue = (r, vs) => C.defenseValue(C.helpPoints(r, tribeOfMember(r.memberId || r.by)), vs);
const defLabel = vs => 'Verdediging' + (vs && vs !== 'mix' ? ' ' + C.VS[vs] : '');
function helpUnitField(tribe, i, value) {
  const name = C.units(tribe)[i][0];
  return `<div class="field unit-field"><button type="button" class="unit-ico-btn" data-act="unit-info" data-tribe="${tribe}" data-i="${i}" aria-haspopup="dialog" aria-label="Kenmerken van ${esc(name)}">${unitArt(tribe, i)}</button>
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
function helpForm(d, memberId=S.me, suggestion) {
  const mi = minfo(doc('members',memberId));
  const tribe = C.PLAYABLE.includes(Number(mi.tribe)) ? Number(mi.tribe) : 0;
  const report = suggestion?.r;
  const vills = report ? [{x:report.x,y:report.y,name:report.vName},...mi.vills.filter(v=>v.x!==report.x || v.y!==report.y)] : mi.vills;
  const preset = {};
  if (report && tribe && C.hasTroopDetail(report)) {
    const cls = C.UNIT_CLASS[tribe], def = C.troopUnits(report).map((n, i) => ['inf', 'cav'].includes(cls[i]) ? n : 0);
    const total = def.reduce((a, b) => a + b, 0), share = total ? Math.min(1, (suggestion.amount || total) / total) : 0;
    def.forEach((n, i) => { if (n && i < 6) preset[i] = Math.max(1, Math.round(n * share)); });
  }
  const speed = report ? (tribe ? C.manualSpeed(report, tribe) : C.reportSpeed(report, 0)) || '' : '';
  openForm({
    title: `${mi.name} · hulp naar ${d.vName || 'dorp'} ${xy(d.x, d.y)}`,
    submit: 'Toezeggen',
    body: `${report?'<p class="note">Voorstel op basis van de opgave. Controleer samenstelling en looptijd. Een toezegging verstuurt niets in Travian.</p>':''}${vills.length ? fld('f-from', 'Vanuit', villageSelect('from', vills, vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || ''))) : ''}
      ${fld('f-fromXY', vills.length ? 'Of coördinaten' : 'Vanuit dorp (x|y)', `<input id="f-fromXY" name="fromXY" placeholder="x|y">`)}
      ${tribe ? `<label>Wat stuur je?</label><div class="fgrid unit-fields">${[0, 1, 2, 3, 4, 5].map(i => helpUnitField(tribe, i, preset[i])).join('')}</div>
      <div class="fgrid">${qty('crop','Hoeveelheid graan')}${fld('f-ts', 'Toernooiveld', tsInput(report?.ts ?? mi.ts))}</div>`
      : `<div class="fgrid">${fld('f-unit', 'Traagste eenheid', unitSelect('',mi))}${fld('f-ts', 'Toernooiveld', tsInput(report?.ts ?? mi.ts))}</div>
      <div class="fgrid">${qty('units','Aantal verdedigers',suggestion?.amount)}${qty('crop','Hoeveelheid graan')}</div>`}
      ${fld('f-speed', 'Andere snelheid (velden/uur)', `<input id="f-speed" name="speed" inputmode="decimal" value="${speed}" placeholder="alleen bij held, laarzen of artefact">`)}
      ${timingFields()}
      ${fld('f-troops', 'Specificatie (optioneel)', `<input id="f-troops" name="troops" placeholder="${tribe ? 'Bijv. met held of een tweede golf' : 'Bijv. 300 Asbewakers'}">`)}
      <div class="seg" role="radiogroup"><label><input type="radio" name="mode" value="now"${report || memberId!==S.me?'':' checked'}>Al verstuurd</label><label><input type="radio" name="mode" value="later"${report || memberId!==S.me?' checked':''}>Gepland om</label></div>
      <div class="field"><input id="f-sendAt" name="sendAt" type="datetime-local" step="1" aria-label="Vertrektijd" value="${C.toLocalInput(Date.now()+60000,tz())}"></div>
      <div class="calc" id="f-calc"></div>`,
    onInput(fd, f) {
      $('#f-sendAt',f).closest('.field').hidden=fd.mode!=='later';
      const pick = helpPick(fd, tribe);
      const box = $('#f-calc', f);
      if (pick && !pick.units && !(Number(fd.crop) > 0)) { box.className = 'calc'; box.innerHTML = 'Vul in wat je stuurt; dan rekent de tool uit of je op tijd bent.'; return; }
      const r = helpCalc(d, withUnit(fd, pick, tribe));
      if (!r) { box.className = 'calc'; box.innerHTML = 'Kies je dorp en eenheid; dan rekent de tool uit of je op tijd bent.'; return; }
      const late = r.eta > d.arrival;
      const pts = pick || C.helpPoints({ unit: r.unit, units: Number(fd.units) }, tribe);
      const slow = pick?.unit ? `Traagste eenheid: <b>${esc(pick.unit.split('|')[0])}</b>. ` : '';
      box.className = 'calc' + (late ? ' late' : '');
      box.innerHTML = `${slow}${r.d.toFixed(1).replace('.', ',')} velden, looptijd <b>${C.fmtDuration(r.sec)}</b>.<br>Uiterlijk vertrekken om <b>${esc(C.fmtClock(r.latest, tz()))}</b> (${r.latest > Date.now() ? 'over ' + cd(r.latest) : 'dat is al voorbij'}).<br>${late ? `Je komt <b>${C.fmtDuration((r.eta - d.arrival) / 1000)} te laat</b>.` : `Je bent er <b>${C.fmtDuration((d.arrival - r.eta) / 1000)}</b> vóór de aanval.`}`
        + (pts.defInf || pts.defCav ? `<br>Verdediging <b>${N(pts.defInf)}</b> tegen infanterie · <b>${N(pts.defCav)}</b> tegen cavalerie${d.needDef ? `, telt als <b>${N(C.defenseValue(pts, d.vs))}</b> voor deze oproep` : ''}.` : '');
    },
    async onSubmit(fd) {
      const pick = helpPick(fd, tribe), fx = withUnit(fd, pick, tribe);
      const r = helpCalc(d, fx);
      if (!r || !Number.isFinite(r.sec)) throw new Error('Controleer je dorp, snelheid, toernooiveld en looptijd.');
      if (!isFinite(r.sendAt)) throw new Error('Vul je vertrektijd in.');
      const units = pick ? pick.units : Number(fd.units) || 0;
      const troops = fd.troops.trim() || (pick?.units ? C.describeTroops(tribe, pick.counts) : '');
      if (!(units>0 || Number(fd.crop)>0 || troops)) throw new Error('Vul de aantallen of een omschrijving in.');
      const pts = pick || C.helpPoints({ unit: r.unit, units }, tribe);
      await add('defense_resp', { units, crop:Number(fd.crop)||0, defInf:pts.defInf, defCav:pts.defCav, callId: d.id, memberId, fromName: r.from.name || '', fx: r.from.x, fy: r.from.y, unit: r.unit, speed:r.speed, exact:r.exact, boots:r.boots, standard:r.standard, artefact:r.artefact, ts: Number(fx.ts) || 0, troops, sendAt: r.sendAt, eta: r.eta, sent: fd.mode === 'now' }, null, true);
      toast(r.eta > d.arrival ? 'Toegezegd, maar je komt te laat. Overleg met de verdediger.' : 'Toegezegd. Dank je!');
    }
  });
}
function helpCalc(d, fd) {
  const from = pickVillage(fd, 'from');
  const u = unitOf(fd);
  if (!from || !(u.speed > 0)) return null;
  const dd = C.dist(from, d), sec = C.estimateTrip(dd, {...u,ts:fd.ts}, settings().worldSpeed || 1);
  const sendAt = fd.mode === 'later' ? C.fromLocalInput(fd.sendAt, tz()) : Date.now();
  return { from, ...u, d: dd, sec, sendAt, eta: sendAt + sec * 1000, latest: d.arrival - sec * 1000 };
}

function opForm(o, preset = {}) {
  const tx = o ? o.tx : preset.x, ty = o ? o.ty : preset.y;
  const tv = tx != null && S.idx ? S.idx.byXY.get(tx + '|' + ty) : null;
  openForm({
    title: o ? 'Operatie bewerken' : 'Nieuwe operatie',
    body: `${fld('f-name', 'Naam', `<input id="f-name" name="name" required maxlength="40" value="${esc(o ? o.name : '')}" placeholder="bijv. Zonsopgang">`)}
      <div class="fgrid">${fld('f-txy', 'Doel (x|y)', `<input id="f-txy" name="txy" required value="${tx != null ? esc(tx + '|' + ty) : ''}">`)}${fld('f-target', 'Naam van het doel', `<input id="f-target" name="target" value="${esc(o ? o.target : tv ? tv.player + ' – ' + tv.name : '')}">`)}</div>
      ${fld('f-landing', 'Landing (servertijd)', `<input id="f-landing" name="landing" type="datetime-local" step="1" required value="${o ? C.toLocalInput(o.landing, tz()) : ''}">`, 'Alle golven landen op deze seconde of vlak erna, in de volgorde van de golven.')}
      ${fld('f-kind', 'Soort', `<select id="f-kind" name="kind">${opt('echt', 'Echte aanval', o ? o.kind : 'echt')}${opt('nep', 'Nepaanval', o ? o.kind : '')}${opt('mix', 'Echt en nep', o ? o.kind : '')}</select>`)}
      ${fld('f-note', 'Instructies', `<textarea id="f-note" name="note" placeholder="Golfvolgorde, wat te sturen, wat niet">${esc(o ? o.note : '')}</textarea>`)}`,
    async onSubmit(fd) {
      const t = C.parseXY(fd.txy);
      if (!t) throw new Error('Vul de coördinaten van het doel in.');
      const landing = C.fromLocalInput(fd.landing, tz());
      if (!isFinite(landing)) throw new Error('Vul de landingstijd in.');
      const data = { name: fd.name.trim(), tx: t.x, ty: t.y, target: fd.target, landing, kind: fd.kind, note: fd.note };
      if (!data.name) throw new Error('Geef de operatie een naam.');
      if (!o && landing<=Date.now()) throw new Error('Plan de landing in de toekomst.');
      const village = S.idx?.byXY.get(t.x+'|'+t.y);
      const target = village ? relations()(village) : members().some(m=>m.vills.some(v=>v.x===t.x && v.y===t.y)) ? 'ours' : 'other';
      if (['ours','me','nap','ally'].includes(target)) {
        const warning = target==='nap' ? 'een niet-aanvalspact' : target==='ally' ? 'een bondgenoot' : 'je eigen alliantie';
        if (!await confirmBox('Controleer het doel','Dit doel hoort volgens de kaart bij '+warning+'. Toch opnemen in de planning?','Opnemen')) return false;
      }
      if (o) await patch('ops', o, data, true); else await add('ops', { ...data, status: 'gepland' }, null, true);
      toast('Operatie opgeslagen.');
    }
  });
}

function joinForm(o, memberId=S.me) {
  const mi = minfo(doc('members',memberId));
  const vills = mi.vills;
  openForm({
    title: `${mi.name} · ${o.name}`,
    submit: memberId===S.me ? 'Meedoen' : 'Golf toewijzen',
    body: `${vills.length ? fld('f-from', 'Vanuit', villageSelect('from', vills, vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || ''))) : ''}
      ${fld('f-fromXY', vills.length ? 'Of coördinaten' : 'Vanuit dorp (x|y)', `<input id="f-fromXY" name="fromXY" placeholder="x|y">`)}
      <div class="fgrid">${fld('f-unit', 'Traagste eenheid', unitSelect('',mi))}${fld('f-ts', 'Toernooiveld', tsInput(mi.ts))}</div>
      ${fld('f-speed', 'Andere snelheid (velden/uur)', `<input id="f-speed" name="speed" inputmode="decimal" placeholder="alleen bij held, laarzen of artefact">`)}
      ${timingFields()}
      ${fld('f-offset','Vertraging na eerste landing (seconden)', '<input id="f-offset" type="number" min="0" max="3600" step="1" name="offset" value="0">')}
      <div class="fgrid">${fld('f-wave', 'Golf', `<select id="f-wave" name="wave">${Object.entries(WAVES).map(([k, l]) => opt(k, l, o.kind === 'nep' ? 'nep' : 'opruimen')).join('')}</select>`)}${fld('f-troops', 'Troepen', `<input id="f-troops" name="troops" placeholder="bijv. 400 Khopesh, 20 rammen">`)}</div>
      <div class="calc" id="f-calc"></div>`,
    onInput(fd, f) {
      const from = pickVillage(fd, 'from'), u = unitOf(fd), box = $('#f-calc', f);
      if (!from || !(u.speed > 0)) { box.innerHTML = 'Kies je dorp en traagste eenheid.'; return; }
      const t = partTimes(o, { fx: from.x, fy: from.y, ...u, offset:Number(fd.offset), ts: Number(fd.ts) || 0 });
      box.className = 'calc' + (t.send < Date.now() ? ' late' : '');
      box.innerHTML = `${t.d.toFixed(1).replace('.', ',')} velden, looptijd <b>${C.fmtDuration(t.sec)}</b>. Landing <b>${esc(when(t.landing))}</b>.<br>Vertrekken om <b>${esc(when(t.send))}</b> ${t.send < Date.now() ? '— dat is al voorbij, je haalt de landing niet.' : '(over ' + cd(t.send) + ').'}`;
    },
    async onSubmit(fd) {
      const from = pickVillage(fd, 'from'), u = unitOf(fd);
      if (!from || !(u.speed > 0)) throw new Error('Controleer je dorp, snelheid en looptijd (uu:mm:ss).');
      await add('ops_part', { opId: o.id, memberId, fromName: from.name || '', fx: from.x, fy: from.y, ...u, ts: Number(fd.ts) || 0, wave: fd.wave, offset:Number(fd.offset), troops: fd.troops, sent: false }, null, true);
      toast('Golf gepland voor '+mi.name+'.');
    }
  });
}

function reqForm(r, memberId=r?.memberId || r?.by || S.me) {
  const mi = minfo(doc('members',memberId));
  const vills = mi.vills;
  openForm({
    title: (r ? 'Verzoek bewerken' : 'Grondstoffen vragen')+' · '+mi.name,
    submit: r ? 'Opslaan' : 'Vragen',
    body: `${vills.length ? fld('f-to', 'Voor dorp', villageSelect('to', vills, r ? r.x + '|' + r.y + '|' + (r.vName || '') : vills[0].x + '|' + vills[0].y + '|' + (vills[0].name || ''))) : ''}
      ${fld('f-toXY', vills.length ? 'Of coördinaten' : 'Voor dorp (x|y)', `<input id="f-toXY" name="toXY" placeholder="x|y" value="${r?.x!=null && !vills.some(v => v.x===r.x && v.y===r.y) ? xy(r.x,r.y) : ''}">`)}
      <div class="fgrid">${RES.map(([k, l]) => fld('f-' + k, l, `<input id="f-${k}" name="${k}" type="number" min="0" step="1" inputmode="numeric" value="${r ? Number(r[k]) || '' : ''}">`)).join('')}</div>
      ${fld('f-reason', 'Waarvoor', `<input id="f-reason" name="reason" maxlength="80" value="${esc(r ? r.reason : '')}" placeholder="bijv. ambassade 3, residentie 10">`)}
      ${fld('f-deadline', 'Uiterlijk (servertijd, mag leeg)', `<input id="f-deadline" name="deadline" type="datetime-local" step="1" value="${r && r.deadline ? C.toLocalInput(r.deadline, tz()) : ''}">`)}`,
    async onSubmit(fd) {
      const v = pickVillage(fd, 'to');
      const data = { memberId, vName: v ? v.name : '', x: v ? v.x : null, y: v ? v.y : null, reason: fd.reason, deadline: fd.deadline ? C.fromLocalInput(fd.deadline, tz()) : null };
      for (const [k] of RES) data[k] = Math.max(0, Math.round(Number(fd[k]) || 0));
      if (!RES.some(([k]) => data[k] > 0)) throw new Error('Vul in hoeveel je van iets nodig hebt.');
      if (r) await patch('resreq', r, data, true); else await add('resreq', { ...data, status: 'open' }, null, true);
      toast('Verzoek geplaatst.');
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
  if (!options.length) return toast('Voeg eerst een extra lid toe via Leden.');
  openForm({title:'Kies een lid',submit:'Verder',body:fld('f-speler','Speler',`<select id="f-speler" name="member">${options.map(m => opt(m.id,m.name+(m.managed?' · beheerprofiel':''))).join('')}</select>`),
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
  const vills = [...mi.vills];
  if (r.x!=null) vills.sort((a,b)=>C.dist(a,r)-C.dist(b,r));
  openForm({
    title: `${mi.name} → grondstoffen naar ${mname(r.memberId || r.by)}`,
    submit: 'Toezeggen',
    body: `<p class="muted small" style="margin-bottom:10px">Nog open: ${RES.filter(([k]) => Number(r[k]) > 0).map(([k, l]) => `${l} ${N(rest(k))}`).join(' · ')}</p>
      <div class="fgrid">${RES.filter(([k]) => Number(r[k]) > 0).map(([k, l]) => fld('f-' + k, l, `<input id="f-${k}" name="${k}" type="number" min="0" step="1" inputmode="numeric" value="${rest(k) || ''}">`)).join('')}</div>
      ${vills.length ? fld('f-from','Vanuit',villageSelect('from',vills,vills[0].x+'|'+vills[0].y+'|'+(vills[0].name || '')),r.x!=null?'Het dichtstbijzijnde dorp staat bovenaan.':'') : ''}
      ${fld('f-fromXY','Andere vertrekplek (optioneel)','<input id="f-fromXY" name="fromXY" placeholder="x|y">')}
      <div class="fgrid">${fld('f-capacity','Per handelaar',`<input type="number" step="1" min="1" name="capacity" id="f-capacity" value="${C.merchants(mi.tribe,1)?.capacity || ''}">`,'Pas aan voor je bonussen.')}
      ${fld('f-journey','Reistijd uit de marktplaats','<input id="f-journey" name="exact" placeholder="UU:MM:SS">','Leeg laten voor een raming.')}</div>
      <div class="calc" id="f-calc"></div>`,
    onInput(fd, f) {
      const total = RES.reduce((s, [k]) => s + (Number(fd[k]) || 0), 0);
      const t = Number(mi.tribe) || 0, m = C.merchants(t, total), from = pickVillage(fd, 'from');
      const box = $('#f-calc', f);
      const capacity=Number(fd.capacity) || m?.capacity;
      const count=capacity && total?Math.ceil(total/capacity):0;
      const exact=fd.exact?C.parseDuration(fd.exact):0;
      const trip=C.shipment(r,{fx:from?.x,fy:from?.y,exact},t,settings().worldSpeed);
      box.classList.toggle('late',!!trip?.latest && trip.latest<Date.now());
      box.innerHTML=`Totaal <b>${N(total)}</b> grondstoffen${count?' · <b>'+N(count)+'</b> '+(count===1?'handelaar':'handelaren'):''}.
        ${trip?`<br>${exact?'Reistijd':'Geschatte reistijd'} <b>${C.fmtDuration(trip.sec)}</b>. Bij direct vertrek verwacht om ${esc(when(Date.now()+trip.sec*1000))}.
        ${trip.latest?'<br>Uiterlijk vertrekken · '+esc(when(trip.latest))+(trip.latest<Date.now()?' · te laat':''):''}`:''}`;
    },
    async onSubmit(fd) {
      const data = { reqId: r.id, memberId, sent: false, received: false };
      for (const [k] of RES) data[k] = Math.max(0, Math.round(Number(fd[k]) || 0));
      if (!RES.some(([k]) => data[k] > 0)) throw new Error('Vul in wat je stuurt.');
      const from = pickVillage(fd, 'from');
      if (fd.fromXY?.trim() && !from) throw new Error('Controleer de vertrekplek.');
      if (fd.exact?.trim()) {
        data.exact=C.parseDuration(fd.exact);
        if (!(data.exact>0)) throw new Error('Controleer de reistijd in UU:MM:SS.');
      }
      if (from) Object.assign(data, { fromName: from.name || '', fx: from.x, fy: from.y });
      await add('respledge', data, null, true);
      toast('Toegezegd. Zet het op verstuurd zodra de handelaren onderweg zijn.');
    }
  });
}

function dipForm(d, aid) {
  const al = aid && S.idx ? S.idx.byAid.get(Number(aid)) : null;
  openForm({
    title: d ? 'Alliantie bewerken' : 'Alliantie toevoegen',
    body: `<div class="fgrid">${fld('f-tag', 'Tag', `<input id="f-tag" name="tag" required maxlength="12" value="${esc(d ? d.tag : al ? al.tag : '')}">`)}${fld('f-status', 'Status', `<select id="f-status" name="status">${Object.entries(DIPLO).map(([k, [l]]) => opt(k, l, d ? d.status : 'gesprek')).join('')}</select>`)}</div>
      ${fld('f-name', 'Volledige naam', `<input id="f-name" name="name" maxlength="40" value="${esc(d ? d.name : '')}">`)}
      <div class="fgrid">${fld('f-since', 'Sinds', `<input id="f-since" name="since" type="date" value="${esc(d ? d.since : todayStr())}">`)}${fld('f-contact', 'Contactpersoon', `<input id="f-contact" name="contact" list="dl-players" value="${esc(d ? d.contact : '')}">`)}</div>
      ${fld('f-review', 'Verdrag nakijken op', `<input type="date" name="review" id="f-review" value="${esc(d?.review)}">`)}
      ${fld('f-note', 'Afspraken', `<textarea id="f-note" name="note" placeholder="Wat is er afgesproken, tot wanneer?">${esc(d ? d.note : '')}</textarea>`)}`,
    async onSubmit(fd) {
      const tag = fd.tag.trim();
      if (!tag) throw new Error('Vul de tag in.');
      let foundAid = al ? al.aid : d ? d.aid : null;
      if (!foundAid && S.idx) for (const a of S.idx.byAid.values()) if (String(a.tag).toLowerCase() === tag.toLowerCase()) foundAid = a.aid;
      const data = { tag, name: fd.name, status: fd.status, since: fd.since, review:fd.review, contact: fd.contact, note: fd.note, aid: foundAid || null };
      if (d) await patch('diplo', d, data, true); else await add('diplo', data, null, true);
    }
  });
}

function goalForm(g) {
  openForm({
    title: g ? 'Doel bewerken' : 'Doel toevoegen',
    body: `${fld('f-title', 'Doel', `<input id="f-title" name="title" required maxlength="60" value="${esc(g ? g.title : '')}" placeholder="bijv. 10.000 inwoners">`)}
      <div class="fgrid">${fld('f-metric', 'Meten met', `<select id="f-metric" name="metric">${Object.entries(METRICS).map(([k, l]) => opt(k, l, g ? g.metric : 'pop')).join('')}</select>`)}${fld('f-target', 'Streefwaarde', `<input id="f-target" name="target" type="number" min="1" required inputmode="numeric" value="${g ? Number(g.target) || '' : ''}">`)}</div>
      <div class="fgrid">${fld('f-current', 'Huidige stand', `<input id="f-current" name="current" type="number" min="0" inputmode="numeric" value="${g ? Number(g.current) || '' : ''}">`, 'Voor handmatige doelen of als beginstand bij bijdragen.')}${fld('f-deadline', 'Voor', `<input id="f-deadline" name="deadline" type="date" value="${esc(g ? g.deadline : '')}">`)}</div>`,
    async onSubmit(fd) {
      if (!fd.title.trim() || !(Number(fd.target) > 0)) throw new Error('Vul het doel en een streefwaarde in.');
      const data = { title: fd.title.trim(), metric: fd.metric, target: Number(fd.target), current: Number(fd.current) || 0, deadline: fd.deadline };
      if (g) await patch('goals', g, data, true); else await add('goals', data, null, true);
    }
  });
}

function annForm(a) {
  openForm({
    title: a ? 'Aankondiging bewerken' : 'Nieuwe aankondiging',
    submit: a ? 'Opslaan' : 'Plaatsen',
    body: `${fld('f-title', 'Titel', `<input id="f-title" name="title" required maxlength="80" value="${esc(a ? a.title : '')}">`)}
      ${fld('f-body', 'Bericht', `<textarea id="f-body" name="body" rows="6">${esc(a ? a.body : '')}</textarea>`)}
      <label class="check"><input type="checkbox" name="pinned"${a && a.pinned ? ' checked' : ''}>Vastzetten bovenaan</label>`,
    async onSubmit(fd) {
      if (!fd.title.trim()) throw new Error('Geef een titel.');
      const data = { title: fd.title.trim(), body: fd.body, pinned: !!fd.pinned };
      if (a) await patch('announcements', a, data, true); else await add('announcements', data, null, true);
    }
  });
}

function taskForm(t) {
  openForm({
    title: t ? 'Taak bewerken' : 'Nieuwe taak',
    body: `${fld('f-title', 'Taak', `<input id="f-title" name="title" required maxlength="80" value="${esc(t ? t.title : '')}" placeholder="bijv. Ambassade naar niveau 1">`)}
      <div class="fgrid">${fld('f-assignee', 'Voor', `<select id="f-assignee" name="assignee">${opt('iedereen', 'Iedereen', t ? t.assignee : 'iedereen')}${members().map(m => opt(m.id, m.name, t ? t.assignee : '')).join('')}</select>`)}${fld('f-due', 'Voor datum', `<input id="f-due" name="due" type="date" value="${esc(t ? t.due : '')}">`)}</div>
      ${fld('f-repeat','Herhalen',`<select id="f-repeat" name="repeat">${opt('','Eenmalig',t?.repeat)}${opt('daily','Dagelijks',t?.repeat)}${opt('weekly','Wekelijks',t?.repeat)}</select>`,'Na de deadline opent de taak vanzelf opnieuw voor de volgende dag of week.')}
      ${fld('f-note', 'Toelichting', `<input id="f-note" name="note" maxlength="120" value="${esc(t ? t.note : '')}">`)}`,
    async onSubmit(fd) {
      if (!fd.title.trim()) throw new Error('Beschrijf de taak.');
      const data = { title: fd.title.trim(), assignee: fd.assignee, due: fd.due, repeat:fd.repeat, note: fd.note };
      if (t) await patch('tasks', t, data, true); else await add('tasks', data, null, true);
    }
  });
}

function claimForm(sel) {
  openForm({
    title: `Plek ${xy(sel.x, sel.y)}`,
    submit: 'Opslaan',
    body: `${fld('f-type', 'Soort vallei', `<select id="f-type" name="type">${Object.entries(CLAIMT).map(([k, l]) => opt(k, l, '15c')).join('')}</select>`, 'Bekijk het veld in het spel; de openbare kaart toont dit niet.')}
      <div class="seg" role="radiogroup"><label><input type="radio" name="for" value="me" checked>Reserveren</label><label><input type="radio" name="for" value="">Als tip delen</label></div>
      ${role()==='leider' ? fld('f-forMember','Reserveren voor',`<select id="f-forMember" name="forMember">${members().map(m=>opt(m.id,m.name,S.me)).join('')}</select>`) : ''}
      ${fld('f-note', 'Notitie', `<input id="f-note" name="note" maxlength="80" placeholder="bijv. oase 50% graan ernaast">`)}`,
    async onSubmit(fd) {
      const id = ('c_' + sel.x + '_' + sel.y).replace(/-/g, 'm');
      if (doc('claims', id)) throw new Error('Deze plek is al gemeld.');
      await add('claims', { x: sel.x, y: sel.y, type: fd.type, note: fd.note, for: fd.for === 'me' ? fd.forMember || S.me : '' }, id, true);
      toast(fd.for === 'me' ? 'Plek gereserveerd. Andere leden zien hem op de kaart.' : 'Tip gedeeld.');
    }
  });
}

function markForm(sel) {
  openForm({
    title: `Markeren ${xy(sel.x, sel.y)}`,
    body: `${fld('f-kind', 'Soort', `<select id="f-kind" name="kind">${Object.entries(MARKT).map(([k, l]) => opt(k, l, 'doel')).join('')}</select>`)}${fld('f-label', 'Notitie', `<input id="f-label" name="label" maxlength="80">`)}`,
    async onSubmit(fd) {
      const id = ('m_' + sel.x + '_' + sel.y).replace(/-/g, 'm');
      await add('marks', { x: sel.x, y: sel.y, kind: fd.kind, label: fd.label }, id, true);
    }
  });
}

function profileForm(id = S.me) {
  const m = id ? doc('members',id) : { name:'',status:'actief' };
  const mi = minfo(m);
  const manual = (m.villages || []).map(v => `${v.name || 'Dorp'} ${xy(v.x, v.y)}`).join('\n');
  openForm({
    title: !id ? 'Lid toevoegen' : id === S.me ? 'Mijn profiel' : m.name+' bewerken',
    body: `${!id ? '<p class="note">Je kunt dit lid alvast inplannen. Met een koppelcode kan de speler later zelf inloggen. Er gaat geen uitnodiging naar het spel.</p>' : ''}
      ${fld('f-name', 'Naam in de tool', `<input id="f-name" name="name" required maxlength="40" value="${esc(m.name)}">`)}
      ${fld('f-player', 'Speler op de kaart', `<input id="f-player" name="player" list="dl-players" value="${esc(mi.player ? mi.player.player : '')}" autocomplete="off">`, mi.player ? `Gekoppeld: ${mi.player.villages.length} dorp(en), ${N(mi.player.pop)} inwoners.` : 'Kies je spelernaam, dan komen je dorpen en populatie vanzelf in de tool.')}
      <div class="fgrid">${fld('f-tribe', 'Volk', `<select id="f-tribe" name="tribe">${opt('', 'Volgens de kaart', m.tribe || '')}${C.PLAYABLE.map(t => opt(t, C.tribeName(t), m.tribe || '')).join('')}</select>`)}${fld('f-ts', 'Toernooiveld (hoofddorp)', tsInput(m.ts))}</div>
      <div class="fgrid">${fld('f-status', 'Status', `<select id="f-status" name="status">${Object.entries(STATUS).map(([k, l]) => opt(k, l, m.status || 'actief')).join('')}</select>`)}${fld('f-hours', 'Meestal online', `<input id="f-hours" name="activeHours" maxlength="40" value="${esc(m.activeHours || '')}" placeholder="bijv. 07–08 en 19–23">`)}</div>
      ${fld('f-sitter', 'Sitter', `<input id="f-sitter" name="sitter" list="dl-players" maxlength="40" value="${esc(m.sitter || '')}">`, 'Wie kan je account bijhouden als je weg bent.')}
      ${fld('f-villages', 'Dorpen die nog niet op de kaart staan', `<textarea id="f-villages" name="villages" rows="3" placeholder="Naam (x|y), één per regel">${esc(manual)}</textarea>`, 'De openbare kaart wordt één keer per dag bijgewerkt. Nieuwe dorpen kun je hier alvast zetten.')}
      ${fld('f-note', 'Notitie voor de alliantie', `<input id="f-note" name="note" maxlength="120" value="${esc(m.note || '')}">`)}`,
    async onSubmit(fd) {
      let uid = m.uid || null;
      if (!id && !fd.player.trim() && playerByName(fd.name)) fd.player=fd.name;
      if (fd.player.trim()) { const p = playerByName(fd.player); if (!p) throw new Error('Deze speler staat niet op de kaart. Kies een naam uit de lijst.'); uid = p.uid; } else if (mi.player) uid = null;
      const villages = fd.villages.split('\n').map(l => { const p = C.parseXY(l); return p ? { x: p.x, y: p.y, name: l.replace(/[‭‬]/g, '').replace(/\(?\s*[-−]?\d{1,3}\s*\|\s*[-−]?\d{1,3}\s*\)?\s*$/, '').trim().slice(0, 40) } : null; }).filter(Boolean).slice(0, 30);
      if (villages.length !== fd.villages.split('\n').filter(l => l.trim()).length) throw new Error('Controleer je dorpen. Gebruik Naam (x|y), maximaal 30 regels.');
      S.map.centered = false;
      const data = { name: fd.name.trim(), uid, tribe: Number(fd.tribe) || null, ts: Number(fd.ts) || 0, status: fd.status, activeHours: fd.activeHours, sitter: fd.sitter, villages, note: fd.note };
      if (id) await patch('members',m,data,true); else await add('members',data,null,true);
      toast('Profiel opgeslagen.');
    }
  });
}

function memberDialog(id) {
  const m = members().find(x => x.id === id) || minfo(doc('members', id) || {});
  if (!m.id) return;
  const lead = role() === 'leider';
  openForm({
    title: m.name,
    submit: lead ? 'Opslaan' : '',
    body: `<dl class="kv"><dt>Rol</dt><dd>${esc(ROLES[m.role] || 'Lid')}</dd><dt>Volk</dt><dd>${tribeBadge(m.tribe)}</dd><dt>Inwoners</dt><dd>${m.pop ? N(m.pop) : '–'}</dd><dt>Status</dt><dd>${esc(STATUS[m.status] || 'Actief')}${m.activeHours ? ' · ' + esc(m.activeHours) : ''}</dd><dt>Sitter</dt><dd>${esc(m.sitter || '–')}</dd><dt>In de tool</dt><dd>${esc(ago(m.lastSeen))}</dd>${m.note ? `<dt>Notitie</dt><dd>${esc(m.note)}</dd>` : ''}</dl>
      ${m.vills.length ? `<div class="tbl"><table><thead><tr><th>Dorp</th><th>Plek</th><th class="r">Inwoners</th></tr></thead><tbody>${m.vills.map(v => `<tr><td>${esc(v.name || 'Dorp')}${v.cap ? ' <span class="tag">hoofddorp</span>' : ''}${v.manual ? ' <span class="tag dim">zelf ingevuld</span>' : ''}</td><td><a href="#kaart" data-act="goto" data-x="${v.x}" data-y="${v.y}">${xy(v.x, v.y)}</a></td><td class="r num">${v.pop ? N(v.pop) : '–'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nog geen dorpen bekend.</p>'}
      <div class="row">${canCreate('ops') || role()==='verdedigingsleider' ? `<button type="button" class="btn small" data-act="member-troops" data-id="${m.id}">Troepen opgeven</button>` : ''}
        ${lead ? `<button type="button" class="btn small" data-act="member-res" data-member="${m.id}">Grondstoffen vragen</button>` : ''}</div>
      ${lead ? `<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">${fld('f-role', 'Rol in de alliantie', `<select id="f-role" name="role">${Object.entries(ROLES).map(([k, l]) => opt(k, l, m.role)).join('')}</select>`)}
        <div class="row"><button class="btn" type="button" data-act="member-edit" data-id="${m.id}">Profiel bewerken</button>
        ${!CLOUD || m.managed && !DEMO ? `<button class="btn" type="button" data-act="linkcode" data-id="${m.id}">${CLOUD?'Account koppelen':'Koppelcode voor nieuw apparaat'}</button>` : ''}${m.id !== S.me ? `<button class="btn quiet" type="button" data-act="kick" data-id="${m.id}">Uit de tool zetten</button>` : ''}</div><p class="muted small" id="lc-out" style="margin-top:8px"></p>` : ''}`,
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
    title: 'Alliantie-instellingen',
    body: `<div class="fgrid">${fld('f-name', 'Naam', `<input id="f-name" name="name" required maxlength="40" value="${esc(s.name || '')}">`)}${fld('f-tag', 'Tag', `<input id="f-tag" name="tag" maxlength="8" value="${esc(s.tag || '')}">`)}</div>
      ${fld('f-aid', 'Alliantie in het spel', `<input id="f-aid" name="aid" inputmode="numeric" value="${esc(s.aid || '')}" placeholder="id of tag na oprichting">`, 'Na de oprichting: tag of id. Dan herkent de tool spelers die in het spel lid zijn.')}
      <div class="fgrid">${fld('f-embassy', 'Ambassade oprichter', `<input id="f-embassy" name="embassy" type="number" min="0" max="20" inputmode="numeric" value="${Number(s.embassy) || 0}">`)}${fld('f-tz', 'Servertijd t.o.v. UTC', `<select id="f-tz" name="tz">${tzs.map(h => opt(h * 60, (h >= 0 ? 'UTC+' : 'UTC−') + String(Math.abs(h)).replace('.5', ':30'), Number(s.tzOffset) || 0)).join('')}</select>`)}${fld('f-speed', 'Wereldsnelheid', `<select id="f-speed" name="worldSpeed">${[1,2,3,5,10].map(v=>opt(v,"×"+v+" · troepen ×"+C.movementFactor(v),s.worldSpeed)).join("")}</select>`)}</div>
      <label class="check"><input type="checkbox" name="autoRoster"${s.autoRoster ? ' checked' : ''}>Nieuwe leden van de dagkaart overnemen</label>
      <p class="muted small">Deze spelers krijgen een beheerprofiel zonder eigen toegang. Je laat nieuwe aanmeldingen zelf toe.</p>
      <label class="check"><input type="checkbox" name="founded"${s.founded ? ' checked' : ''}>De alliantie is in het spel opgericht</label>
      ${CLOUD ? '<p class="muted small">Beheer de toegangscode via Leden → Uitnodigen.</p>' : fld('f-code', 'Toegangscode voor nieuwe leden', `<input id="f-code" name="joinCode" minlength="6" value="${esc(code)}" autocomplete="off">`, 'Wijzig hem als hij is uitgelekt. Leden die al binnen zijn, blijven binnen.')}`,
    async onSubmit(fd) {
      let aid = fd.aid.trim();
      if (fd.joinCode && fd.joinCode.trim().length < 6) throw new Error('Gebruik minstens 6 tekens voor de toegangscode.');
      if (aid && !/^\d+$/.test(aid) && !S.idx) throw new Error('Gebruik het numerieke alliantie-id zolang de wereldkaart niet geladen is.');
      if (aid && !/^\d+$/.test(aid) && S.idx) { const a = [...S.idx.byAid.values()].find(x => String(x.tag).toLowerCase() === aid.toLowerCase()); if (!a) throw new Error('Deze tag staat nog niet op de kaart. Probeer het morgen of vul het id in.'); aid = a.aid; }
      await write([{ op: 'merge', col: 'settings', id: 'alliance', ifV: s._v, data: { name: fd.name.trim(), tag: fd.tag.trim(), aid: aid ? Number(aid) : null, embassy: Number(fd.embassy) || 0, tzOffset: Number(fd.tz) || 0, worldSpeed: Number(fd.worldSpeed) || 1, founded: !!fd.founded,autoRoster:!!fd.autoRoster } }], true, fd.joinCode && fd.joinCode !== code ? fd.joinCode : undefined);
      toast('Instellingen opgeslagen.');
    }
  });
}

function personalKey() {
  openForm({title:'Persoonlijke inlogsleutel',submit:'Nieuwe sleutel maken',body:`<p>Met deze sleutel kun je na afmelden opnieuw inloggen. Een nieuwe sleutel vervangt je vorige. Bewaar hem privé.</p>
    <label class="check"><input type="checkbox" name="others">Ook mijn andere sessies afmelden</label>
    <label class="check"><input type="checkbox" name="revoke">Alleen mijn sleutel intrekken</label>`,
    async onSubmit(fd) {
      const r = await api('/api/personal',{revoke:!!fd.revoke,logoutOthers:!!fd.others});
      if (!r.code) { toast('Sleutel ingetrokken.'); return; }
      openForm({title:'Bewaar je sleutel',submit:'',body:`<p>Je ziet hem maar één keer. Gebruik bij het aanmelden de optie ‘Al lid?’.</p><input aria-label="Persoonlijke inlogsleutel" id="own-key" readonly value="${esc(r.code)}"><p class="muted small">Deze sleutel geeft toegang tot je profiel. Deel hem met niemand.</p>`});
      $('#own-key').select();
      return false;
    }
  });
}

async function linkDevice(memberId) {
  try {
    const r = await api('/api/linkcode', memberId ? { memberId } : {});
    const out = dlg.open && $('#lc-out');
    const text = CLOUD ? `Geef alleen deze speler de persoonlijke code voor Mijn account → Lid worden. De code is 15 minuten geldig. ${r.code}` : `Koppelcode ${r.code}, ${r.minutes} minuten geldig. Open de tool op het andere apparaat en vul hem in onder "Al lid?".`;
    if (out) out.textContent = text;
    else openForm({ title: 'Ander apparaat koppelen', submit: '', body: `<p style="font-size:34px;font-weight:800;letter-spacing:.12em;text-align:center;margin:8px 0" class="num">${esc(r.code)}</p><p>${esc(text)}</p>` });
  } catch (e) { toast(e.message, 'err'); }
}

function copySchedule(o) {
  const parts = list('ops_part').filter(p => p.opId === o.id).map(p => ({ ...p, ...partTimes(o, p) })).sort((a, b) => a.send - b.send);
  const lines = [`${o.name} – doel ${o.target || ''} ${xy(o.tx, o.ty)}`, `Landing ${when(o.landing)} (servertijd)`, '', ...parts.map(p => `${when(p.send)}  ${mname(p.memberId)} – ${p.unit} uit ${xy(p.fx, p.fy)} (${WAVES[p.wave] || ''} +${p.offset || 0}s, landing ${when(p.landing)})`)];
  const text = lines.join('\n');
  const done = () => toast('Schema gekopieerd. Plak het in een bericht in het spel.');
  const fallback = () => openForm({ title: 'Schema', submit: '', body: `<textarea rows="10" readonly>${esc(text)}</textarea><p class="muted small">Selecteer en kopieer de tekst.</p>` });
  try { navigator.clipboard.writeText(text).then(done, fallback); } catch { fallback(); }
}

// ---------- acties ----------
const A = {
  settings: () => settingsForm(),
  profile: () => profileForm(),
  'member-new': () => profileForm(null),
  'member-edit': el => profileForm(el.dataset.id),
  delegate,
  more() { const b=badges();openMenu(availableViews().filter(([k]) => !BOTTOM.includes(k)).map(([k, l]) => [l+(b[k]?' ('+b[k]+' open)':''), () => { location.hash = k; }]), true); },
  me() {
    const items = [['Mijn profiel', () => profileForm()]];
    if (!CLOUD) items.push(['Ander apparaat koppelen', () => linkDevice()]);
    if (CLOUD && !DEMO) items.push(['Mijn account', () => location.assign('/account/')]);
    if (me().approved) items.push(['Lokale meldingen',T.reminderForm]);
    if (me().approved && !DEMO && !CLOUD) items.push(['Persoonlijke inlogsleutel',personalKey]);
    if (role() === 'leider' && me().approved) items.push(['Alliantie-instellingen',settingsForm]);
    if (isLead()) items.push(['Kaartgegevens verversen',() => loadWorld(true)]);
    items.push(['Afmelden',() => logout()]);
    openMenu(items);
  },
  logout: () => logout(),
  'member-res': el => reqForm(null,el.dataset.member),
  'def-new': el => defForm(null, { x: el.dataset.x != null ? Number(el.dataset.x) : undefined, y: el.dataset.y != null ? Number(el.dataset.y) : undefined }),
  'suggest-help': el => helpForm(doc('defense',el.dataset.id),doc('troops',el.dataset.report).memberId,{r:doc('troops',el.dataset.report),amount:Number(el.dataset.amount)}),
  'def-help': el => helpForm(doc('defense', el.dataset.id)),
  'def-edit': el => defForm(doc('defense', el.dataset.id)),
  'def-close': el => patch('defense', doc('defense', el.dataset.id), { status: 'gesloten' }).catch(() => { }),
  'def-del': el => remove('defense',doc('defense',el.dataset.id),'De oproep en alle toezeggingen verdwijnen.'),
  'resp-sent': el => { const r = doc('defense_resp', el.dataset.id); const now = Date.now(); patch('defense_resp', r, { sent: true, sendAt: now, eta: now + (r.eta - r.sendAt) }).catch(() => { }); },
  'resp-del': el => remove('defense_resp', doc('defense_resp', el.dataset.id), 'Deze toezegging verdwijnt.'),
  'op-new': el => opForm(null, { x: el.dataset.x != null ? Number(el.dataset.x) : undefined, y: el.dataset.y != null ? Number(el.dataset.y) : undefined }),
  'op-edit': el => opForm(doc('ops', el.dataset.id)),
  'op-join': el => joinForm(doc('ops', el.dataset.id)),
  'op-done': el => patch('ops', doc('ops', el.dataset.id), { status: 'afgerond' }).catch(() => { }),
  'op-del': el => remove('ops',doc('ops',el.dataset.id),'De operatie en alle deelnemers verdwijnen.'),
  'op-copy': el => copySchedule(doc('ops', el.dataset.id)),
  'part-sent': el => patch('ops_part', doc('ops_part', el.dataset.id), { sent: true }).catch(() => { }),
  'part-del': el => remove('ops_part', doc('ops_part', el.dataset.id), 'Deze deelname verdwijnt.'),
  'req-new': () => reqForm(null),
  'req-edit': el => reqForm(doc('resreq',el.dataset.id)),
  'req-give': el => giveForm(doc('resreq', el.dataset.id)),
  'req-done': el => patch('resreq', doc('resreq', el.dataset.id), { status: 'klaar' }).catch(() => { }),
  'req-del': el => remove('resreq',doc('resreq',el.dataset.id),'Het verzoek en alle toezeggingen verdwijnen.'),
  'pl-sent': el => patch('respledge', doc('respledge', el.dataset.id), { sent: true }).catch(() => { }),
  'pl-recv': el => patch('respledge', doc('respledge', el.dataset.id), { received: true }).catch(() => { }),
  'pl-del': el => remove('respledge', doc('respledge', el.dataset.id), 'Deze toezegging verdwijnt.'),
  'dip-new': el => dipForm(null, el.dataset.aid),
  'dip-edit': el => dipForm(doc('diplo', el.dataset.id)),
  'dip-del': el => remove('diplo', doc('diplo', el.dataset.id)),
  'goal-new': () => goalForm(null),
  'goal-edit': el => goalForm(doc('goals', el.dataset.id)),
  'goal-del': el => remove('goals', doc('goals', el.dataset.id), 'Dit doel en alle bijbehorende bijdragen worden verwijderd.'),
  'ann-new': () => annForm(null),
  'ann-edit': el => annForm(doc('announcements', el.dataset.id)),
  'ann-pin': el => { const a = doc('announcements', el.dataset.id); patch('announcements', a, { pinned: !a.pinned }).catch(() => { }); },
  'ann-del': el => remove('announcements', doc('announcements', el.dataset.id)),
  'task-new': () => taskForm(null),
  'task-edit': el => taskForm(doc('tasks', el.dataset.id)),
  'task-del': el => remove('tasks', doc('tasks', el.dataset.id)),
  member: el => memberDialog(el.dataset.id),
  approve: el => patch('members', doc('members', el.dataset.id), { approved: true }).then(() => toast('Toegelaten.')).catch(() => { }),
  reject: el => remove('members', doc('members', el.dataset.id), 'Deze aanmelding wordt geweigerd.'),
  kick: el => { dlg.close(); remove('members', doc('members', el.dataset.id), 'Dit lid verliest toegang tot de tool.'); },
  linkcode: el => linkDevice(el.dataset.id),
  'rec-add': el => {
    const p = S.idx && S.idx.byUid.get(Number(el.dataset.uid));
    if (!p) return;
    const v = p.cap || p.villages[0];
    add('recruits', { uid: p.uid, name: p.player, x: v.x, y: v.y, status: 'benaderen' }).then(() => toast(`${p.player} staat op de wervingslijst.`)).catch(() => { });
  },
  'rec-del': el => remove('recruits', doc('recruits', el.dataset.id)),
  zoom: el => { S.map.span = Math.min(401, Math.max(12, S.map.span * (Number(el.dataset.d) > 0 ? 1.4 : 1 / 1.4))); render(); },
  'map-me': () => { const c = meInfo().vills[0] || center(); S.map.cx = c.x; S.map.cy = c.y; S.map.span = 40; render(); },
  goto: el => { dlg.open && dlg.close(); S.map.cx = Number(el.dataset.x); S.map.cy = Number(el.dataset.y); S.map.sel = { x: S.map.cx, y: S.map.cy }; S.map.span = Math.min(S.map.span, 40); if (location.hash !== '#kaart') location.hash = 'kaart'; else render(); },
  'claim-new': () => claimForm(S.map.sel),
  'claim-take': el => patch('claims', doc('claims', el.dataset.id), { for: S.me }).then(() => toast('Plek is nu voor jou.')).catch(() => { }),
  'claim-del': el => remove('claims', doc('claims', el.dataset.id), 'De plek is weer vrij voor iedereen.'),
  'mark-new': () => markForm(S.map.sel),
  'mark-del': el => remove('marks', doc('marks', el.dataset.id)),
  'world-refresh': () => loadWorld(true)
};

const CHG = {
  layer: el => { S.map.layers[el.dataset.k] = el.checked ? 1 : 0; store.set('layers', JSON.stringify(S.map.layers)); el.blur(); render(); },
  radius: el => { S.radius = Number(el.value); store.set('radius', S.radius); el.blur(); render(); },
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
  if (e.key === 'Escape') $('#menu').hidden = true;
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-act]')) { e.preventDefault(); A[e.target.dataset.act](e.target); }
});
document.addEventListener('change', e => { const el = e.target.closest('[data-chg]'); if (el && CHG[el.dataset.chg]) CHG[el.dataset.chg](el); });
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const k = f.dataset.form;
  if (k === 'setup' || k === 'join' || k === 'link') return gateSubmit(k, f);
  if (k === 'map-go') {
    const q = $('#map-q').value;
    const p = C.parseXY(q);
    let t = p;
    if (!t) { const pl = playerByName(q); const v = pl && (pl.cap || pl.villages[0]); if (v) t = { x: v.x, y: v.y }; }
    if (!t) return toast('Niet gevonden. Gebruik x|y of een spelernaam van de kaart.', 'err');
    S.map.cx = t.x; S.map.cy = t.y; S.map.sel = t; S.map.span = Math.min(S.map.span, 40);
    render();
  }
});
$('#me-btn').addEventListener('click', () => A.me());
$('#main').addEventListener('focusout', () => setTimeout(() => {
  if (S.dirty && !S.dragging && !dlg.open && !$('#main').contains(document.activeElement)) { S.dirty = false; render(); }
}, 0));

function route() {
  const h = location.hash.replace('#', '');
  S.view = VIEWS.some(([k]) => k === h) ? h : 'overzicht';
  $('#menu').hidden = true;
  render();
  window.scrollTo(0, 0);
  if (CLOUD && !DEMO && S.booted) sync();
}
window.addEventListener('hashchange', route);

const T = installTeam({S,V,A,CHG,$,$$,store,api,esc,icon,N,avatar,list,doc,role,me,isLead,canEdit,canCreate,settings,members,meInfo,mname,tz,cd,when,xy,todayStr,dateLabel,ago,
  add,write,patch,remove,openForm,fld,opt,toast,render,rerender,feedItems,openDefense,openOps,openReqs,partTimes,myTasks,pending,goalsHTML,stepsHTML,mapBox,villageSelect,pickVillage,annForm,taskForm});
A['world-choice'] = () => {
  openForm({title:'Kies je speelwereld',submit:'Dagkaart laden',body:
    fld('f-world','Servernaam van je spelwereld',`<input name="host" id="f-world" value="${esc($('#g-world').value)}" required maxlength="160" autocomplete="off" spellcheck="false">`,
      'Neem alleen het domein uit je adresbalk, bijvoorbeeld ts8.x1.international.travian.com.')+
    '<p class="note small">De tool leest alleen de openbare dagkaart. De keuze geldt voor deze alliantie. Je kunt de wereld nog aanpassen tot je de alliantie aanmaakt.</p>',
    async onSubmit(fd) {
      const w=await api('/api/world-choice',{host:fd.host});
      S.world=w; S.idx=indexWorld(w); S.worldError=''; fillDatalists();
      $('#g-world').value=w.source;$('#world-host').textContent=w.source;
      toast('Dagkaart geladen · '+N(w.villages.length)+' dorpen.');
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
  setInterval(() => { if (!document.hidden) sync(); },15000);
  setInterval(() => { if (!document.hidden && me().approved) loadWorld(false); },1800000);
}
setInterval(() => T.notify(), 15000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    sync();
    if (CLOUD && !DEMO && me().approved && (!S.world || Date.now()-S.world.fetchedAt>1800000)) loadWorld(false);
  }
});
route();
(async () => {
  if (DEMO) await enterDemo(store.get('actor') || 'lea'); else await sync();
  if (!CLOUD) await loadWorld(false);
})();
}
