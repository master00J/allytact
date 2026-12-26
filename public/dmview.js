// Privéberichten: een knop in de kopbalk met alle gesprekken, en chatvensters onderaan het scherm die openblijven terwijl je
// door de tool loopt. Op een telefoon vult een gesprek het scherm. Alles staat buiten #main, zodat verversen niets wist.
import { serverNow } from './clock.js';
import { fmtClock } from './calc.js';
import { getLang, t } from './i18n.js';
import { plain } from './search.js';
import { DM } from './policy.js';
import { blocks, pieces, threads } from './dm.js';

const WIDE = 760, ONLINE = 600000;

export function installDm(x) {
  const { S, A, $, esc, icon, avatar, store, list, doc, members, mname, me, tz, mapGo, dateLabel, todayStr, add, patch, remove, toast } = x;
  const root = document.createElement('div'), drafts = new Map(), waiting = new Map(), asked = new Map();
  root.id = 'dms'; root.className = 'dms'; root.hidden = true;
  document.body.append(root);
  let panel = false, query = '', open = [], owner = '', drawn = '', known = null, wish = null, talks = [], back = null;

  const small = () => innerWidth <= WIDE;
  const room = () => small() ? 1 : Math.max(1, Math.min(3, Math.floor((innerWidth - 260) / 344)));
  const enabled = () => !!S.token && S.booted && !!me().approved && !S.dual;
  const reachable = id => { const m = doc('members', id); return !!m && m.approved && !m.managed && id !== S.me; };
  const people = () => members().filter(m => m.id !== S.me && m.approved && !m.managed);
  const online = id => serverNow() - (doc('members', id)?.lastSeen || 0) < ONLINE;
  const talk = id => talks.find(c => c.peer === id) || { peer: id, rows: [], unread: 0, readId: '' };
  const unread = () => enabled() ? talks.reduce((n, c) => n + c.unread, 0) : 0;
  const count = n => t(n === 1 ? 'dm.unreadOne' : 'dm.unread', { n });
  const clock = ms => fmtClock(ms, tz()).slice(0, 5);
  const dayOf = ms => new Date(ms + tz() * 60000).toISOString().slice(0, 10);
  const label = date => date === todayStr() ? t('time.today') : dateLabel(date);
  const keep = () => store.set('dm.open.' + S.me, JSON.stringify(open));
  const win = id => root.querySelector(`.dm-win[data-peer="${CSS.escape(id)}"]`);

  function body(m) {
    return pieces(m.body).map(p => p.link ? `<a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer nofollow">${esc(p.link)}</a>` : 'x' in p ? mapGo(p.x, p.y, p.text) : esc(p.text)).join('');
  }
  function logHTML(c) {
    const extra = (waiting.get(c.peer) || []).filter(m => !doc('dms', m.id)), rows = [...c.rows, ...extra];
    if (!rows.length) return `<p class="dm-hint">${esc(t('dm.start', { name: mname(c.peer) }))} ${t('dm.keep', { days: DM.days })}</p>`;
    return blocks(rows, tz()).map(b => {
      const mine = b.by === S.me, last = b.rows.at(-1), busy = extra.includes(last);
      return `${b.first ? `<div class="dm-day">${esc(label(b.date))}</div>` : ''}<div class="dm-block${mine ? ' mine' : ''}">${b.rows.map(m => `<div class="dm-row"><p class="dm-msg">${body(m)}</p>${mine && !extra.includes(m)
        ? `<button type="button" class="dm-x" data-act="dm-del" data-id="${esc(m.id)}" aria-label="${esc(t('dm.del'))}" title="${esc(t('dm.del'))}">${icon('dicht')}</button>` : ''}</div>`).join('')}<small>${busy ? t('dm.sending') : clock(last.at) + (b.rows.some(m => m.id === c.readId) ? ' · ' + t('dm.seen') : '')}</small></div>`;
    }).join('');
  }
  function listHTML() {
    const q = plain(query), hit = id => !q || plain(mname(id)).includes(q), rows = talks.filter(c => hit(c.peer)), met = new Set(talks.map(c => c.peer));
    const rest = people().filter(m => !met.has(m.id) && hit(m.id)).sort((a, b) => online(b.id) - online(a.id) || a.name.localeCompare(b.name));
    const row = (id, sub, side) => `<button type="button" class="dm-item" data-act="dm-open" data-id="${esc(id)}"><span class="dm-av${online(id) ? ' on' : ''}">${avatar(mname(id))}</span><span class="dm-text"><b>${esc(mname(id))}</b>${sub ? `<small>${sub}</small>` : ''}</span>${side || ''}</button>`;
    const found = rows.map(c => row(c.peer, esc(c.last.by === S.me ? t('dm.you', { text: c.last.body }) : c.last.body),
      `<span class="dm-side"><small>${esc(dayOf(c.last.at) === todayStr() ? clock(c.last.at) : dateLabel(dayOf(c.last.at)))}</small>${c.unread ? `<span class="badge" aria-label="${esc(count(c.unread))}">${c.unread}</span>` : ''}</span>`)).join('');
    if (!people().length && !talks.length) return `<p class="dm-hint">${t('dm.alone')}</p>`;
    return `${found || (q ? '' : `<p class="dm-hint"><b>${t('dm.none')}</b><br>${t('dm.noneP')}</p>`)}${rest.length ? `<h3>${t('dm.others')}</h3>${rest.map(m => row(m.id, online(m.id) ? t('dm.online') : '')).join('')}` : ''}${!found && !rest.length && q ? `<p class="dm-hint">${t('dm.nobody')}</p>` : ''}`;
  }

  function drawPanel() {
    let box = root.querySelector('.dm-panel');
    if (!panel) { box?.remove(); return; }
    if (!box) {
      box = document.createElement('section');
      box.className = 'dm-panel';
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'dm-title');
      box.innerHTML = `<header><h2 id="dm-title">${t('dm.title')}</h2><button type="button" class="dm-tool" data-act="dm-panel" aria-label="${esc(t('dm.closeAll'))}">${icon('dicht')}</button></header>
        <input type="search" class="dm-find" maxlength="40" autocomplete="off" value="${esc(query)}" placeholder="${esc(t('dm.find'))}" aria-label="${esc(t('dm.find'))}"><div class="dm-list"></div>`;
      root.prepend(box);
    }
    const target = box.querySelector('.dm-list'), html = listHTML();
    if (target.dataset.html !== html) {
      const held = target.contains(document.activeElement) ? document.activeElement.dataset.id : null, top = target.scrollTop;
      target.innerHTML = html; target.dataset.html = html; target.scrollTop = top;
      if (held) target.querySelector(`[data-id="${CSS.escape(held)}"]`)?.focus();
    }
  }
  function drawWindow(o) {
    const c = talk(o.id), name = mname(o.id), can = reachable(o.id);
    let box = win(o.id);
    if (!box) {
      box = document.createElement('section');
      box.className = 'dm-win'; box.dataset.peer = o.id;
      box.setAttribute('role', 'dialog');
      box.innerHTML = `<header></header><div class="dm-log" role="log" tabindex="0"></div><form class="dm-form"><textarea rows="1" maxlength="${DM.length}"></textarea><button type="submit" class="btn primary" aria-label="${esc(t('dm.send'))}" title="${esc(t('dm.send'))}">${icon('pijl')}</button></form><p class="dm-hint dm-gone" hidden></p>`;
      box.querySelector('textarea').value = drafts.get(o.id) || '';
      root.append(box);
    }
    box.classList.toggle('folded', !!o.fold && !small());
    box.setAttribute('aria-label', t('dm.with', { name }));
    const head = box.querySelector('header'), badge = o.fold && c.unread ? `<span class="badge" aria-label="${esc(count(c.unread))}">${c.unread}</span>` : '';
    const top = `<button type="button" class="dm-tool dm-back" data-act="dm-back" aria-label="${esc(t('dm.title'))}">${icon('terug')}</button><button type="button" class="dm-who" data-act="${doc('members', o.id) ? 'dm-who' : ''}" data-id="${esc(o.id)}"><span class="dm-av${online(o.id) ? ' on' : ''}">${avatar(name)}</span><span class="dm-text"><b>${esc(name)}</b>${online(o.id) ? `<small>${t('dm.online')}</small>` : ''}</span></button>${badge}
      <button type="button" class="dm-tool dm-fold" data-act="dm-fold" data-id="${esc(o.id)}" aria-expanded="${!o.fold}" aria-label="${esc(t(o.fold ? 'dm.unfold' : 'dm.fold'))}"><i></i></button><button type="button" class="dm-tool" data-act="dm-close" data-id="${esc(o.id)}" aria-label="${esc(t('dm.close'))}">${icon('dicht')}</button>`;
    if (head.dataset.html !== top) {
      const held = head.contains(document.activeElement) ? document.activeElement.dataset.act : null;
      head.innerHTML = top; head.dataset.html = top;
      if (held) head.querySelector(`[data-act="${held}"]`)?.focus();
    }
    const log = box.querySelector('.dm-log'), html = logHTML(c), near = log.scrollTop + log.clientHeight >= log.scrollHeight - 60;
    log.setAttribute('aria-label', t('dm.with', { name }));
    if (log.dataset.html !== html) {
      const at = log.scrollTop;
      log.innerHTML = html;
      log.scrollTop = near || !log.dataset.html ? log.scrollHeight : at;
      log.dataset.html = html;
    }
    const area = box.querySelector('textarea');
    area.placeholder = t('dm.write'); area.setAttribute('aria-label', t('dm.to', { name }));
    box.querySelector('form').hidden = !can;
    const gone = box.querySelector('.dm-gone');
    gone.hidden = can; gone.textContent = can ? '' : t('dm.gone', { name });
  }
  function drawButton() {
    const button = $('#dm-btn');
    if (!button) return;
    button.hidden = !enabled();
    const n = unread(), text = t('dm.title') + (n ? ' · ' + count(n) : ''), html = icon('bericht') + (n ? `<span class="badge" aria-hidden="true">${n > 99 ? '99+' : n}</span>` : '');
    if (button.dataset.html !== html) { button.innerHTML = html; button.dataset.html = html; }
    button.setAttribute('aria-label', text); button.title = text;
    button.setAttribute('aria-expanded', String(panel));
  }

  // Gelezen is wat in een open gesprek op een zichtbaar scherm staat.
  function markSeen() {
    if (document.hidden || panel && small()) return;
    for (const o of open) {
      const c = talk(o.id), last = c.rows.filter(m => m.by === o.id).at(-1);
      if (o.fold && !small() || !c.unread || !last || (asked.get(o.id) || 0) >= last.at || !doc('members', o.id)) continue;
      asked.set(o.id, last.at);
      const mark = list('dm_seen').find(s => s.by === S.me && s.peer === o.id);
      (mark ? patch('dm_seen', mark, { upto: last.at }, true) : add('dm_seen', { peer: o.id, upto: last.at }, undefined, true)).catch(() => { asked.delete(o.id); });
    }
  }
  function announce() {
    const now = new Map(talks.map(c => [c.peer, c.rows.filter(m => m.by === c.peer).at(-1)?.at || 0]));
    if (known) for (const c of talks) {
      const o = open.find(w => w.id === c.peer), shown = o && !document.hidden && (small() ? !panel : !o.fold);
      if (c.unread && now.get(c.peer) > (known.get(c.peer) || 0) && !shown) toast(t('dm.new', { name: mname(c.peer) }), '', { label: t('dm.open'), run: () => show(c.peer) });
    }
    known = now;
  }

  function draw() {
    const on = enabled();
    root.hidden = !on || !panel && !open.length;
    const lang = getLang() + ' ' + S.me;
    if (drawn !== lang) { root.replaceChildren(); drawn = lang; }
    drawButton();
    document.body.classList.toggle('dm-full', on && small() && (panel || !!open.length));
    if (!on) { root.replaceChildren(); return; }
    for (const node of root.querySelectorAll('.dm-win')) if (!open.some(o => o.id === node.dataset.peer)) node.remove();
    drawPanel();
    for (const o of open) drawWindow(o);
    markSeen();
  }
  // Na elke synchronisatie en elke keer dat het scherm opnieuw wordt getekend.
  function update() {
    if (!enabled()) { talks = []; known = null; draw(); return; }
    if (owner !== S.me) {
      owner = S.me; known = null; panel = false; query = ''; drafts.clear(); waiting.clear(); asked.clear();
      try { open = JSON.parse(store.get('dm.open.' + S.me) || '[]').filter(o => o && doc('members', o.id)).slice(-room()); } catch { open = []; }
      if (small()) open = [];
    }
    talks = threads(list('dms'), list('dm_seen'), S.me);
    // Een lid dat verdween, neemt het gesprek mee.
    open = open.filter(o => doc('members', o.id));
    if (wish !== null) { const id = wish; wish = null; if (id && doc('members', id) && id !== S.me) return show(id); panel = true; }
    announce();
    draw();
  }

  function show(id) {
    if (!enabled()) { wish = id; return; }
    if (!doc('members', id) || id === S.me) return;
    const had = open.find(o => o.id === id);
    if (had) had.fold = false; else open.push({ id });
    while (open.length > room()) open.splice(open.findIndex(o => o.id !== id), 1);
    if (small()) open = open.filter(o => o.id === id);
    panel = false;
    keep(); talks = threads(list('dms'), list('dm_seen'), S.me); draw();
    const log = win(id).querySelector('.dm-log');
    log.scrollTop = log.scrollHeight;
    if (small()) win(id).querySelector('.dm-back').focus({ preventScroll: true }); else win(id).querySelector('textarea').focus({ preventScroll: true });
  }
  function close(id) {
    open = open.filter(o => o.id !== id);
    keep(); draw();
    (win(open.at(-1)?.id || '')?.querySelector('textarea') || back || $('#dm-btn'))?.focus({ preventScroll: true });
  }
  function togglePanel(on = !panel) {
    panel = on;
    if (on && small()) open = [];
    if (!on) query = '';
    draw();
    if (on && !small()) root.querySelector('.dm-find').focus({ preventScroll: true });
    if (!on) $('#dm-btn')?.focus({ preventScroll: true });
  }
  A['dm-panel'] = () => togglePanel();
  A['dm-open'] = el => { const dlg = $('#dlg'); if (dlg.open) dlg.close(); back = el.closest('dialog') || root.contains(el) ? null : el; show(el.dataset.id); };
  A['dm-close'] = el => close(el.dataset.id);
  A['dm-back'] = () => togglePanel(true);
  A['dm-who'] = el => { if (small()) return; A.member({ dataset: { id: el.dataset.id } }); };
  A['dm-fold'] = el => { const o = open.find(w => w.id === el.dataset.id); if (!o) return; o.fold = !o.fold; keep(); draw(); if (!o.fold) { const box = win(o.id), log = box.querySelector('.dm-log'); log.scrollTop = log.scrollHeight; box.querySelector('textarea').focus({ preventScroll: true }); } };
  A['dm-del'] = el => remove('dms', doc('dms', el.dataset.id), t('dm.delP'));

  async function send(id) {
    const area = win(id)?.querySelector('textarea'), text = area?.value.trim();
    if (!text) return;
    const m = { id: [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''), by: S.me, to: id, body: text, at: serverNow() }, who = S.me;
    area.value = ''; drafts.delete(id);
    waiting.set(id, [...(waiting.get(id) || []), m]);
    draw();
    const log = win(id).querySelector('.dm-log');
    log.scrollTop = log.scrollHeight;
    let failed = false;
    try { await add('dms', { to: id, body: text }, m.id); } catch { failed = true; }
    if (who !== S.me) return;
    waiting.set(id, (waiting.get(id) || []).filter(w => w !== m));
    // Mislukt? Dan komt de tekst terug in het veld, voor wat er intussen getypt is.
    if (failed) { const now = drafts.get(id), again = now ? text + '\n' + now : text; drafts.set(id, again); const box = win(id)?.querySelector('textarea'); if (box) box.value = again; }
    draw();
  }
  root.addEventListener('submit', e => { e.preventDefault(); send(e.target.closest('.dm-win').dataset.peer); });
  root.addEventListener('input', e => {
    if (e.target.matches('.dm-find')) { query = e.target.value; drawPanel(); }
    else if (e.target.matches('textarea')) drafts.set(e.target.closest('.dm-win').dataset.peer, e.target.value);
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.stopPropagation(); e.preventDefault();
      const box = e.target.closest('.dm-win');
      if (box) close(box.dataset.peer); else togglePanel(false);
    }
    // Met een toetsenbord stuurt Enter het bericht; op een telefoon begint Enter een nieuwe regel.
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.matches('.dm-form textarea') && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(e.target.closest('.dm-win').dataset.peer); }
    if (e.key === 'Enter' && e.target.matches('.dm-find')) { e.preventDefault(); root.querySelector('.dm-item')?.click(); }
  });
  document.addEventListener('pointerdown', e => { if (panel && !small() && !e.target.closest('.dm-panel,#dm-btn')) { panel = false; query = ''; draw(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && enabled()) markSeen(); });
  // Een link in een gesprek opent een pagina; op een telefoon maakt het gesprek daarvoor plaats.
  addEventListener('hashchange', e => { if (!e.newURL.includes('#berichten') && small() && (panel || open.length)) { panel = false; open = []; draw(); } });
  addEventListener('resize', () => { if (!enabled()) return; const max = room(); if (open.length > max) { open = open.slice(-max); keep(); } draw(); });
  // Het schermtoetsenbord van een telefoon maakt het zichtbare deel kleiner, maar niet de pagina.
  const fit = () => { root.style.setProperty('--dm-h', visualViewport.height + 'px'); root.style.setProperty('--dm-y', visualViewport.offsetTop + 'px'); };
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); fit(); }

  return {
    update, unread, show,
    // Een adres als #berichten/<lid>, bijvoorbeeld uit een pushmelding.
    route: id => { if (S.booted && enabled()) { if (id && doc('members', id)) show(id); else togglePanel(true); } else wish = id || ''; },
    live: () => !document.hidden && enabled() && (panel || open.some(o => !o.fold)),
    button: (id, cls = 'small') => enabled() && reachable(id) ? `<button type="button" class="btn ${cls}" data-act="dm-open" data-id="${esc(id)}">${icon('bericht')}${t('dm.send')}</button>` : ''
  };
}
