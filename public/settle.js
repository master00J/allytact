// Nieuwe dorpen: een lid claimt een lege vallei voordat de kolonisten vertrekken. Iedereen ziet wie waarheen gaat, tot
// wanneer de claim geldt en wanneer de kolonisten aankomen. Of er al een dorp staat, komt van de dagkaart.
import { serverNow } from './clock.js';
import * as C from './calc.js';
import { t, tn as plural } from './i18n.js';
import { CLAIM_TYPES, CLAIM_DAYS, CLAIM_MAX, claimOver } from './policy.js';

const DAY = 86400000, SETTLER = 9;
// village is het dorp dat volgens de dagkaart op de plek staat, who het lid dat claimt. Een dorp dat een lid zelf heeft
// ingevuld, telt ook; member is dan dat lid. Zonder gekoppelde speler vergelijken we de naam.
//   free     vrije tip                      claimed  geclaimd, kolonisten nog thuis
//   sent     kolonisten onderweg            landed   aangekomen, de dagkaart kent het dorp nog niet
//   over     claim verlopen                 settled  het dorp staat er
//   taken    een andere speler was er eerder
export function claimState(c, village, who, now = serverNow()) {
  if (village) {
    const same = village.member === c.for || (Number(who?.uid) ? Number(who.uid) === village.uid : String(village.player || '').toLowerCase() === String(who?.name || '').toLowerCase());
    return c.for && same ? 'settled' : 'taken';
  }
  if (!c.for) return 'free';
  if (claimOver(c, now)) return 'over';
  return !c.sent ? 'claimed' : c.eta > now ? 'sent' : 'landed';
}
// Eén melding per plek, dus het nummer komt van de coördinaten.
export const claimId = p => ('c_' + p.x + '_' + p.y).replace(/-/g, 'm');
export const claimOpen = state => !['settled', 'taken'].includes(state);
export const claimTakes = state => ['free', 'over'].includes(state);
// Looptijd van kolonisten in seconden. 0 als het volk niet bekend is.
export function settlerSec(from, to, tribe, ts = 0, worldSpeed = 1) {
  const unit = C.units(Number(tribe))[SETTLER];
  return unit ? C.travelSec(C.dist(from, to), unit[1], ts, worldSpeed) : 0;
}

export function installSettle({ S, A, esc, icon, N, list, doc, add, patch, write, remove, members, meInfo, mname, role, settings, openForm, fld, opt, toast, when, cd, xy, tz }) {
  const btn = (act, label, id, cls = '') => `<button class="btn small ${cls}" type="button" data-act="${act}" data-id="${id}">${label}</button>`;
  const villageAt = p => S.idx?.byXY.get(p.x + '|' + p.y) || members().flatMap(m => m.vills.filter(v => v.manual && v.x === p.x && v.y === p.y).map(() => ({ uid: Number(m.uid) || -1, member: m.id, player: m.name }))).at(0);
  const person = id => members().find(m => m.id === id);
  const stateOf = c => claimState(c, villageAt(c), person(c.for));
  const spot = p => list('claims').find(c => c.x === p.x && c.y === p.y);
  const kind = c => c.type ? esc(t('claim.' + c.type)) : t('map.spot');
  const minute = ms => when(ms).replace(/(\d\d:\d\d):\d\d$/, '$1');
  const near = (p, vills = meInfo().vills) => vills.map(v => ({ v, d: C.dist(v, p) })).filter(r => r.d > 0).sort((a, b) => a.d - b.d);
  const mayEdit = c => c.for ? c.for === S.me || role() === 'leider' : c.by === S.me || role() === 'leider';
  const all = () => list('claims').map(c => ({ c, state: stateOf(c), mine: c.for === S.me, far: near(c)[0]?.d ?? Infinity }));
  const live = () => all().filter(r => claimOpen(r.state));
  // Eigen claims vooraan, dan wat je kunt overnemen (het dichtstbijzijnde eerst), dan de rest.
  const rank = r => r.mine ? 0 : claimTakes(r.state) ? 1 : 2;
  const sorted = rows => rows.sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? a.far - b.far : (a.c.eta || a.c.until || 0) - (b.c.eta || b.c.until || 0)));
  const TAG = { free: 'ally', over: 'alarm', taken: 'alarm', claimed: '', sent: 'ally', landed: 'ally', settled: 'ally' };

  function stateHTML({ c, state }) {
    const sub = state === 'claimed' && c.until ? t('nv.until', { when: esc(minute(c.until)) })
      : state === 'sent' ? t('nv.arrives', { cd: cd(c.eta) }) : state === 'landed' ? t('nv.landedP') : state === 'taken' ? t('nv.takenBy', { name: esc(villageAt(c)?.player || '') }) : '';
    return `<span class="tag ${TAG[state]}">${t('nv.s.' + state)}</span>${sub ? `<br><span class="muted small">${sub}</span>` : ''}`;
  }
  function buttons({ c, state, mine }) {
    const mine2 = mayEdit(c);
    return [
      claimTakes(state) && !mine ? btn('settle-take', t('nv.take'), c.id, 'primary') : '',
      state === 'over' && mine ? btn('settle-extend', t('nv.extend'), c.id, 'primary') : '',
      mine && state === 'claimed' ? btn('settle-go', t('nv.go'), c.id, 'primary') : '',
      mine && state === 'sent' ? btn('settle-go', t('nv.eta'), c.id) + btn('settle-stay', t('nv.stay'), c.id, 'quiet') : '',
      mine2 && ['free', 'claimed'].includes(state) ? btn('settle-edit', t('action.edit'), c.id) : '',
      mine2 && state !== 'settled' ? btn('settle-drop', c.for && claimOpen(state) ? t('action.release') : t('action.remove'), c.id, 'quiet') : ''
    ].filter(Boolean).join(' ');
  }
  const table = rows => `<div class="tbl"><table class="stack claims"><thead><tr><th>${t('map.spot')}</th><th>${t('map.for')}</th><th>${t('nv.status')}</th><th></th></tr></thead><tbody>${rows.map(r => `<tr${r.mine ? ' class="own"' : ''}>
    <td><a href="#kaart" data-act="goto" data-x="${r.c.x}" data-y="${r.c.y}"><b>${xy(r.c.x, r.c.y)}</b></a> · ${kind(r.c)}${r.far < Infinity ? `<br><span class="muted small">${t('nv.far', { n: N(Math.round(r.far * 10) / 10) })}</span>` : ''}${r.c.note ? `<br><span class="muted small">${esc(r.c.note)}</span>` : ''}</td>
    <td>${r.c.for ? r.mine ? `<b>${t('nv.you')}</b>` : esc(mname(r.c.for)) : `<span class="muted">${t('nv.nobody')}</span>`}</td>
    <td>${stateHTML(r)}</td><td class="r">${buttons(r)}</td></tr>`).join('')}</tbody></table></div>`;
  const counts = rows => [plural(rows.filter(r => !claimTakes(r.state)).length, 'nv.claimed1', 'nv.claimedN'), plural(rows.filter(r => claimTakes(r.state)).length, 'nv.free1', 'nv.freeN')].join(' · ');

  function html() {
    const rows = sorted(live()), past = all().filter(r => !claimOpen(r.state)).sort((a, b) => (b.c.upd || b.c.at) - (a.c.upd || a.c.at)).slice(0, 20);
    return `<div class="head"><h2>${t('nv.title')}</h2><button class="btn primary" type="button" data-act="settle-new">${icon('plus')}${t('nv.claim')}</button><p>${t('nv.lead')}</p></div>
      <p class="note">${t('nv.rule')}</p>
      ${rows.length ? `<p class="muted">${counts(rows)}</p>${table(rows)}` : `<div class="empty"><b>${t('nv.emptyH')}</b>${t('nv.emptyP')}</div>`}
      ${past.length ? `<details class="sit-past" data-key="settle-past"><summary class="btn quiet">${t('nv.past', { n: past.length })}</summary>${table(past)}</details>` : ''}`;
  }
  // Korte versie onder de kaart.
  function panel() {
    const rows = sorted(live());
    return `<div class="panel"><h3>${t('nv.title')}</h3><p class="muted">${rows.length ? counts(rows) : t('nv.emptyP')}</p>
      <div class="row"><button class="btn primary" type="button" data-act="settle-new">${t('nv.claim')}</button>${rows.length ? `<a class="btn" href="#kaart/dorpen">${t('nv.all')}</a>` : ''}</div></div>`;
  }
  // Wat het vak op de kaart over deze plek vertelt, met dezelfde knoppen als in de lijst.
  function tile(sel, village) {
    const c = spot(sel);
    if (!c) return { info: '', acts: village || Math.max(Math.abs(sel.x), Math.abs(sel.y)) > 200 ? [] : [`<button class="btn primary" type="button" data-act="settle-new" data-x="${sel.x}" data-y="${sel.y}">${t('nv.claim')}</button>`] };
    const r = { c, state: stateOf(c), mine: c.for === S.me };
    return { info: `<div style="margin-top:8px"><b>${kind(c)}</b>${c.for ? ' · ' + (r.mine ? t('nv.you') : esc(mname(c.for))) : ''}<br>${stateHTML(r)}${c.note ? `<p class="muted small">${esc(c.note)}</p>` : ''}</div>`, acts: [buttons(r)] };
  }
  // Een vak op de kaart: eigen claims vol, vrije plekken licht, andere claims gestreept.
  function mark(c) {
    const state = stateOf(c);
    if (!claimOpen(state)) return null;
    const label = c.for ? mname(c.for) : t('common.free');
    return { free: claimTakes(state), label, svg: `<rect class="claim ${claimTakes(state) ? 'free' : c.for === S.me ? 'mine' : ''}${state === 'sent' ? ' sent' : ''}" x="${c.x - 0.5}" y="${-c.y - 0.5}" width="1" height="1"><title>${esc(xy(c.x, c.y) + ' · ' + (c.for ? label + ' · ' : '') + t('nv.s.' + state))}</title></rect>` };
  }

  const at = ms => C.toLocalInput(ms, tz()).slice(0, 16);
  const place = text => { const p = C.parseXY(text); if (!p || Math.max(Math.abs(p.x), Math.abs(p.y)) > 200) throw new Error(t('nv.badXy')); return p; };
  function form(c, sel) {
    const p = c || sel, leader = role() === 'leider', free = !!c && !c.for;
    openForm({
      title: c ? t('nv.editT', { xy: xy(c.x, c.y) }) : t('nv.claim'), submit: c ? undefined : t('nv.claim'),
      body: `${c ? '' : fld('f-xy', t('nv.where'), `<input id="f-xy" name="xy" required placeholder="12|-34" autocomplete="off" value="${p ? p.x + '|' + p.y : ''}">`, t('nv.whereHint')) + '<p class="small" id="f-spot" role="status"></p>'}
        ${fld('f-type', t('map.valleyType'), `<select id="f-type" name="type">${CLAIM_TYPES.map(k => opt(k, t('claim.' + k), c ? c.type : '15c')).join('')}</select>`, t('map.valleyHint'))}
        ${c ? '' : `<div class="seg" role="radiogroup"><label><input type="radio" name="for" value="me" checked>${t('nv.forMe')}</label><label><input type="radio" name="for" value="">${t('map.asTip')}</label></div>`}
        ${leader && !c ? `<div data-claim>${fld('f-forMember', t('map.reserveFor'), `<select id="f-forMember" name="forMember">${members().map(m => opt(m.id, m.name, S.me)).join('')}</select>`)}</div>` : ''}
        ${free ? '' : `<div data-claim>${fld('f-until', t('nv.untilF'), `<input id="f-until" name="until" type="datetime-local" required value="${at(c?.until || serverNow() + CLAIM_DAYS * DAY)}">`, t('nv.untilHint', { n: CLAIM_MAX }))}</div>`}
        ${fld('f-note', t('form.note'), `<input id="f-note" name="note" maxlength="200" value="${esc(c?.note || '')}" placeholder="${t('map.notePh')}">`)}`,
      onInput(fd, f) {
        const tip = !c && !fd.for;
        for (const el of f.querySelectorAll('[data-claim]')) { el.hidden = tip; for (const i of el.querySelectorAll('input,select')) i.disabled = tip; }
        const line = f.querySelector('#f-spot'), q = line && C.parseXY(fd.xy);
        if (!line) return;
        const v = q && villageAt(q), near1 = q && near(q)[0], has = q && spot(q);
        line.textContent = !q ? '' : v ? t('nv.built', { name: v.player || '' }) : has && !claimTakes(stateOf(has)) ? t('nv.already', { name: mname(has.for) }) : near1 ? t('nv.far', { n: N(Math.round(near1.d * 10) / 10) }) : '';
        line.classList.toggle('err', !!(v || has && !claimTakes(stateOf(has))));
      },
      async onSubmit(fd) {
        const data = { type: fd.type, note: fd.note.trim() }, until = fd.until ? C.fromLocalInput(fd.until, tz()) : 0;
        if (c) { await patch('claims', c, { ...data, ...(until ? { until } : {}) }, true); return void toast(t('nv.saved')); }
        const q = place(fd.xy), old = spot(q), v = villageAt(q);
        if (v) throw new Error(t('nv.built', { name: v.player || '' }));
        const mine = fd.for === 'me', who = mine ? fd.forMember || S.me : '';
        if (old && !claimTakes(stateOf(old))) throw new Error(t('nv.already', { name: mname(old.for) }));
        if (old && !mine) throw new Error(t('err.spotTaken'));
        // Op een vrije of verlopen plek neem je de bestaande melding over.
        if (old) await patch('claims', old, { for: who, until }, true);
        else await add('claims', { x: q.x, y: q.y, ...data, for: who, ...(mine ? { until } : {}) }, claimId(q), true);
        toast(t(mine ? 'toast.spotReserved' : 'toast.tipShared'));
      }
    });
  }
  // De kolonisten zijn weg: vertrekdorp en aankomst, met de looptijd uit het volk van het lid.
  function goForm(c) {
    const m = person(c.for) || meInfo(), from = near(c, m.vills), report = v => list('troops').find(r => r.memberId === m.id && r.x === v.x && r.y === v.y);
    const secOf = v => settlerSec(v, c, m.tribe, report(v)?.ts ?? (Number(m.ts) || 0), settings().worldSpeed || 1);
    let touched = !!c.sent;
    const guess = v => at(serverNow() + secOf(v) * 1000 + 59999);
    openForm({
      title: t('nv.goT', { xy: xy(c.x, c.y) }), submit: t('nv.go'),
      body: `${from.length ? fld('f-from', t('nv.from'), `<select id="f-from" name="from">${from.map(({ v, d }) => opt(v.x + '|' + v.y, `${v.name || t('common.village')} ${xy(v.x, v.y)} · ${t('nv.fields', { n: N(Math.round(d * 10) / 10) })}`, c.fx != null ? c.fx + '|' + c.fy : from[0].v.x + '|' + from[0].v.y)).join('')}</select>`) : ''}
        <p class="muted small" id="f-trip"></p>
        ${fld('f-eta', t('nv.etaF'), `<input id="f-eta" name="eta" type="datetime-local" required value="${c.sent ? at(c.eta) : from.length ? guess(from[0].v) : ''}">`, t('nv.etaHint'))}`,
      onInput(fd, f) {
        const hit = from.find(r => r.v.x + '|' + r.v.y === fd.from), sec = hit ? secOf(hit.v) : 0, el = f.querySelector('#f-eta');
        if (document.activeElement === el) touched = true;
        f.querySelector('#f-trip').textContent = sec ? t('nv.trip', { dur: C.fmtDuration(sec) }) : '';
        if (sec && !touched) el.value = guess(hit.v);
      },
      async onSubmit(fd) {
        const hit = from.find(r => r.v.x + '|' + r.v.y === fd.from), eta = C.fromLocalInput(fd.eta, tz());
        await patch('claims', c, { sent: true, eta, ...(hit ? { fromName: hit.v.name || '', fx: hit.v.x, fy: hit.v.y } : {}) }, true);
        toast(t('nv.gone'));
      }
    });
  }
  const change = async (el, data, message) => {
    const c = doc('claims', el.dataset.id);
    if (!c) return;
    el.disabled = true;
    try { await patch('claims', c, data); if (message) toast(t(message)); } catch { el.disabled = false; }
  };
  const week = () => serverNow() + CLAIM_DAYS * DAY;
  A['settle-new'] = el => form(null, el.dataset.x ? { x: Number(el.dataset.x), y: Number(el.dataset.y) } : null);
  A['settle-edit'] = el => form(doc('claims', el.dataset.id));
  A['settle-take'] = el => change(el, { for: S.me, until: week() }, 'toast.claimYours');
  A['settle-extend'] = el => change(el, { until: week() }, 'nv.extended');
  A['settle-go'] = el => goForm(doc('claims', el.dataset.id));
  A['settle-stay'] = el => change(el, { sent: false, until: week() }, 'nv.saved');
  // Een tip van een ander lid blijft staan als je hem vrijgeeft. Een eigen claim verdwijnt.
  A['settle-drop'] = el => {
    const c = doc('claims', el.dataset.id);
    if (!c) return;
    if (c.for && c.by !== c.for && claimOpen(stateOf(c))) return change(el, { for: '' }, 'toast.claimFree');
    return remove('claims', c, c.for ? t('del.claimFree') : undefined);
  };

  // Voor Nu te doen: een claim die binnen een dag verloopt, of waar iemand anders al staat.
  function feed() {
    const now = serverNow(), item = (title, c, ms, small) => ({ ic: 'kaart', href: '#kaart/dorpen', title, sub: xy(c.x, c.y), t: ms, small });
    return all().filter(r => r.mine).flatMap(({ c, state }) => state === 'taken' && (c.upd || c.at) > now - 14 * DAY ? [item(t('nv.feedTaken', { xy: xy(c.x, c.y) }), c, now, t('dash.review'))]
      : state === 'over' ? [item(t('nv.feedOver', { xy: xy(c.x, c.y) }), c, now, t('dash.review'))]
      : state === 'claimed' && c.until && c.until < now + DAY ? [item(t('nv.feedSoon', { xy: xy(c.x, c.y) }), c, c.until, minute(c.until))] : []);
  }
  return { html, panel, tile, mark, feed, live, spot, stateOf };
}
