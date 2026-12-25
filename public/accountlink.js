// Koppelt een lid aan zijn speler op de dagkaart. Pas dan kent Allytact volk, dorpen en inwoners.
// Zoeken kan op spelersnaam of op de coördinaten van een eigen dorp. Staat het dorp nog niet op de
// kaart, dan bewaart het venster dorp en volk zelf, zodat een nieuw account meteen verder kan.
import { t, tn, tribeLabel } from './i18n.js';
import { PLAYABLE, parseXY } from './calc.js';

export function installAccountLink({ S, A, $, esc, N, icon, list, doc, patch, openForm, fld, opt, toast, me, role, xy, cloud }) {
  const word = p => `${N(p.villages.length)} ${tn(p.villages.length, 'common.villageOne', 'common.villages')}`;
  const byName = n => S.idx?.byName.get(String(n || '').trim().toLowerCase());
  const human = p => p && p.tid !== 5 ? p : null;
  // Wie al een ander profiel heeft, kan niet nog eens gekozen worden.
  const owner = (p, id) => list('members').find(m => m.approved && m.id !== id && Number(m.uid) === p.uid);
  const missing = m => !!m.approved && !m.uid && !S.dual;
  const about = p => [p.tag && `[${p.tag}]`, tribeLabel(p.tid), word(p), t('ml.pop', { n: N(p.pop) })].filter(Boolean).join(' · ');

  function find(text) {
    const at = parseXY(text);
    if (!at) return { player: human(byName(text)) };
    const v = S.idx?.byXY.get(at.x + '|' + at.y);
    return { at, player: v ? human(S.idx.byUid.get(v.uid)) : null, taken: v?.tid === 5 };
  }

  // De vraag wie je bent, met een voorstel als je naam op de kaart staat.
  function ask() {
    const p = human(byName(me().name)), free = p && !owner(p, S.me);
    return { text: free ? t('ml.guess', { name: esc(p.player), about: esc(about(p)) }) : t('ml.lead'),
      buttons: free ? `<button class="btn primary" type="button" data-act="map-link-me" data-uid="${p.uid}">${t('ml.yes')}</button><button class="btn" type="button" data-act="map-link">${t('ml.other')}</button>`
        : `<button class="btn primary" type="button" data-act="map-link">${t('ml.pick')}</button>` };
  }
  // Het blok bovenaan voor wie nog geen koppeling heeft.
  function card() {
    if (!missing(me()) || me().villages?.length) return '';
    const { text, buttons } = ask();
    return `<div class="panel first-steps" id="map-link-card"><div><b>${t('ml.title')}</b><p class="muted small">${text}</p></div>
      <div class="row">${buttons}</div></div>`;
  }
  // In de ledenlijst: een knop voor jezelf en voor de leider, anders alleen de melding.
  const cell = m => m.id === S.me && !S.dual || role() === 'leider'
    ? `<button class="link-button small" type="button" data-act="map-link" data-id="${m.id}">${t('ml.cell')}</button>` : `<span class="muted small">${t('common.noMapLink')}</span>`;

  async function save(m, p) {
    // Zonder eigen keuze volgt het volk voortaan de kaart.
    await patch('members', m, { uid: p.uid, tribe: null }, true);
    toast(t('ml.done', { name: p.player, about: word(p) }));
  }
  A['map-link-me'] = el => {
    const p = S.idx?.byUid.get(Number(el.dataset.uid));
    return p && save(me(), p);
  };
  // text vult het veld alvast in, then gaat verder waar iemand mee bezig was.
  A['map-link'] = ({ dataset = {}, text = '', then } = {}) => {
    const id = dataset.id || S.me, self = id === S.me, m = doc('members', id);
    if (!m) return;
    let result = {}, shown;
    openForm({
      title: self ? t('ml.title') : t('ml.titleFor', { name: m.name }), submit: t('ml.pick'),
      body: `${fld('ml-who', self ? t('ml.who') : t('ml.whoFor'), `<input id="ml-who" name="who" list="dl-players" autocomplete="off" maxlength="60" value="${esc(text || (byName(m.name) ? m.name : ''))}" placeholder="${esc(t('ml.ph'))}">`)}
        <div id="ml-out" aria-live="polite"></div>`,
      onInput(fd, f) {
        const save = $('button[type=submit]', f), who = fd.who.trim();
        if (who === shown) return;
        shown = who;
        result = who ? find(who) : {};
        const { player: p, at } = result, other = p && owner(p, id), out = $('#ml-out', f);
        const manual = !!at && !p && !result.taken;
        if (other) out.innerHTML = `<p class="note err">${t('ml.taken', { name: esc(p.player), other: esc(other.name) })}</p>`;
        else if (p) out.innerHTML = `<p class="note"><b>${esc(p.player)}</b> · ${esc(about(p))}<br>${p.villages.slice(0, 6).map(v => esc(`${v.name} ${xy(v.x, v.y)}`)).join(' · ')}${p.villages.length > 6 ? ' …' : ''}</p>`;
        else if (manual) out.innerHTML = `<p class="note">${t('ml.notYet', { xy: xy(at.x, at.y) })}</p><div class="fgrid">${fld('ml-tribe', t('form.tribe'), `<select id="ml-tribe" name="tribe">${opt('', t('common.unknown'), m.tribe || '')}${PLAYABLE.map(k => opt(k, tribeLabel(k), m.tribe || '')).join('')}</select>`)}
          ${fld('ml-village', t('common.village'), `<input id="ml-village" name="village" maxlength="40">`)}</div>`;
        else out.innerHTML = `<p class="note${who ? ' err' : ''}">${who ? t(S.idx ? 'ml.unknown' : 'ml.noMap') : t('ml.hint')}</p>`;
        save.hidden = !(p && !other || manual);
        save.textContent = manual ? t('ml.add') : self ? t('ml.yes') : t('ml.link');
      },
      async onSubmit(fd) {
        const { player: p, at } = result;
        if (p) await save(doc('members', id), p);
        else if (at) {
          const old = (m.villages || []).filter(v => v.x !== at.x || v.y !== at.y);
          await patch('members', doc('members', id), { villages: [...old, { ...at, name: (fd.village || '').trim() }], ...(fd.tribe ? { tribe: Number(fd.tribe) } : {}) }, true);
          toast(t('ml.added', { xy: xy(at.x, at.y) }));
        } else return false;
        if (then) { then(); return false; }
      }
    });
  };
  return { card, ask, about, cell, missing: () => missing(me()), find };
}
