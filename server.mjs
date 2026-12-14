// Alliantietool – lokale server. Alleen de optionele Discord-koppeling vereist discord.js.
// Serveert de webapp, bewaart gedeelde gegevens in data/db.json en leest de openbare kaart (map.sql) van de wereld.
// Geen spelsessie, besturing of verzending naar Travian. Discord is apart en standaard uit.

import { createDiscord } from './discord/service.mjs';
import { applyOps, renewTasks, log, newId, requireThat, validId } from './domain.mjs';
import { LEADS, visible } from './public/policy.js';
import { gameDay, mapChanges, rosterPlan } from './public/insights.js';
import { seedDemo } from './demo.mjs';
import { writeFileSync, renameSync, copyFileSync, constants, readFileSync, unlinkSync } from 'node:fs';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = /^\d+$/.test(process.env.PORT || '') ? Number(process.env.PORT) : 38951;
const DEMO = new URL(import.meta.url).searchParams.has('demo');
const OFFLINE = DEMO || process.env.OFFLINE === '1';
const HOST = process.env.HOST || '127.0.0.1';
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
let WORLD_URL = (process.env.WORLD_URL || 'https://ts8.x1.international.travian.com').replace(/\/$/, '');
let GAME_HOST = !OFFLINE && new URL(WORLD_URL).protocol === 'https:' ? new URL(WORLD_URL).hostname : '';
const PUBLIC = path.join(ROOT, 'public');
const isLocal=req=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && ['127.0.0.1','localhost','[::1]'].includes(new URL('http://'+req.headers.host).hostname);
export function worldHost(input) {
  const clean=String(input || '').trim().toLowerCase().replace(/^https:\/\//,'').replace(/\/$/,'');
  requireThat(clean.length<150 && /^(?:[a-z0-9][a-z0-9-]{0,40}\.){2,5}travian\.com$/.test(clean),'Gebruik alleen de servernaam van je Travian-wereld, bijvoorbeeld ts8.x1.international.travian.com.');
  return clean;
}

// Bewaar één volledig, consistent bestand. Alleen de echte werkruimte gaat naar schijf.
let db = { rev: 0, docs: {}, auth: {}, secret: {}, activity: [] };
let dirty = false, previous = JSON.stringify(db), backupDay = '';
let discord;
const dbPath = path.join(DATA,'db.json');
async function load() {
  await fs.mkdir(DATA, { recursive: true });
  try {
    db = JSON.parse(await fs.readFile(dbPath,'utf8'));
    db.docs ||= {}; db.auth ||= {}; db.secret ||= {}; db.rev ||= 0; db.activity ||= [];
    if (db.worldHost && !process.env.WORLD_URL) {
      WORLD_URL='https://'+worldHost(db.worldHost);
      if (!OFFLINE) GAME_HOST=db.worldHost;
    }
    previous = JSON.stringify(db);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}
function persist() { dirty = true; }
function commit() {
  if (!dirty) return;
  dirty = false;
  if (DEMO) return;
  try {
    const today = dayKey(Date.now());
    if (today !== backupDay) {
      try { copyFileSync(dbPath,path.join(DATA,'backup-' + today + '.json'),constants.COPYFILE_EXCL); }
      catch (e) { if (!['EEXIST','ENOENT'].includes(e.code)) throw e; }
      backupDay = today;
    }
    const json = JSON.stringify(db);
    writeFileSync(dbPath + '.tmp',json,{ mode: 0o600 });
    renameSync(dbPath + '.tmp',dbPath);
    previous = json;
  } catch (e) {
    db = JSON.parse(previous);
    console.error('Opslaan mislukt', e.message);
    throw Object.assign(new Error('Opslaan mislukt. Controleer de schijfruimte en schrijfrechten.'), { status: 507 });
  }
}

function col(name) { return (db.docs[name] ||= {}); }
function get(c, id) { const d = validId(id) && col(c)[id]; return d && !d.del ? d : null; }
function live(c) { return Object.entries(col(c)).filter(([, d]) => !d.del); }

function put(c, id, data) {
  const prev = col(c)[id];
  const doc = { v: (prev ? prev.v : 0) + 1, rev: ++db.rev, data };
  col(c)[id] = doc;
  persist();
  return doc;
}

const hash = t => crypto.createHash('sha256').update(t).digest('hex');

function issueToken(memberId) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.auth[hash(token)] = { memberId, at: Date.now() };
  persist();
  return token;
}

function whoami(req) {
  const h = req.headers.authorization || '';
  const m = /^Bearer\s+(\S+)$/.exec(h);
  if (!m) return null;
  const a = db.auth[hash(m[1])];
  if (!a) return null;
  const doc = get('members', a.memberId);
  if (!doc) return null;
  return { id: a.memberId, ...doc.data };
}

function changes(me, since) {
  const out = [];
  for (const [c, docs] of Object.entries(db.docs)) {
    for (const [id, d] of Object.entries(docs)) {
      if (d.rev <= since) continue;
      if (d.del || !visible(me, c, id, d.data)) {
        if (since && me.approved && (d.del || c === 'members')) out.push({ col: c, id, deleted: true });
        continue;
      }
      out.push({ col: c, id, v: d.v, data: d.data });
    }
  }
  return out;
}

function touch(me) {
  const d = get('members', me.id);
  if (!d || Date.now() - (d.data.lastSeen || 0) < 5 * 60000) return;
  // Aanwezigheid verandert de inhoudelijke profielversie niet.
  d.data.lastSeen = Date.now(); d.rev = ++db.rev; persist();
}

// ---------- toegang ----------
const attempts = new Map();
function limited(ip) {
  const now = Date.now();
  const a = (attempts.get(ip) || []).filter(t => now - t < 10 * 60000);
  a.push(now);
  attempts.set(ip, a);
  return a.length > 12;
}
const linkCodes = new Map(); // code -> {memberId, until}

function newMember(name, extra) {
  requireThat(typeof name === 'string' && name.trim().length >= 2 && name.trim().length <= 40, 'Gebruik een spelernaam van 2 tot 40 tekens.');
  requireThat(live('members').length < 3000, 'De ledenlijst is vol.');
  const id = newId();
  put('members', id, {
    name: String(name).trim().slice(0, 40),
    uid: Number(extra.uid) || null,
    tribe: Number(extra.tribe) || null,
    role: extra.role || 'lid',
    approved: !!extra.approved,
    status: 'actief',
    joined: Date.now(),
    lastSeen: Date.now(),
    by: id,
    at: Date.now()
  });
  log(db,name,'members',extra.approved ? 'opgericht' : 'aangemeld',name);
  return id;
}

function nameTaken(name) {
  const n = String(name).trim().toLowerCase();
  return live('members').some(([, d]) => String(d.data.name).toLowerCase() === n);
}

// ---------- wereldkaart ----------
let world = null; // {fetchedAt, villages, growth}
let choosingWorld=false;
let worldBusy = null, lastAttempt = 0, mapError = '';

function parseTuple(s, i) {
  const vals = [];
  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ' || ch === ',') { i++; continue; }
    if (ch === ')') break;
    if (ch === "'") {
      let str = '';
      i++;
      while (i < s.length) {
        const c = s[i];
        if (c === '\\') { str += s[i + 1] || ''; i += 2; continue; }
        if (c === "'") { if (s[i + 1] === "'") { str += "'"; i += 2; continue; } i++; break; }
        str += c; i++;
      }
      vals.push(str);
    } else {
      let j = i;
      while (j < s.length && s[j] !== ',' && s[j] !== ')') j++;
      const raw = s.slice(i, j).trim();
      vals.push(raw === 'NULL' ? null : raw === 'TRUE' ? true : raw === 'FALSE' ? false : Number(raw));
      i = j;
    }
  }
  return vals;
}

export function parseMapSql(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const i = line.indexOf('VALUES (');
    if (i < 0) continue;
    const v = parseTuple(line, i + 8);
    if (v.length < 11) continue;
    // id, x, y, volk, dorp-id, dorpnaam, speler-id, speler, alliantie-id, tag, inwoners, regio, hoofddorp, ...
    out.push([v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9] || '', v[10], v[12] ? 1 : 0]);
  }
  return out;
}

const dayKey = ms => new Date(ms).toISOString().slice(0, 10);

function worldDay(ms = Date.now()) {
  return gameDay(ms,get('settings','alliance')?.data.tzOffset || 0);
}

function syncRoster() {
  const s = get('settings','alliance')?.data;
  if (!s?.aid || !s.autoRoster || !world?.villages) return;
  const leader = live('members').find(([,d]) => d.data.approved && d.data.role==='leider');
  if (!leader) return;
  const people = live('members').map(([id,d])=>({...d.data,id,_v:d.v}));
  const plan = rosterPlan(world.villages,s.aid,people).filter(row=>!db.skipRoster?.[row.uid]);
  if (!plan.length) return;
  try {
    applyOps(db,{...leader[1].data,id:leader[0],name:'Dagkaart'},plan.map(row=>row.op));
    persist();
  } catch (e) { console.warn('Ledenlijst kon niet worden bijgewerkt:',e.message); }
}

function growth(hist, villages) {
  const now = {};
  for (const v of villages) now[v[5]] = (now[v[5]] || 0) + v[9];
  const days = Object.keys(hist.days || {}).sort();
  const today = worldDay();
  const back = n => worldDay(Date.now()-n*86400000);
  const d1 = back(1), d3 = back(3);
  const out = {};
  for (const uid of Object.keys(now)) {
    const g = { pop: now[uid] };
    if (hist.days[d1]?.[uid] != null) g.d1 = now[uid] - hist.days[d1][uid];
    if (hist.days[d3]?.[uid] != null) g.d3 = now[uid] - hist.days[d3][uid];
    let still = 0;
    for (let i = 1; i <= 21 && hist.days[back(i)]?.[uid] === now[uid]; i++) still++;
    g.still = still;
    out[uid] = g;
  }
  return { growth: out, historyDays: days.includes(today) ? days.length : days.length+1 };
}

async function retrieveMap(base) {
  const res = await fetch(base + '/map.sql', { redirect:'error',headers: { 'User-Agent': 'alliantietool/1.0' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error('Kaart ophalen mislukt: HTTP ' + res.status);
  const villages = parseMapSql(await res.text());
  if (!villages.length) throw new Error('De kaart was leeg.');
  return villages;
}
async function fetchWorld(villages) {
  villages ||= await retrieveMap(WORLD_URL);
  const histFile = path.join(DATA, 'world-hist.json');
  let hist = { days: {} };
  try { hist = JSON.parse(await fs.readFile(histFile, 'utf8')); } catch { }
  if (hist.source && hist.source !== new URL(WORLD_URL).host) hist = {days:{}};
  hist.source = new URL(WORLD_URL).host;
  const g = growth(hist, villages);
  const snap = {};
  for (const v of villages) snap[v[5]] = (snap[v[5]] || 0) + v[9];
  hist.days[worldDay()] = snap;
  const keep = Object.keys(hist.days).sort().slice(-21);
  hist.days = Object.fromEntries(keep.map(k => [k, hist.days[k]]));
  await fs.writeFile(histFile, JSON.stringify(hist));
  const day = worldDay(), newDay = world?.day !== day;
  const changes = newDay ? mapChanges(world?.villages,villages) : world.changes || [];
  const compareDay = newDay ? world?.day : world.compareDay;
  const next = { fetchedAt:Date.now(), source:new URL(WORLD_URL).host, day, compareDay, changes, villages, ...g };
  const file = path.join(DATA,'world.json');
  await fs.writeFile(file+'.tmp',JSON.stringify(next));
  await fs.rename(file+'.tmp',file);
  world = next;
  syncRoster(); commit();
  return world;
}

async function chooseWorld(host) {
  requireThat(!choosingWorld,'Er wordt al een wereld gecontroleerd.',409);
  choosingWorld=true;
  try {
    if (worldBusy) await worldBusy;
    if (host===GAME_HOST && world?.villages?.length) return world;
    const url='https://'+host;
    const villages=await retrieveMap(url);
    const old={WORLD_URL,GAME_HOST,world,worldHost:db.worldHost};
    try {
      GAME_HOST=host; WORLD_URL=url; world=null;
      const result=await fetchWorld(villages);
      db.worldHost=host;persist();commit();
      lastAttempt=Date.now();mapError='';
      return result;
    } catch (e) {
      GAME_HOST=old.GAME_HOST; WORLD_URL=old.WORLD_URL; world=old.world;db.worldHost=old.worldHost;
      throw e;
    }
  } catch (e) {
    if (e.status) throw e;
    requireThat(false,'Geen bruikbare dagkaart gevonden. Controleer het serveradres en probeer opnieuw.',400);
  } finally {choosingWorld=false;}
}

function refreshWorld(force) {
  if (OFFLINE || choosingWorld) return Promise.resolve(world);
  if (worldBusy) return worldBusy;
  const ms = Date.now(), current = worldDay(ms);
  if (worldDay(ms+60000) !== current) return Promise.resolve(world);
  if (world?.day === current && (!force || ms - world.fetchedAt < 10*60000)) return Promise.resolve(world);
  if (ms - lastAttempt < (force ? 60000 : 15*60000) && worldDay(lastAttempt) === current) return Promise.resolve(world);
  lastAttempt = Date.now();
  worldBusy = fetchWorld().then(w => { mapError = ''; return w; }).catch(e => { mapError = 'Verversen mislukt. Alleen de lokale gegevens zijn beschikbaar.'; console.warn('Kaart niet bereikbaar. Het dashboard werkt lokaal verder.'); return world; }).finally(() => { worldBusy = null; });
  return worldBusy;
}

// ---------- http ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

function send(res, status, body, type = 'application/json; charset=utf-8') {
  commit();
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"  });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    requireThat(size <= 200000, 'Verzoek te groot.',413);
    chunks.push(c);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch {}
  requireThat(body && typeof body === 'object' && !Array.isArray(body),'Ongeldige gegevens.');
  return body;
}

async function api(req, res, url) {
  const p = url.pathname;
  const ip = req.socket.remoteAddress || '';
  if (req.method === 'POST') {
    requireThat(req.headers['content-type']?.split(';')[0] === 'application/json','Verwacht JSON.',415);
    if (req.headers.origin) requireThat(new URL(req.headers.origin).host === req.headers.host, 'Open de tool op dit apparaat.',403);
  }
  const b = req.method === 'POST' ? await readBody(req) : {};
  if (DEMO && p === '/api/demo' && req.method === 'POST') {
    if (!world) world = seedDemo(put);
    const id = ['lea','max','ida','finn','luna'].includes(b.as) ? b.as : 'lea';
    return send(res,200,{token:issueToken(id),memberId:id});
  }
  const settings = () => (get('settings', 'alliance') || { data: {} }).data;

  if (p==='/api/stop' && req.method==='POST') {
    requireThat(!DEMO && isLocal(req),'Stoppen kan alleen vanaf deze pc.',403);
    const file=path.join(DATA,'stop-'+req.socket.localPort+'.json');
    let key;
    try { key=JSON.parse(readFileSync(file,'utf8')); } catch {}
    requireThat(key?.until>Date.now() && typeof b.proof==='string' && key.hash===hash(b.proof),'Gebruik Stop alliantie.cmd in de projectmap.',403);
    unlinkSync(file);
    const server=req.socket.server;
    send(res,200,{ok:true});
    server.close();
    return;
  }
  if (p === '/api/state' && req.method === 'GET') {
    const s = settings();
    return send(res, 200, { tool: 'alliantie-hq', setup: live('members').length > 0, name: s.name || '', tag: s.tag || '', world: DEMO ? 'oefenwereld' : new URL(WORLD_URL).host, offline: OFFLINE, canChoose: !OFFLINE && !process.env.WORLD_URL && isLocal(req) && !live('members').length });
  }

  if (p==='/api/world-choice' && req.method==='POST') {
    requireThat(!OFFLINE && !process.env.WORLD_URL && isLocal(req) && !live('members').length,'Kies je speelwereld op deze pc voordat de alliantie wordt ingericht.',403);
    if (limited(ip)) return send(res,429,{error:'Te veel pogingen. Wacht tien minuten.'});
    return send(res,200,await chooseWorld(worldHost(b.host)));
  }
  if (p === '/api/setup' && req.method === 'POST') {
    requireThat(!choosingWorld,'Wacht tot de nieuwe wereld geladen is.',409);
    requireThat(!b.worldHost || b.worldHost===new URL(WORLD_URL).host,'De spelwereld is gewijzigd. Vernieuw de pagina.',409);
    if (live('members').length) return send(res, 409, { error: 'De alliantie is al ingericht.' });
    if (!b.playerName || !String(b.name || '').trim() || typeof b.joinCode !== 'string' || b.joinCode.trim().length < 6 || b.joinCode.length > 128) return send(res, 400, { error: 'Vul alliantienaam, je spelernaam en een toegangscode van minstens 6 tekens in.' });
    const id = newMember(b.playerName, { uid: b.uid, tribe: b.tribe, role: 'leider', approved: true });
    put('settings', 'alliance', { name: String(b.name).trim().slice(0, 40), tag: String(b.tag || '').trim().slice(0, 8), worldSpeed: Number(GAME_HOST.match(/\.x(10|1|2|3|5)\./)?.[1]) || 1, tzOffset: 0, embassy: 0, checklist: {}, by: id, at: Date.now() });
    db.secret.joinCode = String(b.joinCode).trim();
    persist();
    return send(res, 200, { token: issueToken(id), memberId: id });
  }

  if (p === '/api/join' && req.method === 'POST') {
    if (limited(ip)) return send(res, 429, { error: 'Te veel pogingen. Probeer het over tien minuten opnieuw.' });
    if (!db.secret.joinCode || String(b.joinCode || '').trim() !== db.secret.joinCode) return send(res, 403, { error: 'Deze toegangscode klopt niet.' });
    if (!b.playerName || String(b.playerName).trim().length < 2) return send(res, 400, { error: 'Vul je spelernaam in.' });
    if (nameTaken(b.playerName)) return send(res, 409, { error: 'Deze naam staat al in de tool. Vraag de leider om een koppelcode voor je nieuwe apparaat.' });
    const id = newMember(b.playerName, { uid: b.uid, tribe: b.tribe });
    attempts.delete(ip);
    return send(res, 200, { token: issueToken(id), memberId: id });
  }

  if (p === '/api/link' && req.method === 'POST') {
    if (limited(ip)) return send(res, 429, { error: 'Te veel pogingen. Probeer het over tien minuten opnieuw.' });
    const code = String(b.code || '').trim().toUpperCase();
    const reusable = db.secret.keys?.[hash(code)];
    let l = reusable ? { memberId:reusable, until:Infinity } : linkCodes.get(code);
    if (!DEMO && !l && code.length === 24) {
      const file = path.join(DATA,'herstel.json');
      try {
        const key = JSON.parse(readFileSync(file,'utf8'));
        const leader = get('members',key.memberId)?.data;
        if (key.hash === hash(code) && leader?.approved && leader.role === 'leider' && key.until > Date.now()) {
          unlinkSync(file);
          l = key;
        }
      } catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
    if (!l || l.until < Date.now() || !get('members', l.memberId)) return send(res, 403, { error: 'Deze koppelcode klopt niet of is verlopen.' });
    linkCodes.delete(code);
    const member = get('members',l.memberId).data;
    if (member.managed) {
      put('members',l.memberId,{ ...member, managed:false, lastSeen:Date.now() });
      log(db,member.name,'members','profiel gekoppeld',member.name);
    }
    attempts.delete(ip);
    return send(res, 200, { token: issueToken(l.memberId), memberId: l.memberId });
  }

  const me = whoami(req);
  if (me && (p === '/api/sync' || p === '/api/write') && renewTasks(db)) persist();

  // De kaart is openbare spelinformatie; ook nodig bij het aanmelden (spelernaam opzoeken).
  if (p === '/api/world' && req.method === 'GET') {
    const force = url.searchParams.get('refresh') === '1' && me && me.approved && LEADS.includes(me.role);
    const w = force ? await refreshWorld(true) : (world || await refreshWorld(false));
    if (!force) refreshWorld(false);
    if (!w) return send(res, 200, { unavailable: true, warning: OFFLINE ? 'Lokale modus zonder wereldkaart.' : 'Wereldkaart niet bereikbaar.' });
    return send(res, 200, { ...w, warning: mapError });
  }

  if (!me) return send(res, 401, { error: 'Log opnieuw in.' });

  if (p === '/api/sync' && req.method === 'GET') {
    touch(me);
    const scope = [me.id, me.approved, me.role].join('.');
    const since = Number(url.searchParams.get('since')) || 0;
    const reset = since <= 0 || since > db.rev || scope !== url.searchParams.get('scope');
    const activity = me.approved && me.role === 'leider' && (reset || since !== db.rev) ? db.activity : undefined;
    const discordPending=me.approved && me.role==='leider' && db.discord?.enabled ? Object.values(db.discord.pending || {}).filter(r=>r.until>Date.now()).length : 0;
    return send(res, 200, { rev: db.rev, reset, scope, me: me.id, discordPending, discordChat:!!(me.approved && db.discord?.enabled && db.discord?.chat), gameHost:GAME_HOST, worldAt:world?.fetchedAt || 0, activity, changes: changes(me, reset ? 0 : since) });
  }

  if (p === '/api/write' && req.method === 'POST') {
    if (DEMO && Array.isArray(b.ops) && b.ops.some(o => o?.col === 'members' && ['lea','max','ida','finn','luna'].includes(o.id) && (o.op === 'delete' || o.data?.role || o.data?.approved !== undefined))) {
      return send(res,403,{error:'De vijf vaste demorollen blijven beschikbaar om te wisselen.'});
    }
    if (b.joinCode !== undefined) {
      requireThat(me.role === 'leider' && me.approved,'Alleen een leider kan de toegangscode wijzigen.',403);
      requireThat(typeof b.joinCode === 'string' && b.joinCode.trim().length >= 6 && b.joinCode.length <= 128,'Gebruik een code van 6 tot 128 tekens.');
    }
    const result = applyOps(db, me, b.ops);
    if (b.ops.some(op=>op.col==='members')) {
      for (const [k,v] of linkCodes) if (!get('members',v.memberId)) linkCodes.delete(k);
    }
    if (b.joinCode !== undefined) db.secret.joinCode = b.joinCode.trim();
    if (b.ops.some(op => op.col==='settings')) { syncRoster(); result.rev=db.rev; }
    persist();
    commit();
    discord?.afterWrite();
    return send(res, 200, result);
  }

  if (p === '/api/linkcode' && req.method === 'POST') {
    if (b.memberId && b.memberId !== me.id && (!me.approved || me.role !== 'leider')) return send(res,403,{error:'Je kunt alleen jezelf koppelen.'});
    const target = b.memberId && me.role === 'leider' && me.approved ? String(b.memberId) : me.id;
    if (!get('members', target)) return send(res, 404, { error: 'Onbekend lid.' });
    for (const [key,link] of linkCodes) if (link.until < Date.now()) linkCodes.delete(key);
    let code;
    do { code = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6); } while (linkCodes.has(code));
    linkCodes.set(code, { memberId: target, until: Date.now() + 15 * 60000 });
    return send(res, 200, { code, minutes: 15 });
  }

  if (p === '/api/logout' && req.method === 'POST') {
    const m = /^Bearer\s+(\S+)$/.exec(req.headers.authorization || '');
    if (m) { delete db.auth[hash(m[1])]; persist(); }
    return send(res, 200, { ok: true });
  }

  if (!me.approved) return send(res, 403, { error: 'Je aanmelding wacht nog op goedkeuring van de leider.' });

  if (p === '/api/discord' && ['GET','POST'].includes(req.method)) {
    if (DEMO && req.method==='GET') return send(res,200,{demo:true,offline:true,enabled:false,online:false,state:'offline'});
    requireThat(!DEMO && discord,'De demo deelt geen gegevens met Discord.',403);
    const local=isLocal(req);
    const result=await discord.request(me,req.method==='POST'?b:null,local);
    return send(res,200,result);
  }

  if (p === '/api/personal' && req.method === 'POST') {
    requireThat(!DEMO, 'In de demo wissel je bovenaan van speler.', 400);
    db.secret.keys ||= {};
    for (const [k,v] of Object.entries(db.secret.keys)) if (v === me.id) delete db.secret.keys[k];
    const code = b.revoke ? '' : crypto.randomBytes(16).toString('hex').toUpperCase();
    if (code) db.secret.keys[hash(code)] = me.id;
    if (b.logoutOthers) {
      const current = hash(req.headers.authorization.replace(/^Bearer\s+/, ''));
      for (const [k,v] of Object.entries(db.auth)) if (v.memberId===me.id && k!==current) delete db.auth[k];
      for (const [k,v] of linkCodes) if (v.memberId===me.id) linkCodes.delete(k);
    }
    log(db,me.name,'members',code ? 'inlogsleutel aangemaakt' : 'inlogsleutel ingetrokken',me.name);
    db.rev++; persist();
    return send(res,200,{code});
  }
  if (p === '/api/backup' && req.method === 'POST') {
    requireThat(me.role === 'leider' && !DEMO,'Alleen beschikbaar voor de leider van je eigen alliantie.',403);
    const file = 'kopie-' + new Date().toISOString().replaceAll(':','-') + '.json';
    copyFileSync(dbPath,path.join(DATA,file),constants.COPYFILE_EXCL);
    log(db,me.name,'settings','back-up gemaakt',file);
    db.rev++; persist();
    return send(res,200,{file});
  }

  if (p === '/api/joincode') {
    if (me.role !== 'leider') return send(res, 403, { error: 'Alleen de leider ziet de toegangscode.' });
    if (req.method === 'POST') {
        const code = String(b.joinCode || '').trim();
      if (code.length < 6 || code.length > 128) return send(res, 400, { error: 'Gebruik minstens 6 tekens.' });
      db.secret.joinCode = code; log(db,me.name,'settings','gewijzigd','Toegangscode'); db.rev++; persist();
    }
    return send(res, 200, { joinCode: db.secret.joinCode });
  }

  return send(res, 404, { error: 'Onbekend adres.' });
}

async function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 404, 'Niet gevonden', 'text/plain; charset=utf-8');
  try {
    const body = await fs.readFile(file);
    send(res, 200, body, TYPES[path.extname(file)] || 'application/octet-stream');
  } catch {
    send(res, 404, 'Niet gevonden', 'text/plain; charset=utf-8');
  }
}

export async function start({discordAdapter,discordSecret}={}) {
  await load();
  try {
    const cached = JSON.parse(await fs.readFile(path.join(DATA,'world.json'),'utf8'));
    if (cached.source === new URL(WORLD_URL).host) {
      if (!cached.day && cached.fetchedAt) cached.day=worldDay(cached.fetchedAt);
      world=cached;
    }
  } catch { }
  const demo = await import('./server.mjs?demo');
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/demo') { res.writeHead(302,{Location:'/demo/'}); return res.end(); }
      if (url.pathname.startsWith('/demo/')) {
        url.pathname = url.pathname.slice(5);
        if (url.pathname.startsWith('/api/')) return await demo.demoApi(req,res,url);
      }
      if (url.pathname.startsWith('/api/')) await api(req, res, url);
      else await serveStatic(req, res, url);
    } catch (e) {
      if (e.status) return send(res, e.status, {error:e.message});
      console.error(e);
      if (!res.headersSent) send(res, 500, { error: 'Er ging iets mis op de server.' });
    }
  });
  await new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(PORT, HOST, resolve);
  });
  console.log('Alliantietool draait op http://' + (HOST === '0.0.0.0' ? 'localhost' : HOST) + ':' + server.address().port);
  syncRoster();
  if (renewTasks(db)) persist();
  commit();
  refreshWorld(false);
  discord=createDiscord({read:()=>db,world:()=>world,save(){persist();commit();},dir:DATA,offline:OFFLINE && !discordAdapter,adapter:discordAdapter,secret:discordSecret});
  discord.activate().catch(()=>console.warn('Discord kon niet worden gestart.'));
  const timer = setInterval(() => {
    try { if (renewTasks(db)) { persist(); commit(); } } catch (e) { console.error(e.message); }
    refreshWorld(false);
  },60000);
  timer.unref();
  server.once('close',()=>{clearInterval(timer);discord.close().catch(()=>{});});
  return server;
}

export const demoApi = api;

if (!DEMO && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) start();
