// Alleen de huidige HQ-documenten. Geen logboek, reconstructie van verwijderde
// acties of opgeslagen momentopnamen. Alle tijden zijn epoch-ms, ook in tests.
import * as C from './calc.js';
import { COMMAND, visible } from './policy.js';

const DAY = 86400000;
const valid = ms => Number.isFinite(ms) && ms > 0;
const dayOf = (ms, tz) => Math.floor((ms + tz * 60000) / DAY);
const byId = rows => new Map((rows || []).map(r => [r.id, r]));
const place = (x, y) => `${x}|${y}`;
const stamp = r => r.upd || r.at;
const recent = (r, now) => valid(stamp(r)) && stamp(r) <= now && now - stamp(r) <= 2 * DAY;
const sum = numbers => numbers.reduce((n, v) => n + (Number(v) || 0), 0);

// Controleer ook lokaal: bij een rolwissel kan de vorige snapshot nog aanwezig zijn.
function reportsFor(troops, viewer) {
  const reports = new Map();
  for (const r of troops || []) {
    if (!visible(viewer, 'troops', r.id, r)) continue;
    if (!reports.has(r.memberId)) reports.set(r.memberId, new Map());
    const villages = reports.get(r.memberId), key = place(r.x, r.y);
    if (!villages.has(key) || stamp(r) > stamp(villages.get(key))) villages.set(key, r);
  }
  return reports;
}

function army() {
  return { reports: 0, fresh: 0, stale: 0, ready: 0, missing: 0, lastReport: null,
    units: null, detailed: 0, off: null, defInf: null, defCav: null };
}

function addArmy(row, m, villages, now) {
  row.missing += (m.vills || []).filter(v => !villages.has(place(v.x, v.y))).length;
  for (const r of villages.values()) {
    row.reports++;
    if (valid(stamp(r)) && stamp(r) <= now) row.lastReport = Math.max(row.lastReport, stamp(r));
    if (!recent(r, now)) { row.stale++; continue; }
    row.fresh++;
    if (!r.available || m.status !== 'actief') continue;
    row.ready++;
    const detail = C.hasTroopDetail(r), counts = C.troopUnits(r);
    const b = C.reportBuckets(r, m.tribe);
    row.units = (row.units || 0) + (detail ? sum(counts) : b.infantry + b.cavalry + b.attack + b.scouts);
    const points = detail && C.troopCombat(m.tribe, counts);
    if (!points) continue;
    row.detailed++;
    for (const key of ['off', 'defInf', 'defCav']) row[key] = (row[key] || 0) + points[key];
  }
}

function waveTime(o, p, ctx) {
  if (ctx.partTimes) return ctx.partTimes(o, p);
  const d = C.dist({ x: p.fx, y: p.fy }, { x: o.tx, y: o.ty });
  const sec = C.estimateTrip(d, p, ctx.worldSpeed || 1);
  const landing = o.landing + (p.offset || 0) * 1000;
  return { send: landing - sec * 1000, landing, sec };
}

function counters() {
  return { count: 0, waves: 0, helps: 0, shipments: 0, gifts: 0 };
}

function stats() {
  return { ...counters(), last: null, operations: 0, calls: 0, requests: 0,
    waveSent: 0, waveTimely: 0, waveTimed: 0, helpSent: 0, timely: 0, timelySent: 0,
    defenders: 0, crop: 0, resources: 0, resSent: 0, received: 0, resTimed: 0,
    resTimely: 0, donated: 0, history: new Map() };
}

// Een bijdrage hoort bij de dag waarop ze geregistreerd werd, niet de (mogelijk
// toekomstige) landing. De verzendstatus en ETA zijn die van de huidige versie.
export function memberStats(data, ctx) {
  const { viewer, now, tz = 0, days = 7 } = ctx;
  const command = !!viewer?.approved && COMMAND.includes(viewer.role);
  const team = { ...stats(), participants: 0, ...(command ? army() : {}) };
  const people = viewer?.approved ? (data.members || []).filter(m => m.approved) : [];
  const reports = viewer?.approved ? reportsFor(data.troops, viewer) : new Map();
  const rows = people.map(m => {
    const row = { id: m.id, name: m.name, role: m.role || 'lid', tribe: m.tribe,
      lastSeen: valid(m.lastSeen) ? m.lastSeen : null, ...stats() };
    if (command || m.id === viewer.id) {
      const villages = reports.get(m.id) || new Map();
      addArmy(Object.assign(row, army()), m, villages, now);
      if (command) addArmy(team, m, villages, now);
    }
    return row;
  });
  const members = byId(rows), first = dayOf(now, tz) - days + 1;
  const ops = byId(data.ops), calls = byId(data.defense), reqs = byId(data.resreq);
  const unique = new Map();
  function record(p, kind, update, group, parent) {
    const row = members.get(p.memberId || p.by);
    if (!row || !valid(p.at) || p.at > now || dayOf(p.at, tz) < first || (group && !parent)) return;
    const date = C.toLocalInput(p.at, tz).slice(0, 10);
    for (const r of [row, team]) {
      if (!r.history.has(date)) r.history.set(date, { date, ...counters() });
      const entry = r.history.get(date);
      entry[kind]++; entry.count++;
      r[kind]++; r.count++;
      r.last = Math.max(r.last, p.at);
      if (group) {
        if (!unique.has(r)) unique.set(r, new Set());
        const key = group + ':' + parent.id, seen = unique.get(r);
        if (!seen.has(key)) { seen.add(key); r[group]++; }
      }
      update(r, row);
    }
  }
  for (const p of data.ops_part || []) {
    const op = ops.get(p.opId);
    if (!op) continue;
    const { send } = waveTime(op, p, ctx);
    record(p, 'waves', r => {
      if (valid(send)) { r.waveTimed++; if (p.at <= send) r.waveTimely++; }
      if (p.sent) r.waveSent++; // upd is geen verzendtijdstip
    }, 'operations', op);
  }
  for (const p of data.defense_resp || []) {
    const call = calls.get(p.callId);
    record(p, 'helps', r => {
      if (p.sent) r.helpSent++;
      if (valid(p.eta) && p.eta <= call.arrival && (p.sent || p.sendAt >= now)) {
        r.timely++;
        if (p.sent) r.timelySent++;
      }
      r.defenders += Number(p.units) || sum(C.troopUnits(p));
      r.crop += Number(p.crop) || 0;
    }, 'calls', call);
  }
  for (const p of data.respledge || []) {
    const req = reqs.get(p.reqId);
    record(p, 'shipments', (r, owner) => {
      const amount = sum([p.wood, p.clay, p.iron, p.crop]);
      r.resources += amount;
      if (p.sent || p.received) r.resSent += amount;
      if (p.received) r.received += amount;
      if (!p.sent || !valid(p.sentAt) || !valid(req.deadline)) return;
      const eta = C.shipment(req, p, owner.tribe, ctx.worldSpeed)?.eta;
      if (valid(eta)) { r.resTimed++; if (eta <= req.deadline) r.resTimely++; }
    }, 'requests', req);
  }
  for (const p of data.donations || []) record(p, 'gifts', r => { r.donated += Number(p.amount) || 0; });
  team.participants = rows.filter(r => r.count).length;
  for (const row of [...rows, team]) row.history = [...row.history.values()].sort((a, b) => b.date.localeCompare(a.date));
  return { rows, team, command };
}

// Een onbekende waarde komt in beide richtingen onderaan. Geen sorteer- of
// filterkanaal voor afgeschermde opgaven, ook niet via oude UI-instellingen.
export function rankMembers({ rows, command }, { sort = 'count', asc = false, filter = 'all', role = '', locale } = {}) {
  const allowed = { ...stats(), ...(command ? army() : {}), name: '', lastSeen: null };
  const key = Object.hasOwn(allowed, sort) && sort !== 'history' ? sort : 'count';
  const names = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  return rows.filter(r => {
    if (role && r.role !== role) return false;
    if (filter === 'active') return r.count > 0;
    if (filter === 'empty') return !r.count;
    if (filter === 'pending') return r.waveSent < r.waves || r.helpSent < r.helps || r.resSent < r.resources;
    if (command && filter === 'ready') return r.ready > 0;
    if (command && filter === 'update') return !r.reports || r.stale > 0 || r.missing > 0;
    return true;
  }).sort((a, b) => {
    if ((a[key] == null) !== (b[key] == null)) return a[key] == null ? 1 : -1;
    const name = names.compare(a.name, b.name);
    return (asc ? 1 : -1) * (key === 'name' ? name : a[key] - b[key]) || name;
  });
}

// Halfopen vensters: wie terug is op het vertrekmoment, is niet dubbel geboekt.
// Vergelijk alleen gelijktijdige groepen: A+B en B+C bewijzen niet dat A+B+C nodig is.
function concurrent(plans, check) {
  plans.sort((a, b) => a.start - b.start);
  let live = [], end = Infinity;
  for (const plan of plans) {
    if (plan.start >= end) {
      check(live);
      live = live.filter(p => p.end > plan.start);
      end = live.reduce((min, p) => Math.min(min, p.end), Infinity);
    }
    live.push(plan);
    end = Math.min(end, plan.end);
  }
  if (live.length) check(live);
}

// Golven met exacte aantallen die samen in een recente opgave passen, zitten elkaar niet in de weg.
const covered = (plans, report, now) => !!report && recent(report, now) && C.hasTroopDetail(report) &&
  plans.every(p => p.counts?.some(n => n > 0) && p.counts.every((n, i) => !n || Number.isInteger(report['u' + (i + 1)])));
function shortages(plans, report, now) {
  if (!report || !recent(report, now) || !C.hasTroopDetail(report)) return [];
  const over = [], needed = Array(10).fill(0);
  for (const p of plans) p.counts?.forEach((n, i) => { needed[i] += n; });
  for (const [slot, need] of needed.entries()) {
    const have = report['u' + (slot + 1)];
    // Alleen een expliciet opgegeven nul bewijst dat er geen eenheden zijn.
    if (Number.isInteger(have) && have >= 0 && need > have) over.push({ slot, need, have });
  }
  return over;
}

// Alleen eigen alliantieplannen. Koppel nooit coalitienamen of vrije tekst aan
// een lid, held of eenheidsaantal. Een terugreis is een raming, geen live positie.
export function operationConflicts(data, ctx) {
  const { viewer, now } = ctx;
  const result = new Map();
  if (!viewer?.approved) return result;
  const reports = reportsFor(data.troops, viewer);
  const ops = byId(data.ops), calls = byId(data.defense);
  const origins = new Map(), heroes = new Map();
  function add(map, key, plan) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(plan);
  }
  function book(p, opId, name, start, landing, release) {
    const member = p.memberId || p.by, end = release + (landing - start);
    if (!member || ![p.fx, p.fy].every(Number.isInteger) || !valid(start) || !valid(end) ||
        !(landing > start) || end <= now || (!p.sent && landing <= now)) return;
    const plan = { member, opId, name, x: p.fx, y: p.fy, start, landing, end,
      exact: !!p.exact, offset: Number(p.offset) || 0, hero: !!Number(p.hero), counts: C.plannedUnits(p) };
    add(origins, place(p.fx, p.fy), plan);
    if (plan.hero) add(heroes, member, plan);
  }
  for (const p of data.ops_part || []) {
    const op = ops.get(p.opId);
    if (!op || op.status === 'afgerond') continue;
    const { send, landing } = waveTime(op, p, ctx);
    book(p, op.id, op.name, send, landing, landing);
  }
  for (const p of data.defense_resp || []) {
    const call = calls.get(p.callId);
    if (!call || call.status === 'gesloten' || !valid(call.arrival)) continue;
    if (p.crop > 0 && !p.units && !C.plannedUnits(p)) continue; // alleen handelaren
    const eta = p.exact > 0 ? p.sendAt + p.exact * 1000 : p.eta;
    book(p, null, call.vName, p.sendAt, eta, Math.max(eta, call.arrival));
  }
  function warn(kind, plans, over = []) {
    const warning = { kind, plans, over };
    for (const id of new Set(plans.map(p => p.opId))) if (id) add(result, id, warning);
  }
  for (const group of heroes.values()) concurrent(group, plans => {
    if (plans.length > 1) warn('hero', plans);
  });
  for (const [origin, group] of origins) concurrent(group, plans => {
    if (!plans.some(p => p.opId)) return;
    const member = plans[0].member;
    const same = plans.every(p => p.member === member);
    const report = same ? reports.get(member)?.get(origin) : null;
    const over = same ? shortages(plans, report, now) : [];
    if (over.length) warn('shortage', plans, over);
    else if (plans.length > 1 && !(same && (plans.every(p => p.hero) || covered(plans, report, now)))) warn('overlap', plans);
  });
  return result;
}
