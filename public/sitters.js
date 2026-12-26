// Sitters: een lid dat een tijdje weg is, vraagt iemand om het account over te nemen. Een ander lid geeft zich op, en het
// lid stelt die speler daarna zelf in bij Travian. Er staat nooit een wachtwoord in de tool: een sitter logt in met het
// eigen account.
import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, getLang, LOCALES } from './i18n.js';
import { SITTER_DUTIES } from './policy.js';

const HOUR = 3600000;
export const sitterLive = (r, now = serverNow()) => r.status !== 'gesloten' && r.end > now;
// Hoe lang iemand weg is, in uren of dagen en in de juiste vorm voor elke taal.
export function sitterSpan(ms, lang = getLang()) {
  const hours = Math.max(1, Math.round(ms / HOUR)), days = hours >= 48 || hours === 24;
  return new Intl.NumberFormat(LOCALES[lang] || lang, { style: 'unit', unit: days ? 'day' : 'hour', unitDisplay: 'long', maximumFractionDigits: 0 }).format(days ? hours / 24 : hours);
}

export function installSitters({ S, A, esc, list, doc, add, patch, canEdit, mname, openForm, fld, toast, when, cd, tz }) {
  const live = () => list('sitters').filter(r => sitterLive(r)).sort((a, b) => a.start - b.start);
  const own = () => live().find(r => r.memberId === S.me);
  const open = () => live().filter(r => !r.sitter);
  const minute = ms => when(ms).replace(/(\d\d:\d\d):\d\d$/, '$1');
  const period = r => `${minute(r.start)} – ${minute(r.end)}`;
  const btn = (act, label, id, cls = '') => `<button class="btn ${cls}" type="button" data-act="${act}" data-id="${id}">${label}</button>`;

  function rowHTML(r) {
    const on = sitterLive(r), mine = r.memberId === S.me, sits = r.sitter === S.me, now = serverNow();
    const who = r.sitter ? esc(mname(r.sitter)) : '', name = esc(mname(r.memberId));
    const next = !on || !r.sitter ? '' : mine && !r.placed ? t('sit.step', { name: who }) : sits ? r.placed ? t('sit.login') : t('sit.wait', { name }) : '';
    const buttons = !on ? '' : [
      !r.sitter && !mine ? btn('sit-take', t('sit.take'), r.id, 'primary') : '',
      mine && r.sitter && !r.placed ? btn('sit-set', t('sit.set'), r.id, 'primary') : '',
      sits ? btn('sit-drop', t('sit.drop'), r.id) : '',
      canEdit('sitters', r) ? btn('sit-edit', t('action.edit'), r.id) + (mine && r.sitter ? btn('sit-drop', t('sit.other'), r.id) : '') + btn('sit-close', t('sit.close'), r.id, 'quiet') : ''
    ].join('');
    return `<article class="call"><div class="call-head ${on ? 'op' : 'calm'}"><div><h3>${name}</h3><p>${esc(period(r))} · ${esc(sitterSpan(r.end - r.start))}</p></div>
      ${on ? `<div class="big">${cd(r.start > now ? r.start : r.end)}<small>${t(r.start > now ? 'sit.toStart' : 'sit.toEnd')}</small></div>` : ''}</div>
      <div class="call-body"><p><span class="tag ${!r.sitter ? on ? 'alarm' : 'dim' : r.placed ? 'ally' : ''}">${!r.sitter ? t('sit.none') : t(r.placed ? 'sit.placed' : 'sit.taken', { name: who })}</span></p>
      ${r.duties?.length ? `<ul class="duties">${r.duties.map(k => `<li>${t('sit.do.' + k)}</li>`).join('')}</ul>` : ''}
      ${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}${next ? `<p>${next}</p>` : ''}
      ${buttons ? `<div class="row">${buttons}</div>` : ''}</div></article>`;
  }
  function html() {
    const rows = live(), past = list('sitters').filter(r => !sitterLive(r)).sort((a, b) => b.end - a.end).slice(0, 10);
    // Wat van jou een stap vraagt staat vooraan, dan wie nog niemand heeft.
    const rank = r => r.memberId === S.me ? 0 : r.sitter === S.me ? 1 : r.sitter ? 3 : 2;
    rows.sort((a, b) => rank(a) - rank(b) || a.start - b.start);
    return `<div class="head"><h2>${t('sit.title')}</h2>${own() ? '' : `<button class="btn primary" type="button" data-act="sit-new">${t('sit.ask')}</button>`}<p>${t('sit.lead')}</p></div>
      <p class="note">${t('sit.rule')}</p>
      ${rows.length ? `<div class="grid2">${rows.map(rowHTML).join('')}</div>` : `<div class="empty"><b>${t('sit.emptyH')}</b>${t('sit.emptyP')}</div>`}
      ${past.length ? `<details class="sit-past" data-key="sit-past"><summary class="btn quiet">${t('sit.past', { n: past.length })}</summary><div class="grid2">${past.map(rowHTML).join('')}</div></details>` : ''}`;
  }
  function form(r) {
    const next = Math.ceil(serverNow() / HOUR) * HOUR, at = ms => C.toLocalInput(ms, tz()).slice(0, 16), duties = r ? r.duties || [] : ['watch', 'build'];
    openForm({
      title: r ? t('sit.edit') : t('sit.ask'), submit: r ? undefined : t('sit.ask'),
      body: `<p class="note">${t('sit.rule')}</p>
        <div class="fgrid">${fld('f-start', t('sit.from'), `<input id="f-start" name="start" type="datetime-local" required value="${at(r ? r.start : next)}">`)}
        ${fld('f-end', t('sit.until'), `<input id="f-end" name="end" type="datetime-local" required value="${at(r ? r.end : next + 48 * HOUR)}">`)}</div>
        <p class="muted small"><b id="f-span"></b> ${t('sit.untilHint')}</p>
        <fieldset class="duties-pick"><legend>${t('sit.what')}</legend>${SITTER_DUTIES.map(k => `<label class="check"><input type="checkbox" name="do-${k}" value="1"${duties.includes(k) ? ' checked' : ''}>${t('sit.do.' + k)}</label>`).join('')}</fieldset>
        ${fld('f-note', t('sit.note'), `<textarea id="f-note" name="note" rows="3" maxlength="300" placeholder="${esc(t('sit.notePh'))}">${esc(r?.note || '')}</textarea>`, t('sit.noteHint'))}`,
      onInput(fd, f) {
        const ms = C.fromLocalInput(fd.end, tz()) - C.fromLocalInput(fd.start, tz());
        f.querySelector('#f-span').textContent = ms > 0 ? sitterSpan(ms) + '.' : '';
      },
      async onSubmit(fd) {
        const data = { start: C.fromLocalInput(fd.start, tz()), end: C.fromLocalInput(fd.end, tz()), duties: SITTER_DUTIES.filter(k => fd['do-' + k]), note: fd.note.trim() };
        if (r) await patch('sitters', r, data, true); else await add('sitters', { ...data, status: 'open' }, null, true);
        if (!r) location.hash = 'leden/sitters';
        toast(t(r ? 'sit.changed' : 'sit.asked'));
      }
    });
  }
  const change = async (el, data, message) => {
    const r = doc('sitters', el.dataset.id);
    if (!r) return;
    el.disabled = true;
    try { await patch('sitters', r, data); if (message) toast(message(r)); } catch { el.disabled = false; }
  };
  // Wie al een aanvraag heeft lopen, past die aan.
  A['sit-new'] = () => form(own());
  A['sit-edit'] = el => form(doc('sitters', el.dataset.id));
  A['sit-take'] = el => change(el, { sitter: S.me }, r => t('sit.tookIt', { name: mname(r.memberId) }));
  A['sit-drop'] = el => change(el, { sitter: null });
  A['sit-set'] = el => change(el, { placed: true }, r => t('sit.setOk', { name: mname(r.sitter) }));
  A['sit-close'] = el => change(el, { status: 'gesloten' });

  // Voor Nu te doen op het overzicht.
  function feed() {
    // Elke stap moet klaar zijn voor het lid weg is, dus het begin telt mee in de volgorde.
    const now = serverNow(), item = (title, r) => ({ ic: 'leden', href: '#leden/sitters', title, sub: period(r), t: r.start > now ? r.start : r.end, small: t(r.start > now ? 'sit.toStart' : 'sit.toEnd') });
    return live().flatMap(r => r.memberId === S.me ? r.sitter && !r.placed ? [item(t('sit.feedSet', { name: mname(r.sitter) }), r)] : []
      : r.sitter === S.me ? r.placed ? [item(t('sit.feedSit', { name: mname(r.memberId) }), r)] : []
      : r.sitter ? [] : [item(t('sit.feedWant', { name: mname(r.memberId) }), r)]);
  }
  return { html, feed, open, live, period, button: () => `<button class="btn" type="button" data-act="sit-new">${t('sit.ask')}</button>` };
}
