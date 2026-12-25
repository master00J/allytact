// Eén venster voor alles wat een speler uit Travian kopieert. Aanvallen en farmlijsten slaat het zelf
// op. Troepen, handelaren, held en rapport gaan ingevuld naar hun eigen venster, met de controles daar.
import { t } from './i18n.js';
import { FARM_LIMITS, farmKey, parseFarmText } from './farms.js';
import { parseTroopPaste } from './calc.js';
import { addLinkCoords, readScreen, villageIndex } from './paste.js';

const BATCH = 50, CLOSE = 5000;
const SCREENS = ['rally', 'market', 'farm', 'troops', 'report', 'hero'];
const RIGHTS = { attacks: 'defense', troops: 'troops', farms: 'farms', hero: 'heroes', report: 'intel' };

export function installPaste(x) {
  const { S, A, $, esc, N, icon, list, doc, write, canCreate, canEdit, xy, when, cd, tz, openForm, fld, opt, toast, render,
    meInfo, members, role, readReport, provision, link } = x;
  let world, index;
  function villages() {
    if (!index || world !== S.idx) { world = S.idx; index = villageIndex(S.idx ? S.idx.byXY.values() : []); }
    return index;
  }
  function context() {
    const owned = m => m.vills.map(v => ({ ...v, name: v.name || '', memberId: m.id, owner: m.name }));
    const mine = owned(meInfo()), friends = [...mine, ...members().filter(m => m.id !== S.me).flatMap(owned)];
    return { now: Date.now(), offset: tz(), index: villages(), mine, friends,
      targets: ['leider', 'verdedigingsleider'].includes(role()) ? friends : mine };
  }
  const note = (html, bad) => `<p class="note small${bad ? ' err' : ''}">${html}</p>`;
  const guide = () => `<p class="small"><b>${t('pa.screens')}</b></p><ul class="small paste-guide">${SCREENS.map(k => `<li>${t('pa.s.' + k)}</li>`).join('')}</ul>`;
  const place = v => esc([v.name, xy(v.x, v.y)].filter(Boolean).join(' '));
  const unsure = rows => rows.some(r => r.arrival && !r.sure) ? note(t('pa.zone'), true) : '';

  // ---------- aanvallen ----------
  function planAttacks(part, c, picked) {
    const calls = list('defense');
    return part.rows.map(r => {
      const spot = r.to || c.targets.find(v => v.x + '|' + v.y === picked);
      if (r.error) return { r, error: t('pa.noTime') };
      if (!spot) return { r, error: t('pa.choose') };
      const to = c.targets.find(v => v.x === spot.x && v.y === spot.y);
      if (!to) return { r, to: spot, error: t('err.linkedVillage') };
      if (r.arrival <= Date.now()) return { r, to, error: t('paste.past') };
      const origin = r.from?.x != null;
      const old = calls.find(d => d.x === to.x && d.y === to.y && Math.abs(d.arrival - r.arrival) <= CLOSE &&
        (!origin || d.ax == null || d.ax === r.from.x && d.ay === r.from.y));
      if (old) {
        const before = Number(old.waves) || 1;
        return r.waves > before && canEdit('defense', old)
          ? { r, to, more: before, op: { op: 'merge', col: 'defense', id: old.id, ifV: old._v, data: { waves: Math.min(99, r.waves) } } }
          : { r, to, known: true };
      }
      return { r, to, op: { op: 'set', col: 'defense', data: { x: to.x, y: to.y, vName: to.name, memberId: to.memberId, arrival: r.arrival,
        attacker: r.from?.player || '', ...(origin ? { ax: r.from.x, ay: r.from.y } : {}), status: 'open', kind: 'onbekend',
        waves: Math.min(99, r.waves), need: 'def', note: [r.raid ? t('pa.raid') : '', r.fromName].filter(Boolean).join(' · ') } } };
    });
  }
  function attackRow({ r, to, error, known, more }) {
    const from = r.from ? [r.from.player, r.from.x != null ? place(r.from) : ''].map((s, i) => i ? s : esc(s)).filter(Boolean).join(' · ') : esc(r.fromName || t('pa.noAttacker'));
    const tag = error ? '' : `<span class="tag ${known ? 'dim' : 'ally'}">${known ? t('pa.known') : more ? t('pa.more', { a: more, b: r.waves }) : t('pa.new')}</span>`;
    return `<div class="report-row"><span><b>${to ? place(to) : t('common.unknown')}</b>${r.arrival ? ` · ${esc(when(r.arrival))} · ${cd(r.arrival, t('common.now'))}` : ''}
      <small>${from}${r.waves > 1 ? ' · ' + t('pa.waves', { n: N(r.waves) }) : ''}${r.raid ? ' · ' + t('pa.raid') : ''}</small>
      ${error ? `<small class="err">${esc(error)}</small>` : ''}</span>${tag}</div>`;
  }

  // ---------- farmlijsten ----------
  function planFarms(part, chosen) {
    const own = list('farms').filter(l => l.by === S.me);
    let rows = own.reduce((n, l) => n + l.rows.length, 0), count = own.length;
    return part.lists.map((l, i) => {
      const old = own.find(o => o.name.toLowerCase() === l.name.toLowerCase());
      const p = parseFarmText(l.rows.map(farmKey).join('\n'), { rows: old?.rows });
      const out = { l, i, old, p, on: chosen(i), error: '' };
      if (!out.on || !p.added.length) return out;
      rows += p.rows.length - (old?.rows.length || 0);
      if (!old) count++;
      const issue = p.errors[0]?.issue || (rows > FARM_LIMITS.profile || count > FARM_LIMITS.lists ? 'profile' : '');
      if (issue) out.error = t('farm.error.' + issue, FARM_LIMITS);
      else out.op = old ? { op: 'merge', col: 'farms', id: old.id, ifV: old._v, data: { rows: p.rows } } : { op: 'set', col: 'farms', data: { name: l.name, rows: p.rows } };
      return out;
    });
  }
  const farmState = ({ l, old, p, error }) => `${t('pa.targets', { n: N(l.rows.length), m: N(p.added.length) })}${old ? ' · ' + t('pa.adds') : ''}
    ${l.missing.length ? `<br>${t('pa.missing', { n: N(l.missing.length) })} ${esc(l.missing.slice(0, 5).join(', '))}${l.missing.length > 5 ? ' …' : ''}` : ''}
    ${error ? `<br><span class="err">${esc(error)}</span>` : ''}`;

  // ---------- handelaren ----------
  function needs(c) {
    const open = r => r.status !== 'gestopt' && r.status !== 'klaar';
    const rows = ['supply', 'resreq'].flatMap(col => list(col).filter(r => open(r) && canEdit(col, r)).map(r => ({ col, r })));
    const near = ({ r }) => c.mine.some(v => v.x === r.x && v.y === r.y) ? 0 : 1;
    return rows.sort((a, b) => near(a) - near(b));
  }
  const cargo = r => ['wood', 'clay', 'iron', 'crop'].filter(k => r[k] > 0).map(k => `${t('res.' + k)} ${N(r[k])}`).join(' · ');

  // ---------- venster ----------
  // Zonder kaartkoppeling kan Allytact geen eigen dorp herkennen. Het dorp in de kopie wijst zelf de speler aan.
  const ownSpot = (text, parts) => parseTroopPaste(text).rows.find(r => r.x != null) || parts.find(p => p.kind === 'attacks')?.rows.find(r => r.to)?.to;
  A['paste-all'] = ({ seed = '' } = {}) => {
    let source, parts = [], c, plan = [];
    const label = kind => t('pa.k.' + kind);
    const allowed = kind => kind === 'merchants' ? needs(c).length > 0 : canCreate(RIGHTS[kind]);
    const current = f => parts[Number($('[name=part]:checked', f)?.value) || 0];

    // Alleen opnieuw opbouwen als de tekst of de gekozen soort verandert, anders raken de keuzes kwijt.
    function build(f) {
      const part = current(f), out = $('#pa-part', f);
      if (!part) { out.innerHTML = ''; return; }
      if (part.kind === 'merchants' && !needs(c).length) {
        out.innerHTML = note(t('pa.noNeed'), true) + (canCreate('resreq') ? `<button type="button" class="btn small" data-act="req-new">${icon('plus')}${t('quick.req')}</button>` : '');
      } else if (!allowed(part.kind)) out.innerHTML = note(t('pa.noRight'), true);
      else if (part.kind === 'attacks') {
        const ask = part.rows.some(r => !r.to && !r.error);
        out.innerHTML = (ask ? fld('pa-village', t('form.targetVillage'), `<select id="pa-village" name="village">${c.targets.length === 1 ? '' : opt('', t('pa.choose'), '')}${c.targets.map(v =>
          opt(v.x + '|' + v.y, [v.name, xy(v.x, v.y), v.memberId === S.me ? '' : '· ' + v.owner].filter(Boolean).join(' '))).join('')}</select>`) : '') + unsure(part.rows) + '<div id="pa-list"></div>';
      } else if (part.kind === 'farms') {
        out.innerHTML = part.lists.map((l, i) => `<label class="check"><input type="checkbox" name="list${i}" checked><span><b>${esc(l.name)}</b><small id="pa-farm-${i}"></small></span></label>`).join('') + note(t('pa.farmNote'));
      } else if (part.kind === 'merchants') {
        out.innerHTML = fld('pa-need', t('pa.need'), `<select id="pa-need" name="need">${needs(c).map(({ col, r }) =>
          opt(col + ':' + r.id, `${t(col === 'supply' ? 'sup.title' : 'pa.request')} · ${[r.name || r.vName, r.x != null ? xy(r.x, r.y) : ''].filter(Boolean).join(' ')}`)).join('')}</select>`) + unsure(part.rows) +
          part.rows.map(r => `<div class="report-row"><span><b>${r.arrival ? esc(when(r.arrival)) : t('pa.noTime')}</b><small>${esc([r.player, r.village].filter(Boolean).join(' · ') || t('common.unknown'))}</small></span><span class="small">${cargo(r)}</span></div>`).join('') + note(t('pa.check'));
      } else if (part.kind === 'hero') {
        const h = part.hero;
        out.innerHTML = note(esc([h.player, h.level != null ? `${t('th.level')} ${N(h.level)}` : '', h.xp != null ? `${t('th.xp')} ${N(h.xp)}` : ''].filter(Boolean).join(' · ')) + '<br>' + t('pa.check'));
      } else out.innerHTML = note((part.n ? t('pa.count', { n: N(part.n) }) + '<br>' : '') + t('pa.check'));
    }
    function refresh(fd, f) {
      const part = current(f), save = $('button[type=submit]', f);
      // Zonder gekoppeld dorp kunnen troepen en aanvallen nergens heen; eerst dus de knop Koppelen.
      let text = t('pa.next'), ready = !!part && allowed(part.kind) && !($('#pa-link', f) && ['troops', 'attacks'].includes(part.kind));
      plan = [];
      if (ready && part.kind === 'attacks') {
        plan = planAttacks(part, c, $('#pa-village', f)?.value || '');
        $('#pa-list', f).innerHTML = plan.map(attackRow).join('') + (plan.every(p => p.known) ? note(t('pa.nothing')) : '');
        text = t('action.postCalls');
      } else if (ready && part.kind === 'farms') {
        plan = planFarms(part, i => fd['list' + i] === 'on');
        for (const p of plan) $('#pa-farm-' + p.i, f).innerHTML = farmState(p);
        text = t('action.save');
      }
      if (ready && ['attacks', 'farms'].includes(part.kind)) ready = plan.some(p => p.op);
      save.textContent = text;
      save.hidden = !ready;
    }
    function scan(text, f) {
      source = text;
      c = context();
      parts = readScreen(text, c);
      const only = parts[0]?.kind, out = $('#pa-out', f);
      if (!text.trim()) { parts = []; out.innerHTML = guide(); }
      else if (!parts.length) out.innerHTML = note(t('pa.unknown'), true) + guide();
      else if (only === 'own' || only === 'past') { parts = []; out.innerHTML = note(t('pa.' + only)); }
      else out.innerHTML = (parts.length > 1
        ? `<p class="small"><b>${t('pa.both')}</b></p><div class="seg" role="radiogroup" aria-label="${esc(t('pa.both'))}">${parts.map((p, i) => `<label><input type="radio" name="part" value="${i}"${i ? '' : ' checked'}>${label(p.kind)}</label>`).join('')}</div>`
        : `<p><b>${t('pa.seen', { what: label(only) })}</b></p>`) + '<div id="pa-part"></div>';
      const spot = link.missing() && !c.mine.length && ownSpot(text, parts);
      if (spot) {
        const at = xy(spot.x, spot.y), p = link.find(at).player;
        out.insertAdjacentHTML('afterbegin', `<div class="note" id="pa-link"><b>${t('ml.title')}</b><br>${p ? t('pa.whose', { xy: at, name: esc(p.player) }) : t('pa.linkFirst')}<br><button type="button" class="btn small primary">${t('ml.pick')}</button></div>`);
        $('#pa-link button', out).addEventListener('click', () => A['map-link']({ text: at, then: () => A['paste-all']({ seed: text }) }));
      }
      shown = null;
    }
    let shown;

    openForm({
      title: t('pa.button'), submit: t('pa.next'),
      body: `<p class="note small">${t('pa.intro')}</p>
        ${fld('pa-text', t('pa.text'), `<textarea id="pa-text" name="text" rows="5" autocomplete="off" spellcheck="false" placeholder="${esc(t('pa.ph'))}">${esc(seed)}</textarea>`)}
        <div id="pa-out" aria-live="polite"></div>`,
      onInput(fd, f) {
        if (fd.text !== source) scan(fd.text, f);
        if (!$('#pa-part', f)) { $('button[type=submit]', f).hidden = true; return; }
        const now = current(f);
        if (now !== shown) { shown = now; build(f); fd = Object.fromEntries(new FormData(f)); }
        refresh(fd, f);
      },
      async onSubmit(fd, f) {
        const part = current(f);
        if (!part || !allowed(part.kind)) return false;
        const area = $('#pa-text', f), text = area.value;
        if (part.kind === 'attacks' || part.kind === 'farms') {
          refresh(fd, f);
          const ops = plan.filter(p => p.op).map(p => p.op);
          if (!ops.length) throw new Error(t('pa.nothing'));
          for (let i = 0; i < ops.length; i += BATCH) await write(ops.slice(i, i + BATCH), true);
          area.value = '';
          if (part.kind === 'farms') {
            toast(t('pa.farmSaved', { n: N(plan.reduce((n, p) => n + (p.op ? p.p.added.length : 0), 0)) }));
            if (S.view === 'farmlijsten') render();
            return;
          }
          toast(t('pa.callsSaved', { n: N(ops.length) }));
          // Dezelfde kopie bevat vaak ook de eigen troepen. Die staan dan meteen klaar om te controleren.
          const troops = parts.find(p => p.kind === 'troops');
          if (!troops || !canCreate('troops')) return;
          A['troop-import']({ seed: troops.text });
          return false;
        }
        if (part.kind === 'merchants') {
          const [col, id] = $('#pa-need', f).value.split(':'), r = doc(col, id);
          if (!r) throw new Error(t('pa.noNeed'));
          const incoming = part.rows.filter(row => row.arrival).map(({ arrival, player, wood, clay, iron, crop }) => ({ arrival, player, wood, clay, iron, crop }));
          provision.paste(col, r, { incoming, stock: part.stock?.crop, max: part.stock?.granary });
        } else if (part.kind === 'hero') {
          const m = meInfo(), player = part.hero.player || m.player?.player || m.name;
          A['th-hero']({ dataset: { player }, pre: part.hero });
        } else if (part.kind === 'report') readReport(text);
        else A['troop-import']({ seed: part.text });
        return false;
      }
    });
    const area = $('#pa-text');
    // De browser geeft bij plakken ook de opmaak mee. Daarin staan de dorpslinks met hun coördinaten.
    area.addEventListener('paste', e => {
      const html = e.clipboardData?.getData('text/html'), plain = e.clipboardData?.getData('text/plain');
      if (!html || !plain || html.length > 8e6) return;
      const links = [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('a[href]')].map(a => ({ text: a.textContent, href: a.getAttribute('href') }));
      if (!links.length) return;
      e.preventDefault();
      area.setRangeText(addLinkCoords(plain, links), area.selectionStart, area.selectionEnd, 'end');
      area.dispatchEvent(new Event('input', { bubbles: true }));
    });
    area.closest('dialog').addEventListener('close', () => { area.value = ''; }, { once: true });
  };
}
