// Coalities: allianties op dezelfde spelwereld die samenwerken in één gedeelde ruimte.
// Elke alliantie houdt haar eigen hoofdkwartier. De coalitie bevat alleen wat partners
// met elkaar delen: chat, verdedigingsoproepen en operaties, met de hulp en golven van partners.
// Deze module is puur: de API (cloud/coalitions.mjs) en de demo gebruiken dezelfde regels.
import { requireThat, newId, validId } from '../domain.mjs';
import { JOB_AREAS, LEADS } from '../public/policy.js';

export const LIMITS = { alliances: 8, perAlliance: 5, chat: 300, alerts: 60, pledges: 100, log: 60, inviteDays: 7, invites: 8, text: 1600, marks: 200, jobs: 60 };
// Wie de coalitie beheert, en wie een eigen oproep of operatie mag delen.
export const MANAGE = ['leider', 'diplomaat'];
export const SHARE = { defense: ['leider', 'verdedigingsleider'], op: ['leider', 'aanvalsleider'] };
const DAY = 86400000;
// Een gedeelde oproep blijft na de aankomst nog een week zichtbaar, een operatie twee weken.
const KEEP = { defense: 7 * DAY, op: 14 * DAY };
const FIELDS = {
  defense: ['vName', 'x', 'y', 'arrival', 'attacker', 'ax', 'ay', 'kind', 'waves', 'need', 'needDef', 'needUnits', 'needCrop', 'vs', 'note', 'status'],
  op: ['name', 'tx', 'ty', 'target', 'landing', 'kind', 'note', 'status']
};
const COLLECTION = { defense: 'defense', op: 'ops' };
// Het soort aanval of operatie heet in de kopie 'type': 'kind' zegt of het een oproep of operatie is.
const slot = k => k === 'kind' ? 'type' : k;
const CLOSED = { defense: 'gesloten', op: 'afgerond' };
// Gedeelde kaartmarkeringen. Doelen en gevaren zet de leiding, een plek voor een nieuw dorp iedereen.
export const MARKS = ['doel', 'gevaar', 'plek'];

const int = (v, min = 0, max = 1e9) => Number.isSafeInteger(v) && v >= min && v <= max;
const coord = v => int(v, -200, 200);
const date = v => int(v, 1, 8640000000000000);
const permit = (ok, message = 'Je rol mag dit niet wijzigen.') => requireThat(ok, message, 403);

// De uitnodigingslink /c/CODE: het ID van de coalitie zonder streepjes, daarna een geheime sleutel. Elke link is voor één
// alliantie. Zo kan de hoofdalliantie meerdere partners tegelijk uitnodigen. state.invites: sleutel → { until, by? }.
const inviteKey = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
export const INVALID = 'De uitnodiging is ongeldig of verlopen.';
const linkCode = (id, key) => String(id).replaceAll('-', '') + key;
// Leest een hele link of alleen de code.
export function splitCode(text) {
  const [, id, key] = /(?:^|\/)([0-9a-f]{32})([0-9a-f]{24})\/?$/.exec(String(text || '').trim().toLowerCase()) || [];
  return id ? { id: id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'), key } : null;
}
// Een gebruikte link blijft tot het einde geldig als wegwijzer voor de leden van die alliantie (by).
export function inviteOf(c, key, now = Date.now()) {
  const r = c && Object.hasOwn(c.state.invites || {}, key) ? c.state.invites[key] : null;
  return r && r.until > now ? r : null;
}
const openInvites = (s, now) => Object.entries(s.invites || {}).filter(([, r]) => !r.by && r.until > now);

// Wie handelt er: het lid binnen zijn eigen alliantie, met rol en spelwereld.
export function viewer(team, me) {
  const s = team.state.docs.settings?.alliance?.data || {};
  return {
    team: team.id, world: team.world, state: team.state,
    tag: String(s.tag || team.tag || '').slice(0, 12), name: String(s.name || team.name || '').slice(0, 40), aid: Number(s.aid) || 0,
    mid: me.id, who: me.name, role: me.role, approved: !!me.approved, tribe: Number(me.tribe) || 0,
    lead: !!me.approved && LEADS.includes(me.role), manage: !!me.approved && MANAGE.includes(me.role)
  };
}

const infoSig = v => [v.tag, v.name, v.aid].join('\u0001');
function info(v, now, prev = {}) {
  return { tag: v.tag, name: v.name, aid: v.aid, sig: infoSig(v), joined: prev.joined || now, access: prev.access || 'all' };
}
function cleanName(name) {
  const n = typeof name === 'string' ? name.trim() : '';
  requireThat(n.length >= 2 && n.length <= 40, 'Kies een naam van 2 tot 40 tekens.');
  return n;
}
function note(s, v, what, label, now) {
  s.log.unshift({ at: now, tag: v.tag, who: v.who, what, label: String(label || '').slice(0, 60) });
  s.log.length = Math.min(LIMITS.log, s.log.length);
}

// Welke versie van een gedeeld onderdeel en van de alliantiegegevens de coalitie kent.
// De API leest alleen deze kolom bij elke synchronisatie en haalt de rest pas op bij een verschil.
export function refsOf(s) {
  const refs = {};
  for (const [id, m] of Object.entries(s.members)) refs[id + '|info'] = m.sig;
  for (const a of Object.values(s.docs.alerts)) refs[a.from + '|' + a.kind + '|' + a.ref] = a.rv;
  return refs;
}
function version(state, kind, ref) {
  const row = state.docs[COLLECTION[kind]]?.[ref];
  return row && !row.del && row.data ? row.v : 0;
}
export function stale(refs, team, v) {
  const prefix = team.id + '|';
  for (const [k, value] of Object.entries(refs || {})) {
    if (!k.startsWith(prefix)) continue;
    const [, kind, ref] = k.split('|');
    if (kind === 'info' ? value !== infoSig(v) : version(team.state, kind, ref) !== value) return true;
  }
  return false;
}

function snapshot(kind, state, ref) {
  const row = state.docs[COLLECTION[kind]]?.[ref];
  // Een geheime operatie gaat nooit naar een partner. Werd ze pas later geheim, dan verdwijnt de kopie.
  if (!row || row.del || !row.data || row.data.secret) return null;
  const d = row.data, out = {};
  for (const k of FIELDS[kind]) if (d[k] != null && d[k] !== '') out[slot(k)] = d[k];
  if (kind === 'defense') out.owner = state.docs.members?.[d.memberId]?.data?.name || '';
  return { data: out, rv: row.v };
}
const moment = a => a.kind === 'op' ? a.landing : a.arrival;
export const isOpen = (a, now = Date.now()) => a.status !== CLOSED[a.kind] && moment(a) > now;

function dropAlert(s, id) {
  delete s.docs.alerts[id];
  for (const [k, p] of Object.entries(s.docs.pledges)) if (p.alertId === id) delete s.docs.pledges[k];
}
// Oude oproepen, operaties en chatberichten verdwijnen, zodat de gedeelde ruimte klein blijft.
function tidy(s, now) {
  for (const [id, a] of Object.entries(s.docs.alerts)) if (!(moment(a) > now - KEEP[a.kind])) dropAlert(s, id);
  for (const channel of ['all', 'leads']) {
    const rows = Object.entries(s.docs.messages).filter(([, m]) => m.channel === channel).sort((a, b) => b[1].at - a[1].at);
    for (const [id] of rows.slice(LIMITS.chat)) delete s.docs.messages[id];
  }
}

// Werk de kopieën van één alliantie bij: gewijzigde of gesloten oproepen, en naam of tag.
export function refresh(c, team, v, now = Date.now()) {
  const s = c.state;
  let changed = false;
  const mine = s.members[team.id];
  if (mine && mine.sig !== infoSig(v)) { s.members[team.id] = info(v, now, mine); changed = true; }
  for (const [id, a] of Object.entries(s.docs.alerts)) {
    if (a.from !== team.id || version(team.state, a.kind, a.ref) === a.rv) continue;
    const snap = snapshot(a.kind, team.state, a.ref);
    if (!snap) dropAlert(s, id);
    else {
      for (const k of FIELDS[a.kind]) delete a[slot(k)];
      Object.assign(a, snap.data, { kind: a.kind, rv: snap.rv, upd: now });
    }
    changed = true;
  }
  if (changed) tidy(s, now);
  return changed;
}

export function createCoalition(v, name, now = Date.now()) {
  permit(v.manage, 'Alleen de leider of diplomaat beheert coalities.');
  const state = { name: cleanName(name), host: v.team, members: { [v.team]: info(v, now) }, docs: { messages: {}, alerts: {}, pledges: {}, marks: {} }, log: [] };
  note(state, v, 'created', state.name, now);
  return { world: v.world, alliances: [v.team], state, refs: refsOf(state) };
}

export function joinCoalition(c, v, key, now = Date.now()) {
  permit(v.manage, 'Alleen de leider of diplomaat beheert coalities.');
  requireThat(c.world === v.world, 'Deze coalitie speelt op een andere spelwereld.', 409);
  requireThat(!c.alliances.includes(v.team), 'Je alliantie zit al in deze coalitie.', 409);
  const invite = inviteOf(c, key, now);
  requireThat(invite && !invite.by, INVALID);
  requireThat(c.alliances.length < LIMITS.alliances, 'Deze coalitie is vol.', 409);
  c.alliances = [...c.alliances, v.team];
  c.state.members[v.team] = info(v, now);
  invite.by = v.team;
  note(c.state, v, 'joined', v.tag || v.name, now);
}

function dropAlliance(c, id) {
  const s = c.state;
  c.alliances = c.alliances.filter(a => a !== id);
  delete s.members[id];
  for (const [k, a] of Object.entries(s.docs.alerts)) if (a.from === id) dropAlert(s, k);
  for (const [k, p] of Object.entries(s.docs.pledges)) if (p.from === id) delete s.docs.pledges[k];
  for (const col of ['marks', 'jobs']) for (const [k, m] of Object.entries(s.docs[col] || {})) if (m.from === id || m.team === id) delete s.docs[col][k];
  if (s.host === id) s.host = Object.entries(s.members).sort((a, b) => a[1].joined - b[1].joined)[0]?.[0] || null;
}

function cleanPledge(kind, p) {
  requireThat(p && typeof p === 'object' && !Array.isArray(p), 'Ongeldige invoer.');
  const out = {};
  const bad = k => requireThat(false, 'Ongeldige waarde voor ' + k + '.');
  const text = (k, max) => {
    if (p[k] == null || p[k] === '') return;
    if (typeof p[k] !== 'string' || p[k].length > max) bad(k);
    out[k] = p[k].trim();
  };
  const num = (k, ok) => {
    if (p[k] == null) return;
    if (typeof p[k] !== 'number' || !ok(p[k])) bad(k);
    out[k] = p[k];
  };
  text('fromName', 40); text('unit', 40); text('troops', 300);
  requireThat(coord(p.fx) && coord(p.fy), 'Vul geldige coördinaten in.');
  out.fx = p.fx; out.fy = p.fy;
  requireThat(typeof p.speed === 'number' && p.speed > 0 && p.speed <= 10000, 'Controleer de snelheid.');
  out.speed = p.speed;
  num('exact', v => int(v, 0, 8640000)); num('boots', v => int(v, 0, 100)); num('standard', v => int(v, 0, 100));
  num('artefact', v => [1, 1.5, 2].includes(v)); num('ts', v => int(v, 0, 20)); num('hero', v => int(v, 0, 1));
  for (let i = 1; i <= 10; i++) num('u' + i, v => int(v));
  if (kind === 'defense') {
    for (const k of ['units', 'crop', 'defInf', 'defCav']) num(k, v => int(v));
    requireThat(date(p.sendAt) && date(p.eta) && p.eta >= p.sendAt, 'Controleer de hulp en de aankomst.');
    out.sendAt = p.sendAt; out.eta = p.eta;
    requireThat(out.units > 0 || out.crop > 0 || out.troops, 'Vul in wat je stuurt.');
  } else {
    num('offset', v => int(v, 0, 3600));
    text('wave', 20);
  }
  out.sent = p.sent === true;
  return out;
}

// Eén handeling binnen een bestaande coalitie. Verandert c en geeft eventuele extra's terug.
export function act(c, v, body, now = Date.now()) {
  const s = c.state, mine = s.members[v.team];
  requireThat(mine, 'Geen toegang tot deze coalitie.', 403);
  s.docs.marks ||= {};
  permit(v.approved, 'Wacht op de goedkeuring van de leider.');
  const sees = v.lead || mine.access !== 'leads';
  const host = v.manage && s.host === v.team;
  const id = body.target;
  const action = body.action;
  if (action === 'invite') {
    permit(host, 'Alleen de hoofdalliantie nodigt nieuwe partners uit.');
    requireThat(c.alliances.length < LIMITS.alliances, 'Deze coalitie is vol.', 409);
    s.invites ||= {};
    for (const [k, r] of Object.entries(s.invites)) if (r.until <= now) delete s.invites[k];
    requireThat(openInvites(s, now).length < LIMITS.invites, 'Er staan al acht uitnodigingen open. Trek er eerst een in.', 409);
    const key = inviteKey(), until = now + LIMITS.inviteDays * DAY;
    s.invites[key] = { until };
    return { key, code: linkCode(c.id, key), until };
  }
  if (action === 'uninvite') {
    permit(host, 'Alleen de hoofdalliantie nodigt nieuwe partners uit.');
    if (validId(id) && inviteOf(c, id, now) && !s.invites[id].by) delete s.invites[id];
    return {};
  }
  if (action === 'rename') {
    permit(host, 'Alleen de hoofdalliantie beheert de coalitie.');
    s.name = cleanName(body.name);
    note(s, v, 'renamed', s.name, now);
    return {};
  }
  if (action === 'access') {
    permit(v.manage, 'Alleen de leider of diplomaat beheert coalities.');
    requireThat(['all', 'leads'].includes(body.access), 'Ongeldige invoer.');
    mine.access = body.access;
    return {};
  }
  if (action === 'leave' || action === 'remove') {
    const target = action === 'leave' ? v.team : id;
    if (action === 'leave') permit(v.manage, 'Alleen de leider of diplomaat beheert coalities.');
    else {
      permit(host, 'Alleen de hoofdalliantie beheert de coalitie.');
      requireThat(target !== v.team && s.members[target], 'Kies een andere alliantie uit de coalitie.');
    }
    note(s, v, action === 'leave' ? 'left' : 'removed', s.members[target].tag || s.members[target].name, now);
    dropAlliance(c, target);
    return {};
  }
  permit(sees, 'Je leiding houdt deze coalitie voor de leiding.');
  if (action === 'post') {
    const channel = body.channel === 'leads' ? 'leads' : 'all';
    permit(channel === 'all' || v.lead, 'Alleen de leiding schrijft in dit kanaal.');
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    requireThat(text && text.length <= LIMITS.text, 'Vul een geldige tekst in (maximaal ' + LIMITS.text + ' tekens).');
    s.docs.messages[newId()] = { channel, body: text, from: v.team, tag: v.tag, mid: v.mid, who: v.who, role: v.role, at: now };
    tidy(s, now);
    return {};
  }
  if (action === 'unpost') {
    const m = validId(id) && s.docs.messages[id];
    requireThat(m, 'Dit onderdeel bestaat niet meer.', 409);
    permit(m.from === v.team && (m.mid === v.mid || v.role === 'leider'));
    delete s.docs.messages[id];
    return {};
  }
  if (action === 'mark') {
    requireThat(coord(body.x) && coord(body.y), 'Vul geldige coördinaten in.');
    requireThat(MARKS.includes(body.kind), 'Ongeldige invoer.');
    permit(body.kind === 'plek' || v.lead, 'Alleen de leiding markeert doelen en gevaren voor de coalitie.');
    const label = typeof body.label === 'string' ? body.label.trim() : '';
    requireThat(label.length <= 80, 'Vul een geldige tekst in (maximaal ' + 80 + ' tekens).');
    requireThat(!Object.values(s.docs.marks).some(m => m.x === body.x && m.y === body.y), 'Deze plek staat al op de kaart.', 409);
    requireThat(Object.keys(s.docs.marks).length < LIMITS.marks, 'Deze lijst is vol.', 413);
    const markId = newId();
    s.docs.marks[markId] = { x: body.x, y: body.y, kind: body.kind, label, from: v.team, tag: v.tag, mid: v.mid, who: v.who, at: now };
    return { id: markId };
  }
  if (action === 'unmark') {
    const m = validId(id) && s.docs.marks[id];
    requireThat(m, 'Dit onderdeel bestaat niet meer.', 409);
    permit(m.from === v.team && (m.mid === v.mid || v.lead));
    delete s.docs.marks[id];
    return {};
  }
  // Wie in de coalitie waarvoor zorgt, bijvoorbeeld in het eindspel. who is een naam uit de genoemde alliantie.
  if (action === 'job') {
    permit(v.lead, 'Je rol mag dit niet wijzigen.');
    const line = (k, max) => typeof body[k] === 'string' ? body[k].trim().slice(0, max) : '';
    const job = { area: body.area, title: line('title', 80), who: line('who', 40), backup: line('backup', 40), note: line('note', 300), team: body.team };
    requireThat(JOB_AREAS.includes(job.area), 'Kies een onderdeel.');
    requireThat(job.title && s.members[job.team], 'Ongeldige invoer.');
    const jobs = s.docs.jobs ||= {}, old = validId(id) && jobs[id];
    if (old) permit(old.from === v.team || old.team === v.team || host);
    requireThat(old || Object.keys(jobs).length < LIMITS.jobs, 'Deze lijst is vol.', 413);
    const jobId = old ? id : newId();
    jobs[jobId] = { ...job, from: old?.from || v.team, by: v.who, at: now };
    return { id: jobId };
  }
  if (action === 'unjob') {
    const job = validId(id) && s.docs.jobs?.[id];
    requireThat(job, 'Dit onderdeel bestaat niet meer.', 409);
    permit(v.lead && (job.from === v.team || job.team === v.team || host));
    delete s.docs.jobs[id];
    return {};
  }
  if (action === 'share') {
    const kind = body.kind;
    requireThat(Object.hasOwn(FIELDS, kind) && validId(body.ref), 'Ongeldige invoer.');
    const snap = snapshot(kind, v.state, body.ref);
    requireThat(snap, 'Dit onderdeel bestaat niet meer.', 409);
    const owner = kind === 'defense' && v.state.docs.defense[body.ref].data.memberId === v.mid;
    permit(SHARE[kind].includes(v.role) || owner, 'Je rol mag dit niet delen.');
    requireThat(isOpen({ ...snap.data, kind }, now), 'Deel alleen een oproep of operatie die nog loopt.');
    const existing = Object.entries(s.docs.alerts).find(([, a]) => a.from === v.team && a.kind === kind && a.ref === body.ref);
    if (existing) return { id: existing[0] };
    requireThat(Object.keys(s.docs.alerts).length < LIMITS.alerts, 'Deze lijst is vol.', 413);
    const alertId = newId();
    s.docs.alerts[alertId] = { ...snap.data, kind, from: v.team, ref: body.ref, tag: v.tag, mid: v.mid, who: v.who, at: now, rv: snap.rv };
    note(s, v, kind === 'op' ? 'sharedOp' : 'sharedCall', snap.data.vName || snap.data.name || '', now);
    tidy(s, now);
    return { id: alertId };
  }
  const alert = validId(body.alert) && s.docs.alerts[body.alert];
  if (action === 'unshare') {
    requireThat(alert, 'Dit onderdeel bestaat niet meer.', 409);
    const owner = alert.kind === 'defense' && v.state.docs.defense?.[alert.ref]?.data?.memberId === v.mid;
    permit(alert.from === v.team && (SHARE[alert.kind].includes(v.role) || owner), 'Je rol mag dit niet delen.');
    dropAlert(s, body.alert);
    return {};
  }
  if (action === 'pledge') {
    requireThat(alert, 'Dit onderdeel bestaat niet meer.', 409);
    requireThat(alert.from !== v.team, 'Help je eigen alliantie via de gewone oproep.');
    requireThat(isOpen(alert, now), 'Dit onderdeel is al gesloten of verwijderd.', 409);
    requireThat(Object.values(s.docs.pledges).filter(p => p.alertId === body.alert).length < LIMITS.pledges, 'Deze lijst is vol.', 413);
    const pledge = cleanPledge(alert.kind, body.data);
    const [x, y] = alert.kind === 'op' ? [alert.tx, alert.ty] : [alert.x, alert.y];
    requireThat(pledge.fx !== x || pledge.fy !== y, 'Kies een ander vertrekdorp. Vertrek en doel zijn nu hetzelfde dorp.');
    const pledgeId = newId();
    s.docs.pledges[pledgeId] = { ...pledge, alertId: body.alert, from: v.team, tag: v.tag, mid: v.mid, who: v.who, tribe: v.tribe, at: now };
    return { id: pledgeId };
  }
  const pledge = validId(id) && s.docs.pledges[id];
  requireThat(pledge, 'Dit onderdeel bestaat niet meer.', 409);
  const parent = s.docs.alerts[pledge.alertId];
  if (action === 'sent') {
    permit(pledge.from === v.team && pledge.mid === v.mid, 'Je mag alleen voor jezelf reageren.');
    const sent = body.sent !== false;
    // Net als bij hulp binnen de alliantie: het echte vertrek telt, met dezelfde reistijd.
    if (sent && !pledge.sent && pledge.sendAt && pledge.eta) {
      pledge.eta = now + (pledge.eta - pledge.sendAt);
      pledge.sendAt = now;
    }
    pledge.sent = sent;
    pledge.upd = now;
    return {};
  }
  if (action === 'unpledge') {
    const leads = SHARE[parent?.kind] || SHARE.defense;
    const ownSide = pledge.from === v.team && (pledge.mid === v.mid || leads.includes(v.role));
    const hostSide = parent?.from === v.team && leads.includes(v.role);
    permit(ownSide || hostSide);
    delete s.docs.pledges[id];
    return {};
  }
  requireThat(false, 'Onbekende actie.', 404);
}

// Hulpvragen van partners voor de Discord-bot van één alliantie. Een alliantie die de coalitie
// alleen voor de leiding houdt, krijgt ze niet in haar kanalen.
export function partnerCalls(teamId, rows) {
  const seen = new Set(), out = [];
  for (const c of rows) {
    const s = c.state, mine = s?.members?.[teamId];
    if (!mine || mine.access === 'leads') continue;
    for (const [id, a] of Object.entries(s.docs?.alerts || {})) {
      const key = a.from + '|' + a.ref;
      if (a.kind !== 'defense' || a.from === teamId || seen.has(key)) continue;
      seen.add(key);
      out.push({ id, alert: { ...a, id }, pledges: Object.values(s.docs.pledges || {}).filter(p => p.alertId === id), coalition: s.name });
    }
  }
  return out;
}

// Hulp van partners op de eigen gedeelde oproepen, per eigen oproep. De bot telt ze mee, net als de website voor een gewoon
// lid. Houdt de leiding de coalitie voor zichzelf, dan blijft ook deze hulp uit de kanalen. _a: van een partner, met eigen volk.
export function partnerHelp(teamId, rows) {
  const out = {};
  for (const c of rows) {
    const s = c.state, mine = s?.members?.[teamId];
    if (!mine || mine.access === 'leads') continue;
    for (const [id, a] of Object.entries(s.docs?.alerts || {})) {
      if (a.kind !== 'defense' || a.from !== teamId) continue;
      const pledges = Object.values(s.docs.pledges || {}).filter(p => p.alertId === id).map(p => ({ ...p, _a: true }));
      if (pledges.length) (out[a.ref] ||= []).push(...pledges);
    }
  }
  return out;
}

// Wat één lid van de coalitie ziet. Zonder toegang alleen de namen van de partners.
export function viewFor(c, v, now = Date.now()) {
  const s = c.state, mine = s.members[v.team];
  if (!mine) return null;
  const sees = v.approved && (v.lead || mine.access !== 'leads');
  const host = v.manage && s.host === v.team;
  const members = Object.entries(s.members).map(([id, m]) => ({ id, tag: m.tag, name: m.name, aid: m.aid, joined: m.joined, access: m.access }))
    .sort((a, b) => a.joined - b.joined);
  const base = { id: c.id, rev: c.revision, name: s.name, world: c.world, host: s.host, me: v.team, members, sees, isHost: host, canManage: v.manage };
  if (!sees) return base;
  const rows = (col, keep = () => true) => Object.entries(s.docs[col] || {}).filter(([, d]) => keep(d)).map(([id, d]) => ({ ...d, id }));
  return {
    ...base,
    messages: rows('messages', m => m.channel === 'all' || v.lead).sort((a, b) => a.at - b.at),
    alerts: rows('alerts').map(a => { delete a.rv; return a; }),
    pledges: rows('pledges'),
    marks: rows('marks'),
    jobs: rows('jobs').sort((a, b) => JOB_AREAS.indexOf(a.area) - JOB_AREAS.indexOf(b.area) || a.at - b.at),
    log: v.lead ? s.log : [],
    invites: host ? openInvites(s, now).map(([key, r]) => ({ key, code: linkCode(c.id, key), until: r.until })).sort((a, b) => a.until - b.until) : []
  };
}
