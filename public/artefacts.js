// Artefactplanner: welke artefacten waar liggen, wie ze houdt, wie van ons het dichtst bij zit en
// wie de verovering voorbereidt. Plakken uit de schatkamer of met de hand; Natarendorpen uit de kaart.
// Veroveren doet de speler zelf in het spel.
import * as C from './calc.js';
import { t, labeled } from './i18n.js';
import { ARTEFACT_SIZES, ARTEFACT_EFFECTS, ARTEFACT_STATUS } from './policy.js';

// Regels met coördinaten uit een geplakte lijst: de tekst ervoor wordt de naam.
export function parseArtefacts(text) {
  const out = [], seen = new Set();
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/[‎‏‪-‮]/g, '').trim();
    const m = /\(?\s*(-?\d{1,3})\s*\|\s*(-?\d{1,3})\s*\)?/.exec(line.replace(/[−–]/g, '-'));
    if (!m) continue;
    const x = Number(m[1]), y = Number(m[2]);
    if (Math.abs(x) > 200 || Math.abs(y) > 200 || seen.has(x + '|' + y)) continue;
    seen.add(x + '|' + y);
    const name = line.slice(0, m.index).replace(/[\t|·]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    out.push({ name, x, y });
  }
  return out;
}

export function installArtefacts(x) {
  const { S, A, esc, N, list, doc, add, patch, remove, canCreate, canEdit, members, mname, settings, relations, mapGo, xy, openForm, fld, opt, toast, opForm, game, avatar } = x;
  const SIZE = labeled('artsize'), EFFECT = labeled('arteff'), STATUS = labeled('artstat');
  let filter = '';
  x.CHG['art-filter'] = el => { filter = el.value; x.render(); document.getElementById('art-filter')?.focus({preventScroll:true}); };
  const own = () => Number(settings().aid) || 0;
  const holder = a => S.idx?.byXY.get(a.x + '|' + a.y) || null;
  const nearestMember = a => {
    let best = null;
    for (const m of members()) for (const v of m.vills) { const d = C.dist(v, a); if (!best || d < best.d) best = { d, m, v }; }
    return best;
  };
  const statusTag = s => `<span class="tag ${s === 'veroverd' ? 'grow' : s === 'gepland' ? '' : 'dim'}">${esc(STATUS[s] || s)}</span>`;
  function rowHTML(a) {
    const v = holder(a), near = nearestMember(a), rel = v ? relations()(v) : null;
    const who = v ? `${esc(v.player)}${v.tag ? ' [' + esc(v.tag) + ']' : ''}${rel === 'natar' ? '' : rel === 'ours' || rel === 'me' ? ` <span class="tag ally">${t('world.ours')}</span>` : ''}` : `<span class="muted">${t('art.noVillage')}</span>`;
    return `<tr class="${a.status === 'veroverd' ? 'mine' : ''}"><td><b>${esc(a.name || EFFECT[a.effect] || t('art.one'))}</b><br><span class="tag">${esc(SIZE[a.size] || '')}</span>${a.effect ? ` <span class="tag dim">${esc(EFFECT[a.effect])}</span>` : ''}</td>
      <td>${esc(v?.name || a.vName || '')} ${mapGo(a.x, a.y)}<br><span class="small">${who}</span></td>
      <td>${near ? `${esc(near.m.name)}<br><span class="muted small">${t('art.fields', { n: C.fmtDec(near.d) })} · ${esc(near.v.name || xy(near.v.x, near.v.y))}</span>` : '–'}</td>
      <td>${a.assignee ? `<div class="who">${avatar(mname(a.assignee))}${esc(mname(a.assignee))}</div>` : `<span class="muted">${t('art.nobody')}</span>`}<br>${statusTag(a.status)}${a.note ? `<br><span class="muted small">${esc(a.note)}</span>` : ''}</td>
      <td class="r">${game('tile', a.x, a.y)}${canCreate('ops') && a.status !== 'veroverd' ? `<button class="btn small" type="button" data-act="art-op" data-id="${a.id}">${t('art.plan')}</button>` : ''}${canEdit('artefacts', a) ? `<button class="btn small" type="button" data-act="art-edit" data-id="${a.id}">${t('action.edit')}</button><button class="btn small quiet" type="button" data-act="art-del" data-id="${a.id}">${t('action.delete')}</button>` : ''}</td></tr>`;
  }
  // Natarendorpen dicht bij de alliantie: daar liggen artefacten zodra ze verschijnen.
  function natars() {
    if (!S.idx) return [];
    const ours = members().flatMap(m => m.vills);
    if (!ours.length) return [];
    const listed = new Set(list('artefacts').map(a => a.x + '|' + a.y));
    const out = [];
    for (const v of S.idx.byXY.values()) {
      if (v.tid !== 5 || listed.has(v.x + '|' + v.y)) continue;
      let d = Infinity;
      for (const o of ours) d = Math.min(d, C.dist(o, v));
      out.push({ v, d });
    }
    return out.sort((a, b) => a.d - b.d).slice(0, 8);
  }
  function html() {
    const all = list('artefacts');
    if (!all.length && !canCreate('artefacts')) return '';
    const rows = all.filter(a => !filter || (filter === 'mine' ? a.assignee === S.me : a.status === filter))
      .sort((a, b) => ARTEFACT_STATUS.indexOf(a.status) - ARTEFACT_STATUS.indexOf(b.status) || ARTEFACT_SIZES.indexOf(b.size) - ARTEFACT_SIZES.indexOf(a.size));
    const nat = canCreate('artefacts') ? natars() : [];
    return `<div class="section-title"><h2>${t('art.title')}</h2>${canCreate('artefacts') ? `<div class="row"><button class="btn small primary" type="button" data-act="art-paste">${t('art.paste')}</button><button class="btn small" type="button" data-act="art-new">${t('art.new')}</button></div>` : ''}</div>
      <p class="muted">${t('art.lead')}</p>
      <div class="row"><label>${t('form.status')} <select id="art-filter" data-chg="art-filter">${opt('',t('th.all'),filter)}${opt('mine',t('agenda.mine'),filter)}${ARTEFACT_STATUS.map(k=>opt(k,STATUS[k],filter)).join('')}</select></label><small>${rows.length} / ${all.length}</small></div>
      ${rows.length ? `<div class="panel" style="margin-top:12px"><div class="tbl"><table class="stack"><thead><tr><th>${t('art.one')}</th><th>${t('art.village')}</th><th>${t('art.closest')}</th><th>${t('art.who')}</th><th></th></tr></thead><tbody>${rows.map(rowHTML).join('')}</tbody></table></div></div>` : all.length ? `<p>${t('th.noResults')}</p>`
        : `<div class="empty" style="margin-top:12px"><b>${t('art.emptyH')}</b>${t('art.emptyP')}</div>`}
      ${nat.length ? `<details class="panel" style="margin-top:12px"><summary><b>${t('art.natars')}</b> <span class="muted small">${t('art.natarsP')}</span></summary><div class="tbl" style="margin-top:8px"><table class="stack"><tbody>${nat.map(({ v, d }) => `<tr><td>${esc(v.name)} ${mapGo(v.x, v.y)}</td><td class="r num">${N(v.pop)} ${t('map.popShort')}</td><td class="r num">${t('art.fields', { n: C.fmtDec(d) })}</td><td class="r"><button class="btn small" type="button" data-act="art-new" data-x="${v.x}" data-y="${v.y}">${t('art.add')}</button></td></tr>`).join('')}</tbody></table></div></details>` : ''}`;
  }
  function form(a, preset = {}) {
    const ms = members();
    const p = a || preset;
    openForm({
      title: a ? t('art.edit') : t('art.new'),
      body: `<p class="note small">${t('art.rule')}</p>
        ${fld('f-name', t('art.name'), `<input id="f-name" name="name" maxlength="60" required value="${esc(p.name || '')}" placeholder="${t('art.namePh')}">`)}
        <div class="fgrid">${fld('f-txy', t('art.village'), `<input id="f-txy" name="txy" required placeholder="x|y" value="${p.x != null ? p.x + '|' + p.y : ''}">`, '<span id="f-tname"></span>')}
        ${fld('f-size', t('art.size'), `<select id="f-size" name="size">${ARTEFACT_SIZES.map(k => opt(k, SIZE[k], p.size || 'klein')).join('')}</select>`)}
        ${fld('f-effect', t('art.effect'), `<select id="f-effect" name="effect">${opt('',t('common.unknown'),p.effect || '')}${ARTEFACT_EFFECTS.map(k => opt(k, EFFECT[k], p.effect)).join('')}</select>`)}
        ${fld('f-status', t('form.status'), `<select id="f-status" name="status">${ARTEFACT_STATUS.map(k => opt(k, STATUS[k], p.status || 'open')).join('')}</select>`)}
        ${fld('f-who', t('art.who'), `<select id="f-who" name="assignee">${opt('', t('art.nobody'), p.assignee || '')}${ms.map(m => opt(m.id, m.name, p.assignee || '')).join('')}</select>`)}</div>
        ${fld('f-note', t('form.note'), `<textarea id="f-note" name="note" rows="2" maxlength="300">${esc(p.note || '')}</textarea>`)}`,
      onInput(fd, f) {
        const c = C.parseXY(fd.txy), v = c && S.idx?.byXY.get(c.x + '|' + c.y);
        f.querySelector('#f-tname').textContent = v ? v.name + ' · ' + v.player + (v.tag ? ' · ' + v.tag : '') : '';
      },
      async onSubmit(fd) {
        const c = C.parseXY(fd.txy);
        if (!c) throw new Error(t('intel.needXY'));
        const v = S.idx?.byXY.get(c.x + '|' + c.y);
        const data = { name: fd.name.trim(), x: c.x, y: c.y, vName: v?.name || p.vName || '', player: v?.player || '', size: fd.size, effect: fd.effect || null, status: fd.status, assignee: fd.assignee || '', note: fd.note?.trim() || '' };
        if (a) await patch('artefacts', a, data, true); else await add('artefacts', data, null, true);
        toast(t('art.saved'));
      }
    });
  }
  function pasteForm() {
    function fresh(text) {
      const taken = new Set(list('artefacts').map(a => a.x + '|' + a.y));
      return parseArtefacts(text).filter(r => !taken.has(r.x + '|' + r.y));
    }
    openForm({
      title: t('art.paste'),
      submit: t('art.import'),
      body: `<p class="note small">${t('art.pasteHint')}</p>${fld('f-text', t('art.pasteLabel'), `<textarea id="f-text" name="text" rows="9" required></textarea>`)}
        <div class="fgrid">${fld('art-size', t('art.size'), `<select id="art-size" name="size">${ARTEFACT_SIZES.map(k=>opt(k,SIZE[k])).join('')}</select>`)}
        ${fld('art-effect', t('art.effect'), `<select id="art-effect" name="effect">${opt('',t('common.unknown'))}${ARTEFACT_EFFECTS.map(k=>opt(k,EFFECT[k])).join('')}</select>`)}</div>
        <div class="calc" id="f-calc" role="status"></div>`,
      onInput(fd, f) {
        const found = fresh(fd.text);
        f.querySelector('#f-calc').textContent = found.length > 100 ? t('coord.batch') : !found.length ?
          (fd.text.trim() ? t('art.noneFound') : '') : t('art.found', { n: found.length }) + ' ' +
          found.slice(0,5).map(r=>`${r.name} ${xy(r.x,r.y)}`).join(' · ');
      },
      async onSubmit(fd) {
        const found = fresh(fd.text);
        if (!found.length) throw new Error(t('art.noneFound'));
        if (found.length > 100) throw new Error(t('coord.batch'));
        const imports = found.map(r => {
          const v = S.idx?.byXY.get(r.x + '|' + r.y);
          return {op:'set',col:'artefacts',data:{ name: r.name || v?.name || t('art.one'), x: r.x, y: r.y, vName: v?.name || '', player: v?.player || '', size: fd.size, effect: fd.effect || null, status: 'open', assignee: '', note: '' }};
        });
        filter = '';
        await x.write(imports,true);
        toast(t('art.imported', { n: found.length }));
      }
    });
  }
  A['art-new'] = el => form(null, el?.dataset?.x != null ? { x: Number(el.dataset.x), y: Number(el.dataset.y), name: '' } : {});
  A['art-paste'] = () => pasteForm();
  A['art-edit'] = el => form(doc('artefacts', el.dataset.id));
  A['art-del'] = el => remove('artefacts', doc('artefacts', el.dataset.id));
  A['art-op'] = el => { const a = doc('artefacts', el.dataset.id); if (a) opForm(null, { x: a.x, y: a.y, name: (a.name || t('art.one')).slice(0, 40) }); };
  return { html, own, shown: () => canCreate('artefacts') || list('artefacts').length > 0 };
}
