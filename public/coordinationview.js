import { availableAt, optimizeDepartures } from './coordination.js';
import { csv, download } from './export.js';
import { toLocalInput, fmtDuration, shipment } from './calc.js';
import { t } from './i18n.js';

export function installCoordination({ S,A,esc,N,icon,list,doc,members,mname,settings,tz,when,xy,openForm,fld,opt,partTimes,todayStr }) {
  const clock = ms => ms ? toLocalInput(ms,tz()).replace('T',' ') : '';
  const labels = (...keys) => keys.map(k=>t(k));
  const sent = p => t(p.received ? 'common.inside' : p.sent ? 'common.sent' : 'plan.undo');
  const res = ['wood','clay','iron','crop'];
  const stock = d => res.map(k=>d[k] || 0);
  const destination = d => d?.x == null ? '' : xy(d.x,d.y);
  const writes = {
    ops() {
      const rows = [labels('op.name','common.player','common.from','op.targetXY','form.wave','common.depart','op.landingAt','def.ts','form.status')];
      for (const p of list('ops_part')) {
        const o = doc('ops',p.opId);
        if (!o) continue;
        const {send,landing} = partTimes(o,p);
        rows.push([o.name,mname(p.memberId),xy(p.fx,p.fy),xy(o.tx,o.ty),p.wave,clock(send),clock(landing),p.ts || 0,sent(p)]);
      }
      return rows;
    },
    incoming() {
      return [labels('common.player','tools.targetXY','form.attacker','common.from','form.arrival','form.waves','form.needPts','form.needCrop','form.status'),
        ...list('defense').map(d=>[mname(d.memberId),destination(d),d.attacker,d.ax == null ? '' : xy(d.ax,d.ay),clock(d.arrival),d.waves || 1,d.needDef,d.needCrop,d.status])];
    },
    defense() {
      return [labels('common.player','common.from','tools.targetXY','common.depart','form.arrival','common.defenders','res.crop','form.status'),
        ...list('defense_resp').map(r=>[mname(r.memberId),xy(r.fx,r.fy),destination(doc('defense',r.callId)),clock(r.sendAt),clock(r.eta),r.units,r.crop,sent(r)])];
    },
    shipments() {
      const byId = new Map(members().map(m=>[m.id,m]));
      const rows = [labels('common.player','common.from','op.targetXY','form.arrival',...res.map(k=>'res.'+k),'form.status')];
      for (const p of list('respledge')) {
        const r = doc('resreq',p.reqId);
        if (!r) continue;
        const trip = shipment(r,p,byId.get(p.memberId)?.tribe,settings().worldSpeed);
        rows.push([mname(p.memberId),p.fx == null ? '' : xy(p.fx,p.fy),destination(r),clock(trip?.eta),...stock(p),sent(p)]);
      }
      return rows;
    },
    merchants() {
      const rows = [labels('common.player','op.targetXY','form.arrival',...res.map(k=>'res.'+k),'prov.time')];
      for (const r of [...list('resreq'),...list('supply')]) {
        for (const a of r.provision?.incoming || []) rows.push([a.player,destination(r),clock(a.arrival),...stock(a),clock(r.provision.at)]);
      }
      return rows;
    },
    farms() {
      const rows = [labels('farm.list','farm.target','farm.loot','farm.capacity','farm.cost','farm.time','form.status')];
      for (const l of list('farms').filter(l=>l.by===S.me && !S.dual)) {
        for (const [x,y,loot,capacity,cost,time,result] of l.rows) {
          rows.push([l.name,xy(x,y),loot,capacity,cost,clock(time),result && t('farm.'+result)]);
        }
      }
      return rows;
    },
    plans() {
      const rows = [labels('op.name','common.from','op.targetXY','common.depart','op.landingAt','form.status')];
      for (const p of list('plans')) for (const d of p.departures.filter(r=>r.who===S.me)) {
        rows.push([p.name,xy(d.fx,d.fy),destination(p),clock(p.landing-d.exact*1000),clock(p.landing),sent(d)]);
      }
      return rows;
    }
  };
  const views = {
    aanvallen:{ops:'nav.attacks'}, groepen:{plans:'nav.plans'}, farmlijsten:{farms:'nav.farms'},
    verdediging:{incoming:'th.title',defense:'labels.defense_resp'},
    grondstoffen:{shipments:'labels.respledge',merchants:'prov.incoming'}
  };
  function exportsButton() {
    return `<button type="button" class="btn small quiet" data-act="hq-csv">${icon('download')}CSV</button>`;
  }
  A['hq-csv'] = () => {
    const options = views[S.view];
    openForm({
      title:`CSV · ${t('farm.time')}`,
      body:fld('csv-kind',t('form.kind'),`<select id="csv-kind" name="kind">${Object.entries(options).map(([k,key])=>opt(k,t(key))).join('')}</select>`,t('coord.csv')),
      submit:'CSV ↓',
      onSubmit({kind}) {
        if (!Object.hasOwn(options,kind)) return false;
        const rows = writes[kind]();
        if (rows.length === 1) throw new Error(t('farm.noData'));
        download(`allytact-${kind}-${todayStr()}.csv`,csv(rows),'text/csv');
      }
    });
  };

  function availability(id,time) {
    const player = doc('members',id);
    const fits = availableAt(player?.activeHours,time,tz());
    if (fits == null) return '';
    return `<br><span class="tag ${fits?'grow':'alarm'}" title="${esc(player.activeHours)}">${t(fits?'coord.in':'coord.out')}</span>`;
  }
  A['ts-advice'] = () => openForm({
    title:t('coord.ts'),submit:'',
    body:`<p class="small">${t('coord.hint')}</p>
      ${fld('ts-max',t('coord.max'),`<select id="ts-max" name="extra">${[1,2,5,10,20].map(n=>opt(n,'+'+n,5)).join('')}</select>`)}
      <div id="ts-result" aria-live="polite"></div>`,
    onInput(fd,form) {
      const result = optimizeDepartures(list('ops'),list('ops_part'),S.me,settings().worldSpeed || 1,Number(fd.extra));
      const box = form.querySelector('#ts-result');
      if (!result) { box.textContent=t('coord.none'); return; }
      const {span,optimized,cost,rows} = result;
      box.innerHTML = `<div class="calc">${t('coord.window',{before:fmtDuration(span/1000),after:fmtDuration(optimized/1000),cost:N(cost)})}</div>
        ${rows.map(r=>`<div class="task"><span class="tag dim">${esc(r.from)}</span><span><b>${esc(r.name)}</b>
          <small>${esc(when(r.start))} → ${esc(when(r.proposed))}</small>${availability(S.me,r.proposed)}</span>
          <strong>${r.current} → ${r.level}${r.fixed?' *':''}</strong></div>`).join('')}
        ${rows.some(r=>r.fixed) ? `<p class="muted small">${t('coord.fixed')}</p>` : ''}`;
    }
  });
  return {exportsButton,availability};
}
