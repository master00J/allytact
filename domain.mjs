import { isThreatText, samePlayer } from './public/threats.js';
import { ROLES, RULES, LABELS, LEADS, BALLOT, TROOPS, ROUTE_EVERY, SUPPLY_KINDS, ARTEFACT_SIZES, ARTEFACT_EFFECTS, ARTEFACT_STATUS, SITTER_DUTIES, SITTER_DAYS, CLAIM_TYPES, CLAIM_DAYS, CLAIM_MAX, claimOver, allowed, editable, visible } from './public/policy.js';
import { FARM_LIMITS, validFarmName, validFarmRows } from './public/farms.js';
import { provisionError } from './public/provision.js';
import { JOB_AREAS, GARRISON_STATUS, HANDOVER_STATUS, HANDOVER_CHECKS, SHIFT_HOURS, PRIVATE, DM } from './public/policy.js';
import { RESULTS, opFacts, strikeKey, tally, hitOf, foeId } from './public/season.js';
import { archiveOf } from './public/archive.js';
import { leavers } from './public/insights.js';

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2,'0')).join('');
export const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{2,40}$/.test(id) && !(id in Object.prototype);
export function requireThat(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
const permit = (ok, message = 'Je rol mag dit niet wijzigen.') => requireThat(ok, message, 403);
const conflict = (ok, message) => requireThat(ok, message, 409);
const int = (v, min = 0, max = 1e9) => Number.isSafeInteger(v) && v >= min && v <= max;
const coord = v => int(v, -200, 200);
const date = v => int(v, 1, 8640000000000000);
const self = 'name uid tribe status activeHours sitter note villages ts away intro';
const res = ['wood', 'clay', 'iron', 'crop'];
const fields = {
  // left zet alleen de dagkaart (zie markLeavers); de leider kan het wissen.
  members: self + ' role approved left',
  // autoLeave: de toegang stopt vanzelf bij vertrek. kickLeft: de bot verwijdert zo iemand ook van de Discord-server.
  settings: 'name tag aid wings embassy tzOffset worldSpeed founded checklist autoRoster autoLeave kickLeft',
  announcements: 'title body pinned', tasks: 'title assignee due note repeat',
  defense: 'memberId vName x y arrival attacker ax ay kind waves need note status needUnits needCrop needDef vs',
  defense_resp: 'callId memberId fromName fx fy unit speed ts boots standard artefact exact troops sendAt eta sent units crop defInf defCav u1 u2 u3 u4 u5 u6 u7 u8 u9 u10 hero',
  // Een persoonlijke opdracht van de verdedigingsleider. to is wie antwoordt: het lid zelf of de ingestelde sitter.
  orders: 'callId memberId to fromName fx fy unit speed ts sendAt eta units defInf defCav u1 u2 u3 u4 u5 u6 u7 u8 u9 u10 note status reason',
  // Doelen met dezelfde group vormen samen één operatie. Bij een geheime operatie houdt de server in crew bij wie een
  // golf heeft en dus het doel mag zien. out: wie een toegewezen golf teruggaf.
  ops: 'name tx ty target landing kind note status group secret',
  plans: 'name x y landing note players commitment',
  ops_part: 'opId memberId fromName fx fy unit speed ts boots standard artefact exact wave troops sent offset u1 u2 u3 u4 u5 u6 u7 u8 u9 u10 hero ready drill drillSend drillEta',
  resreq: 'memberId vName x y reason deadline wood clay iron crop status provision',
  respledge: 'reqId memberId sent received wood clay iron crop fromName fx fy exact',
  diplo: 'tag name status since contact note aid review',
  // Een plek voor een nieuw dorp. for is wie er kolonisten heen stuurt, leeg is een vrije tip. until is tot wanneer de claim geldt.
  goals: 'title metric target current deadline', claims: 'x y type note for until sent eta fromName fx fy',
  marks: 'x y kind label', recruits: 'name uid x y status note owner followup',
  donations: 'goalId memberId amount',
  events: 'title start end note location closed', polls: 'title options deadline closed',
  messages: 'body channel', responses: 'topic targetId memberId choice round',
  troops: 'memberId x y vName speed ts infantry cavalry attack scouts crop note available detail hero u1 u2 u3 u4 u5 u6 u7 u8 u9 u10',
  // Wat een rapport over een dorp buiten de alliantie liet zien: troepen thuis of het aanvallende leger.
  intel: 'x y vName player uid tribe kind side seen u1 u2 u3 u4 u5 u6 u7 u8 u9 u10 hero extra wood clay iron crop wall note folder personal',
  heroes: 'player uid seen xp level equipment',
  supply: 'name x y vName kind note status wood clay iron crop provision level levelGoal',
  supply_route: 'supplyId memberId fromName fx fy wood clay iron crop hour minute times every mode active',
  // Volglijst: spelers en allianties waarvan de dagkaart veranderingen laat zien.
  watch: 'kind uid aid label note',
  farms: 'name rows',
  // Artefactplanner: artefacten op de wereld, wie ze houdt en wie de verovering voorbereidt.
  artefacts: 'name size effect x y vName player status assignee note',
  // Een lid zoekt een sitter. sitter is wie het overneemt, placed dat die ook in Travian is ingesteld. Nooit een wachtwoord:
  // een sitter logt daar in met het eigen account.
  sitters: 'memberId start end duties note sitter placed status',
  // Nachtwacht: een dienst met een aantal plaatsen, en wie zich ervoor opgaf.
  shifts: 'start end seats note', shift_in: 'shiftId memberId',
  // Eindspel: troepen die blijvend in een wereldwonder- of artefactdorp staan, artefacten die van speler wisselen en wie waarvoor zorgt.
  garrison: 'supplyId memberId fromName fx fy units crop defInf defCav u1 u2 u3 u4 u5 u6 u7 u8 u9 u10 from until note status',
  handovers: 'artefactId memberId fromWho x y landing note status checks',
  jobs: 'area title memberId who backup note',
  // Evaluatie van een operatie. De server legt de feiten vast, ook als de operatie later wordt opgeruimd.
  reviews: 'key result good better lossOwn lossFoe secret',
  archives: 'name note world pops',
  // Een noodoproep van een lid aan de leiding.
  alarms: 'text status',
  // Privéberichten tussen twee leden, en tot waar iemand een gesprek gelezen heeft.
  dms: 'to body', dm_seen: 'peer upto'
};
const numbers = new Set(('upto until amount intro uid tribe ts boots standard artefact exact aid embassy tzOffset worldSpeed x y ax ay arrival waves needUnits needCrop needDef defInf defCav fx fy speed sendAt eta units crop tx ty landing offset wood clay iron current start end round infantry cavalry attack scouts hero u1 u2 u3 u4 u5 u6 u7 u8 u9 u10 seen extra wall hour minute times every drill drillSend drillEta seats from levelGoal lossOwn lossFoe').split(' '));
const flags = new Set(['approved', 'founded', 'autoRoster', 'autoLeave', 'kickLeft', 'pinned', 'sent', 'received', 'closed', 'available', 'detail', 'active', 'personal', 'placed', 'secret', 'ready']);
const structures = new Set(['villages', 'checklist', 'options', 'rows', 'provision', 'players', 'commitment', 'duties', 'checks', 'pops', 'left', 'wings']);
const parents = { shift_in: ['shifts', 'shiftId', ''], garrison: ['supply', 'supplyId', 'gestopt'], handovers: ['artefacts', 'artefactId', ''], defense_resp: ['defense', 'callId', 'gesloten'], orders: ['defense', 'callId', 'gesloten'], ops_part: ['ops', 'opId', 'afgerond'], respledge: ['resreq', 'reqId', 'klaar'] };
const topics = ['tasks', 'announcements', 'events', 'polls'];
const clean = (col, obj) => {
  requireThat(obj && typeof obj === 'object' && !Array.isArray(obj), 'Ongeldige invoer.');
  const result = {};
  for (const [k,v] of Object.entries(obj)) {
    if (['at','by','upd','id','_v'].includes(k)) continue;
    requireThat(fields[col].split(' ').includes(k), 'Onbekend veld ' + k + '.');
    if (v !== null && !structures.has(k)) {
      const num = numbers.has(k) || (col === 'heroes' && ['xp','level'].includes(k)) || (col === 'supply' && k === 'level') || (col === 'goals' && k === 'target') || (col !== 'goals' && k === 'deadline');
      const type = num ? 'number' : flags.has(k) ? 'boolean' : 'string';
      requireThat(typeof v === type && (!num || Number.isFinite(v)), 'Ongeldige waarde voor ' + k + '.');
      if (type === 'string') requireThat(v.length <= 4000, 'Tekst is langer dan 4000 tekens.');
      if (['x','y','fx','fy','tx','ty','ax','ay'].includes(k)) requireThat(coord(v), 'Gebruik coördinaten van −200 tot 200.');
      if (['ts','embassy'].includes(k)) requireThat(int(v,0,20), 'Gebruik een niveau van 0 tot 20.');
      if (['uid','aid'].includes(k)) requireThat(int(v,1), 'Ongeldig spelnummer.');
      if (k === 'intro') requireThat(int(v,0,9), 'Ongeldige waarde voor ' + k + '.');
    }
    result[k] = v;
  }
  return result;
};

export function log(db, who, col, action, label) {
  if (col === 'plans' || PRIVATE.includes(col)) return; // Ook de naam en wijzigingen zijn privé.
  db.activity ||= [];
  db.activity.unshift({ at: Date.now(), who, col, action, label: String(label || LABELS[col]).slice(0,100) });
  db.activity.length = Math.min(250, db.activity.length);
}

// Alle controles gebeuren op een werkversie. Ook gekoppelde rijen worden samen opgeslagen.
export function applyOps(db, me, ops) {
  requireThat(Array.isArray(ops) && ops.length && ops.length <= 100, 'Ongeldige opdracht.');
  const draft = { ...db, docs: { ...db.docs }, activity: [...(db.activity || [])] };
  const table = c => {
    if (!draft.docs[c] || draft.docs[c] === db.docs[c]) draft.docs[c] = { ...db.docs[c] };
    return draft.docs[c];
  };
  const get = (c,id) => {
    const d = validId(id) && table(c)[id];
    return d && !d.del ? d : null;
  };
  const all = c => Object.entries(table(c)).filter(([,d]) => !d.del);
  const related = (c, match) => all(c).filter(([,d]) => match(d.data));
  const person = id => get('members', id)?.data.approved;
  const erase = (c,id) => {
    const d = get(c,id);
    if (d) table(c)[id] = { v: d.v+1, rev: ++draft.rev, del: true, gone: Date.now() };
  };
  function cascade(c,id) {
    for (const [child,[parent,key]] of Object.entries(parents)) {
      if (c === parent) for (const [k] of related(child, row => row[key] === id)) erase(child,k);
    }
    if (c === 'goals') for (const [k] of related('donations',r=>r.goalId===id)) erase('donations',k);
    // Wie de hulp van een aanvaarde opdracht weer intrekt, heeft ze eigenlijk geweigerd. Dat hoort de leiding te zien.
    if (c === 'defense_resp') for (const [k,row] of related('orders',r=>r.resp===id)) {
      table('orders')[k] = { v: row.v+1, rev: ++draft.rev, data: {...row.data,status:'declined',upd:Date.now()} };
    }
    if (c === 'supply') for (const [k] of related('supply_route',r=>r.supplyId===id)) erase('supply_route',k);
    if (topics.includes(c)) for (const [k] of related('responses', r => r.topic === c && r.targetId === id)) erase('responses', k);
    if (c === 'members') {
      const removed=get('members',id).data;
      if (removed.uid) draft.skipRoster={...draft.skipRoster,[removed.uid]:true};
      if (draft.secret.keys) draft.secret = { ...draft.secret, keys: Object.fromEntries(Object.entries(draft.secret.keys).filter(([,owner]) => owner !== id)) };
      draft.auth = Object.fromEntries(Object.entries(draft.auth).filter(([,a]) => a.memberId !== id));
      for (const [k] of related('intel', r => r.personal && r.by === id)) erase('intel',k);
      for (const [k,row] of related('plans', r => r.by === id || r.players.includes(id))) {
        if (row.data.by === id) { erase('plans',k); continue; }
        const players = row.data.players.filter(p => p !== id);
        const departures = row.data.departures.filter(p => p.who !== id);
        table('plans')[k] = { data: {...row.data,players,departures}, v: row.v+1, rev: ++draft.rev };
      }
      for (const [k] of related('troops', r => r.memberId === id)) erase('troops',k);
      for (const [k] of related('orders', r => [r.memberId,r.to].includes(id))) erase('orders',k);
      for (const [k] of related('claims', r => r.for === id)) erase('claims',k);
      for (const [k] of related('farms', r => r.by === id)) erase('farms',k);
      for (const [k] of related('dms', r => [r.by,r.to].includes(id))) erase('dms',k);
      for (const [k] of related('dm_seen', r => [r.by,r.peer].includes(id))) erase('dm_seen',k);
      for (const col of ['garrison','shift_in','handovers']) for (const [k] of related(col, r => r.memberId === id)) erase(col,k);
      for (const [k,row] of related('jobs', r => r.memberId === id)) {
        const {memberId,...rest} = row.data;
        table('jobs')[k] = { data: rest, v: row.v+1, rev: ++draft.rev };
      }
      for (const [k,row] of related('sitters', r => [r.memberId,r.sitter].includes(id))) {
        if (row.data.memberId === id) { erase('sitters',k); continue; }
        const {sitter,takenAt,placed,placedAt,...rest} = row.data;
        table('sitters')[k] = { data: {...rest,placed:false}, v: row.v+1, rev: ++draft.rev };
      }
    }
  }

  // Wie zich aanmeldt onder de naam van een beheerprofiel, krijgt bij toelating dat profiel, met rol, dorpen en
  // planning. De losse aanvraag verdwijnt.
  function claim(id,d) {
    const [own] = related('members', m => m.managed && m.approved && m.name.toLowerCase() === d.name.toLowerCase());
    if (!own) return false;
    const [ownId,row] = own;
    table('members')[ownId] = { v: row.v+1, rev: ++draft.rev, data: {...row.data,managed:false,lastSeen:d.lastSeen,upd:Date.now()} };
    draft.auth = Object.fromEntries(Object.entries(draft.auth).map(([k,a]) => [k, a.memberId === id ? {...a,memberId:ownId} : a]));
    erase('members',id);
    log(draft,me.name,'members','profiel gekoppeld',row.data.name);
    return true;
  }
  const onWatch = s => !!s && s.start <= Date.now() && s.end > Date.now();
  // De naam van de sitter staat ook in het profiel van het lid. Travian kent er hoogstens twee.
  function noteSitter(owner,sitter,on) {
    const row = get('members',owner), name = get('members',sitter)?.data.name;
    if (!row || !name) return;
    const others = String(row.data.sitter || '').split(',').map(s => s.trim()).filter(s => s && s.toLowerCase() !== name.toLowerCase());
    table('members')[owner] = { v: row.v+1, rev: ++draft.rev, data: {...row.data,sitter:(on ? [...others.slice(-1),name] : others).join(', '),upd:Date.now()} };
  }
  // Wie een golf heeft in een geheime operatie, mag dat doel zien. Zonder golf verdwijnt het weer uit beeld.
  function crew(opId) {
    const row = get('ops',opId);
    if (!row?.data.secret) return;
    const now = [...new Set(related('ops_part', r => r.opId === opId).map(([,r]) => r.data.memberId))].sort();
    if (now.join() !== (row.data.crew || []).join()) table('ops')[opId] = { v: row.v+1, rev: ++draft.rev, data: {...row.data,crew:now} };
  }
  // Een lid geeft een golf terug die iemand anders toewees. De aanvalsleider moet dat zien.
  function handBack(part) {
    const row = get('ops',part.opId);
    if (!row || row.data.status === 'afgerond') return;
    const {memberId,wave,fx,fy,fromName} = part;
    table('ops')[part.opId] = { v: row.v+1, rev: ++draft.rev, data: {...row.data,out:[{who:memberId,wave,fx,fy,fromName,at:Date.now()},...(row.data.out || [])].slice(0,20)} };
  }
  // Een aanvaarde opdracht wordt gewone hulp, met dezelfde troepen en looptijd. Pas dan telt ze mee.
  function accept(order,call,now) {
    const {fromName,fx,fy,unit,speed,ts,units,defInf,defCav} = order, sendAt = Math.max(order.sendAt,now), eta = sendAt+order.eta-order.sendAt;
    conflict(eta <= call.arrival, 'Deze hulp komt niet meer op tijd aan.');
    order.resp = newId();
    table('defense_resp')[order.resp] = { v: 1, rev: ++draft.rev, data: {
      by: me.id, at: now, callId: order.callId, memberId: order.memberId, ...(order.to !== order.memberId ? {via: order.to} : {}), fromName, fx, fy, unit, speed, ts, units, crop: 0, defInf, defCav,
      ...Object.fromEntries(Array.from({length:10},(_,i) => ['u'+(i+1),order['u'+(i+1)]]).filter(([,n]) => n != null)), sendAt, eta, sent: false } };
    log(draft,me.name,'defense_resp','toegevoegd',call.vName);
  }
  function authorize(c,id,d,del,patch) {
    const keys = Object.keys(patch);
    if (me.dualId) permit(c !== 'members' && !PRIVATE.includes(c) && !(c === 'intel' && patch.personal));
    if (c === 'members') {
      if (!d) return permit(me.approved && me.role === 'leider' && keys.every(k => self.split(' ').includes(k)), 'Alleen de leider mag een beheerprofiel maken.');
      permit(me.approved && me.role === 'leider' || (id === me.id && (del || keys.every(k => self.split(' ').includes(k)))), 'Alleen de leider mag deze ledengegevens wijzigen.');
      return;
    }
    permit(me.approved, 'Je aanmelding wacht nog op goedkeuring.');
    if (c === 'settings') permit(id === 'alliance' && !del && me.role === 'leider');
    if (!d) return permit(allowed(c,me.role));
    permit(visible(me,c,id,d));
    if (c === 'plans' && !del && keys.length === 1 && 'commitment' in patch) return;
    if (c === 'responses') return permit(d.by === me.id);
    if (['troops','ops_part','defense_resp','resreq','respledge','supply_route','sitters','garrison','shift_in'].includes(c) && d.memberId === me.id) return;
    // Wie een artefact overneemt, vinkt zelf de stappen af. Een noodoproep pakt de leiding op, of wie nu nachtwacht heeft.
    if (c === 'alarms' && del) return permit(RULES.alarms.manage.includes(me.role));
    if (c === 'handovers' && !del && d.memberId === me.id && keys.every(k => ['status','checks'].includes(k))) return;
    if (c === 'alarms' && !del && keys.length === 1 && 'status' in patch && related('shift_in', r => r.memberId === me.id && onWatch(get('shifts',r.shiftId)?.data)).length) return;
    // Ieder ander lid mag zich als sitter opgeven, en dat weer intrekken.
    if (c === 'sitters' && !del && keys.length === 1 && 'sitter' in patch && (patch.sitter ? patch.sitter === me.id : d.sitter === me.id)) return;
    if (c === 'respledge' && !del && keys.length === 1 && 'received' in patch && get('resreq',d.reqId)?.data.memberId === me.id) return;
    // Wie een opdracht kreeg, antwoordt zelf. Een sitter bevestigt ook het vertrek.
    if (c === 'orders' && !del && d.to === me.id && keys.every(k => ['status','reason'].includes(k))) return;
    if (c === 'defense_resp' && !del && d.via === me.id && keys.length === 1 && 'sent' in patch) return;
    // Een vrije plek of een verlopen claim neemt een lid over voor zichzelf.
    const takes = c === 'claims' && !del && patch.for === me.id && keys.every(k => ['for','until'].includes(k)) && (!d.for || claimOver(d,Date.now()));
    if (c === 'claims' && d.for && d.for !== me.id && me.role !== 'leider' && !takes) permit(false, 'Deze plek is al gereserveerd.');
    if (takes || c === 'claims' && del && d.for === me.id) return;
    if (c === 'defense' && d.memberId === me.id) return;
    if (c === 'respledge' && !del && keys.length === 1 && 'received' in patch && !get('resreq',d.reqId)?.data.memberId && get('resreq',d.reqId)?.data.by === me.id) return;
    permit(editable(c, me.role, me.id, d));
  }

  function validate(c,id,d,next,patch) {
    const unique = (pred,msg) => conflict(!related(c,pred).some(([k]) => k !== id), msg);
    const text = (k,max = 120) => {
      const v = next[k]?.trim();
      requireThat(v && v.length <= max, 'Vul een geldige tekst in (maximaal ' + max + ' tekens).');
      next[k] = v;
    };
    const position = (x='x',y='y') => requireThat(coord(next[x]) && coord(next[y]), 'Vul geldige coördinaten in.');
    if ('memberId' in next || ['troops','defense','responses','resreq','donations','supply_route','sitters'].includes(c) || Object.hasOwn(parents,c)) {
      const owner = next.memberId || (d?.memberId ?? next.by);
      permit(owner === me.id || RULES[c].manage.includes(me.role) || (d && (['respledge','sitters','orders'].includes(c) || d.via === me.id) && owner === d.memberId), 'Je mag alleen voor jezelf reageren.');
      if (!['defense','jobs','handovers'].includes(c)) permit(owner === (d?.memberId || next.by) || (!d && RULES[c].manage.includes(me.role)));
      requireThat(person(owner), 'Kies een toegelaten lid.');
      next.memberId = owner;
    }
    if (c === 'members') {
      if (!d) Object.assign(next,{role:'lid',approved:true,managed:true,joined:Date.now(),by:id,status:'actief'});
      if (next.managed) permit(next.role !== 'leider','Koppel eerst het apparaat van dit lid.');
      permit(!patch.left || me.map === true);
      // Een ander spelaccount, of opnieuw toegelaten: dan is het vertrek voorbij.
      if (d?.left && !patch.left && (next.uid !== d.uid || !d.approved && next.approved)) delete next.left;
      text('name',40);
      if (next.uid && next.approved) unique(m => m.approved && Number(m.uid) === next.uid, 'Deze speler is al aan een ander lid gekoppeld.');
      if (next.uid && next.approved && draft.skipRoster?.[next.uid]) {
        draft.skipRoster={...draft.skipRoster};
        delete draft.skipRoster[next.uid];
      }
      requireThat(next.name.length >= 2, 'Gebruik minstens twee tekens voor je naam.');
      // Een aanvraag mag dezelfde naam hebben als een beheerprofiel: na toelating is het één profiel (zie claim).
      const claims = (a,b) => a.managed && a.approved && !b.managed && !b.approved;
      unique(m => m.name.toLowerCase() === next.name.toLowerCase() && !claims(m,next) && !claims(next,m), 'Deze naam is al in gebruik.');
      permit(Object.hasOwn(ROLES,next.role) && typeof next.approved === 'boolean', 'Ongeldige rol of toelating.');
      if (next.villages != null) {
        const vs = next.villages;
        requireThat(Array.isArray(vs) && vs.length <= 30 && vs.every(v => v && coord(v.x) && coord(v.y) && typeof v.name === 'string' && v.name.length <= 40), 'Controleer je dorpen.');
        requireThat(new Set(vs.map(v => v.x + '|' + v.y)).size === vs.length, 'Dit dorp staat er twee keer in.');
        next.villages = vs.map(({x,y,name}) => ({x,y,name}));
      }
    }
    if (c === 'settings') {
      text('name',40);
      requireThat([1,2,3,5,10].includes(next.worldSpeed) && int(next.tzOffset,-720,840), 'Ongeldige wereldsnelheid of tijdzone.');
      requireThat(!next.autoRoster && !next.autoLeave || int(next.aid,1),'Kies eerst je alliantie op de kaart.');
      if (next.wings != null) {
        requireThat(Array.isArray(next.wings) && next.wings.length <= 10 && next.wings.every(v => int(v,1)), 'Kies hoogstens tien vleugels van de dagkaart.');
        next.wings = [...new Set(next.wings)].filter(v => v !== next.aid);
      }
      const ck = next.checklist;
      requireThat(ck && typeof ck === 'object' && !Array.isArray(ck) && Object.values(ck).every(v => typeof v === 'boolean'), 'Ongeldige checklist.');
    }
    if (topics.includes(c) || c === 'goals') text('title');
    if (c === 'goals') {
      requireThat(next.target > 0 && (next.current ?? 0)>=0, 'Vul een positieve streefwaarde in.');
      if (d?.metric==='donation' && next.metric!=='donation') conflict(!related('donations',r=>r.goalId===id).length, 'Er staan al bijdragen op dit doel.');
    }
    if (c === 'donations') {
      requireThat(get('goals',next.goalId)?.data.metric === 'donation', 'Kies een actief donatiedoel.');
      permit(!d, 'Verwijder de bijdrage om een fout te corrigeren.');
      requireThat(int(next.amount,1), 'Gebruik een positief, heel aantal.');
    }
    if (c === 'tasks') {
      requireThat(next.assignee === 'iedereen' || person(next.assignee), 'Kies een lid voor de taak.');
      requireThat(['','daily','weekly'].includes(next.repeat || ''),'Onbekende herhaling.');
      if (next.due || next.repeat) {
        requireThat(/^\d{4}-\d{2}-\d{2}$/.test(next.due) && Number.isFinite(Date.parse(next.due)) &&
          new Date(next.due).toISOString().slice(0,10) === next.due, 'Kies een geldige deadline voor de taak.');
      }
      if (d && d.assignee !== next.assignee) { next.done = false; delete next.doneBy; delete next.doneAt; }
    }
    if (c === 'messages') {
      text('body',1600);
      permit(next.channel === 'alliantie' || (next.channel === 'leiding' && LEADS.includes(me.role)));
      permit(!d, 'Verwijder dit bericht om het te corrigeren.');
    }
    if (c === 'dms') {
      text('body',DM.length);
      permit(!d, 'Verwijder dit bericht om het te corrigeren.');
      requireThat(next.to !== me.id && person(next.to) && !get('members',next.to).data.managed, 'Kies een toegelaten lid.');
      const mine = related('dms', r => r.by === me.id);
      requireThat(mine.filter(([,r]) => r.data.at > Date.now()-60000).length < DM.perMinute, 'Je stuurt veel berichten achter elkaar. Wacht even.', 429);
      // Maak plaats voor het nieuwe bericht: de oudste gaan eerst weg.
      const trim = (rows,max) => { for (const [k] of rows.sort((a,b) => b[1].data.at - a[1].data.at).slice(max-1)) erase('dms',k); };
      trim(related('dms', r => r.by === me.id && r.to === next.to || r.by === next.to && r.to === me.id),DM.thread);
      trim(mine,DM.sent);
      trim(all('dms'),DM.total);
    }
    if (c === 'dm_seen') {
      permit(!d || d.peer === next.peer);
      requireThat(next.peer !== me.id && get('members',next.peer), 'Kies een toegelaten lid.');
      requireThat(date(next.upto), 'Ongeldige invoer.');
      unique(r => r.by === me.id && r.peer === next.peer, 'Dit bestaat al.');
      next.upto = Math.max(d?.upto || 0, Math.min(next.upto, Date.now()));
    }
    if (c === 'events') requireThat(date(next.start) && (!next.end || date(next.end) && next.end > next.start), 'Kies een geldige begin- en eindtijd.');
    if (c === 'polls') {
      const options = next.options;
      requireThat(Array.isArray(options) && options.length >= 2 && options.length <= 8 && options.every(v => typeof v === 'string' && v.trim() && v.length <= 100) && new Set(options.map(v => v.trim().toLowerCase())).size === options.length, 'Geef twee tot acht verschillende opties.');
      requireThat(!next.deadline || date(next.deadline), 'Ongeldige sluitingstijd.');
      if (d) permit(Object.keys(patch).every(k => k === 'closed'), 'De stemopties liggen vast.');
    }
    if (topics.includes(c)) {
      const updated = d && Object.keys(patch).some(k => !['closed','pinned','repeat'].includes(k) && (d[k] ?? '') !== (next[k] ?? ''));
      next.round = (d?.round || 1) + (updated ? 1 : 0);
    }
    if (c === 'responses') {
      const { topic, targetId, choice, round } = next;
      requireThat(topics.includes(topic), 'Onbekende reactie.');
      const target = get(topic,targetId)?.data;
      conflict(target && (target.round || 1) === round, 'Het onderwerp is gewijzigd. Bekijk het opnieuw.');
      permit(!d || (d.targetId === targetId && d.topic === topic));
      permit(!target.closed && !(topic === 'polls' && target.deadline && target.deadline <= Date.now()), 'De inschrijvingen zijn gesloten.');
      if (topic === 'tasks') permit([me.id,'iedereen'].includes(target.assignee), 'Deze taak is voor iemand anders.');
      const ok = topic === 'polls' ? target.options.includes(choice) : topic === 'events' ? Object.hasOwn(BALLOT,choice) : choice === (topic === 'tasks' ? 'done' : 'read');
      requireThat(ok, 'Ongeldige reactie.');
      unique(r => r.topic === topic && r.targetId === targetId && r.by === me.id, 'Je hebt al gereageerd.');
    }
    if (c === 'troops') {
      position();
      requireThat(next.speed == null || next.speed > 0 && next.speed <= 10000,'Controleer je traagste verdediger.');
      for (const k of Object.keys(TROOPS)) requireThat(int(next[k]), 'Vul hele aantallen in vanaf nul.');
      const slots = Array.from({ length: 10 }, (_, i) => 'u' + (i + 1));
      if (next.detail) {
        for (const k of slots) requireThat(int(next[k]), 'Vul de tien eenheden in als hele getallen.');
        requireThat(int(next.hero ?? 0, 0, 99), 'Controleer het aantal helden.');
        next.hero = next.hero ?? 0;
      } else {
        for (const k of slots) requireThat(next[k] == null || int(next[k]), 'Vul de tien eenheden in als hele getallen.');
        requireThat(next.hero == null || int(next.hero, 0, 99), 'Controleer het aantal helden.');
      }
      unique(r => r.x === next.x && r.y === next.y, 'Dit dorp heeft al een opgave. Werk die bij.');
      if (d) permit(next.memberId === d.memberId);
    }
    if (c === 'claims' || c === 'marks') {
      position();
      unique(r => r.x === next.x && r.y === next.y, 'Deze plek staat al op de kaart.');
      if (c === 'claims' && next.for) permit(next.for === me.id || me.role === 'leider' && person(next.for));
    }
    if (c === 'claims') {
      const now = Date.now(), taken = !!next.for && next.for !== d?.for;
      requireThat(!next.type || CLAIM_TYPES.includes(next.type), 'Ongeldige invoer.');
      requireThat(String(next.note ?? '').length <= 200, 'Ongeldige invoer.');
      // Een ander lid begint opnieuw: de kolonisten van de vorige tellen niet meer.
      if (taken) for (const k of ['sent','eta','fromName','fx','fy']) if (!(k in patch)) delete next[k];
      if (!next.for) for (const k of ['until','sent','eta','fromName','fx','fy','takenAt','givenBy']) delete next[k];
      else {
        if (taken) {
          next.takenAt = now;
          // De leider claimt een plek voor iemand anders: dat lid krijgt daar bericht van.
          if (next.for !== me.id) next.givenBy = me.id; else delete next.givenBy;
          if (!('until' in patch)) next.until = now+CLAIM_DAYS*86400000;
        }
        if (taken || 'until' in patch) requireThat(date(next.until) && next.until > now && next.until <= now+(CLAIM_MAX+1)*86400000, 'Een claim geldt hoogstens 30 dagen.');
        if (next.fx != null || next.fy != null) position('fx','fy');
        if (!next.sent) delete next.eta;
        else if (!d?.sent || taken || 'eta' in patch) requireThat(date(next.eta) && next.eta > now-86400000 && next.eta <= now+CLAIM_MAX*86400000, 'Vul de aankomst van je kolonisten in.');
      }
    }
    if (c === 'diplo') {
      text('tag',12);
      unique(r => r.tag.toLowerCase() === next.tag.toLowerCase(), 'Deze alliantie staat er al in.');
    }
    if (c === 'recruits') {
      text('name',40);
      unique(r => r.name.toLowerCase() === next.name.toLowerCase(), 'Deze kandidaat staat al op de lijst.');
    }
    if (c === 'defense') {
      position();
      requireThat(date(next.arrival) && int(next.waves ?? 1,1,99) && int(next.needUnits ?? 0) && int(next.needCrop ?? 0) && int(next.needDef ?? 0) && (next.vs == null || ['mix','inf','cav'].includes(next.vs)), 'Controleer de aankomst, golven en aantallen.');
      if (d && (d.x !== next.x || d.y !== next.y)) conflict(!related('defense_resp', r => r.callId === id).length, 'Er is al hulp onderweg. Maak een aparte oproep voor het andere dorp.');
    }
    if (c === 'plans') {
      text('name',40); position();
      const {players,landing} = next;
      requireThat(date(landing) && landing > Date.now(), 'Ongeldige landingstijd.');
      requireThat(Array.isArray(players) && players.length <= 60 && new Set(players).size === players.length
        && players.every(p => p !== next.by && (person(p) || d?.players.includes(p))), 'Kies maximaal 60 andere toegelaten leden.');
      if (!d) requireThat(related(c,r => r.by === me.id).length < 50, 'Deze lijst is vol.',413);
      // Een gewijzigd doel of tijdstip mag geen bevestigde vertrekken verschuiven.
      const previous = d?.departures || [];
      if (previous.length) conflict(next.x === d.x && next.y === d.y && landing === d.landing,
        'Er is al een vertrek gepland. Maak een nieuw plan.');
      next.departures = previous.filter(p => p.who === next.by || players.includes(p.who));
      if ('commitment' in patch) {
        const entry = patch.commitment;
        next.departures = next.departures.filter(p => p.who !== me.id);
        if (entry !== null) {
          const {fx,fy,exact,sent} = entry;
          requireThat(coord(fx) && coord(fy) && int(exact,1,8640000) && typeof sent === 'boolean', 'Controleer de hulp en de aankomst.');
          next.departures.push({who:me.id,fx,fy,exact,sent});
        }
        delete next.commitment;
      }
    }
    if (c === 'ops') {
      text('name',40); position('tx','ty');
      requireThat(date(next.landing), 'Ongeldige landingstijd.');
      const parts = d ? related('ops_part', r => r.opId === id) : [], moved = d && (d.tx !== next.tx || d.ty !== next.ty || d.landing !== next.landing);
      if (moved) conflict(!parts.some(([,r]) => r.data.sent), 'Er is al een golf verstuurd. Maak een nieuwe operatie.');
      if (next.group != null) {
        requireThat(validId(next.group), 'Ongeldige invoer.');
        requireThat(related(c, r => r.group === next.group).filter(([k]) => k !== id).length < 40, 'Een operatie heeft hoogstens 40 doelen.', 413);
        unique(r => r.group === next.group && r.tx === next.tx && r.ty === next.ty, 'Dit doel zit al in deze operatie.');
      }
      if (next.secret) next.crew = [...new Set(parts.map(([,r]) => r.data.memberId))].sort(); else { delete next.secret; delete next.crew; }
      // Na een nieuw doel of tijdstip geldt een eerdere bevestiging niet meer, en een geheime golf volgt haar operatie.
      for (const [k,row] of parts) {
        const {ready,readyAt,secret,drill,drillSend,drillEta,...rest} = row.data;
        if (!!secret === !!next.secret && !(moved && (ready || drillSend))) continue;
        table('ops_part')[k] = { v: row.v+1, rev: ++draft.rev, data: {...rest,...(moved ? {} : {...(ready ? {ready,readyAt} : {}),...(drillSend ? {drillSend,drillEta,...(drill ? {drill} : {})} : {})}),...(next.secret ? {secret:true} : {})} };
      }
    }
    if (Object.hasOwn(parents,c)) {
      const [parent,key,closed] = parents[c], p = get(parent,next[key])?.data;
      conflict(p && p.status !== closed, 'Dit onderdeel is al gesloten of verwijderd.');
      permit(!d || d[key] === next[key]);
    }
    if (['defense_resp','orders','ops_part','respledge'].includes(c)) {
      const [parent,key] = parents[c], p = get(parent,next[key]).data;
      // Troepen en grondstoffen vertrekken altijd uit een ander dorp dan het doel.
      const elsewhere = (x,y) => {
        if (next.fx == null || d && d.fx === next.fx && d.fy === next.fy) return;
        requireThat(next.fx !== x || next.fy !== y, 'Kies een ander vertrekdorp. Vertrek en doel zijn nu hetzelfde dorp.');
      };
      if (c !== 'respledge') {
        position('fx','fy');
        elsewhere(...(c === 'ops_part' ? [p.tx,p.ty] : [p.x,p.y]));
        requireThat(next.speed > 0 && next.speed <= 10000, 'Controleer de snelheid.');
        requireThat(int(next.boots ?? 0,0,100) && int(next.standard ?? 0,0,100) && [1,1.5,2].includes(next.artefact ?? 1) && int(next.exact ?? 0,0,8640000), 'Ongeldige looptijd of bonus.');
        for (let i = 1; i <= 10; i++) requireThat(next['u' + i] == null || int(next['u' + i]), 'Vul de tien eenheden in als hele getallen.');
        requireThat(next.hero == null || int(next.hero, 0, 1), 'Controleer het aantal helden.');
        if (c === 'ops_part') {
          const lead = RULES.ops.manage.includes(me.role), now = Date.now();
          requireThat(int(next.offset ?? 0,0,3600), 'Golfvertraging moet tussen 0 en 3600 seconden liggen.');
          permit(visible(me,'ops',next.opId,p));
          if (p.secret) next.secret = true; else delete next.secret;
          // Gereed is een belofte van het lid zelf, voor precies dit vertrek.
          const changed = d && ['fx','fy','speed','ts','boots','standard','artefact','exact','offset','wave'].some(k => (d[k] ?? 0) !== (next[k] ?? 0));
          if (changed && !('ready' in patch)) delete next.ready;
          if (next.ready && !d?.ready) { permit(next.memberId === me.id, 'Alleen het lid zelf kan zich gereed melden.'); next.readyAt = now; }
          if (!next.ready) { delete next.ready; delete next.readyAt; }
          // Een repetitie plant de aanvalsleider. De server noteert wanneer het lid echt klikte.
          if ('drillSend' in patch || 'drillEta' in patch) {
            permit(lead);
            requireThat(next.drillSend == null && next.drillEta == null || date(next.drillSend) && date(next.drillEta) && next.drillEta >= next.drillSend && next.drillEta < now+86400000, 'Ongeldige invoer.');
            delete next.drill;
          } else if (patch.drill) { conflict(next.drillSend, 'Er is geen repetitie gepland.'); next.drill = d?.drill || now; }
        } else requireThat(date(next.sendAt) && date(next.eta) && next.eta >= next.sendAt && int(next.units ?? 0) && int(next.crop ?? 0) && int(next.defInf ?? 0) && int(next.defCav ?? 0), 'Controleer de hulp en de aankomst.');
        // Pas bij het bevestigen staat het vertrek vast. De reistijd blijft gelijk, dus de aankomst schuift mee,
        // ook als iemand het in Discord bevestigt.
        if (c === 'defense_resp' && d && next.sent && !d.sent && !('sendAt' in patch)) {
          next.sendAt = Date.now();
          next.eta = next.sendAt + (d.eta - d.sendAt);
        }
      } else {
        requireThat(int(next.exact ?? 0,0,8640000),'Controleer de reistijd.');
        if (next.fx!=null || next.fy!=null) position('fx','fy');
        if (next.sent && !d?.sent) next.sentAt=Date.now();
        if (!next.sent) delete next.sentAt;
        const recipient = p.memberId || p.by;
        elsewhere(p.x, p.y);
        permit(recipient !== next.memberId || !!d);
        if (next.received !== d?.received && (next.received || d?.received)) permit(me.role === 'leider' || me.id === recipient);
        if (d?.received) permit(me.role === 'leider' || me.id === recipient);
        const others = related(c, r => r.reqId === next.reqId).filter(([k]) => k !== id);
        for (const k of res) conflict((next[k] || 0) + others.reduce((n,[,r]) => n + (r.data[k] || 0),0) <= (p[k] || 0), 'Er is al genoeg toegezegd. Bekijk de openstaande aantallen opnieuw.');
      }
    }
    if (c === 'orders') {
      const now = Date.now(), call = get('defense',next.callId).data;
      if (!d) {
        next.to ||= next.memberId;
        next.status = 'open';
        delete next.reason;
        requireThat(next.units > 0 && String(next.note ?? '').length <= 300, 'Controleer de hulp en de aankomst.');
        requireThat(next.sendAt > now && next.eta <= call.arrival, 'Deze hulp komt niet meer op tijd aan.');
        permit(next.to === next.memberId || person(next.to) && related('sitters', s => s.memberId === next.memberId && s.sitter === next.to && s.placed && s.status === 'open' && s.start <= now && s.end > now).length,
          'Een opdracht gaat naar het lid zelf of naar de ingestelde sitter.');
        unique(r => r.callId === next.callId && r.status === 'open' && r.fx === next.fx && r.fy === next.fy, 'Dit dorp heeft al een open opdracht voor deze aanval.');
      } else {
        permit(d.to === me.id, 'Alleen wie de opdracht kreeg, kan antwoorden.');
        conflict(d.status === 'open', 'Deze opdracht is al beantwoord.');
        requireThat(['accepted','declined'].includes(next.status) && String(next.reason ?? '').length <= 200, 'Ongeldige invoer.');
        next.answered = now;
        if (next.status === 'accepted') accept(next,call,now);
      }
    }
    if (c === 'heroes') {
      text('player', 40);
      if (next.equipment != null) text('equipment', 180);
      requireThat(isThreatText(next.player) && isThreatText(next.equipment ?? ''), 'Ongeldige invoer.');
      requireThat(date(next.seen) && next.seen <= Date.now() + 60000, 'Controleer de tijd van het rapport.');
      requireThat((next.xp == null || int(next.xp)) && (next.level == null || int(next.level, 0, 100)), 'Vul hele aantallen in vanaf nul.');
      requireThat(next.xp != null || next.level != null || next.equipment, 'Ongeldige invoer.');
      unique(h => h.seen === next.seen && samePlayer(h, next), 'Dit bestaat al.');
    }
    if (c === 'intel') {
      if (d && next.personal) permit(d.personal && d.by === me.id);
      if (next.folder != null) {
        text('folder', 40);
        requireThat(isThreatText(next.folder), 'Ongeldige invoer.');
      }
      position();
      requireThat(date(next.seen) && next.seen <= Date.now() + 86400000, 'Controleer de tijd van het rapport.');
      requireThat(['scout','battle','manual'].includes(next.kind) && ['home','army'].includes(next.side), 'Kies wat het rapport laat zien.');
      for (let i = 1; i <= 10; i++) requireThat(next['u' + i] == null || int(next['u' + i]), 'Vul de tien eenheden in als hele getallen.');
      requireThat(next.hero == null || int(next.hero, 0, 1), 'Controleer het aantal helden.');
      requireThat([...res, 'extra'].every(k => next[k] == null || int(next[k])) && (next.tribe == null || int(next.tribe, 1, 9)), 'Controleer de aantallen in het rapport.');
      requireThat(next.wall == null || int(next.wall, 0, 20), 'Gebruik een niveau van 0 tot 20.');
      const troops = Array.from({ length: 10 }, (_, i) => next['u' + (i + 1)]).some(n => n != null);
      requireThat(troops || res.some(k => next[k] != null) || next.wall != null || next.note?.trim(), 'Het rapport bevat geen troepen, grondstoffen of muur.');
    }
    if (c === 'supply' || c === 'resreq') {
      // De meting hoort bij dit dorp. Een latere statuswijziging mag niet stranden
      // op de leeftijd van het rapport of de naam van de invoerder veranderen.
      if ('provision' in patch) {
        const closed = c === 'supply' ? 'gestopt' : 'klaar';
        conflict(d?.status !== closed && next.status !== closed, 'Dit onderdeel is al gesloten of verwijderd.');
        if (patch.provision !== null) {
          const error = provisionError(patch.provision);
          requireThat(!error, error === 'time' || error === 'arrival' ? 'Controleer de tijd van het rapport.' : 'Controleer de aantallen in het rapport.');
          next.provisionBy = me.id;
        } else {
          delete next.provision;
          delete next.provisionBy;
        }
      } else if (d?.provision && ['x','y'].some(k => (d[k] ?? null) !== (next[k] ?? null))) {
        delete next.provision;
        delete next.provisionBy;
      }
    }
    if (c === 'supply') {
      text('name', 60); position();
      next.status ??= 'actief';
      requireThat(SUPPLY_KINDS.includes(next.kind) && ['actief','gestopt'].includes(next.status), 'Kies een wereldwonder- of artefactdorp.');
      requireThat(['level','levelGoal'].every(k => next[k] == null || int(next[k],0,100)), 'Gebruik een niveau van 0 tot 100.');
      if (next.level !== d?.level) next.levelAt = Date.now();
      requireThat(res.every(k => int(next[k] ?? 0)), 'Vul hele aantallen in vanaf nul.');
      unique(r => r.x === next.x && r.y === next.y, 'Dit dorp heeft al een bevoorrading.');
    }
    if (c === 'farms') {
      permit(next.by === me.id && !me.dualId);
      text('name', 40);
      requireThat(validFarmName(next.name) && validFarmRows(next.rows), 'Ongeldige invoer.');
      const others = related(c, r => r.by === me.id).filter(([k]) => k !== id);
      conflict(!others.some(([, r]) => r.data.name.toLowerCase() === next.name.toLowerCase()), 'Deze naam is al in gebruik.');
      requireThat(others.length < FARM_LIMITS.lists && others.reduce((n, [, r]) => n + r.data.rows.length, next.rows.length) <= FARM_LIMITS.profile, 'Deze lijst is vol.', 413);
    }
    const brief = (...keys) => requireThat(keys.every(k => String(next[k] ?? '').length <= 500), 'Vul een geldige tekst in (maximaal ' + 500 + ' tekens).');
    if (c === 'shifts') {
      next.seats ??= 1; brief('note');
      requireThat(date(next.start) && date(next.end) && next.end > next.start && next.end - next.start <= SHIFT_HOURS*3600000, 'Een dienst duurt hoogstens 24 uur.');
      requireThat(int(next.seats,1,10), 'Kies één tot tien plaatsen.');
      if (!d) requireThat(next.end > Date.now(), 'Deze periode is al voorbij.');
      unique(r => r.start === next.start && r.end === next.end, 'Deze dienst staat er al.');
    }
    if (c === 'shift_in') {
      const shift = get('shifts',next.shiftId).data;
      permit(!d);
      requireThat(shift.end > Date.now(), 'Deze periode is al voorbij.');
      unique(r => r.shiftId === next.shiftId && r.memberId === next.memberId, 'Dit lid staat al bij deze dienst.');
      conflict(related('shift_in', r => r.shiftId === next.shiftId).filter(([k]) => k !== id).length < shift.seats, 'Deze dienst is al vol.');
    }
    if (c === 'garrison') {
      next.status ??= 'gepland'; brief('note');
      if (next.fx != null || next.fy != null) position('fx','fy');
      requireThat(GARRISON_STATUS.includes(next.status) && int(next.units,1) && ['crop','defInf','defCav',...Array.from({length:10},(_,i) => 'u'+(i+1))].every(k => int(next[k] ?? 0)), 'Controleer de aantallen.');
      requireThat((next.from == null || date(next.from)) && (next.until == null || date(next.until) && next.until > (next.from || 0)), 'Kies een geldige begin- en eindtijd.');
      // Een graanmeting van vóór dit moment kent deze eters nog niet, of telt ze nog mee.
      if (next.status !== d?.status) { if (next.status === 'aanwezig') next.arrivedAt = Date.now(); if (next.status === 'weg') next.leftAt = Date.now(); }
    }
    if (c === 'handovers') {
      next.status ??= 'gepland'; next.checks ??= []; brief('note','fromWho'); position();
      requireThat(HANDOVER_STATUS.includes(next.status) && Array.isArray(next.checks) && new Set(next.checks).size === next.checks.length && next.checks.every(k => HANDOVER_CHECKS.includes(k)) && date(next.landing), 'Ongeldige invoer.');
      if (['gepland','klaar'].includes(next.status)) unique(r => r.artefactId === next.artefactId && ['gepland','klaar'].includes(r.status), 'Voor dit artefact staat al een overdracht open.');
    }
    if (c === 'jobs') {
      text('title',80); brief('note','who','backup');
      requireThat(JOB_AREAS.includes(next.area), 'Kies een onderdeel.');
    }
    if (c === 'reviews') {
      const list = col => all(col).map(([k,r]) => ({...r.data,id:k})), facts = d?.facts || opFacts(next.key,list('ops'),list('ops_part'));
      requireThat(facts && (!d || d.key === next.key), 'Deze operatie bestaat niet meer.');
      requireThat(facts.landing <= Date.now(), 'Evalueer een operatie na de landing.');
      unique(r => r.key === next.key, 'Deze operatie heeft al een evaluatie.');
      requireThat((next.result == null || RESULTS.includes(next.result)) && ['good','better'].every(k => String(next[k] ?? '').length <= 1000) && ['lossOwn','lossFoe'].every(k => next[k] == null || int(next[k])), 'Ongeldige invoer.');
      // De aanvalsleider kan een geheime operatie na afloop vrijgeven voor de hele alliantie.
      next.facts = 'secret' in patch ? {...facts,secret:!!next.secret} : facts;
      delete next.secret;
    }
    if (c === 'alarms') {
      const now = Date.now();
      if (!d) {
        text('text',300);
        conflict(!related(c, r => r.by === me.id && (r.status === 'open' || r.at > now-15*60000)).length, 'Je noodoproep staat al open. Wacht even voor je een nieuwe stuurt.');
        next.status = 'open';
      } else {
        requireThat(Object.keys(patch).every(k => k === 'status') && ['opgepakt','gesloten'].includes(next.status), 'Ongeldige invoer.');
        if (next.status === 'opgepakt') { conflict(d.status === 'open', 'Iemand anders pakt deze noodoproep al op.'); next.takenBy = me.id; next.takenAt = now; }
      }
    }
    if (c === 'archives') {
      permit(!d, 'Een archief ligt vast. Maak een nieuw archief als er iets veranderde.');
      text('name',60); brief('note','world');
      requireThat(all(c).length < 5, 'Er zijn al vijf archieven. Verwijder er eerst een.', 409);
      const pops = next.pops ?? {};
      requireThat(typeof pops === 'object' && !Array.isArray(pops) && Object.entries(pops).every(([k,v]) => validId(k) && Array.isArray(v) && v.length === 2 && v.every(n => int(n))), 'Ongeldige invoer.');
      next.data = archiveOf(col => all(col).map(([k,r]) => ({...r.data,id:k})),pops);
      delete next.pops;
    }
    if (c === 'watch') {
      requireThat(next.kind === 'player' ? int(next.uid, 1) && next.aid == null : next.kind === 'ally' && int(next.aid, 1) && next.uid == null, 'Kies een speler of alliantie om te volgen.');
      text('label', 40);
      unique(r => r.kind === next.kind && (next.kind === 'player' ? r.uid === next.uid : r.aid === next.aid), 'Deze speler of alliantie staat al op de volglijst.');
    }
    if (c === 'artefacts') {
      text('name', 60); position();
      next.status ??= 'open';
      requireThat(ARTEFACT_SIZES.includes(next.size) && ARTEFACT_STATUS.includes(next.status) && (next.effect == null || ARTEFACT_EFFECTS.includes(next.effect)), 'Kies een geldige grootte, werking en status.');
      if (next.assignee) requireThat(person(next.assignee), 'Kies een toegelaten lid.');
      unique(r => r.x === next.x && r.y === next.y, 'Dit dorp staat al in de artefactplanner.');
    }
    if (c === 'sitters') {
      const now = Date.now(), before = d?.sitter || '', after = next.sitter || '';
      next.status ??= 'open';
      next.duties ??= [];
      const {duties} = next;
      requireThat(['open','gesloten'].includes(next.status) && String(next.note ?? '').length <= 300 && Array.isArray(duties)
        && new Set(duties).size === duties.length && duties.every(k => SITTER_DUTIES.includes(k)), 'Ongeldige invoer.');
      requireThat(date(next.start) && date(next.end) && next.end > next.start && next.end - next.start <= SITTER_DAYS*86400000, 'Kies een begin en een einde, met hoogstens 60 dagen ertussen.');
      if (!d || 'end' in patch) requireThat(next.end > now, 'Deze periode is al voorbij.');
      const live = r => r.status === 'open' && r.end > now;
      if (live(next)) unique(r => r.memberId === next.memberId && live(r), 'Er staat al een sitteraanvraag open. Pas die aan.');
      if (after !== before) {
        conflict(live(next), 'Dit onderdeel is al gesloten of verwijderd.');
        conflict(!before || !after, 'Iemand anders past al op dit account.');
        permit(!after || after === me.id && after !== next.memberId, 'Je kunt alleen jezelf als sitter opgeven, en niet voor je eigen account.');
        if (d?.placed) noteSitter(next.memberId,before,false);
        next.placed = false;
        delete next.placedAt;
        delete next.leftAt;
        if (after) next.takenAt = now; else delete next.takenAt;
        // De sitter haakt zelf af: dan hoort het lid dat te weten.
        if (!after && before === me.id) next.leftAt = now;
      } else if (next.placed && !d?.placed) {
        conflict(before, 'Er is nog geen sitter.');
        next.placedAt = now;
        noteSitter(next.memberId,before,true);
      } else if (!next.placed) delete next.placedAt;
    }
    if (c === 'supply_route') {
      const p = get('supply', next.supplyId)?.data;
      conflict(p && p.status !== 'gestopt', 'Dit onderdeel is al gesloten of verwijderd.');
      permit(!d || d.supplyId === next.supplyId);
      position('fx','fy');
      requireThat(int(next.hour, 0, 23) && int(next.minute, 0, 59) && int(next.times, 1, 3) && ROUTE_EVERY.includes(next.every) && ['deliver','send'].includes(next.mode), 'Controleer de tijd en herhaling van de route.');
      requireThat(res.every(k => int(next[k] ?? 0, 0, 10000000)) && res.some(k => next[k] > 0), 'Vul positieve aantallen grondstoffen in.');
    }
    if (c === 'resreq' || c === 'respledge') {
      requireThat(res.every(k => int(next[k] ?? 0)) && res.some(k => next[k] > 0), 'Vul positieve aantallen grondstoffen in.');
      if (c==='resreq') {
        if (next.x!=null || next.y!=null) position();
        requireThat(!next.deadline || date(next.deadline),'Ongeldige deadline.');
      }
      if (c === 'resreq' && d) {
        const existing = related('respledge', r => r.reqId === id);
        if (existing.length && Object.keys(patch).some(k => k !== 'status')) {
          conflict(d.x === next.x && d.y === next.y && res.every(k => existing.reduce((n,[,r]) => n + (r.data[k] || 0),0) <= (next[k] || 0)), 'Behoud het dorp en de al toegezegde aantallen.');
        }
      }
    }
  }

  const results = [];
  for (const o of ops) {
    requireThat(o && typeof o.col === 'string' && Object.hasOwn(fields,o.col) && ['set','merge','delete'].includes(o.op), 'Onbekende opdracht.');
    const c = o.col, id = o.id ?? newId(), del = o.op === 'delete';
    if (c === 'members' && o.op === 'set' && o.id != null) conflict(false,'Het profielnummer wordt automatisch gekozen.');
    requireThat(validId(id), 'Ongeldig id.');
    const prev = get(c,id), d = prev?.data;
    conflict(o.op === 'set' ? !d : !!d, d ? 'Dit bestaat al.' : 'Dit onderdeel bestaat niet meer.');
    if (o.ifV != null) conflict(o.ifV === prev?.v, 'Dit is intussen gewijzigd. Bekijk de nieuwe versie en probeer opnieuw.');
    const patch = del ? {} : clean(c,o.data);
    authorize(c,id,d,del,patch);
    if (c === 'members' && d && !d.approved && patch.approved === true && claim(id,d)) {
      results.push({id,deleted:true});
      continue;
    }
    let next;
    if (del) {
      if (c === 'responses') {
        const parent = get(d.topic,d.targetId)?.data;
        permit(parent && !parent.closed && !(d.topic === 'polls' && parent.deadline && parent.deadline <= Date.now()));
      }
      if (c === 'respledge' && d.received) permit(me.role === 'leider');
      cascade(c,id);
      erase(c,id);
      if (c === 'ops_part') {
        if (d.memberId === me.id && d.by !== me.id && !d.sent) handBack(d);
        crew(d.opId);
      }
      results.push({id,deleted:true});
    } else {
      if (!d) requireThat(all(c).length < (['responses','dms','dm_seen'].includes(c) ? 30000 : 3000), 'Deze lijst is vol.',413);
      next = d ? { ...d, upd: Date.now() } : { by: me.id, at: Date.now() };
      for (const [k,v] of Object.entries(patch)) {
        if (v === null && d) delete next[k]; else next[k] = v;
      }
      // Zo blijft een gepauzeerd lid te onderscheiden van een nieuwe aanmelding.
      if (c === 'members' && d && !d.approved && next.approved) next.admitted = Date.now();
      requireThat(JSON.stringify(next).length <= 16000, 'Te veel tekst in één onderdeel.',413);
      validate(c,id,d,next,patch);
      const v = (table(c)[id]?.v || 0) + 1;
      table(c)[id] = { v, rev: ++draft.rev, data: next };
      if (c === 'ops_part') crew(next.opId);
      results.push({id,v});
    }
    if (c === 'members') {
      if (!next?.approved) {
        draft.auth = Object.fromEntries(Object.entries(draft.auth).filter(([,a]) => !a.dualId || a.memberId !== id));
        if (draft.secret.duals) draft.secret = {...draft.secret, duals: Object.fromEntries(
          Object.entries(draft.secret.duals).filter(([,a]) => a.memberId !== id))};
      }
      permit(related('members', m => m.approved && !m.managed && m.role === 'leider').length, 'Benoem eerst een andere leider.');
      if (me.id === id && (!next || next.role !== me.role || next.approved !== me.approved)) permit(ops.length === 1);
    }
    const row = next || d;
    const action = del ? 'verwijderd' : !d ? 'toegevoegd' : c === 'members' && patch.left ? (row.approved ? 'niet meer in de alliantie' : 'niet meer in de alliantie, toegang gestopt') : c === 'members' && d.approved !== row.approved ? (row.approved ? 'toegelaten' : 'gepauzeerd') : c === 'members' && d.role !== row.role ? 'rol → ' + ROLES[row.role] : 'bijgewerkt';
    if (!row.personal) log(draft,me.name,c,action,row.secret ? '' : row.title || row.name || row.tag || row.vName || (c === 'messages' ? row.channel : c === 'sitters' ? get('members',row.memberId)?.data.name : c === 'claims' ? row.x+'|'+row.y : ''));
  }
  Object.assign(db,draft);
  return { rev: db.rev, results };
}

// Vergelijk de leden met de dagkaart. Wie de alliantie verliet, krijgt left. Laat de leider dat vanzelf doen (autoLeave), dan stopt
// ook meteen de toegang; de gegevens blijven staan en de leider kan het lid weer toelaten. actor is een leider, owner de
// eigenaar van een online alliantie: die houdt altijd toegang. Een oudere kaart dan de vorige telt niet.
// Met dry=true alleen nagaan of er iets verandert.
export function markLeavers(db, world, actor, owner = '', dry = false, now = Date.now()) {
  const s = db.docs.settings?.alliance?.data;
  if (!s?.aid || !world?.villages?.length || !(world.fetchedAt >= (db.inside?.map || 0))) return false;
  const people = Object.entries(db.docs.members || {}).filter(([,r]) => r.data).map(([id,r]) => ({...r.data,id}));
  const {of,uids,out,back,hold} = leavers(world,s,people,db.inside,owner);
  if (!out.length && !back.length && db.inside?.of === of && db.inside.uids.join() === uids.join()) return false;
  if (dry) return true;
  const isLead = m => m.approved && !m.managed && m.role === 'leider';
  let leaders = people.filter(isLead).length;
  const ops = back.map(id => ({op:'merge',col:'members',id,data:{left:null}}));
  for (const {id,aid,tag} of out) {
    const lead = isLead(people.find(m => m.id === id)), stop = s.autoLeave && !hold && !(lead && leaders < 2);
    if (stop && lead) leaders--;
    ops.push({op:'merge',col:'members',id,data:{left:{at:now,aid,tag,...(hold ? {hold} : {})},...(stop ? {approved:false} : {})}});
  }
  // Elk lid apart: een oud profiel dat niet meer aan de regels voldoet, houdt de anderen niet tegen.
  for (const op of ops) {
    try { applyOps(db,{...actor,name:'Dagkaart',map:true},[op]); }
    catch (e) { if (!e.status) throw e; }
  }
  db.inside = {of,map:world.fetchedAt,uids};
  return true;
}

// Heropen op de eerste dag na de deadline in servertijd. Eén document per
// herhaaltaak, ook na een paar dagen zonder lokale server.
export function renewTasks(db,now=Date.now()) {
  const offset=db.docs.settings?.alliance?.data?.tzOffset || 0;
  const today=new Date(now+offset*60000).toISOString().slice(0,10);
  let renewals=0;
  for (const [id,row] of Object.entries(db.docs.tasks || {})) {
    const t=row.data;
    if (!t?.repeat || !t.due || t.due>=today) continue;
    const period=(t.repeat==='weekly'?7:1)*86400000;
    const due=Date.parse(t.due);
    if (!Number.isFinite(due)) continue;
    const steps=Math.ceil((Date.parse(today)-due)/period);
    const next={...t,due:new Date(due+steps*period).toISOString().slice(0,10),round:(t.round || 1)+steps,upd:now,done:false};
    delete next.doneAt; delete next.doneBy;
    db.docs.tasks[id]={data:next,rev:++db.rev,v:row.v+1};
    log(db,'Planning','tasks','heropend',next.title);
    renewals++;
  }
  return renewals;
}
// Een ronde duurt maanden. Afgelopen acties en oude chat verdwijnen na een vaste termijn,
// zodat een actieve alliantie de werkruimte niet volschrijft. Oude verwijdermarkeringen
// gaan ook weg; een apparaat dat langer stillag, laadt daarna alles opnieuw.
// Herhaaltaken, aankondigingen, troepen, diplomatie, doelen en bijdragen blijven staan.
export const KEEP = { defense: 7, ops: 14, resreq: 14, tasks: 30, events: 30, polls: 30, intel: 45, supply: 14, sitters: 14, claims: 14, shifts: 7, alarms: 7, chat: 500, tombstones: 30 };
const DAY = 86400000;
export function housekeep(db, now = Date.now()) {
  if (now - (db.housekeptAt || 0) < 3600000) return false;
  db.housekeptAt = now;
  const docs = db.docs || {};
  const live = c => Object.entries(docs[c] || {}).filter(([, r]) => r && !r.del && r.data);
  const before = (t, days) => Number.isFinite(t) && t > 0 && t < now - days * DAY;
  let removed = 0;
  const erase = (c, id) => {
    const r = docs[c]?.[id];
    if (!r || r.del) return;
    docs[c][id] = { v: r.v + 1, rev: ++db.rev, del: true, gone: now };
    removed++;
  };
  const drop = (c, id, child, key) => {
    if (child) for (const [k, r] of live(child)) if (r.data[key] === id) erase(child, k);
    if (topics.includes(c)) for (const [k, r] of live('responses')) if (r.data.topic === c && r.data.targetId === id) erase('responses', k);
    erase(c, id);
  };
  // Het seizoen telt door: wat hieronder verdwijnt, blijft als stand per lid en als korte aanvalsgeschiedenis per vijand.
  const keep = (c, id, change) => {
    const table = docs[c] ||= {}, old = table[id], data = structuredClone(old?.data || { by: '', at: now });
    change(data);
    table[id] = { v: (old?.v || 0) + 1, rev: ++db.rev, data };
  };
  const flat = c => live(c).map(([id, r]) => ({ ...r.data, id })), oldCalls = flat('defense').filter(d => before(d.arrival, KEEP.defense)), oldOps = flat('ops').filter(o => before(o.landing, KEEP.ops));
  const oldReqs = flat('resreq').filter(r => r.status === 'klaar' && before(r.upd || r.at, KEEP.resreq)), oldShifts = flat('shifts').filter(s => before(s.end, KEEP.shifts));
  if (oldCalls.length || oldOps.length || oldReqs.length || oldShifts.length) keep('season', 'stats', s => {
    s.since ??= now; s.members ??= {}; s.calls = (s.calls || 0) + oldCalls.length; s.attacked = (s.attacked || 0) + oldCalls.reduce((n, d) => n + (d.waves || 1), 0);
    for (const [col, key, gone] of [['defense_resp', 'callId', oldCalls], ['ops_part', 'opId', oldOps], ['respledge', 'reqId', oldReqs]]) { const ids = new Set(gone.map(r => r.id)); for (const r of flat(col)) if (ids.has(r[key])) tally(s.members, col, r); }
    for (const r of flat('shift_in')) { const shift = oldShifts.find(x => x.id === r.shiftId); if (shift) tally(s.members, 'shift_in', { ...r, hours: (shift.end - shift.start) / 3600000 }); }
    for (const id of Object.keys(s.members)) if (!docs.members?.[id]?.data) delete s.members[id];
  });
  for (const d of oldCalls) if (d.attacker?.trim()) keep('foes', foeId({ player: d.attacker }), f => { f.player = d.attacker.trim().slice(0, 40); f.hits = [...(f.hits || []), hitOf(d)].sort((a, b) => b.t - a.t).slice(0, 80); });
  // Een operatie zonder evaluatie laat haar feiten achter.
  const parts = flat('ops_part'), reviewed = new Set(flat('reviews').map(r => r.key));
  for (const key of new Set(oldOps.map(strikeKey))) if (!reviewed.has(key)) { const facts = opFacts(key, flat('ops'), parts); if (facts?.waves) keep('reviews', newId(), r => Object.assign(r, { key, facts })); }
  for (const s of oldShifts) drop('shifts', s.id, 'shift_in', 'shiftId');
  for (const [id, r] of live('alarms')) if (before(r.data.at, KEEP.alarms)) erase('alarms', id);
  for (const [id, r] of live('orders')) if (before(r.data.eta, KEEP.defense)) erase('orders', id);
  for (const [id, r] of live('defense')) if (before(r.data.arrival, KEEP.defense)) drop('defense', id, 'defense_resp', 'callId');
  for (const [id, r] of live('ops')) if (before(r.data.landing, KEEP.ops)) drop('ops', id, 'ops_part', 'opId');
  for (const [id, r] of live('plans')) if (before(r.data.landing, KEEP.ops)) drop('plans', id);
  for (const [id, r] of live('resreq')) if (r.data.status === 'klaar' && before(r.data.upd || r.data.at, KEEP.resreq)) drop('resreq', id, 'respledge', 'reqId');
  for (const [id, r] of live('tasks')) if (!r.data.repeat && r.data.due && before(Date.parse(r.data.due), KEEP.tasks)) drop('tasks', id);
  // Rapporten verouderen: na anderhalve maand zegt een verkenning weinig meer.
  for (const c of ['intel', 'heroes']) for (const [id, r] of live(c)) if (before(r.data.seen, KEEP.intel)) drop(c, id);
  for (const [id, r] of live('supply')) if (r.data.status === 'gestopt' && before(r.data.upd || r.data.at, KEEP.supply)) {
    for (const [k, g] of live('garrison')) if (g.data.supplyId === id) erase('garrison', k);
    drop('supply', id, 'supply_route', 'supplyId');
  }
  for (const [id, r] of live('handovers')) if (['gedaan', 'gestopt'].includes(r.data.status) && before(r.data.landing, KEEP.ops)) erase('handovers', id);
  for (const [id] of live('reviews').sort((a, b) => (b[1].data.facts?.landing || 0) - (a[1].data.facts?.landing || 0)).slice(60)) erase('reviews', id);
  for (const [id, r] of live('sitters')) if (before(r.data.status === 'gesloten' ? r.data.upd || r.data.at : r.data.end, KEEP.sitters)) drop('sitters', id);
  // Vrije tips blijven staan. Een claim verdwijnt een tijd na de aankomst of nadat hij verliep.
  for (const [id, r] of live('claims')) if (r.data.for && before(r.data.sent ? r.data.eta : r.data.until, KEEP.claims)) drop('claims', id);
  for (const [id, r] of live('events')) if (before(r.data.end || r.data.start, KEEP.events)) drop('events', id);
  for (const [id, r] of live('polls')) if (before(r.data.deadline || (r.data.closed ? r.data.upd || r.data.at : 0), KEEP.polls)) drop('polls', id);
  const channels = {};
  for (const [id, r] of live('messages')) (channels[r.data.channel] ||= []).push([id, r.data.at || 0]);
  for (const list of Object.values(channels)) for (const [id] of list.sort((a, b) => b[1] - a[1]).slice(KEEP.chat)) erase('messages', id);
  const pairs = new Set();
  for (const [id, r] of live('dms')) if (before(r.data.at, DM.days)) erase('dms', id); else pairs.add(r.data.by + ' ' + r.data.to).add(r.data.to + ' ' + r.data.by);
  for (const [id, r] of live('dm_seen')) if (!pairs.has(r.data.by + ' ' + r.data.peer)) erase('dm_seen', id);
  for (const rows of Object.values(docs)) {
    for (const [id, r] of Object.entries(rows || {})) {
      if (!r?.del) continue;
      if (!r.gone) r.gone = now;
      else if (before(r.gone, KEEP.tombstones)) { db.purged = Math.max(db.purged || 0, r.rev); delete rows[id]; }
    }
  }
  if (removed) log(db, 'Opruimen', 'settings', 'opgeruimd', removed + (removed === 1 ? ' afgelopen onderdeel' : ' afgelopen onderdelen'));
  db.rev++;
  return true;
}
