import { t } from './i18n.js';
import { parseXY, toLocalInput, fromLocalInput, fmtDuration, dist, estimateTrip } from './calc.js';

// Kleine plannen zijn geen alliantieoperaties: alleen de opgegeven profielen
// synchroniseren het plan. Naar een openbare operatie kopiëren vergt een nieuw formulier.
export function installPlans({ S, V, A, $, esc, icon, list, doc, add, patch, remove, members, mname,
  meInfo, settings, tz, when, cd, xy, mapGo, openForm, fld, canCreate, opForm, villageSelect,
  pickVillage, unitSelect, unitOf, timingFields, tsInput, confirmBox, exportsButton }) {
  const plans = () => list('plans').sort((a,b) => a.landing - b.landing);
  const myTrip = p => p.departures.find(d => d.who === S.me);
  const start = (p,d) => p.landing - d.exact*1000;
  const action = (act,key,p,style='') => `<button class="btn small ${style}" type="button" data-act="plan-${act}" data-id="${esc(p.id)}">${t(key)}</button>`;
  const current = el => doc('plans', el.dataset.id);
  const group = p => [p.by,...p.players];
  const ahead = p => p.landing > Date.now();

  function card(p) {
    const live = ahead(p), own = p.by === S.me, mine = myTrip(p);
    const names = group(p).map(id => esc(mname(id))).join(', ');
    const trips = [...p.departures].sort((a,b) => b.exact-a.exact);
    return `<article class="panel stack-sm">
      <div class="section-title"><h3>${esc(p.name)} ${mapGo(p.x,p.y)}</h3>
        <span class="tag dim">${t('op.landing',{when:esc(when(p.landing))})}</span></div>
      <p class="muted small">${p.players.length ? t('plan.shared',{names}) : t('plan.solo')}</p>
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      ${trips.length ? `<div class="tbl"><table class="stack"><thead><tr>
        <th>${t('common.player')}</th><th>${t('common.from')}</th><th>${t('common.travel')}</th><th>${t('common.depart')}</th><th>${t('form.status')}</th></tr></thead>
        <tbody>${trips.map(d => `<tr class="${d.who === S.me ? 'mine' : ''}"><td>${esc(mname(d.who))}</td><td>${mapGo(d.fx,d.fy)}</td>
          <td class="num">${fmtDuration(d.exact)}</td><td class="num">${esc(when(start(p,d)))}</td>
          <td>${d.sent ? `<span class="tag grow">${t('common.sent')}</span>` : cd(start(p,d),t('common.late'))}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="row">
        ${live && !mine?.sent ? action('trip',mine?'plan.editTrip':'plan.join',p,'primary') : ''}
        ${live && mine ? action('sent',mine.sent?'plan.undo':'action.sent',p) + action('withdraw','plan.withdraw',p,'quiet') : ''}
        ${own && live ? action('edit','action.edit',p) : ''}
        ${action('repeat','plan.repeat',p)}
        ${canCreate('ops') && live ? action('publish','plan.publish',p) : ''}
        ${own ? action('delete','action.delete',p,'quiet') : ''}
      </div></article>`;
  }

  V.groepen = () => {
    const rows = plans(), live = rows.filter(ahead), past = rows.filter(p => !ahead(p)).reverse();
    return `<section class="band"><div class="wrap"><div class="head"><h1>${t('nav.plans')}</h1>
      <button type="button" class="btn primary" data-act="plan-new">${icon('plus')}${t('plan.new')}</button>
      ${exportsButton()}<p>${t('plan.lead')}</p></div>
      <div class="stack-sm">${live.map(card).join('') || `<div class="empty"><b>${t('plan.empty')}</b>${t('plan.hint')}</div>`}</div>
      ${past.length ? `<details data-key="old-plans"><summary class="btn quiet">${t('op.past',{n:past.length})}</summary>
        <div class="stack-sm">${past.map(card).join('')}</div></details>` : ''}
      </div></section>`;
  };

  function edit(p, repeat=false) {
    const chosen = p ? group(p) : [];
    const update = p && !repeat;
    const fixed = update && p.departures.length;
    const choices = members().filter(m => m.id !== S.me && m.approved && !m.managed);
    openForm({
      title:t(update?'action.edit':'plan.new'),
      body:`${fld('plan-name',t('op.name'),`<input id="plan-name" name="name" maxlength="40" required value="${esc(p?.name)}">`)}
        <div class="fgrid">${fld('plan-pos',t('op.targetXY'),`<input name="target" id="plan-pos" placeholder="x|y" required value="${p ? p.x+'|'+p.y : ''}" ${fixed?'readonly':''}>`)}
        ${fld('plan-time',t('op.landingAt'),`<input type="datetime-local" id="plan-time" name="landing" step="1" required value="${update ? toLocalInput(p.landing,tz()) : ''}" ${fixed?'readonly':''}>`,t(fixed?'plan.locked':'op.landingHint'))}</div>
        ${fld('plan-note',t('op.instr'),`<textarea id="plan-note" name="note" rows="2" maxlength="500">${esc(update ? p.note : '')}</textarea>`)}
        <fieldset class="plan-choices"><legend>${t('plan.who')}</legend><p class="muted small">${t('plan.hint')}</p>
        <div>${choices.map(m => `<label class="check"><input type="checkbox" name="players" value="${esc(m.id)}" ${chosen.includes(m.id)?'checked':''}>${esc(m.name)}</label>`).join('')}</div></fieldset>`,
      async onSubmit(fd,form) {
        const pos = parseXY(fd.target), landing = fromLocalInput(fd.landing,tz());
        if (!pos) throw new Error(t('err.needTargetXY'));
        if (!(landing > Date.now())) throw new Error(t('err.landingFuture'));
        const players = new FormData(form).getAll('players');
        const data = {...pos,landing,players,name:fd.name.trim(),note:fd.note.trim()};
        if (update) {
          if (p.departures.some(d => d.who !== p.by && !players.includes(d.who))
            && !await confirmBox(t('action.edit'), t('plan.removeTrips'), t('action.save'))) return false;
          await patch('plans',p,data,true);
        } else await add('plans',data,null,true);
      }
    });
  }

  function trip(p) {
    const mine = myTrip(p), info = meInfo();
    const from = info.vills.find(v => v.x === mine?.fx && v.y === mine?.fy);
    function calculate(fd) {
      const v = pickVillage(fd,'from'), u = unitOf(fd);
      if (!v || !Number.isFinite(u.speed) || !dist(v,p)) return null;
      const exact = estimateTrip(dist(v,p),{...u,ts:Number(fd.ts)},settings().worldSpeed || 1);
      return exact > 0 ? {fx:v.x,fy:v.y,exact,sent:false} : null;
    }
    openForm({
      title:p.name,
      body:`<p>${xy(p.x,p.y)} · ${esc(when(p.landing))}</p><div class="fgrid">
        ${fld('f-from',t('tools.from'),villageSelect('from',info.vills,from && `${from.x}|${from.y}|${from.name || ''}`))}
        ${fld('plan-origin',t('tools.fromXY'),`<input id="plan-origin" name="fromXY" placeholder="x|y" value="${mine && !from ? mine.fx+'|'+mine.fy : ''}">`)}</div>
        <div class="fgrid">${fld('f-unit',t('def.slowest'),unitSelect())}${fld('f-ts',t('def.ts'),tsInput(info.ts))}</div>
        ${timingFields(mine?.exact)}<p class="calc" id="plan-start" aria-live="polite"></p>`,
      onInput(fd,form) {
        const d = calculate(fd);
        $('#plan-start',form).textContent = d ? `${fmtDuration(d.exact)} · ${t('common.depart')}: ${when(start(p,d))}` : t('err.needTargetXY');
      },
      async onSubmit(fd) {
        const commitment = calculate(fd);
        if (!commitment) throw new Error(t('plan.check'));
        if (start(p,commitment) < Date.now()) throw new Error(t('common.late'));
        await patch('plans',p,{commitment},true);
      }
    });
  }

  A['plan-new'] = el => edit(el.dataset.x == null ? null : {x:+el.dataset.x,y:+el.dataset.y,players:[],by:S.me},true);
  A['plan-edit'] = el => edit(current(el));
  A['plan-repeat'] = el => edit(current(el),true);
  A['plan-trip'] = el => trip(current(el));
  A['plan-sent'] = el => {
    const p = current(el), d = myTrip(p);
    return patch('plans',p,{commitment:{...d,sent:!d.sent}},true);
  };
  A['plan-withdraw'] = async el => {
    if (await confirmBox(t('plan.withdraw'),t('plan.withdrawNote'),t('plan.withdraw'))) await patch('plans',current(el),{commitment:null},true);
  };
  A['plan-delete'] = el => remove('plans',current(el));
  A['plan-publish'] = el => opForm(null,current(el));
  function feed() {
    return plans().filter(ahead).flatMap(p => {
      const d = myTrip(p);
      return !d || d.sent ? [] : [{ic:'groepen',href:'#groepen',t:start(p,d),title:p.name,sub:xy(d.fx,d.fy)+' → '+xy(p.x,p.y),small:t('common.depart')}];
    });
  }
  return {feed};
}
