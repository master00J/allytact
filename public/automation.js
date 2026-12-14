import * as C from './calc.js';
import { rosterPlan } from './insights.js';
import { COMMAND } from './policy.js';
import { unitArt } from './unit-art.js';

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
    if (!alliances.length) return toast('Er zijn geen allianties op de kaart. Voeg eerst een lid handmatig toe.','err');
    const chosen = linked();
    const s = settings();
    let preview, current;
    openForm({title:'Leden overnemen van de kaart',submit:'Selectie opslaan',body:
      fld('f-alliance','Alliantie op jouw wereld',`<select id="f-alliance" name="aid">${opt('','Kies een alliantie',chosen)}${alliances.map(a => opt(a.aid,a.tag+' · '+a.players.size+' spelers · #'+a.aid,chosen)).join('')}</select>`)+
      `<p class="note small">Bestaande profielen blijven behouden. Een nieuwe speler krijgt een beheerprofiel zonder inlogrechten. Geef de speler later toegang via Leden.</p>
      <div id="roster-preview"></div>
      <label class="check"><input type="checkbox" name="auto" ${s.autoRoster?'checked':''}>Ook toekomstige leden automatisch overnemen</label>
      <p class="muted small">Deze keuze koppelt het alliantie-id aan de instellingen. Met automatische import worden alle ontbrekende spelers van deze alliantie overgenomen. Controleer de tag.</p>`,
      onInput(fd) {
        const area = $('#roster-preview');
        if (current !== fd.aid) {
          current = fd.aid;
          preview = roster(current);
          area.innerHTML = current ? `<p><b>${preview.length} ontbrekende koppelingen</b></p><div class="checklist-scroll">${preview.map((r,i) => `<label class="check"><input type="checkbox" name="pick" value="${i}" checked>${esc(r.name)} <span class="tag dim">${r.op.id?'Koppelen':'Nieuw'}</span></label>`).join('')}</div>` : '';
        }
        for (const el of $$('input',area)) {
          el.disabled=!!fd.auto;
          if (fd.auto) el.checked=true;
        }
      },
      async onSubmit(fd,f) {
        const aid = Number(fd.aid);
        if (!S.idx.byAid.has(aid)) throw new Error('Kies een alliantie.');
        const ops = preview.filter((r,i) => fd.auto || new FormData(f).getAll('pick').includes(String(i))).map(r => r.op);
        ops.push({op:'merge',col:'settings',id:'alliance',ifV:s._v,data:{aid,autoRoster:!!fd.auto}});
        await write(ops,true);
        toast((ops.length-1)+' spelers gekoppeld. De alliantie is opgeslagen.');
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
    const due = myTasks().filter(t=>t.due && t.due<=todayStr());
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
      push('leden','Aanmeldingen',pending().map(m=>m.name));
      push('leden','Controleer de alliantie',moved.map(m=>m.name+' ('+(m.player.tag || 'geen alliantie')+')'));
      push('leden','Niet meer gevonden op de kaart',missing.map(m=>m.name));
      push('leden','Nog te koppelen',unlinked.map(r=>r.name));
    }
    push('kaart','Gereserveerde plek is bebouwd',conflicts.map(c=>xy(c.x,c.y)+' · '+c.player));
    push('prikbord','Taken voor vandaag of eerder',due.map(t=>t.title));
    push('troepen','Geen actuele, beschikbare opgave',gaps.map(m=>m.name));
    if (isLead()) {
      push('leden','Afwezig zonder sitter',unstayed.map(m=>m.name));
      push('leden','Werving opvolgen',list('recruits').filter(r=>r.followup && r.followup<=todayStr() && !['ja','nee'].includes(r.status)).map(r=>r.name));
      push('diplomatie','Verdragen controleren',list('diplo').filter(r=>r.review && r.review<=todayStr()).map(r=>r.tag));
    }
    return rows;
  }
  function textFor(c) {
    if (c.type==='new') return c.name+' · nieuw dorp '+c.village;
    if (c.type==='gone') return c.name+' · dorp verdwenen van de kaart';
    if (c.type==='owner') return c.village+' · '+c.otherName+' → '+c.name;
    if (c.type==='name') return c.otherName+' → '+c.name;
    return c.name+' · '+(c.otherTag || 'geen alliantie')+' → '+(c.tag || 'geen alliantie');
  }
  V.rapport = () => {
    const data = situation(), {ms,own,growth,rising} = data, follow = followUp(data);
    const day = S.world?.day || S.world?.fetchedAt && C.toLocalInput(S.world.fetchedAt,tz()).slice(0,10);
    const total = ms.reduce((n,m)=>n+m.pop,0);
    const mapInfo = day ? 'Dagkaart van '+dateLabel(day)+' · '+S.world.source+(S.world.compareDay?' · veranderingen vergeleken met '+dateLabel(S.world.compareDay):' · vergelijking vanaf de volgende dagkaart') : 'Geen openbare kaart beschikbaar. Je lokale planning blijft werken.';
    const rank = [...rising].sort((a,b) => b.g.d1-a.g.d1);
    const metric = (name,val) => `<div><small>${esc(name)}</small><b>${val}</b></div>`;
    return `<section class="band"><div class="wrap">${head('Dagrapport',mapInfo,
      (isLead()?button('world-refresh','Kaart verversen'):'')+button('digest',icon('kopie')+'Dagbericht','primary'))}
      ${S.worldError && S.world ? `<p class="note">${esc(S.worldError)}</p>` : ''}
      ${role()==='leider' && S.idx ? `<div class="panel first-steps"><div><b>${settings().aid ? 'Gekoppelde alliantie · '+esc(S.idx.byAid.get(settings().aid)?.tag || '#'+settings().aid) : 'Koppel je alliantie'}</b><p class="muted small">${settings().autoRoster?'Nieuwe leden worden dagelijks als beheerprofiel toegevoegd.':'Kies je alliantie op de kaart en laat de tool nieuwe leden herkennen.'}</p></div>${button('import-roster','Van kaart overnemen','small')}</div>`:''}
      <div class="scoreline report-summary">${metric('Inwoners',N(total))}${metric('Groei sinds gisteren',delta(growth))}${metric('Spelers met meting',rising.length+' / '+ms.length)}${metric('Kaartwijzigingen',own.length)}</div>
      <div class="grid2"><div class="stack-sm">
        <div class="panel">${section('Opvolgen',button('reminders',icon('klok')+'Meldingen','small'))}
          ${follow.map(i => `<a class="report-row" href="#${i.view}"><span><b>${esc(i.title)}</b><small>${esc(i.detail)}</small></span><span class="tag">${i.count}</span></a>`).join('') || empty('Geen open aandachtspunten')}</div>
        <div class="panel">${section('Wijzigingen op de kaart',link('kaart','Kaart'))}
          ${own.map(c=>`<div class="report-row"><span>${esc(textFor(c))}</span>${position(c)}</div>`).join('') || empty('Geen wijzigingen te tonen','De vergelijking gebruikt twee verschillende dagkaarten.')}</div></div>
        <div class="panel">${section('Groei per lid',link('leden','Leden'))}
          ${rank.length ? `<div class="tbl"><table><thead><tr><th>Lid</th><th>Inwoners</th><th>1 dag</th><th>3 dagen</th></tr></thead><tbody>
            ${rank.map(m=>`<tr class="click" tabindex="0" data-act="member" data-id="${m.id}"><td>${esc(m.name)}</td><td>${N(m.pop)}</td><td>${marker(m.g.d1)}</td><td>${marker(m.g.d3)}</td></tr>`).join('')}</tbody></table></div>`:empty('Nog geen vergelijkbare dagkaart','Bewaar minstens twee opeenvolgende dagkaarten voor groei.')}
          <p class="muted small">Alleen spelers die op beide meetdagen gekoppeld zijn tellen mee. Groei zegt niets met zekerheid over aanmeldingen in het spel.</p></div>
      </div>
    </div></section>`;
  };
  function copyBox(title,text) {
    openForm({title,body:`<p class="note small">Controleer de tekst en ontvangers. Plak het bericht zelf in Travian.</p><textarea id="copy-text" aria-label="Bericht" rows="10">${esc(text)}</textarea>`,submit:'Kopieer tekst',
      async onSubmit() {
        const box=$('#copy-text'); box.select();
        try { await navigator.clipboard.writeText(box.value); toast('Tekst gekopieerd.'); }
        catch { throw new Error('Gebruik Ctrl+C om de geselecteerde tekst te kopiëren.'); }
      }});
    $('#copy-text').select();
  }
  A.digest = () => {
    const {ms,growth} = situation();
    const lines = [settings().name+' · '+dateLabel(todayStr()),ms.length+' leden · '+ms.reduce((n,m)=>n+m.vills.length,0)+' dorpen · '+N(ms.reduce((n,m)=>n+m.pop,0))+' inwoners'+(growth==null?'':' ('+delta(growth)+' sinds gisteren)')];
    const plan = timeline().filter(i=>i.time>Date.now() && i.time<Date.now()+24*hr && (i.event || ['verdediging','aanvallen','grondstoffen'].includes(i.section) && !i.key.includes('-golf-') && !i.key.includes('-hulp-') && !i.key.includes('-levering-')));
    if (plan.length) lines.push('','Volgende 24 uur (servertijd)',...plan.map(i=>when(i.time)+' · '+i.title+' · '+i.detail));
    const tasks = list('tasks').filter(t=>t.assignee==='iedereen' && !t.done && eligible(t).some(m=>!completed(t,m.id)) && (!t.due || t.due>=todayStr()));
    if (tasks.length) lines.push('','Voor iedereen',...tasks.map(t=>'• '+t.title+(t.due?' · '+dateLabel(t.due):'')));
    copyBox('Dagbericht',lines.join('\n'));
  };
  A['copy-call'] = el => {
    const d = doc('defense',el.dataset.id);
    const timely = list('defense_resp').filter(r=>r.callId===d.id && r.eta<=d.arrival && (r.sent || r.sendAt>=Date.now()));
    const missing=(key,amount)=>Math.max(0,amount-timely.reduce((n,r)=>n+(r[key]||0),0));
    const need = stillNeeded(d, list('defense_resp'));
    const text=['Verdediging voor '+mname(d.memberId)+' · '+(d.vName || 'dorp')+' '+xy(d.x,d.y),'Aankomst '+when(d.arrival)+' servertijd',
      d.needDef || d.needUnits ? 'Nog nodig · '+N(need.left)+' '+(need.points ? defLabel(need.vs) : 'verdedigers') : '',
      d.needCrop?'Nog nodig · '+N(missing('crop',d.needCrop))+' graan':'',d.note || '','Meld wat je stuurt en je aankomsttijd.'].filter(Boolean).join('\n');
    copyBox('Hulpbericht',text);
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
    return chips ? `<span class="help-units">${chips}<small>${N(inf)} def inf · ${N(cav)} def cav, zonder smidse</small></span>` : '';
  }
  const tribeOf = id => Number(members().find(m => m.id === id)?.tribe) || 0;
  const defLabel = vs => 'verdediging' + (vs && vs !== 'mix' ? ' ' + C.VS[vs] : '');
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
    return `<details class="rules help-advice" data-key="help-${d.id}"><summary>Wie kan op tijd helpen? · ${timely.length} ${timely.length===1?'dorp':'dorpen'}</summary>
      <p>Raming met de opgegeven snelheid of de traagste verdediger. Alleen actuele opgaven tellen mee. De tool trekt nieuwere toezeggingen uit open oproepen af. Controleer de looptijd in de verzamelplaats.</p>
      ${options.map(({r,m,units,speed,seconds,latest,onTime,points}) => {
        const value = need.points && points ? C.defenseValue(points, need.vs) : null;
        let amount = 0;
        if (onTime && remaining > 0) {
          if (!need.points) { amount = Math.min(units, remaining); remaining -= amount; }
          else if (value) { amount = Math.min(units, Math.ceil(units * remaining / value)); remaining -= Math.min(remaining, value); }
          else amount = units;
        }
        return `<div class="report-row"><span><b>${esc(m.name)} · ${position(r)}</b>
          <small>${N(units)} beschikbaar${value != null ? ' · ' + N(value) + ' ' + defLabel(need.vs) : ''} · ${speed} v/u · ${C.fmtDuration(seconds)}</small>${defenders(r, Number(m.tribe) || 0)}
          <small>${onTime?'Vertrek vóór '+esc(when(latest)):'Te laat voor deze oproep'}</small></span>
          ${amount ? button('suggest-help','Plan '+N(amount),'small',d.id,`data-report="${r.id}" data-amount="${amount}"`) : ''}</div>`;
      }).join('') || '<p>Geen inzetbare opgaven. Werk de aantallen bij onder Troepen.</p>'}
      ${Number.isFinite(remaining) && remaining>0 ? `<p class="err">Na deze voorstellen ontbreken nog ${N(remaining)} ${need.points ? defLabel(need.vs) : 'verdedigers'}.</p>` : ''}</details>`;
  }
  A['paste-incoming'] = () => {
    let source='', now=Date.now(), batch=[];
    openForm({title:'Meldingen plakken',submit:'Oproepen plaatsen',
      body:`<p class="note">Eén doel en aankomsttijd per regel. Gebruik servertijd of “over” met een duur. Voeg eventueel na een puntkomma de aanvaller toe.</p>
        ${fld('import-lines','Meldingen','<textarea id="import-lines" name="lines" rows="5" placeholder="Haven (12|-3) over 01:24:30; Raven&#10;(10|4) 23:59:30"></textarea>',
        'Een kloktijd die al voorbij is telt voor morgen. Een datum mag ervoor staan als JJJJ-MM-DD. Maximaal 50 regels.')}
        <div id="import-result"></div>`,
      onInput(fd) {
        if (source !== fd.lines) { source=fd.lines; now=Date.now(); }
        const keys = new Set(list('defense').map(d=>[d.x,d.y,Math.round(d.arrival/1000)].join(':')));
        const people = members();
        batch=C.parseIncoming(source,now,tz()).map(row=>{
          if (row.error) return row;
          const owner = people.find(m=>m.vills.some(v=>v.x===row.x && v.y===row.y));
          const village = owner?.vills.find(v=>v.x===row.x && v.y===row.y);
          if (!owner || owner.id!==S.me && !['leider','verdedigingsleider'].includes(role())) return {...row,error:'Gebruik een gekoppeld dorp waarvoor je mag melden.'};
          const key=[row.x,row.y,Math.round(row.arrival/1000)].join(':');
          if (keys.has(key)) return {...row,error:'Dit dorp en deze tijd staan er al in.'};
          keys.add(key);
          return {...row,memberId:owner.id,vName:village.name};
        });
        $('#import-result').innerHTML=batch.slice(0,50).map((r,i)=>`<p class="note ${r.error?'err':''}">${i+1}. ${r.error ? esc(r.error) : esc(mname(r.memberId))+' '+xy(r.x,r.y)+' · '+esc(when(r.arrival))+(r.attacker?' · '+esc(r.attacker):'')}</p>`).join('');
      },
      async onSubmit() {
        if (!batch.length || batch.length>50 || batch.some(r=>r.error || r.arrival<=Date.now())) throw new Error('Controleer alle regels en tijden vóór het plaatsen.');
        await write(batch.map(({raw,...data})=>({op:'set',col:'defense',data:{...data,status:'open',kind:'onbekend',waves:1,need:'def'}})),true);
        toast(batch.length+' oproepen geplaatst.');
      }});
  };

  function reminderForm() {
    const current = store.get(remind('time')) || '10';
    openForm({title:'Lokale meldingen',body:`<p class="note">Zolang je dashboard openstaat, krijg je een seintje voor je vertrek, afspraken en deadlines. Nieuwe verdedigingsoproepen worden meteen gemeld.</p>
      ${fld('lead-time','Waarschuw mij',`<select id="lead-time" name="minutes">${[0,1,5,10,15,30,60].map(n=>opt(n,n?n+' minuten vooraf':'Uit',current)).join('')}</select>`)}
      <label class="check"><input type="checkbox" name="desktop" ${store.get(remind('desktop'))==='yes'?'checked':''}>Ook bureaubladmeldingen op deze browser</label>
      <p class="muted small">Op de desktop kan de titel van de melding op je scherm verschijnen. Browsers kunnen timers in een achtergrondtabblad vertragen.</p>`,
      async onSubmit(fd) {
        if (fd.desktop && Number(fd.minutes)) {
          if (!('Notification' in window) || await Notification.requestPermission()!=='granted') throw new Error('Schakel bureaubladmeldingen in via de browser of vink de optie uit.');
        }
        store.set(remind('time'),fd.minutes);
        store.set(remind('desktop'),fd.desktop?'yes':'no');
        toast('Meldingen opgeslagen.');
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
      toast(title,'',{label:'Open',run:()=>{location.hash=view;}});
      if (document.hidden && store.get(remind('desktop'))==='yes' && 'Notification' in window && Notification.permission==='granted') {
        try {
          const note = new Notification('Alliantie HQ',{body:title,tag:key});
          note.onclick=()=>{window.focus();location.hash=view;note.close();};
        } catch { /* De melding blijft zichtbaar in de app. */ }
      }
    };
    const calls=openDefense();
    if (previous) for (const d of calls) if (!previous.has(d.id) && d.by!==S.me) show('call'+d.id,'Oproep voor '+mname(d.memberId)+' '+xy(d.x,d.y),'verdediging');
    previous=new Set(calls.map(c=>c.id));
    for (const i of timeline()) {
      if (!i.personal || i.time<=now || i.time>now+minutes*60000) continue;
      show(i.key+'-'+i.time,i.title+' · '+C.fmtClock(i.time,tz()),i.section);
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
    return `<div class="row"><span class="small">${left?'Nog '+N(left)+' · circa '+N(share)+' per lid':'Doel bereikt'} · ${paid.size} ${paid.size === 1 ? 'bijdrager' : 'bijdragers'}</span>
      ${button('bonus-give','Bijdrage noteren','small',g.id)}</div>
      ${receipts.length?`<details class="rules" data-key="gifts-${g.id}"><summary>Bijdragen bekijken · ${receipts.length}</summary>
        ${g.current?`<p>Beginstand · ${N(g.current)}</p>`:''}
        ${[...paid].sort((a,b)=>b[1]-a[1]).map(([id,total])=>`<p><b>${esc(mname(id))}</b> · ${N(total)}</p>
          ${receipts.filter(d=>d.memberId===id).map(d=>`<div class="report-row"><span>${N(d.amount)}<small>${esc(when(d.at))}</small></span>${canEdit('donations',d)?button('bonus-del','Verwijder','small quiet',d.id):''}</div>`).join('')}`).join('')}
      </details>`:''}`;
  }
  A['bonus-del'] = el => remove('donations',doc('donations',el.dataset.id),'Deze bijdrage wordt van de stand afgetrokken.');
  A['bonus-new'] = () => {
    const costs=[1200000,5600000,17100000,51200000,153600000];
    let last;
    openForm({title:'Alliantiebonus',submit:'Doel maken',
      body:`<div class="fgrid">${fld('f-bonus','Bonus',`<select id="f-bonus" name="bonus">${['Werving','Filosofie','Metallurgie','Handel'].map(b=>opt(b,b,'Werving')).join('')}</select>`)}
        ${fld('f-level','Naar niveau',`<select id="f-level" name="level">${costs.map((_,i)=>opt(i+1,i+1,1)).join('')}</select>`)}</div>
        <div class="fgrid">${fld('f-target','Benodigd',`<input id="f-target" type="number" min="1" name="target" required>`)}
        ${fld('f-current','Al bijgedragen','<input id="f-current" name="current" type="number" min="0" value="0">')}</div>
        ${fld('f-deadline','Streefdatum','<input id="f-deadline" name="deadline" type="date">')}
        <p class="note small">De standaardkosten staan al ingevuld. Pas die aan als jouw wereld afwijkt. Leden noteren hier zelf hun bijdrage nadat ze in het spel gedoneerd hebben.</p>`,
      onInput(fd) { if (last!==fd.level) { last=fd.level; $('#f-target').value=costs[Number(last)-1]; } },
      onSubmit:fd=>add('goals',{title:fd.bonus+' · niveau '+fd.level,metric:'donation',target:Number(fd.target),current:Number(fd.current),deadline:fd.deadline})});
  };
  A['bonus-give'] = el => {
    const g=doc('goals',el.dataset.id);
    openForm({title:'Bijdrage noteren',submit:'Bijdrage opslaan',
      body:`<p><b>${esc(g.title)}</b> · ${N(bonusTotal(g))} / ${N(g.target)}</p>
        ${role()==='leider'?fld('f-giver','Lid',`<select id="f-giver" name="memberId">${members().map(m=>opt(m.id,m.name,S.me)).join('')}</select>`):''}
        ${fld('f-gift','Bijgeschreven grondstoffen','<input type="number" name="amount" min="1" max="1000000000" id="f-gift" required>','Vul het bedrag in dat in Travian is bijgeteld, inclusief eventuele bonus.')}`,
      onSubmit:fd=>add('donations',{goalId:g.id,memberId:fd.memberId || S.me,amount:Number(fd.amount)})});
  };
  A['troop-import'] = () => {
    let batch=[];
    const peopleOf = () => members().filter(m=>COMMAND.includes(role()) || m.id===S.me);
    const bindRow = (row, people, reports, used, pick) => {
      const chosen = C.parseXY(pick);
      const at = v => row.x!=null && v.x===row.x && v.y===row.y;
      const named = v => row.vName && v.name && C.sameVillageName(v.name, row.vName);
      const label = [row.vName, row.x!=null ? xy(row.x,row.y) : ''].filter(Boolean).join(' ');
      const miss = () => {
        if (!people.some(m=>m.vills.length)) return 'Koppel eerst een dorp in je profiel, daarna kun je deze kopie bewaren.';
        if (label) return label+' staat niet bij een gekoppeld lid. Kies het juiste dorp in de lijst.';
        return 'Dit dorp is niet gekoppeld. Kies het juiste dorp in de lijst.';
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
      if (used.has(key)) return {error:'Dit dorp staat er twee keer in.'};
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
        : member.name+' '+xy(x,y)+' · '+N(row.infantry+row.cavalry)+' verdedigers · '+N(row.attack)+' aanval · '+N(row.scouts)+' verkenners · '+N(row.crop)+' graan';
      return {summary, op:old?{op:'merge',col:'troops',id:old.id,ifV:old._v,data}:{op:'set',col:'troops',data:{...data,available:true}}};
    };
    openForm({title:'Opgaven plakken',submit:'Opgaven bewaren',
      body:`<p class="note">Plak het Plus-overzicht Troepen of de verzamelplaats met Ctrl+A in Travian, daarna Ctrl+C en hier Ctrl+V. Eigen troepen onderweg tellen mee; versterking van anderen niet.</p>
        ${fld('import-lines','Kopie uit Travian','<textarea id="import-lines" name="lines" rows="8" placeholder="Plus-overzicht Troepen of verzamelplaats plakken"></textarea>','Maximaal 100 dorpen. Het dorp moet gekoppeld zijn in je profiel. Bestaande opgaven behouden beschikbaarheid, notities en graan, tenzij je graan in de tabel plakt.')}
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
            pickWrap.innerHTML=fld('import-pick','Welk gekoppeld dorp is dit?',`<select id="import-pick" name="pick">${candidates.map(v=>opt(v.x+'|'+v.y,`${v.name || 'Dorp'} ${xy(v.x,v.y)}${v.owner?' · '+v.owner:''}`)).join('')}</select>`);
          }
        } else pickWrap.innerHTML='';
        const pick=needsPick ? (fd.pick || pickWrap.querySelector('select')?.value || '') : '';
        if (!fd.lines.trim()) { batch=[]; $('#import-result').innerHTML=''; return; }
        if (parsed.kind==='empty' || !parsed.rows.length) {
          batch=[{error:'Geen troepen herkend. Plak het Plus-overzicht Troepen of de hele verzamelplaats.'}];
        } else {
          batch=parsed.rows.slice(0,100).map(row=>bindRow(row,people,reports,used,pick));
        }
        $('#import-result').innerHTML=batch.map((r,i)=>`<p class="note ${r.error?'err':''}">${i+1}. ${esc(r.error || (r.op.id?'Bijwerken · ':'Nieuw · ')+r.summary)}</p>`).join('');
      },
      async onSubmit() {
        if (!batch.length || batch.length>100 || batch.some(r=>r.error)) throw new Error('Controleer de herkende dorpen voordat je de opgaven bewaart.');
        await write(batch.map(r=>r.op),true);
        toast(batch.length+' opgaven opgeslagen.');
      }});
  };
  return {helpPanel,notify,reminderForm,bonusTotal,bonusDetail,followUp:()=>followUp(situation())};
}
