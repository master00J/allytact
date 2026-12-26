// Vijanden: een lijst met iedereen over wie iets bekend is, en per speler een profiel. Het rekenwerk staat in foe.js.
// Bevestigd komt uit een rapport. Een schatting volgt uit aanvallen op ons. Persoonlijke rapporten tellen nergens mee.
import { serverNow } from './clock.js';
import { t, tn, tribeLabel } from './i18n.js';
import { describeTroops, troopUnits } from './calc.js';
import { AGES, WEIGHTS, foeList, foeProfile, scoreLevel } from './foe.js';
import { foeId } from './season.js';

const DAY = 86400000, two = n => String(n).padStart(2, '0');
export function installFoes(x) {
  const { S, A, CHG, $, esc, icon, N, list, canCreate, relations, members, mname, mapGo, xy, when, tz, ago, render, game, firstRows, intelRow, intelForm, dateLabel } = x;
  const HOME = 'aanvallen/vijanden', data = () => ({ intel: list('intel'), heroes: list('heroes'), calls: list('defense'), foes: list('foes') });
  let query = '', sort = 'last';
  const known = ({ uid, player }) => (uid ? S.idx?.byUid.get(Number(uid)) : null) || S.idx?.byName.get(String(player || '').trim().toLowerCase()) || null;
  const ours = new Set(['me', 'ours']);
  const profile = who => { const k = known(who); return foeProfile(who, { ...data(), known: k, growth: S.world?.growth || {}, hist: S.world?.hist || {}, now: serverNow(), offset: tz() }); };
  function all() {
    const own = new Set(members().map(m => Number(m.uid)).filter(Boolean)), rel = relations();
    return foeList({ ...data(), watch: list('watch') }, known, (w, k) => own.has(Number(w.uid)) || k && ours.has(rel(k)));
  }
  const past = ms => !ms ? '–' : serverNow() - ms < 600000 ? t('common.now') : t('foe.ago', { n: ago(ms) });
  const relTag = p => { const k = known(p), r = k ? relations()(k) : ''; return ['ally', 'nap', 'enemy'].includes(r) ? `<span class="tag ${r === 'enemy' ? 'alarm' : r === 'ally' ? 'ally' : ''}">${t('world.rel.' + r)}</span>` : ''; };
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + N(Math.abs(n)), link = (id, label) => `<a href="#${HOME}/${esc(id)}">${esc(label)}</a>`;
  const proof = sure => `<span class="proof ${sure ? 'sure' : 'guess'}">${icon(sure ? 'taak' : 'zoek')}${t(sure ? 'foe.sure' : 'foe.guess')}</span>`;
  const meter = n => `<span class="foe-score"><span class="meter"><i style="width:${n}%"></i></span><b class="num">${n}%</b> <small>${t('foe.' + scoreLevel(n))}</small></span>`;
  const legend = () => `<p class="muted small foe-legend">${proof(true)} ${t('foe.sureP')} ${proof(false)} ${t('foe.guessP')}</p>`;

  function overview() {
    const rows = all().map(who => ({ who, p: profile(who) })), words = query.trim().toLowerCase();
    const hit = rows.filter(({ p }) => !words || (p.player + ' ' + p.tag).toLowerCase().includes(words));
    const by = { last: (a, b) => (b.p.last || 0) - (a.p.last || 0), score: (a, b) => b.p.score - a.p.score, hits: (a, b) => b.p.hits.length - a.p.hits.length, pop: (a, b) => (b.p.pop || 0) - (a.p.pop || 0) };
    hit.sort((a, b) => by[sort](a, b) || a.p.player.localeCompare(b.p.player));
    const { rows: page, more } = firstRows(hit, 'foes', 25), other = words && !hit.length && known({ player: words });
    return `<div class="panel"><div class="section-title"><h3>${t('foe.title')}</h3>${canCreate('intel') ? `<button class="btn small primary" type="button" data-act="intel-paste">${icon('plus')}${t('intel.paste')}</button>` : ''}</div>
      <p class="muted small">${t('foe.lead')}</p>
      <div class="row foe-tools"><label for="foe-q">${t('foe.search')}<input id="foe-q" type="search" data-chg="foe-q" list="dl-players" maxlength="40" autocomplete="off" value="${esc(query)}"></label>
      <label for="foe-sort">${t('foe.sort')}<select id="foe-sort" data-chg="foe-sort">${Object.keys(by).map(k => x.opt(k, t('foe.sort.' + k), sort)).join('')}</select></label></div>
      ${page.length ? `${legend()}<div class="tbl"><table class="stack foe-list"><thead><tr><th>${t('common.player')}</th><th class="r">${t('form.pop')}</th><th>${t('foe.offs')}</th><th class="r">${t('foe.hits')}</th><th>${t('foe.score')}</th><th>${t('foe.last')}</th></tr></thead><tbody>${page.map(({ who, p }) => {
        const offs = p.villages.filter(v => v.role === 'off');
        return `<tr><td><b>${link(who.id, p.player)}</b> ${p.tag ? `<span class="muted">[${esc(p.tag)}]</span>` : ''} ${relTag(p)}<br><span class="muted small">${p.tribe ? esc(tribeLabel(p.tribe)) : ''}</span></td>
          <td class="r num">${p.pop == null ? '–' : N(p.pop)}${p.growth.d7 != null ? `<br><small class="muted">${t('foe.week', { n: signed(p.growth.d7) })}</small>` : ''}</td>
          <td>${offs.slice(0, 2).map(v => `<span class="foe-off">${esc(v.name || xy(v.x, v.y))} ${proof(v.sure)}</span>`).join('') || '–'}${offs.length > 2 ? `<small class="muted">${t('foe.more', { n: offs.length - 2 })}</small>` : ''}</td>
          <td class="r num">${N(p.hits.length)}</td><td>${meter(p.score)}</td><td class="num">${esc(past(p.last))}</td></tr>`;
      }).join('')}</tbody></table></div>${more}`
        : other ? `<p>${t('foe.other', { link: link(foeId({ uid: other.uid, player: other.player }), other.player) })}</p>` : `<div class="empty"><b>${t(words ? 'foe.noMatch' : 'foe.emptyH')}</b>${words ? '' : t('foe.emptyP')}</div>`}</div>`;
  }

  // ---- profiel ----
  const age = (seen, part) => `<small class="muted foe-age">${esc(past(seen))}${part < 70 ? ' · ' + t(part < 25 ? 'foe.stale' : 'foe.aging') : ''}</small>`;
  const troops = (v, r, k) => r ? `<span class="foe-army"><small class="muted">${t('intel.side.' + k)}</small>${esc(describeTroops(Number(r.tribe) || v.tribe, troopUnits(r), r.hero))} ${age(r.seen, v.parts.troops)}</span>` : '';
  function villages(p) {
    const rows = p.villages.map(v => {
      v.tribe = p.tribe;
      const report = [v.home, v.army].filter(Boolean);
      return `<tr class="${v.gone ? 'foe-gone' : ''}"><td><a href="#kaart" data-act="goto" data-x="${v.x}" data-y="${v.y}">${esc(v.name || t('common.village'))}</a> <span class="muted">${xy(v.x, v.y)}</span>${v.gone ? `<br><span class="tag dim">${t('foe.gone')}</span>` : v.pop != null ? `<br><small class="muted">${t('foe.popN', { n: N(v.pop) })}</small>` : ''}</td>
        <td>${v.role ? `<b>${t('foe.role.' + v.role)}</b><br>${proof(v.sure)}` : `<span class="muted">${t('common.unknown')}</span>`}${v.from ? `<br><small class="muted">${tn(v.from, 'foe.fromOne', 'foe.from')}</small>` : ''}</td>
        <td class="small">${report.length ? troops(v, v.home, 'home') + troops(v, v.army, 'army') : `<span class="muted">${t('foe.noReport')}</span>`}</td>
        <td class="num">${v.wall ? `${v.wall.n}<br>${age(v.wall.seen, v.parts.wall)}` : '–'}</td><td class="num">${v.extra ? `${N(v.extra.n)}<br>${age(v.extra.seen, v.parts.extra)}` : '–'}</td>
        <td class="r">${canCreate('intel') ? `<button class="btn small" type="button" data-act="foe-report" data-x="${v.x}" data-y="${v.y}">${t('foe.addReport')}</button>` : ''}${canCreate('ops') && !v.gone ? `<button class="btn small" type="button" data-act="op-new" data-x="${v.x}" data-y="${v.y}">${t('tgt.op')}</button>` : ''}${game('tile', v.x, v.y)}</td></tr>`;
    });
    const { rows: page, more } = firstRows(rows, 'foe-v', 12, 6);
    return `<div class="panel"><div class="section-title"><h3>${t('foe.villages')}</h3></div>${legend()}<div class="tbl"><table class="stack"><thead><tr><th>${t('common.village')}</th><th>${t('foe.role')}</th><th>${t('foe.troops')}</th><th>${t('foe.wall')}</th><th>${t('foe.extra')}</th><th></th></tr></thead><tbody>${page.join('')}</tbody></table></div>${more}</div>`;
  }
  // Staafjes per uur in servertijd. Elk uur heeft een vlak om aan te wijzen; de tabel eronder geeft dezelfde getallen.
  function hours(pat) {
    const top = Math.max(1, ...pat.hours), busy = h => (h - pat.peak.from + 24) % 24 < 4, label = h => t('foe.hourTip', { from: two(h), to: two((h + 1) % 24), n: N(pat.hours[h]) });
    return `<div class="hours" role="img" aria-label="${esc(t('foe.chart', { from: two(pat.peak.from), to: two(pat.peak.to), n: pat.peak.share }))}">${pat.hours.map((n, h) => `<span data-tip="${esc(label(h))}" tabindex="-1"><i class="${busy(h) ? 'busy' : ''}" style="height:${n / top * 100}%"></i></span>`).join('')}</div>
      <div class="hours-axis" aria-hidden="true">${[0, 6, 12, 18, 24].map(h => `<i style="left:${h / 24 * 100}%">${two(h)}</i>`).join('')}</div>`;
  }
  function pattern(p) {
    const pat = p.pattern, days = pat.days.map((n, i) => [t('day.' + (i + 1) % 7), n]).filter(([, n]) => n), spots = rows => rows.map(r => { const v = S.idx?.byXY.get(r.x + '|' + r.y); return `<li>${esc(v?.name || '')} ${mapGo(r.x, r.y)} <b class="num">${N(r.n)}×</b></li>`; }).join('');
    const body = !pat.total ? `<p class="muted">${t('foe.noHits')}</p>` : `<p>${t('foe.total', { n: `<b>${N(pat.total)}</b>`, w: `<b>${N(pat.waves)}</b>`, when: esc(when(pat.last)) })}</p>
      ${pat.enough ? `<p>${t('foe.peak', { from: two(pat.peak.from), to: two(pat.peak.to), n: pat.peak.share })} ${proof(false)}</p>${hours(pat)}
        <details data-key="foe-hours"><summary class="btn small quiet">${t('foe.table')}</summary><div class="tbl"><table><thead><tr><th>${t('foe.hour')}</th><th class="r">${t('foe.hits')}</th></tr></thead><tbody>${pat.hours.map((n, h) => n ? `<tr><td class="num">${two(h)}:00</td><td class="r num">${N(n)}</td></tr>` : '').join('')}</tbody></table></div></details>
        <p class="small">${t('foe.days')}: ${days.map(([d, n]) => `${esc(d)} ${N(n)}`).join(' · ')}</p>` : `<p class="note small">${t('foe.few')}</p>`}
      <div class="foe-spots"><div><h4>${t('foe.targets')}</h4><ul>${spots(pat.targets)}</ul></div>${pat.sources.length ? `<div><h4>${t('foe.sources')}</h4><ul>${spots(pat.sources)}</ul></div>` : ''}</div>`;
    return `<div class="panel"><div class="section-title"><h3>${t('foe.pattern')}</h3></div>${body}</div>`;
  }
  function changes(p) {
    const g = p.growth, move = p.changes.map(c => `<li><time class="muted num">${esc(dateLabel(c.day))}</time> ${c.type === 'moved' ? t('foe.moved', { from: esc(c.from || '–'), to: esc(c.to || '–') }) : t(c.type === 'lost' ? 'foe.lost.v' : 'foe.took', { village: `${esc(c.village)} ${mapGo(c.x, c.y)}`, name: esc(c.other || '–') + (c.tag ? ` [${esc(c.tag)}]` : '') })}</li>`);
    const pop = [g.d1 != null ? t('foe.day', { n: signed(g.d1) }) : '', g.d7 != null ? t('foe.week', { n: signed(g.d7) }) : '', g.still ? tn(g.still, 'foe.stillOne', 'foe.still') : ''].filter(Boolean);
    return `<div class="panel"><div class="section-title"><h3>${t('foe.changes')}</h3></div>${pop.length ? `<p>${t('form.pop')}: ${pop.join(' · ')}</p>` : ''}${move.length ? `<ul class="foe-log">${move.slice(0, 12).join('')}</ul>` : `<p class="muted">${t('foe.noChanges')}</p>`}<p class="muted small">${t('foe.source')}</p></div>`;
  }
  function detail(id) {
    const who = all().find(w => w.id === id) || (/^u\d+$/.test(id) && known({ uid: id.slice(1) }) ? { uid: Number(id.slice(1)), player: known({ uid: id.slice(1) }).player, id } : null);
    const back = `<p><a href="#${HOME}">← ${t('foe.back')}</a></p>`;
    if (!who) return back + `<div class="empty"><b>${S.idx ? t('foe.lost') : t('common.loading')}</b></div>`;
    const p = profile(who), hero = p.hero;
    const { rows: seen, more } = firstRows(p.reports, 'foe-r', 10, 5);
    return `<div class="foe-page">${back}<div class="panel foe-head"><div class="section-title"><h2>${esc(p.player)} ${p.tag ? `<span class="muted">[${esc(p.tag)}]</span>` : ''} ${relTag(p)}</h2>${canCreate('heroes') ? `<button type="button" class="btn small" data-act="th-hero" data-player="${esc(p.player)}" data-uid="${p.uid || ''}">${t('foe.seeHero')}</button>` : ''}</div>
      <p class="muted">${[p.tribe ? esc(tribeLabel(p.tribe)) : '', p.pop != null ? t('foe.popN', { n: N(p.pop) }) : '', tn(p.villages.filter(v => !v.gone).length, 'foe.villageOne', 'foe.villageN')].filter(Boolean).join(' · ')}</p>
      <div class="foe-trust"><div><span class="muted small">${t('foe.score')}</span>${meter(p.score)}</div>
      <ul>${Object.keys(WEIGHTS).map(k => `<li><span>${t('foe.part.' + k)}</span><span class="meter"><i style="width:${p.parts[k]}%"></i></span><b class="num">${p.parts[k]}%</b></li>`).join('')}</ul></div>
      <details data-key="foe-how"><summary class="btn small quiet">${t('foe.how')}</summary><p class="small">${t('foe.howP', { a: WEIGHTS.troops, b: WEIGHTS.wall, c: WEIGHTS.extra, d: WEIGHTS.hero })}</p><p class="small">${AGES.map(([ms, n]) => t('foe.howAge', { t: ms < DAY ? ms / 3600000 + ' ' + t('time.h') : ms / DAY + ' ' + t('time.d'), n })).join(' · ')} · ${t('foe.howOld')}</p></details>
      ${hero ? `<p><b>${t('foe.hero')}</b> ${[hero.level != null ? t('th.level') + ' ' + N(hero.level) : '', hero.equipment ? esc(hero.equipment) : ''].filter(Boolean).join(' · ')} <small class="muted">${esc(past(hero.seen))} · ${esc(mname(hero.by))}</small></p>` : ''}</div>
      ${villages(p)}<div class="foe-two">${pattern(p)}${changes(p)}</div>
      <div class="panel"><div class="section-title"><h3>${t('foe.history')}</h3></div>${seen.length ? `<div class="tbl"><table class="stack"><thead><tr><th>${t('common.village')}</th><th>${t('form.kind')}</th><th>${t('common.time')}</th><th>${t('foe.troops')}</th><th></th></tr></thead><tbody>${seen.map(intelRow).join('')}</tbody></table></div>${more}` : `<p class="muted">${t('foe.noReports')}</p>`}</div></div>`;
  }
  CHG['foe-q'] = el => {
    query = el.value;
    // Een naam uit de lijst met spelers opent meteen het profiel.
    const k = known({ player: query });
    if (k && !all().some(w => w.uid === k.uid)) return render();
    render(); $('#foe-q')?.focus({ preventScroll: true });
  };
  CHG['foe-sort'] = el => { sort = el.value; render(); $('#foe-sort')?.focus({ preventScroll: true }); };
  A['foe-report'] = el => { const v = S.idx?.byXY.get(el.dataset.x + '|' + el.dataset.y); intelForm({ x: Number(el.dataset.x), y: Number(el.dataset.y), tribe: v?.tid, unknown: true }); };
  // Een vaste link naar het profiel van wie een dorp bezit, voor de kaart, de oproepen en het zoeken.
  const linkFor = who => { const k = known(who); return k && k.tid !== 5 ? HOME + '/' + foeId({ uid: k.uid, player: k.player }) : who.player ? HOME + '/' + foeId(who) : ''; };
  // Voor het zoekvenster: wie een profiel heeft, met de alliantie erbij.
  const people = () => all().map(who => { const k = known(who); return { link: HOME + '/' + who.id, player: k?.player || who.player, tag: k?.tag || '' }; });
  return { html: () => S.sub ? detail(S.sub) : overview(), linkFor, people, count: () => all().length };
}
