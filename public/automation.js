import * as C from './calc.js';
import { rosterPlan } from './insights.js';
import { COMMAND } from './policy.js';
import { unitArt } from './unit-art.js';
import { t, tn } from './i18n.js';

export function installAutomation({S,V,A,CHG,$,$$,store,esc,icon,N,list,doc,role,me,isLead,settings,members,meInfo,mname,tz,cd,when,xy,todayStr,dateLabel,
  add,write,openForm,fld,opt,toast,render,openDefense,openOps,openReqs,partTimes,myTasks,pending,button,head,section,empty,link,timeline,ready,names,canEdit,remove,eligible,completed}) {
  const tag = () => settings().tag?.toLowerCase();
  const linked = () => settings().aid || meInfo().player?.aid || [...(S.idx?.byAid.values() || [])].find(a => a.tag.toLowerCase()===tag())?.aid;
  const roster = aid => rosterPlan(S.world?.villages || [],Number(aid),list('members'));
  const position = v => `<a href="#kaart" data-act="goto" data-x="${Number(v.x)}" data-y="${Number(v.y)}">${xy(v.x,v.y)}</a>`;
  const delta = n => n == null ? '–' : (n>0?'+':'')+N(n);
  const marker = n => `<span class="tag ${n>0?'ally':n<0?'alarm':'dim'}">${delta(n)}</span>`;
  const hr = 3600000;
  const remind = key => 'melding.'+S.me+'.'+key;

  A['import-roster'] = () => {
    const alliances = [...(S.idx?.byAid.values() || [])].filter(a => a.tag).sort((a,b) => a.tag.localeCompare(b.tag));
    if (!alliances.length) return toast(t('err.noAlliances'),'err');
    const chosen = linked();
    const s = settings();
    let preview, current;
    openForm({title:t('auto.importTitle'),submit:t('auto.saveSel'),body:
      fld('f-alliance',t('auto.allyOnWorld'),`<select id="f-alliance" name="aid">${opt('',t('auto.chooseAlly'),chosen)}${alliances.map(a => opt(a.aid,t('auto.allyOpt',{tag:a.tag,n:a.players.size,aid:a.aid}),chosen)).join('')}</select>`)+
      `<p class="note small">${t('auto.keep')}</p>
      <div id="roster-preview"></div>
      <label class="check"><input type="checkbox" name="auto" ${s.autoRoster?'checked':''}>${t('auto.future')}</label>
      <p class="muted small">${t('auto.idNote')}</p>`,
      onInput(fd) {
        const area = $('#roster-preview');
        if (current !== fd.aid) {
          current = fd.aid;
          preview = roster(current);
          area.innerHTML = current ? `<p><b>${t('auto.missing',{n:preview.length})}</b></p><div class="checklist-scroll">${preview.map((r,i) => `<label class="check"><input type="checkbox" name="pick" value="${i}" checked>${esc(r.name)} <span class="tag dim">${r.op.id?t('auto.link'):t('auto.new')}</span></label>`).join('')}</div>` : '';
        }
        for (const el of $$('input',area)) {
          el.disabled=!!fd.auto;
          if (fd.auto) el.checked=true;
        }
      },
      async onSubmit(fd,f) {
        const aid = Number(fd.aid);
        if (!S.idx.byAid.has(aid)) throw new Error(t('err.needAlly'));
        const ops = preview.filter((r,i) => fd.auto || new FormData(f).getAll('pick').includes(String(i))).map(r => r.op);
        ops.push({op:'merge',col:'settings',id:'alliance',ifV:s._v,data:{aid,autoRoster:!!fd.auto}});
        await write(ops,true);
        toast(t('toast.linkedPlayers',{n:ops.length-1}));
        location.hash='leden';
      }});
  };

  function situation() {
    const ms = members(), aid = settings().aid, ids = new Set(ms.map(m=>Number(m.uid)).filter(Boolean));
    const own = (S.world?.changes || []).filter(c => ids.has(c.uid) || ids.has(c.otherUid) || (aid && (aid===c.aid || aid===c.otherAid)));
    const moved = S.idx && aid ? ms.filter(m => m.uid && m.player && m.player.aid!==aid) : [];
    const missing = S.idx ? ms.filter(m => m.uid && !m.player) : [];
    const unlinked = S.idx && aid ? roster(aid) : [];
    const conflicts = list('claims').map(c=>({...c,player:S.idx?.byXY.get(c.x+'|'+c.y)?.player})).filter(c=>c.player);
    const rising = ms.filter(m=>m.g?.d1!=null);
    const growth = rising.length ? rising.reduce((n,m)=>n+m.g.d1,0) : null;
    const available = list('troops').filter(ready);
    const gaps = COMMAND.includes(role()) ? ms.filter(m=>!available.some(r=>r.memberId===m.id)) : [];
    const due = myTasks().filter(task=>task.due && task.due<=todayStr());
    const unstayed = ms.filter(m=>m.status!=='actief' && !m.sitter);
    return {ms,own,moved,missing,unlinked,conflicts,growth,rising,gaps,due,unstayed};
  }
  function followUp(data) {
    const {moved,missing,unlinked,conflicts,gaps,due,unstayed} = data;
    const rows = [];
    const push = (view,title,values) => {
      if (values.length) rows.push({view,title,count:values.length,detail:values.join(', ')});
    };
    if (role()==='leider') {
      push('leden',t('auto.signups'),pending().map(m=>m.name));
      push('leden',t('auto.checkAlly'),moved.map(m=>m.name+' ('+(m.player.tag || t('auto.noAllyTag'))+')'));
      push('leden',t('auto.goneMap'),missing.map(m=>m.name));
      push('leden',t('auto.toLink'),unlinked.map(r=>r.name));
    }
    push('kaart',t('auto.spotBuilt'),conflicts.map(c=>xy(c.x,c.y)+' · '+c.player));
    push('prikbord',t('auto.tasksDue'),due.map(task=>task.title));
    push('troepen',t('auto.noFresh'),gaps.map(m=>m.name));
    if (isLead()) {
      push('leden',t('auto.awayNoSit'),unstayed.map(m=>m.name));
      push('leden/werving',t('auto.recruitFollow'),list('recruits').filter(r=>r.followup && r.followup<=todayStr() && !['ja','nee'].includes(r.status)).map(r=>r.name));
      push('diplomatie',t('auto.checkTreaties'),list('diplo').filter(r=>r.review && r.review<=todayStr()).map(r=>r.tag));
    }
    return rows;
  }
  function textFor(c) {
    if (c.type==='new') return t('auto.newVill',{name:c.name,village:c.village});
    if (c.type==='gone') return t('auto.goneVill',{name:c.name});
    if (c.type==='owner') return t('auto.ownerCh',{village:c.village,from:c.otherName,to:c.name});
    if (c.type==='name') return t('auto.nameCh',{from:c.otherName,to:c.name});
    return t('auto.tagCh',{name:c.name,from:c.otherTag || t('auto.noAllyTag'),to:c.tag || t('auto.noAllyTag')});
  }
  // Dagrapport van de eigen alliantie: tabblad onder Wereld.
  function reportHTML() {
    const data = situation(), {ms,own,growth,rising} = data, follow = followUp(data);
    const day = S.world?.day || S.world?.fetchedAt && C.toLocalInput(S.world.fetchedAt,tz()).slice(0,10);
    const total = ms.reduce((n,m)=>n+m.pop,0);
    const mapInfo = day ? t('auto.dayOf',{date:dateLabel(day),source:S.world.source,cmp:S.world.compareDay?t('auto.cmpWith',{date:dateLabel(S.world.compareDay)}):t('auto.cmpNext')}) : t('auto.noPublic');
    const rank = [...rising].sort((a,b) => b.g.d1-a.g.d1);
    const metric = (name,val) => `<div><small>${esc(name)}</small><b>${val}</b></div>`;
    return `<div class="head"><h2>${t('nav.report')}</h2>${isLead()?button('world-refresh',t('action.refreshMap')):''}${button('digest',icon('kopie')+t('auto.digest'),'primary')}<p>${esc(mapInfo)}</p></div>
      ${S.worldError && S.world ? `<p class="note">${esc(S.worldError)}</p>` : ''}
      ${role()==='leider' && S.idx ? `<div class="panel first-steps"><div><b>${settings().aid ? t('auto.linkedAlly',{tag:esc(S.idx.byAid.get(settings().aid)?.tag || '#'+settings().aid)}) : t('auto.linkAlly')}</b><p class="muted small">${settings().autoRoster?t('auto.autoOn'):t('auto.autoOff')}</p></div>${button('import-roster',t('mem.import'),'small')}</div>`:''}
      <div class="scoreline report-summary">${metric(t('auto.metricPop'),N(total))}${metric(t('auto.metricGrow'),delta(growth))}${metric(t('auto.metricMeas'),rising.length+' / '+ms.length)}${metric(t('auto.metricMap'),own.length)}</div>
      <div class="grid2"><div class="stack-sm">
        <div class="panel">${section(t('auto.follow'),button('reminders',icon('klok')+t('action.localAlerts'),'small'))}
          ${follow.map(i => `<a class="report-row" href="#${i.view}"><span><b>${esc(i.title)}</b><small>${esc(i.detail)}</small></span><span class="tag">${i.count}</span></a>`).join('') || empty(t('auto.noFlags'))}</div>
        <div class="panel">${section(t('auto.mapChanges'),link('kaart',t('nav.map')))}
          ${own.map(c=>`<div class="report-row"><span>${esc(textFor(c))}</span>${position(c)}</div>`).join('') || empty(t('auto.noChanges'),t('auto.needTwo'))}</div></div>
        <div class="panel">${section(t('auto.growPer'),link('leden',t('nav.members')))}
          ${rank.length ? `<div class="tbl"><table><thead><tr><th>${t('roles.lid')}</th><th>${t('dash.scorePop')}</th><th>${t('auto.day1')}</th><th>${t('auto.day3')}</th></tr></thead><tbody>
            ${rank.map(m=>`<tr class="click" tabindex="0" data-act="member" data-id="${m.id}"><td>${esc(m.name)}</td><td>${N(m.pop)}</td><td>${marker(m.g.d1)}</td><td>${marker(m.g.d3)}</td></tr>`).join('')}</tbody></table></div>`:empty(t('auto.needTwoGrow'),t('auto.keepTwo'))}
          <p class="muted small">${t('auto.growNote')}</p></div>
      </div>`;
  }
  function copyBox(title,text) {
    openForm({title,body:`<p class="note small">${t('auto.copyCheck')}</p><textarea id="copy-text" aria-label="${t('auto.msgAria')}" rows="10">${esc(text)}</textarea>`,submit:t('action.copyText'),
      async onSubmit() {
        const box=$('#copy-text'); box.select();
        try { await navigator.clipboard.writeText(box.value); toast(t('toast.textCopied')); }
        catch { throw new Error(t('err.copyCtrlC')); }
      }});
    $('#copy-text').select();
  }
  A.digest = () => {
    const {ms,growth} = situation();
    const lines = [t('auto.digestHead',{name:settings().name,date:dateLabel(todayStr())}),t('auto.digestStats',{n:ms.length,v:ms.reduce((n,m)=>n+m.vills.length,0),pop:N(ms.reduce((n,m)=>n+m.pop,0)),growth:growth==null?'':t('auto.sinceY',{delta:delta(growth)})})];
    const plan = timeline().filter(i=>i.time>Date.now() && i.time<Date.now()+24*hr && (i.event || ['verdediging','aanvallen','grondstoffen'].includes(i.section) && !i.key.includes('-golf-') && !i.key.includes('-hulp-') && !i.key.includes('-levering-')));
    if (plan.length) lines.push('',t('auto.next24'),...plan.map(i=>when(i.time)+' · '+i.title+' · '+i.detail));
    const tasks = list('tasks').filter(task=>task.assignee==='iedereen' && !task.done && eligible(task).some(m=>!completed(task,m.id)) && (!task.due || task.due>=todayStr()));
    if (tasks.length) lines.push('',t('auto.forAll'),...tasks.map(task=>'• '+task.title+(task.due?' · '+dateLabel(task.due):'')));
    copyBox(t('auto.digest'),lines.join('\n'));
  };
  A['copy-call'] = el => {
    const d = doc('defense',el.dataset.id);
    const timely = list('defense_resp').filter(r=>r.callId===d.id && r.eta<=d.arrival && (r.sent || r.sendAt>=Date.now()));
    const missing=(key,amount)=>Math.max(0,amount-timely.reduce((n,r)=>n+(r[key]||0),0));
    const need = stillNeeded(d, list('defense_resp'));
    const text=[t('auto.defFor',{name:mname(d.memberId),place:d.vName || t('common.villageWord'),xy:xy(d.x,d.y)}),t('auto.arrive',{when:when(d.arrival)}),
      d.needDef || d.needUnits ? t('auto.callNeed',{n:N(need.left),what:need.points ? defLabel(need.vs) : t('common.defenders')}) : '',
      d.needCrop?t('auto.callCrop',{n:N(missing('crop',d.needCrop))}):'',d.note || '',t('auto.callAsk')].filter(Boolean).join('\n');
    copyBox(t('def.helpMsg'),text);
  };

  // Welke verdedigers een opgave bevat, met de basispunten tegen infanterie en cavalerie.
  function defenders(r, tribe) {
    if (!C.hasTroopDetail(r)) return '';
    const cls = C.UNIT_CLASS[tribe] || [], stats = C.UNIT_COMBAT[tribe] || [];
    let inf = 0, cav = 0;
    const chips = C.troopUnits(r).map((n, i) => {
      if (!n || !['inf','cav'].includes(cls[i])) return '';
      if (stats[i]) { inf += n * stats[i][1]; cav += n * stats[i][2]; }
      return `<span class="unit-inline" title="${esc(C.units(tribe)[i]?.[0] || '')}">${unitArt(tribe, i, 'unit-art unit-art-xs')}<b>${N(n)}</b></span>`;
    }).join('');
    return chips ? `<span class="help-units">${chips}<small>${t('def.noSmith',{inf:N(inf),cav:N(cav)})}</small></span>` : '';
  }
  const tribeOf = id => Number(members().find(m => m.id === id)?.tribe) || 0;
  const defLabel = vs => vs && vs !== 'mix' ? t('def.vs.'+vs) : t('need.def');
  const timelyFor = (d, replies) => replies.filter(r => r.callId === d.id && r.eta <= d.arrival && (r.sent || r.sendAt >= Date.now()));
  const pointsOf = (r, vs) => C.defenseValue(C.helpPoints(r, tribeOf(r.memberId || r.by)), vs);
  // Hoeveel er nog nodig is: in verdedigingspunten als de oproep die vraagt, anders in verdedigers.
  function stillNeeded(d, replies) {
    const timely = timelyFor(d, replies), vs = d.vs || 'mix';
    if (d.needDef > 0) return { points: true, vs, left: Math.max(0, d.needDef - timely.reduce((n, r) => n + pointsOf(r, vs), 0)) };
    if (d.needUnits > 0) return { points: false, left: Math.max(0, d.needUnits - timely.reduce((n, r) => n + (r.units || 0), 0)) };
    return { points: false, left: Infinity };
  }
  function helpPanel(d) {
    if (!COMMAND.includes(role()) || d.need==='graan' || d.arrival<=Date.now()) return '';
    const calls = new Set(openDefense().map(c=>c.id));
    const replies = list('defense_resp').filter(r=>calls.has(r.callId));
    const options = C.helpOptions(d,list('troops'),replies,members(),Date.now(),settings().worldSpeed || 1);
    const need = stillNeeded(d, replies);
    let remaining = need.left;
    const timely = options.filter(o=>o.onTime);
    return `<details class="rules help-advice" data-key="help-${d.id}"><summary>${t('def.whoCan',{n:timely.length,word:tn(timely.length,'common.villageOne','common.villages')})}</summary>
      <p>${t('def.whoCanP')}</p>
      ${options.map(({r,m,units,speed,seconds,latest,onTime,points}) => {
        const value = need.points && points ? C.defenseValue(points, need.vs) : null;
        let amount = 0;
        if (onTime && remaining > 0) {
          if (!need.points) { amount = Math.min(units, remaining); remaining -= amount; }
          else if (value) { amount = Math.min(units, Math.ceil(units * remaining / value)); remaining -= Math.min(remaining, value); }
          else amount = units;
        }
        return `<div class="report-row"><span><b>${esc(m.name)} · ${position(r)}</b>
          <small>${t('def.available',{n:N(units)})}${value != null ? ' · ' + N(value) + ' ' + defLabel(need.vs) : ''} · ${t('def.speedHour',{n:speed})} · ${C.fmtDuration(seconds)}</small>${defenders(r, Number(m.tribe) || 0)}
          <small>${onTime?t('def.leaveBefore',{when:esc(when(latest))}):t('def.tooLateCall')}</small></span>
          ${amount ? button('suggest-help',t('action.planN',{n:N(amount)}),'small',d.id,`data-report="${r.id}" data-amount="${amount}"`) : ''}</div>`;
      }).join('') || `<p>${t('def.noUsable')}</p>`}
      ${Number.isFinite(remaining) && remaining>0 ? `<p class="err">${t('def.afterSuggest',{n:N(remaining),what:need.points ? defLabel(need.vs) : t('common.defenders')})}</p>` : ''}</details>`;
  }
  A['paste-incoming'] = () => {
    let source='', now=Date.now(), batch=[];
    openForm({title:t('auto.pasteTitle'),submit:t('action.postCalls'),
      body:`<p class="note">${t('auto.pasteP')}</p>
        ${fld('import-lines',t('auto.pasteLines'),`<textarea id="import-lines" name="lines" rows="5" placeholder="${esc(t('auto.pastePh')).replaceAll('\n','&#10;')}"></textarea>`,
        t('auto.pasteHint'))}
        <div id="import-result"></div>`,
      onInput(fd) {
        if (source !== fd.lines) { source=fd.lines; now=Date.now(); }
        const keys = new Set(list('defense').map(d=>[d.x,d.y,Math.round(d.arrival/1000)].join(':')));
        const people = members();
        batch=C.parseIncoming(source,now,tz()).map(row=>{
          if (row.error) return row;
          const owner = people.find(m=>m.vills.some(v=>v.x===row.x && v.y===row.y));
          const village = owner?.vills.find(v=>v.x===row.x && v.y===row.y);
          if (!owner || owner.id!==S.me && !['leider','verdedigingsleider'].includes(role())) return {...row,error:t('err.linkedVillage')};
          const key=[row.x,row.y,Math.round(row.arrival/1000)].join(':');
          if (keys.has(key)) return {...row,error:t('err.dupCall')};
          keys.add(key);
          return {...row,memberId:owner.id,vName:village.name};
        });
        $('#import-result').innerHTML=batch.slice(0,50).map((r,i)=>`<p class="note ${r.error?'err':''}">${i+1}. ${r.error ? esc(r.error) : esc(mname(r.memberId))+' '+xy(r.x,r.y)+' · '+esc(when(r.arrival))+(r.attacker?' · '+esc(r.attacker):'')}</p>`).join('');
      },
      async onSubmit() {
        if (!batch.length || batch.length>50 || batch.some(r=>r.error || r.arrival<=Date.now())) throw new Error(t('err.pasteLines'));
        await write(batch.map(({raw,...data})=>({op:'set',col:'defense',data:{...data,status:'open',kind:'onbekend',waves:1,need:'def'}})),true);
        toast(t('toast.callsPosted',{n:batch.length}));
      }});
  };

  function reminderForm() {
    const current = store.get(remind('time')) || '10';
    openForm({title:t('auto.alertsTitle'),body:`<p class="note">${t('auto.alertsP')}</p>
      ${fld('lead-time',t('auto.warnMe'),`<select id="lead-time" name="minutes">${[0,1,5,10,15,30,60].map(n=>opt(n,n?t('auto.minBefore',{n}):t('dc.off'),current)).join('')}</select>`)}
      <label class="check"><input type="checkbox" name="desktop" ${store.get(remind('desktop'))==='yes'?'checked':''}>${t('auto.desktop')}</label>
      <p class="muted small">${t('auto.desktopP')}</p>`,
      async onSubmit(fd) {
        if (fd.desktop && Number(fd.minutes)) {
          if (!('Notification' in window) || await Notification.requestPermission()!=='granted') throw new Error(t('err.desktopNotif'));
        }
        store.set(remind('time'),fd.minutes);
        store.set(remind('desktop'),fd.desktop?'yes':'no');
        toast(t('toast.alertsSaved'));
      }});
  }
  A.reminders = reminderForm;
  let previous,actor,lastCheck=0;
  function notify(now=Date.now(),force=false) {
    if (!me().approved || (!force && now-lastCheck<15000)) return;
    if (actor !== S.me) { previous=null; actor=S.me; }
    lastCheck=now;
    const minutes = Number(store.get(remind('time')) ?? 10);
    if (!minutes) return;
    const seenKey=remind('seen');
    let seen={};
    try { seen=JSON.parse(store.get(seenKey) || '{}'); } catch {}
    const show = (key,title,view) => {
      if (seen[key]) return;
      seen[key]=now;
      toast(title,'',{label:t('action.open'),run:()=>{location.hash=view;}});
      if (document.hidden && store.get(remind('desktop'))==='yes' && 'Notification' in window && Notification.permission==='granted') {
        try {
          const note = new Notification(t('auto.hqNotif'),{body:title,tag:key});
          note.onclick=()=>{window.focus();location.hash=view;note.close();};
        } catch { /* De melding blijft zichtbaar in de app. */ }
      }
    };
    const calls=openDefense();
    if (previous) for (const d of calls) if (!previous.has(d.id) && d.by!==S.me) show('call'+d.id,t('auto.callFor',{name:mname(d.memberId),xy:xy(d.x,d.y)}),'verdediging');
    previous=new Set(calls.map(c=>c.id));
    for (const i of timeline()) {
      if (!i.personal || i.time<=now || i.time>now+minutes*60000) continue;
      show(i.key+'-'+i.time,i.title+' · '+C.fmtClock(i.time,tz()),i.to || i.section);
    }
    const keys=Object.keys(seen);
    if (keys.length>200) seen=Object.fromEntries(Object.entries(seen).sort((a,b)=>b[1]-a[1]).slice(0,160));
    if (JSON.stringify(seen)!==store.get(seenKey)) store.set(seenKey,JSON.stringify(seen));
  }
  const gifts = g => list('donations').filter(d=>d.goalId===g.id);
  const bonusTotal = g => gifts(g).reduce((n,d)=>n+d.amount,Number(g.current) || 0);
  function bonusDetail(g) {
    const receipts=gifts(g).sort((a,b)=>b.at-a.at), paid=new Map();
    for (const r of receipts) paid.set(r.memberId,(paid.get(r.memberId)||0)+r.amount);
    const left=Math.max(0,g.target-bonusTotal(g)), share=Math.ceil(left/Math.max(1,members().length));
    return `<div class="row"><span class="small">${left?t('goal.left',{n:N(left),share:N(share)}):t('goal.reached')} · ${paid.size} ${tn(paid.size,'common.contributorOne','common.contributors')}</span>
      ${button('bonus-give',t('action.recordGift'),'small',g.id)}</div>
      ${receipts.length?`<details class="rules" data-key="gifts-${g.id}"><summary>${t('action.viewGifts',{n:receipts.length})}</summary>
        ${g.current?`<p>${t('goal.startStand',{n:N(g.current)})}</p>`:''}
        ${[...paid].sort((a,b)=>b[1]-a[1]).map(([id,total])=>`<p><b>${esc(mname(id))}</b> · ${N(total)}</p>
          ${receipts.filter(d=>d.memberId===id).map(d=>`<div class="report-row"><span>${N(d.amount)}<small>${esc(when(d.at))}</small></span>${canEdit('donations',d)?button('bonus-del',t('action.delete'),'small quiet',d.id):''}</div>`).join('')}`).join('')}
      </details>`:''}`;
  }
  A['bonus-del'] = el => remove('donations',doc('donations',el.dataset.id),t('del.gift'));
  A['bonus-new'] = () => {
    const costs=[1200000,5600000,17100000,51200000,153600000];
    let last;
    openForm({title:t('goal.bonus'),submit:t('action.makeGoal'),
      body:`<div class="fgrid">${fld('f-bonus',t('goal.bonusName'),`<select id="f-bonus" name="bonus">${['Werving','Filosofie','Metallurgie','Handel'].map(b=>opt(b,t('goal.b.'+b.toLowerCase()),'Werving')).join('')}</select>`)}
        ${fld('f-level',t('goal.toLevel'),`<select id="f-level" name="level">${costs.map((_,i)=>opt(i+1,i+1,1)).join('')}</select>`)}</div>
        <div class="fgrid">${fld('f-target',t('goal.needed'),`<input id="f-target" type="number" min="1" name="target" required>`)}
        ${fld('f-current',t('goal.already'),'<input id="f-current" name="current" type="number" min="0" value="0">')}</div>
        ${fld('f-deadline',t('goal.date'),'<input id="f-deadline" name="deadline" type="date">')}
        <p class="note small">${t('goal.bonusHint')}</p>`,
      onInput(fd) { if (last!==fd.level) { last=fd.level; $('#f-target').value=costs[Number(last)-1]; } },
      onSubmit:fd=>add('goals',{title:fd.bonus+' · niveau '+fd.level,metric:'donation',target:Number(fd.target),current:Number(fd.current),deadline:fd.deadline})});
  };
  A['bonus-give'] = el => {
    const g=doc('goals',el.dataset.id);
    openForm({title:t('goal.giftTitle'),submit:t('action.saveGift'),
      body:`<p><b>${esc(g.title)}</b> · ${N(bonusTotal(g))} / ${N(g.target)}</p>
        ${role()==='leider'?fld('f-giver',t('roles.lid'),`<select id="f-giver" name="memberId">${members().map(m=>opt(m.id,m.name,S.me)).join('')}</select>`):''}
        ${fld('f-gift',t('goal.giftAmt'),'<input type="number" name="amount" min="1" max="1000000000" id="f-gift" required>',t('goal.giftHint'))}`,
      onSubmit:fd=>add('donations',{goalId:g.id,memberId:fd.memberId || S.me,amount:Number(fd.amount)})});
  };
  A['troop-import'] = ({seed=''}={}) => {
    let batch=[];
    const peopleOf = () => members().filter(m=>COMMAND.includes(role()) || m.id===S.me);
    const bindRow = (row, people, reports, used, pick) => {
      const chosen = C.parseXY(pick);
      const at = v => row.x!=null && v.x===row.x && v.y===row.y;
      const named = v => row.vName && v.name && C.sameVillageName(v.name, row.vName);
      const label = [row.vName, row.x!=null ? xy(row.x,row.y) : ''].filter(Boolean).join(' ');
      const miss = () => {
        if (!people.some(m=>m.vills.length)) return t('err.linkVillageFirst');
        if (label) return t('err.villageNotLinked',{label});
        return t('err.villageUnlinked');
      };
      let matches = people.filter(m=>m.vills.some(at));
      if (matches.length!==1 && chosen) matches = people.filter(m=>m.vills.some(v=>v.x===chosen.x && v.y===chosen.y));
      if (matches.length!==1) {
        const byName = people.filter(m=>m.vills.filter(named).length===1);
        if (byName.length===1) matches = byName;
      }
      if (matches.length!==1) return {error:miss()};
      const member = matches[0];
      const village = member.vills.find(at) || member.vills.find(v=>chosen && v.x===chosen.x && v.y===chosen.y) || member.vills.find(named);
      const x = village.x, y = village.y, key = x+'|'+y;
      if (used.has(key)) return {error:t('err.dupVillagePaste')};
      used.add(key);
      const old = reports.find(r=>r.x===x && r.y===y);
      if (old && old.memberId!==member.id) return {error:miss()};
      const tribe = Number(member.tribe) || 0;
      let data;
      if (row.detail) {
        data = {memberId:member.id,x,y,vName:village.name || row.vName || '',ts:old?.ts ?? member.ts,...C.troopFields(tribe,row.u,{hero:row.hero})};
        if (old) delete data.crop;
        else data.crop = 0;
      } else {
        data = {memberId:member.id,x,y,vName:village.name || '',infantry:row.infantry,cavalry:row.cavalry,attack:row.attack,scouts:row.scouts,crop:row.crop,detail:false,hero:0};
        for (let i=1;i<=10;i++) data['u'+i]=0;
      }
      const combat = row.detail ? C.troopCombat(tribe,row.u) : null;
      const summary = row.detail
        ? member.name+' '+xy(x,y)+' · '+C.describeTroops(tribe,row.u,row.hero)+(combat?' · '+C.describeCombat(combat,{short:true}):'')
        : t('auto.bucketLine',{name:member.name,xy:xy(x,y),def:N(row.infantry+row.cavalry),atk:N(row.attack),scout:N(row.scouts),crop:N(row.crop)});
      return {summary, op:old?{op:'merge',col:'troops',id:old.id,ifV:old._v,data}:{op:'set',col:'troops',data:{...data,available:true}}};
    };
    openForm({title:t('auto.troopPaste'),submit:t('action.saveReports'),
      body:`<p class="note">${t('auto.troopP')}</p>
        ${fld('import-lines',t('auto.troopCopy'),`<textarea id="import-lines" name="lines" rows="8" placeholder="${t('auto.troopPh')}">${esc(seed)}</textarea>`,t('auto.troopHint'))}
        <div id="import-pick-wrap"></div>
        <div id="import-result"></div>`,
      onInput(fd) {
        const people=peopleOf(), reports=list('troops'), used=new Set();
        const parsed=C.parseTroopPaste(fd.lines);
        const candidates=people.flatMap(m=>m.vills.map(v=>({...v,memberId:m.id,owner:m.name})));
        const linked = row => people.some(m=>m.vills.some(v=>(row.x!=null && v.x===row.x && v.y===row.y) || (row.vName && v.name && C.sameVillageName(v.name,row.vName) && m.vills.filter(w=>C.sameVillageName(w.name,row.vName)).length===1)));
        const unmatched = parsed.rows.filter(row=>!linked(row));
        const needsPick = unmatched.length===1 && candidates.length>0;
        const pickWrap=$('#import-pick-wrap');
        if (needsPick) {
          if (!pickWrap.querySelector('#import-pick')) {
            pickWrap.innerHTML=fld('import-pick',t('auto.whichVillage'),`<select id="import-pick" name="pick">${candidates.map(v=>opt(v.x+'|'+v.y,`${v.name || t('common.village')} ${xy(v.x,v.y)}${v.owner?' · '+v.owner:''}`)).join('')}</select>`);
          }
        } else pickWrap.innerHTML='';
        const pick=needsPick ? (fd.pick || pickWrap.querySelector('select')?.value || '') : '';
        if (!fd.lines.trim()) { batch=[]; $('#import-result').innerHTML=''; return; }
        if (parsed.kind==='empty' || !parsed.rows.length) {
          batch=[{error:t('err.noTroopsPaste')}];
        } else {
          batch=parsed.rows.slice(0,100).map(row=>bindRow(row,people,reports,used,pick));
        }
        $('#import-result').innerHTML=batch.map((r,i)=>`<p class="note ${r.error?'err':''}">${i+1}. ${esc(r.error || (r.op.id?t('auto.update')+' · ':t('auto.new')+' · ')+r.summary)}</p>`).join('');
      },
      async onSubmit() {
        if (!batch.length || batch.length>100 || batch.some(r=>r.error)) throw new Error(t('err.pasteVillages'));
        await write(batch.map(r=>r.op),true);
        toast(t('toast.reportsSaved',{n:batch.length}));
      }});
  };
  return {reportHTML,helpPanel,notify,reminderForm,bonusTotal,bonusDetail,followUp:()=>followUp(situation())};
}
