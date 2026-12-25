// Aan de slag: vier stappen waarin een nieuw lid zijn Travian-account, troepen en Discord koppelt en daarna leest
// hoe alles werkt. Hoe ver iemand is, staat als getal in het eigen profiel (intro), dus ook een ander toestel weet het.
import { t } from './i18n.js';

const KEYS = ['account', 'troops', 'discord', 'how'], END = KEYS.length;

export function installStart({ S, V, A, $, esc, N, icon, list, patch, me, meInfo, members, role, xy, toast, render, link, discord, cloud, enabled }) {
  let opened = null;
  const steps = () => KEYS.map((key, i) => ({ key, n: i + 1 })).filter(s => s.key !== 'discord' || discord);
  const at = (m = me()) => Number(m.intro) || 0;
  const due = () => enabled && !!me().approved && !S.dual && at() < END;
  const btn = (act, label, cls = '', data = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${data}>${label}</button>`;
  const next = (label = t('action.next'), cls = 'primary') => btn('start-next', label, cls);
  const later = () => next(t('st.skip'), 'quiet');
  const linked = () => !!me().uid || !!me().villages?.length;
  const reported = () => {
    const own = new Set(list('troops').filter(r => (r.memberId || r.by) === S.me).map(r => r.x + '|' + r.y));
    return { own: own.size, missing: meInfo().vills.filter(v => !own.has(v.x + '|' + v.y)) };
  };
  const place = v => esc([v.name, xy(v.x, v.y)].filter(Boolean).join(' '));

  const STEP = {
    account: {
      ok: linked,
      body() {
        if (!linked()) { const ask = link.ask(); return `<p>${ask.text}</p><div class="row">${ask.buttons}</div>`; }
        const m = meInfo();
        return `<p><b>${esc(m.player?.player || m.name)}</b>${m.player ? ' · ' + esc(link.about(m.player)) : ''}</p>
          <ul class="start-villages">${m.vills.map(v => `<li>${place(v)}${v.pop ? ` <span class="muted">${N(v.pop)}</span>` : ''}</li>`).join('')}</ul>
          <p class="muted">${t('st.account.check')}</p>
          <div class="row">${next(t('st.account.yes'))}${btn('profile', t('st.account.add'))}${btn('map-link', t('st.account.no'), 'quiet')}</div>`;
      }
    },
    troops: {
      ok: () => reported().own > 0,
      body() {
        const { own, missing } = reported();
        return `<p>${t('st.troops.why')}</p>
          <ol><li>${t('st.troops.1')}</li><li>${t('st.troops.2')}</li><li>${t('st.troops.3')}</li></ol>
          ${own ? `<p class="note">${t('st.troops.have', { n: N(own) })}${missing.length ? '<br>' + t('st.troops.miss', { names: missing.slice(0, 6).map(place).join(', ') + (missing.length > 6 ? ' …' : '') }) : ''}</p>` : ''}
          <div class="row">${btn('paste-all', icon('kopie') + t('pa.button'), own ? '' : 'primary')}${own ? next() : later()}</div>`;
      }
    },
    discord: {
      ok: () => !!discord.status().state?.self,
      body() {
        const { state: s, error } = discord.status();
        if (!s) return `<p class="muted" role="status">${esc(error || t('dc.load'))}</p><div class="row">${error ? btn('dc-refresh', t('action.refresh')) : ''}${later()}</div>`;
        if (s.self) return `<p role="status">${t('st.discord.linked', { name: `<b>${esc(s.self.name)}</b>` })}</p><p class="muted">${s.names ? t('dc.names.me') + '<br>' : ''}${s.self.dm ? t('dc.dmOn') : t('dc.dmOff')}</p>
          <div class="row">${next()}${btn('dc-dm', s.self.dm ? t('dc.dmOffBtn') : t('dc.dmOnBtn'))}</div>`;
        if (!s.online) {
          const wait = cloud ? s.linked : s.enabled;
          return `<p role="status">${wait ? t('st.discord.down') : role() === 'leider' ? t('st.discord.lead') : t('st.discord.wait')}</p>
            <div class="row">${!wait && role() === 'leider' ? `<a class="btn primary" href="#discord">${t('st.discord.setup')}</a>${later()}` : later()}</div>`;
        }
        return `<ol><li>${t('st.discord.1')}</li><li>${t('st.discord.2', { cmd: discord.code('koppel') })}</li><li>${t('st.discord.3')}</li></ol>
          ${cloud ? `<p class="muted">${t('st.discord.or')}</p>` : ''}
          <div class="row">${btn('dc-code', t('dc.makeCode'), 'primary', `data-id="${esc(S.me)}"`)}${later()}</div>`;
      }
    },
    how: {
      ok: () => at() >= END,
      body() {
        const row = (key, text = t('st.how.' + key), slot = '') => `<div class="report-row"><span><b>${t('st.how.' + key + 'H')}</b><small>${text}</small></span>${slot}</div>`;
        const site = (key, view, nav) => row(key, undefined, `<a class="arrow" href="#${view}">${t(nav)}${icon('pijl')}</a>`);
        const open = steps().filter(s => s.key !== 'how' && !STEP[s.key].ok());
        return `<h4>${t('st.how.site')}</h4>
          ${site('attack', 'verdediging', 'nav.defense')}${site('help', 'verdediging', 'nav.defense')}${site('res', 'grondstoffen', 'nav.resources')}${site('todo', 'overzicht', 'nav.overview')}
          ${discord ? `<h4>${t('nav.discord')}</h4>${row('rooms')}${row('forms')}${row('cmds', t('st.how.cmds', { cmd: discord.code('help') }))}${discord.status().state?.translate ? row('tr', discord.howTo()) : ''}` : ''}
          ${open.length ? `<p class="note">${t('st.left', { list: open.map(s => t('st.' + s.key + '.h')).join(', ') })}</p>` : ''}
          <div class="row">${at() >= END ? `<a class="btn primary" href="#overzicht">${t('nav.toOverview')}</a>` : next(t('st.finish'))}</div>`;
      }
    }
  };
  // Zonder Travian-account kent Allytact geen dorpen; daarom gaat die stap altijd voor.
  const locked = s => s.key !== 'account' && !linked();
  function current() {
    const all = steps(), chosen = all.find(s => s.key === opened);
    return chosen && !locked(chosen) ? chosen : linked() ? all.find(s => s.n > at()) || all.at(-1) : all[0];
  }
  const count = () => { const all = steps(); return { a: all.filter(s => s.n <= at() && STEP[s.key].ok()).length, b: all.length }; };

  V.start = () => {
    const now = current(), { a, b } = count();
    return `<section class="band"><div class="wrap start"><div class="head"><h1>${t('nav.start')}</h1>${due() ? `<a class="btn" href="#overzicht">${t('st.later')}</a>` : ''}<p>${t('st.lead')}</p></div>
      <p class="muted small" id="start-count">${t('st.progress', { a, b })}</p><div class="meter"><i style="width:${a / b * 100}%"></i></div>
      <ol class="panel start-steps">${steps().map((s, i) => {
        const ok = s.n <= at() && STEP[s.key].ok(), on = s.key === now.key;
        return `<li class="${ok ? 'done' : ''}" id="start-${s.key}"><h3><button type="button" class="start-head" data-act="start-open" data-id="${s.key}" aria-expanded="${on}"${locked(s) ? ' disabled' : ''}>
          <span class="start-no" aria-hidden="true">${ok ? '✓' : i + 1}</span><span>${t('st.' + s.key + '.h')}</span>
          ${ok ? `<span class="tag ally">${t('st.done')}</span>` : s.n <= at() ? `<span class="tag dim">${t('st.open')}</span>` : ''}</button></h3>
          ${on ? `<div class="start-body">${STEP[s.key].body()}</div>` : ''}</li>`;
      }).join('')}</ol></div></section>`;
  };
  A['start-open'] = el => {
    opened = el.dataset.id;
    render();
    $(`#start-${opened} .start-head`)?.focus();
  };
  A['start-next'] = async () => {
    const s = current(), all = steps(), last = s.key === all.at(-1).key;
    opened = null;
    // Een stap die er niet is, zoals Discord zonder bot, telt gewoon mee als voorbij.
    const to = last ? END : all.find(x => x.n > s.n).n - 1;
    if (to > at()) await patch('members', me(), { intro: to }, true);
    else { opened = all.find(x => x.n > s.n)?.key || null; render(); }
    if (last) { location.hash = 'overzicht'; return toast(t('st.finished')); }
    $('.start-head[aria-expanded=true]')?.focus();
    $('.start-head[aria-expanded=true]')?.scrollIntoView({ block: 'nearest' });
  };

  // Op het overzicht, zolang iemand niet klaar is.
  function card() {
    if (!due()) return '';
    const { a, b } = count();
    return `<div class="panel first-steps" id="start-card"><div><b>${t('nav.start')}</b><p class="muted small">${t('st.card', { a, b, step: t('st.' + current().key + '.h') })}</p></div>
      <div class="row"><a class="btn primary" href="#start">${t(at() ? 'st.resume' : 'st.begin')}</a></div></div>`;
  }
  // Voor de leider: wie is nog bezig? Beheerprofielen hebben geen eigen account en tellen niet mee.
  function team() {
    if (!enabled || role() !== 'leider') return '';
    const people = members().filter(m => !m.managed), busy = people.filter(m => at(m) < END);
    if (people.length < 2 || !busy.length) return '';
    return `<p class="note small" id="start-team">${t('st.team', { a: N(people.length - busy.length), b: N(people.length), names: esc(busy.slice(0, 8).map(m => m.name).join(', ')) + (busy.length > 8 ? ' …' : '') })}</p>`;
  }
  // Na afloop verdwijnt de pagina uit het menu; via het profielmenu blijft ze bereikbaar.
  const shown = () => due() || enabled && !S.dual && S.view === 'start';
  return { due, shown, card, team };
}
