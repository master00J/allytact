// Zoeken door alles wat het lid al mag zien, en eigen favorieten in het menu. Favorieten blijven op dit apparaat.
import { parseXY } from './calc.js';
import { t, tn, roleLabel } from './i18n.js';

export const plain = s => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const MAX_PINS = 8;

// Hoe goed past dit bij de zoekwoorden? 0 is niet. Een begin van een naam gaat voor een treffer middenin.
export function score(item, words) {
  const title = plain(item.title), all = title + ' ' + plain(item.sub) + ' ' + plain(item.words);
  let sum = 0;
  for (const w of words) {
    if (!all.includes(w)) return 0;
    sum += title === w ? 6 : title.startsWith(w) ? 4 : title.split(/[\s[(|·-]+/).some(p => p.startsWith(w)) ? 3 : title.includes(w) ? 2 : 1;
  }
  return sum + (item.weight || 0);
}
export function rank(items, query, max = 12) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items.map(item => ({ item, n: score(item, words) })).filter(r => r.n).sort((a, b) => b.n - a.n || a.item.title.localeCompare(b.item.title)).slice(0, max).map(r => r.item);
}

export function installSearch(x) {
  const { S, A, $, $$, store, esc, icon, N, list, members, mname, xy, openForm, fld, openDefense, openOps, pages, renderNav, foes } = x;
  const pinKey = () => 'fav.' + S.me;
  const pins = () => { try { return JSON.parse(store.get(pinKey()) || '[]').filter(p => p?.key && p.title); } catch { return []; } };
  const village = (v, owner, own) => ({ key: 'village:' + v.x + '|' + v.y, ic: 'dorpen', title: `${v.name || t('common.village')} ${xy(v.x, v.y)}`, sub: owner, weight: own ? 1.5 : 0 });

  // Eigen zaken eerst; de hele wereld pas vanaf twee tekens.
  function find(query) {
    const spot = parseXY(query), own = members(), items = pages().map(([k, title, sub]) => ({ key: 'page:' + k, ic: k.split('/')[0], title, sub: sub || t('find.page'), weight: 1 }));
    for (const d of openDefense()) items.push({ key: 'call:' + d.id, ic: 'verdediging', title: `${d.vName || t('common.village')} ${xy(d.x, d.y)}`, sub: t('find.attack') + ' · ' + mname(d.memberId), words: d.attacker, weight: 2 });
    for (const o of openOps()) items.push({ key: 'op:' + o.id, ic: 'aanvallen', title: o.name, sub: t('find.op') + ' · ' + xy(o.tx, o.ty), words: o.target, weight: 2 });
    for (const m of own) {
      items.push({ key: 'member:' + m.id, ic: 'leden', title: m.name, sub: roleLabel(m.role), weight: 2 });
      for (const v of m.vills) items.push(village(v, m.name, true));
    }
    for (const f of query.trim() ? foes() : []) items.push({ key: 'foe:' + f.link, ic: 'verdediging', title: f.player, sub: t('foe.title') + (f.tag ? ' · [' + f.tag + ']' : ''), weight: 1.5 });
    if (spot) {
      const v = S.idx?.byXY.get(spot.x + '|' + spot.y);
      return [v ? village(v, v.player) : { key: 'village:' + spot.x + '|' + spot.y, ic: 'kaart', title: xy(spot.x, spot.y), sub: t('dash.openMap') }];
    }
    if (S.idx && plain(query).length > 1) {
      const mine = new Set(items.map(i => i.key)), known = new Set(own.map(m => Number(m.uid)).filter(Boolean));
      for (const a of S.idx.byAid.values()) if (a.tag) items.push({ key: 'ally:' + a.aid, ic: 'wereld', title: '[' + a.tag + ']', sub: t('home.enemySub', { n: N(a.players.size), v: N(a.villages.length) }), weight: .5 });
      for (const p of S.idx.byUid.values()) if (p.tid !== 5 && !known.has(p.uid)) items.push({ key: 'player:' + p.uid, ic: 'persoon', title: p.player, sub: (p.tag ? '[' + p.tag + '] · ' : '') + tn(p.villages.length, 'find.village', 'find.villages') });
      for (const v of S.idx.byXY.values()) if (v.tid !== 5 && !mine.has('village:' + v.x + '|' + v.y)) items.push(village(v, v.player + (v.tag ? ' [' + v.tag + ']' : ''), false));
    }
    return rank(items, query);
  }
  let shown = [];
  const pinned = key => pins().some(p => p.key === key);
  function results(query) {
    shown = query.trim() ? find(query) : pins();
    const rows = shown.map((i, n) => `<div class="find-row"><button type="button" class="queue-item" data-act="find-go" data-key="${esc(i.key)}"><span class="symbol">${icon(i.ic)}</span><span><b>${esc(i.title)}</b><small>${esc(i.sub)}</small></span>${n || !query.trim() ? '' : '<kbd>↵</kbd>'}</button>
      <button type="button" class="btn quiet find-pin" data-act="find-pin" data-key="${esc(i.key)}" aria-pressed="${pinned(i.key)}" aria-label="${esc(t(pinned(i.key) ? 'find.unpin' : 'find.pin', { name: i.title }))}">${icon('ster')}</button></div>`).join('');
    return query.trim() ? rows || `<p class="muted">${t('find.none')}</p>` : (rows ? `<h3>${t('find.pins')}</h3>${rows}` : `<p class="muted">${t('find.hint')}</p>`);
  }
  // Waar een resultaat of favoriet heen gaat. Iets dat intussen weg is, opent de pagina waar het stond.
  function go(key) {
    const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)], dlg = $('#dlg');
    if (dlg.open) dlg.close();
    if (kind === 'page') location.hash = id;
    else if (kind === 'call') location.hash = 'verdediging/' + id;
    else if (kind === 'op') location.hash = 'aanvallen';
    else if (kind === 'foe') location.hash = id;
    else if (kind === 'member') return members().some(m => m.id === id) ? A.member({ dataset: { id } }) : void (location.hash = 'leden');
    else if (kind === 'ally') A['w-ally']({ dataset: { aid: id } });
    else {
      const p = kind === 'player' && S.idx?.byUid.get(Number(id)), v = kind === 'player' ? p && (p.cap || p.villages[0]) : { x: Number(id.split('|')[0]), y: Number(id.split('|')[1]) };
      if (v) A.goto({ dataset: { x: v.x, y: v.y } });
    }
  }
  A.find = () => openForm({ title: t('find.title'), submit: '', body: fld('find-q', t('find.label'), `<input id="find-q" name="q" type="search" autocomplete="off" spellcheck="false" maxlength="60" placeholder="${esc(t('find.example'))}">`) + '<div id="find-results" class="queue" aria-live="polite"></div>',
    onInput: fd => { $('#find-results').innerHTML = results(fd.q || ''); },
    onSubmit() { if (shown[0]) go(shown[0].key); return false; } });
  A['find-go'] = el => go(el.dataset.key);
  A['find-pin'] = el => {
    const key = el.dataset.key, rows = pins(), item = shown.find(i => i.key === key) || rows.find(p => p.key === key);
    if (!item) return;
    const next = rows.some(p => p.key === key) ? rows.filter(p => p.key !== key) : [...rows, { key, ic: item.ic, title: item.title, sub: item.sub || '' }].slice(-MAX_PINS);
    store.set(pinKey(), next.length ? JSON.stringify(next) : null);
    renderNav();
    const q = $('#find-q');
    $('#find-results').innerHTML = results(q.value);
    ($$('.find-pin').find(b => b.dataset.key === key) || q).focus();
  };
  // Ctrl+K opent het zoeken overal, de pijltjes lopen door de resultaten.
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && !$('dialog[open]') && document.body.classList.contains('inside')) { e.preventDefault(); A.find(); return; }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !e.target.closest?.('#dlg') || !$('#find-results')) return;
    const stops = [$('#find-q'), ...$$('#find-results .queue-item')], at = stops.indexOf(e.target);
    if (at < 0) return;
    e.preventDefault();
    stops[Math.min(stops.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
  });
  return { pins, find };
}
