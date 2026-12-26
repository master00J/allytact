// Het seizoensarchief: een vaste momentopname van de alliantie na afloop van een wereld. De server maakt ze, het
// dashboard toont ze en bewaart ze als één bestand. Geheime operaties staan er niet in: elk lid kan een archief lezen.
import { seasonStats, TALLY } from './season.js';

const cut = (s, n) => String(s ?? '').slice(0, n);
export function archiveOf(list, pops = {}, now = Date.now()) {
  const stats = seasonStats(list, now), people = list('members').filter(m => m.approved), names = Object.fromEntries(people.map(m => [m.id, m.name]));
  const members = people.map(m => ({ name: cut(m.name, 40), role: m.role, tribe: Number(m.tribe) || 0, pop: pops[m.id]?.[0] ?? null, villages: pops[m.id]?.[1] ?? null,
    ...Object.fromEntries(TALLY.map(k => [k, Math.round((stats.members[m.id]?.[k] || 0) * 10) / 10])) }));
  const reviews = list('reviews').filter(r => r.facts && !r.facts.secret).sort((a, b) => a.facts.landing - b.facts.landing).slice(-60).map(r => ({
    name: cut(r.facts.name, 40), landing: r.facts.landing, targets: r.facts.targets.length, waves: r.facts.waves, sent: r.facts.sent, result: r.result || '', good: cut(r.good, 600), better: cut(r.better, 600),
    ...(r.lossOwn != null ? { lossOwn: r.lossOwn } : {}), ...(r.lossFoe != null ? { lossFoe: r.lossFoe } : {}),
    best: Object.entries(r.facts.people).filter(([id, n]) => names[id] && n[1]).sort((a, b) => b[1][1] - a[1][1]).slice(0, 5).map(([id, n]) => [names[id], n[1]]) }));
  return {
    since: stats.since || Math.min(now, ...people.map(m => m.joined || m.at || now)), until: now, calls: stats.calls, attacked: stats.attacked, members, reviews,
    supply: list('supply').map(s => ({ name: cut(s.name, 60), kind: s.kind, x: s.x ?? null, y: s.y ?? null, level: s.level ?? null })).slice(0, 40),
    artefacts: list('artefacts').map(a => ({ name: cut(a.name, 60), size: a.size, status: a.status, player: cut(a.player, 40) })).slice(0, 60),
    diplo: list('diplo').map(d => ({ tag: cut(d.tag, 20), name: cut(d.name, 40), status: d.status })).slice(0, 60)
  };
}
