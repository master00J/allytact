// Welke meldingen een lid nu hoort te krijgen, uit de werkruimte. Verstuurt niets; zie sender.mjs.
import { cropStates } from '../public/provision.js';
import { fmtClock, fmtXY } from '../public/calc.js';
import { LEAD_TIMES } from '../public/push-options.js';
import { orderState } from '../public/planview.js';
import { waveTimes } from '../public/strike.js';
import { watchRows } from '../public/nightwatch.js';
import { threads } from '../public/dm.js';
import { NUMBERS } from '../discord/text.mjs';
import { responders } from '../discord/warroom.mjs';

const MIN = 60000, HOUR = 60 * MIN, FRESH = 30 * MIN;
const cut = (s, n = 60) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);

// v is de weergave uit discord/cards.mjs in de taal van het apparaat. since: daarvoor was het apparaat nog niet aangemeld.
// Elke melding: { key, kind, title, body, url, until, urgent }. Een nieuwe melding met dezelfde tag vervangt de vorige.
export function* alerts(v, id, on, since) {
  const { L, N, now, s } = v, has = new Set(on), clock = ms => fmtClock(ms, s.tzOffset || 0), recent = at => at >= since && at > now - FRESH;
  const date = ms => new Date(ms + (s.tzOffset || 0) * MIN).toLocaleString(NUMBERS[v.lang], { timeZone: 'UTC', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const place = (name, p) => (cut(name, 40) + ' ' + fmtXY(p)).trim(), me = v.get('members', id);
  // Wie nu voor dit lid oppast, krijgt ook de aanvallen op dat account.
  const charges = new Set([id, ...v.list('sitters').filter(d => d.sitter === id && d.placed && d.start <= now && d.end > now && d.status !== 'gesloten').map(d => d.memberId)]);
  for (const d of v.open('defense')) {
    const owner = d.memberId || d.by, mine = charges.has(owner);
    if (!recent(d.at) || d.by === id || !has.has(mine ? 'attack' : 'help')) continue;
    yield { key: 'def:' + d.id, title: L(mine ? 'push.attack' : 'push.help', { name: v.name(owner), place: cut(d.vName, 40) || fmtXY(d) }), body: [L('push.lands', { time: clock(d.arrival) }), d.attacker ? cut(d.attacker, 40) : '', d.waves > 1 ? L('push.waves', { n: N(d.waves) }) : ''].filter(Boolean).join(' · '),
      url: '#verdediging/' + d.id, until: d.arrival, urgent: true };
  }
  if (has.has('alarm')) {
    // Eerst wie waakt en de leiding die wakker is; pakt niemand het binnen vijf minuten op, dan ook de rest. Zie warroom.mjs.
    const all = new Set(v.people.map(m => m.id));
    for (const a of v.list('alarms')) {
      if (a.by === id) { if (a.takenBy && a.takenBy !== id && a.status !== 'gesloten' && recent(a.at)) yield { key: 'alarmok:' + a.id, tag: 'alarm:' + a.id, title: L('push.taken', { name: v.name(a.takenBy) }), body: cut(a.text, 120), url: '#verdediging', until: now + HOUR, urgent: true }; }
      else if (a.status === 'open' && recent(a.at) && responders(v, a.by, all, now - a.at > 5 * MIN).includes(id)) yield { key: 'alarm:' + a.id, title: L('push.alarm', { name: v.name(a.by) }), body: cut(a.text, 120), url: '#verdediging', until: now + HOUR, urgent: true };
    }
    for (const r of watchRows(v.list('shifts'), v.list('shift_in'), now)) if (r.state === 'next' && r.start <= now + 30 * MIN && r.who.some(w => w.memberId === id))
      yield { key: `shift:${r.id}:${r.start}`, title: L('push.watch', { time: clock(r.start) }), body: L('push.watchP', { time: clock(r.end) }), url: '#leden/nachtwacht', until: r.end, urgent: true };
  }
  // Alleen van wie, nooit wat: een melding staat ook op een vergrendeld scherm. Twintig seconden geduld, want wie het gesprek
  // open heeft, leest het intussen al.
  if (has.has('dm')) for (const c of threads(v.list('dms').filter(m => m.by === id || m.to === id), v.list('dm_seen'), id)) {
    const last = c.unread && c.rows.filter(m => m.by === c.peer).at(-1);
    if (last && recent(last.at) && last.at <= now - 20000) yield { key: 'dm:' + last.id, tag: 'dm:' + c.peer, title: L('push.dm', { name: v.name(c.peer) }), body: c.unread > 1 ? L('push.dmN', { n: N(c.unread) }) : L('push.dmP'), url: '#berichten/' + c.peer, until: now + 12 * HOUR };
  }
  const leads = Object.entries(LEAD_TIMES).filter(([k]) => has.has(k)).map(([, n]) => n).sort((a, b) => a - b), going = v.departures(id);
  for (const p of going) {
    const o = p.key === 'ops_part' ? v.get('ops', v.get('ops_part', p.id).opId) : null, title = o?.secret ? L('push.secret') : cut(p.title, 90), url = p.key === 'ops_part' ? '#aanvallen' : '#verdediging';
    // Alleen de kortste termijn die nu geldt: wie laat begint, krijgt niet drie meldingen tegelijk.
    const lead = p.time > now && leads.find(n => p.time - now <= n * MIN);
    if (lead) yield { key: `go:${p.id}:${p.time}:${lead}`, tag: 'go:' + p.id, title: L('push.leave', { time: clock(p.time) }), body: title, url, until: p.time + MIN, urgent: true };
    if (has.has('missed') && p.time < now - 2 * MIN && p.time > now - FRESH && p.time >= since) yield { key: `late:${p.id}:${p.time}`, tag: 'go:' + p.id, title: L('push.confirm'), body: title + ' · ' + clock(p.time), url, until: p.time + HOUR };
  }
  if (has.has('orders')) {
    for (const o of v.list('orders')) {
      const d = o.to === id && recent(o.at) && v.get('defense', o.callId);
      if (d && orderState(o, d, now) === 'open') yield { key: 'order:' + o.id, title: L('push.order', { name: v.name(o.by) }), body: `${place(o.fromName, { x: o.fx, y: o.fy })} → ${place(d.vName, d)} · ${L('push.go', { time: clock(o.sendAt) })}`, url: '#verdediging/' + d.id, until: o.sendAt, urgent: true };
    }
    // Meerdere golven naar hetzelfde doel zijn één melding.
    const waves = new Map();
    for (const p of v.list('ops_part')) {
      const o = p.memberId === id && p.by !== id && !p.sent && !p.ready && recent(p.at) && v.get('ops', p.opId);
      if (o && v.current('ops', o)) waves.set(o.id, [...(waves.get(o.id) || []), { ...p, o, ...waveTimes(o, p, s.worldSpeed || 1) }]);
    }
    for (const [opId, list] of waves) {
      const { o, by } = list[0], send = Math.min(...list.map(p => p.send));
      if (send > now) yield { key: 'wave:' + opId + ':' + o.landing, title: L('push.wave', { name: v.name(by) }), body: (o.secret ? L('push.secret') : cut(o.name)) + ' · ' + L('push.go', { time: clock(send) }), url: '#aanvallen', until: send, urgent: true };
    }
    for (const h of v.list('handovers')) if (h.memberId === id && h.by !== id && h.status === 'gepland' && h.landing > now && recent(h.upd || h.at))
      yield { key: `hand:${h.id}:${h.landing}`, tag: 'hand:' + h.id, title: L('push.hand', { name: cut(v.get('artefacts', h.artefactId)?.name, 40) || fmtXY(h) }), body: date(h.landing) + ' → ' + fmtXY(h), url: '#eindspel/overdrachten', until: h.landing };
    for (const t of v.tasks(id)) if (t.assignee === id && t.by !== id && recent(t.upd || t.at)) yield { key: `task:${t.id}:${t.round || 1}`, title: L('push.task'), body: cut(t.title, 90), url: '#overzicht', until: now + 24 * HOUR };
  }
  if (has.has('missed')) {
    // Voor wie de opdracht gaf: een lid antwoordde niet, kan niet of bevestigde het vertrek niet.
    for (const o of v.list('orders')) {
      const d = o.by === id && o.to !== id && o.at >= since && v.get('defense', o.callId);
      if (!d || !v.current('defense', d)) continue;
      const state = orderState(o, d, now);
      if (state === 'declined' || state === 'expired' && o.sendAt > now - 2 * HOUR) yield { key: 'orderno:' + o.id, title: L(state === 'declined' ? 'push.refused' : 'push.silent', { name: v.name(o.to) }), body: place(d.vName, d), url: '#verdediging/' + d.id, until: d.arrival, urgent: true };
    }
    for (const o of v.list('ops')) {
      if (o.by !== id || !v.current('ops', o)) continue;
      const name = o.secret ? L('push.secret') : cut(o.name);
      for (const r of o.out || []) if (recent(r.at)) yield { key: `waveno:${o.id}:${r.at}`, title: L('push.refused', { name: v.name(r.who) }), body: name, url: '#aanvallen', until: o.landing, urgent: true };
      for (const p of v.list('ops_part')) {
        if (p.opId !== o.id || p.sent || p.memberId === id) continue;
        const { send } = waveTimes(o, p, s.worldSpeed || 1);
        if (send < now - 2 * MIN && send > now - FRESH && send >= since && p.at < send) yield { key: `wavemiss:${p.id}:${send}`, title: L('push.missed', { name: v.name(p.memberId) }), body: name + ' · ' + clock(send), url: '#aanvallen', until: o.landing, urgent: true };
      }
    }
  }
  if (has.has('crop')) for (const c of cropStates([...v.list('supply'), ...v.list('resreq')], now).values()) {
    const owner = c.r.memberId || c.r.by, lead = ['leider', 'verdedigingsleider'].includes(me?.role);
    if (c.net < 0 && c.emptyAt != null && c.emptyAt < now + 3 * HOUR && c.emptyAt > now - HOUR && (charges.has(owner) || lead)) yield { key: `crop:${c.x}|${c.y}:${c.at}`, tag: `crop:${c.x}|${c.y}`,
      title: L(c.emptyAt <= now ? 'push.cropGone' : 'push.crop', { place: cut(c.r.vName || c.r.name, 40) || fmtXY(c), time: clock(c.emptyAt) }), body: L('push.cropP', { n: N(Math.round(c.present)), net: N(c.net) }), url: '#grondstoffen', until: c.emptyAt + 2 * HOUR, urgent: true };
  }
  if (has.has('sitter')) for (const d of v.open('sitters')) {
    const who = v.name(d.memberId), url = '#leden/sitters';
    if (d.memberId === id && d.sitter && !d.placed && recent(d.takenAt)) yield { key: `sitter:${d.id}:${d.takenAt}`, title: L('push.sitYes', { name: v.name(d.sitter) }), body: L('push.sitSet'), url, until: d.end };
    else if (d.memberId !== id && !d.sitter && recent(Math.max(d.at, d.leftAt || 0))) yield { key: `sit:${d.id}:${d.leftAt || 0}`, title: L('push.sit', { name: who }), body: date(d.start) + ' – ' + date(d.end), url, until: d.end };
  }
}
