// Het startscherm per rol: bovenaan staat wat deze rol nu moet weten. Alles komt uit gegevens die het lid al mag zien.
import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, tn, roleLabel } from './i18n.js';
import { allyRows } from './worldstats.js';
import { STALE } from './war.js';

const HOUR = 3600000, DAY = 24 * HOUR;
export const FACES = ['leider', 'aanvalsleider', 'verdedigingsleider', 'diplomaat', 'lid'];

export function installRoles(x) {
  const { S, CHG, store, esc, icon, N, list, role, members, meInfo, mname, when, xy, cd, openDefense, openOps, partTimes, gapText, helpFor, cropNow, sitters, CO, DIPLO, PLAN,
    button, section, empty, link, timeline, opt, render, todayStr, dateLabel } = x;
  // Regels met opmaak in de ondertitel; de aanroeper zorgt zelf voor esc().
  const row = ({ ic, href, title, sub = '', at, small = '', past = '', cls = '' }) => `<a class="queue-item ${cls}" href="${href}"><span class="symbol">${icon(ic)}</span>
    <span><b>${title}</b><small>${sub}</small></span><span class="queue-time">${at ? cd(at, past) : ''}<small>${small}</small></span></a>`;
  const count = (href, label, n, alarm = true) => `<a class="report-row" href="#${href}"><span><b>${label}</b></span><span class="tag ${alarm ? 'alarm' : 'dim'}">${n}</span></a>`;
  const panel = (title, more, body) => `<div class="panel queue">${section(title, more)}${body}</div>`;
  const some = (rows, n = 5) => rows.slice(0, n).join('') + (rows.length > n ? `<p class="muted small">${t('home.more', { n: rows.length - n })}</p>` : '');
  const waves = (o, sent) => list('ops_part').filter(p => p.opId === o.id && !!p.sent === sent);
  const war = () => link('oorlog', t('nav.war'));

  const attackRow = d => row({ ic: 'verdediging', href: '#verdediging/' + esc(d.id), title: `${esc(d.vName || t('common.village'))} ${xy(d.x, d.y)}`, sub: `${esc(mname(d.memberId))} · ${gapText(d)}`,
    at: d.arrival, past: t('common.now'), cls: helpFor(d).status === 'short' || helpFor(d).status === 'unknown' ? 'alarm' : '' });
  const opRow = o => row({ ic: 'aanvallen', href: '#aanvallen', title: esc(o.name), sub: `${tn(waves(o, true).length + waves(o, false).length, 'count.wave', 'count.waves')} · ${t('home.opSent', { n: waves(o, true).length })}`, at: o.landing, small: t('home.landing'), past: t('common.landed') });
  // Hulp en golven die nog weg moeten, ook wat al te laat is en niet bevestigd werd.
  function departures(kinds) {
    const now = serverNow(), out = [];
    if (kinds.includes('help')) for (const d of openDefense()) for (const r of [...list('defense_resp').filter(r => r.callId === d.id), ...CO.externalHelp(d.id)]) {
      if (!r.sent) out.push({ at: r.sendAt, who: r.who || mname(r.memberId || r.by), to: d.vName || xy(d.x, d.y), href: '#verdediging/' + d.id, ic: 'verdediging' });
    }
    if (kinds.includes('ops')) for (const o of openOps()) for (const p of waves(o, false)) if (o.landing > now) out.push({ at: partTimes(o, p).send, who: mname(p.memberId), to: o.name, href: '#aanvallen', ic: 'aanvallen' });
    return out.filter(d => Number.isFinite(d.at)).sort((a, b) => a.at - b.at);
  }
  const departRow = d => row({ ic: d.ic, href: esc(d.href), title: esc(d.who), sub: `→ ${esc(d.to)}`, at: d.at, small: d.at < serverNow() ? t('home.notConfirmed') : esc(when(d.at)), past: t('common.late'), cls: d.at < serverNow() ? 'alarm' : '' });
  const crops = () => [...cropNow().values()].filter(c => c.net < 0).sort((a, b) => a.emptyAt - b.emptyAt);
  const cropRow = c => row({ ic: 'grondstoffen', href: '#grondstoffen', title: `${esc(c.r.vName || c.r.name || t('common.village'))} ${xy(c.x, c.y)}`, sub: t('home.cropSub', { n: N(Math.round(c.present)), net: N(c.net) }) + (c.old ? ' · ' + t('home.cropOld') : ''),
    at: c.emptyAt, small: t('home.cropEmpty'), past: t('home.cropGone'), cls: c.emptyAt < serverNow() + 6 * HOUR ? 'alarm' : '' });

  const PANELS = {
    war() {
      const calls = openDefense(), ops = openOps().filter(o => o.landing > serverNow());
      return panel(t('home.war'), war(), calls.length || ops.length ? some([...calls.map(attackRow), ...ops.map(opRow)]) : empty(t('home.calm'), t('home.calmSub')));
    },
    risks() {
      const now = serverNow(), ms = members(), soon = openDefense().filter(d => d.arrival > now && d.arrival - now < 3 * HOUR && ['short', 'unknown'].includes(helpFor(d).status)).length;
      const missed = departures(['help', 'ops']).filter(d => d.at < now).length, dry = crops().filter(c => c.emptyAt < now + DAY).length;
      const fresh = new Set(list('troops').filter(r => now - (r.upd || r.at) <= STALE).map(r => r.memberId)), silent = ms.filter(m => m.status === 'actief' && !fresh.has(m.id)).length;
      const alone = ms.filter(m => m.status !== 'actief' && !m.sitter && !sitters.live().some(s => s.memberId === m.id && s.sitter)).length;
      const quiet = ms.filter(m => !m.managed && m.status === 'actief' && now - m.lastSeen > 3 * DAY).length;
      const rows = [[soon, 'oorlog', 'home.riskOpen'], [missed, 'oorlog', 'home.riskMissed'], [dry, 'grondstoffen', 'home.riskCrop'], [alone, 'leden/sitters', 'home.riskSitter'], [quiet, 'leden', 'home.riskQuiet'], [silent, 'troepen', 'home.riskTroops']]
        .filter(([n]) => n).map(([n, href, key]) => count(href, t(key), n, ['home.riskOpen', 'home.riskMissed', 'home.riskCrop'].includes(key)));
      return panel(t('home.risks'), '', rows.join('') || empty(t('home.noRisks')));
    },
    people() {
      const now = serverNow(), ms = members(), day = ms.filter(m => !m.managed && now - m.lastSeen < DAY).length, away = ms.filter(m => m.status !== 'actief').length;
      const wait = list('members').filter(m => !m.approved).length, ask = sitters.open().length;
      return panel(t('nav.members'), link('leden', t('nav.members')), [count('leden', t('home.peopleDay'), `${day} / ${ms.length}`, false), away ? count('leden', t('home.peopleAway'), away, false) : '',
        wait ? count('leden', t('home.peopleWait'), wait) : '', ask ? count('leden/sitters', t('home.peopleSitter'), ask, false) : ''].join(''));
    },
    coalition() {
      const feed = CO.feed();
      return feed.length || CO.badge() ? panel(t('nav.coalition'), link('coalitie', t('nav.coalition')), some(feed.map(i => row({ ...i, title: esc(i.title), sub: esc(i.sub), at: i.t, small: esc(i.small), href: esc(i.href) })), 4)) : '';
    },
    ops() {
      const ops = openOps();
      return panel(t('nav.attacks'), link('aanvallen', t('nav.attacks')), ops.length ? some(ops.map(opRow)) : empty(t('op.emptyH'), t('op.emptyLead')));
    },
    departures() {
      const rows = departures(['ops']);
      return panel(t('home.departures'), war(), rows.length ? some(rows.map(departRow), 6) : empty(t('home.noDepartures')));
    },
    helpers() {
      const rows = departures(['help']);
      return panel(t('home.helpOut'), war(), rows.length ? some(rows.map(departRow), 6) : empty(t('home.noDepartures')));
    },
    // Wie kan nog mee met de eerstvolgende operatie? Alleen leden met een verse opgave van aanvalstroepen.
    absent() {
      const o = openOps().find(o => o.landing > serverNow());
      if (!o) return '';
      const inside = new Set(list('ops_part').filter(p => p.opId === o.id).map(p => p.memberId)), power = new Map();
      for (const r of list('troops')) if (r.available && serverNow() - (r.upd || r.at) <= STALE) {
        const m = members().find(m => m.id === r.memberId);
        if (m?.status === 'actief' && !inside.has(m.id)) power.set(m.id, (power.get(m.id) || 0) + (C.hasTroopDetail(r) ? C.troopCombat(Number(m.tribe) || 0, C.troopUnits(r)).off : Number(r.attack) || 0));
      }
      const rows = [...power].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
      return panel(t('home.absent', { name: esc(o.name) }), link('aanvallen', t('nav.attacks')), rows.length ? some(rows.map(([id, n]) => `<div class="report-row"><span><b>${esc(mname(id))}</b></span><span class="num">${t('home.offPower', { n: N(n) })}</span></div>`), 6) : empty(t('home.allIn')));
    },
    attacks() {
      const calls = openDefense();
      return panel(t('th.title'), war(), calls.length ? some(calls.map(attackRow), 6) : empty(t('def.emptyH'), t('def.emptyP')));
    },
    crops() {
      const rows = crops();
      return panel(t('home.crops'), link('grondstoffen', t('nav.resources')), rows.length ? some(rows.map(cropRow)) : empty(t('home.noCrops'), t('home.noCropsSub')));
    },
    pool() {
      const all = PLAN.pool(), free = all.filter(s => !s.reason);
      const sum = k => free.reduce((n, s) => n + (s.points?.[k] || 0), 0), old = all.filter(s => s.reason === 'old').length;
      return panel(t('home.pool'), link('troepen', t('nav.troops')), `<div class="report-row"><span><b>${t('home.poolInf')}</b></span><b class="num">${N(sum('defInf'))}</b></div><div class="report-row"><span><b>${t('home.poolCav')}</b></span><b class="num">${N(sum('defCav'))}</b></div>
        ${count('troepen', t('home.poolVillages'), free.length, false)}${old ? count('troepen', t('home.poolOld'), old) : ''}`);
    },
    treaties() {
      const ds = list('diplo'), soon = C.toLocalInput(serverNow() + 3 * DAY).slice(0, 10), due = ds.filter(d => d.review && d.review <= soon).sort((a, b) => a.review.localeCompare(b.review));
      const tally = Object.entries(DIPLO).map(([k, [label, color]]) => `<span class="rel" style="--c:${color}">${esc(label)} <b>${ds.filter(d => d.status === k).length}</b></span>`).join('');
      return panel(t('home.treaties'), link('diplomatie', t('nav.diplo')), `<div class="rels">${tally}</div>${due.length ? some(due.map(d => row({ ic: 'diplomatie', href: '#diplomatie', title: esc(d.tag || d.name || '?'), sub: esc(d.contact || DIPLO[d.status]?.[0] || ''),
        small: t('dip.review', { date: esc(dateLabel(d.review)) }), cls: d.review <= todayStr() ? 'alarm' : '' }))) : `<p class="muted small">${t('home.noReview')}</p>`}`);
    },
    enemies() {
      const foes = new Set(list('diplo').filter(d => d.status === 'vijand' && d.aid).map(d => Number(d.aid)));
      const rows = S.idx ? allyRows(S.idx, S.world?.hist?.allyHist).filter(a => foes.has(a.aid)) : [];
      const step = n => n == null ? '' : `<span class="${n > 0 ? 'up' : n < 0 ? 'down' : ''} num">${n > 0 ? '+' : ''}${N(n)}</span>`;
      return panel(t('home.enemies'), link('wereld/allianties', t('nav.world')), rows.length ? rows.slice(0, 6).map(a => `<div class="report-row"><span><b>${esc(a.tag)}</b><small>${t('home.enemySub', { n: a.members, v: a.villages })}</small></span><span class="r"><b class="num">${N(a.pop)}</b><small>${a.d1 == null ? t('home.noTrend') : t('home.day', { n: step(a.d1) })}${a.d7 == null ? '' : ' · ' + t('home.week', { n: step(a.d7) })}</small></span></div>`).join('') : empty(t('home.noEnemies'), t('home.noEnemiesSub')));
    },
    orders() {
      const now = serverNow(), rows = timeline().filter(i => i.personal && i.time > now - HOUR && i.time < now + 7 * DAY);
      return panel(t('home.orders'), link('agenda', t('nav.agenda')), rows.length ? some(rows.map(i => row({ ic: i.section, href: '#' + esc(i.to || i.section), title: esc(i.title), sub: esc(i.detail), at: i.time, small: esc(when(i.time)), past: t('common.late'), cls: i.time < now ? 'alarm' : '' })), 6) : empty(t('home.noOrders'), t('home.noOrdersSub')));
    },
    villages() {
      const now = serverNow(), mine = meInfo().vills, crop = cropNow(), calls = openDefense(), reports = list('troops').filter(r => r.memberId === S.me);
      if (!mine.length) return '';
      return panel(t('home.villages'), button('troop-new', t('home.troopsUpdate'), 'small'), some(mine.map(v => {
        const hit = calls.find(d => d.x === v.x && d.y === v.y), r = reports.filter(r => r.x === v.x && r.y === v.y).sort((a, b) => (b.upd || b.at) - (a.upd || a.at))[0], c = crop.get(v.x + '|' + v.y), age = r && now - (r.upd || r.at);
        const notes = [r ? t(age > STALE ? 'home.troopsOld' : 'home.troopsAt', { when: esc(when(r.upd || r.at)) }) : t('home.troopsNone'), c?.net < 0 && c.emptyAt < now + DAY ? t('def.cropEmpty', { when: esc(when(c.emptyAt)) }) : ''].filter(Boolean).join(' · ');
        return row({ ic: hit ? 'verdediging' : 'dorpen', href: hit ? '#verdediging/' + esc(hit.id) : '#troepen', title: `${esc(v.name || t('common.village'))} ${xy(v.x, v.y)}`, sub: notes, at: hit?.arrival, small: hit ? t('home.attacked') : '', past: t('common.now'), cls: hit ? 'alarm' : '' });
      }), 6));
    }
  };
  const SETS = {
    leider: ['war', 'risks', 'people', 'coalition'], aanvalsleider: ['ops', 'departures', 'absent'], verdedigingsleider: ['attacks', 'crops', 'helpers', 'pool'],
    diplomaat: ['treaties', 'enemies', 'coalition'], lid: ['orders', 'villages']
  };
  // De leider doet in een kleine alliantie vaak alles. Die kan het scherm van een andere rol als startscherm kiezen.
  const face = () => role() === 'leider' && FACES.includes(store.get('face.' + S.me)) ? store.get('face.' + S.me) : role();
  CHG.face = el => { store.set('face.' + S.me, el.value); render(); };
  return {
    face,
    panels: () => (SETS[face()] || SETS.lid).map(k => PANELS[k]()).filter(Boolean),
    picker: () => role() === 'leider' ? `<label class="face-pick">${t('home.face')} <select data-chg="face">${FACES.map(k => opt(k, roleLabel(k), face())).join('')}</select></label>` : ''
  };
}
