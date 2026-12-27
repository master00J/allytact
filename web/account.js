import {connect} from './client.js';
import {waitingJoin,keepInvite,waitingInvite,dropInvite} from './join.js';
import {plan,price} from '../cloud/plan.mjs';
import {t, getLang, langPicker, bindLangPicker, applyDom, onLang, numberLocale} from '../public/i18n.js';

const root = document.querySelector('#body');
const problem = document.querySelector('.error');
const params = new URLSearchParams(location.search);
const signup = params.has('start');
const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date = value => new Date(value).toLocaleDateString(numberLocale(),{day:'numeric',month:'long',year:'numeric'});
const field = (name,label,placeholder,attrs='') => `<label>${label}<input name="${name}" placeholder="${placeholder}" required ${attrs}></label>`;
const button = (action,text,cls='gold',id='')=>`<button type="button" class="btn ${cls}" data-action="${action}" data-id="${id}">${text}</button>`;
const submit = text => `<button type="submit" class="btn gold">${text}</button>`;
const back = () => `<button type="button" data-action="home" class="link">${t('account.back')}</button>`;
const note = () => t('account.signupLead',{days:plan.trialDays,price});
let client, email, screen = 'login';
// De alliantie van een geopende uitnodigingslink, of de reden waarom die link niet werkt.
let invite = null, inviteProblem = '';
const inviteTitle = () => invite.coalition ? t('account.coalTitle',{name:escape(invite.name)}) : t('account.inviteTitle',{name:escape(invite.name)+(invite.tag?' ['+escape(invite.tag)+']':'')});
const inviteWorld = () => `<p class="info">${t('account.world')}: ${escape(invite.world)}</p>`;
// De eigen allianties met wat ze met een coalitielink kunnen, voor het scherm met die uitnodiging.
let partners = [];
const inviter = () => escape(invite.host)+(invite.tag?' ['+escape(invite.tag)+']':'');
const inviteNote = () => inviteProblem ? '<p class="info">'+t(inviteProblem)+'</p>' : '';

const privacyUrl = () => getLang() === 'en' ? '/privacy/' : `/${getLang()}/privacy/`;
function translateAccount() {
  applyDom();
  document.querySelector('.foot [data-i18n="action.privacy"]').href = privacyUrl();
}
document.querySelector('.account')?.insertAdjacentHTML('afterbegin', langPicker());
translateAccount();
bindLangPicker();
onLang(() => {
  translateAccount();
  if (screen === 'home') home();
  else if (screen === 'create') create();
  else if (screen === 'join') invitation();
  else if (screen === 'invited') invited();
  else if (screen === 'coalition') coalition();
  else if (screen === 'code' && email) showCode();
  else if (screen === 'error') show(t('account.err.conn'),`<p>${t('account.retryP')}</p><a href="/account/" class="btn glass">${t('account.retry')}</a>`);
  else login();
});

function show(title,html) {
  problem.hidden = true;
  root.innerHTML = `<h1>${title}</h1>${html}`;
}
function error(text) {
  problem.textContent = text;
  problem.hidden = false;
}

function login() {
  screen = 'login';
  const title = invite ? inviteTitle() : signup ? t('account.startAlliance') : t('account.welcomeBack');
  const description = invite ? invite.coalition ? t('account.coalLogin',{name:inviter()}) : t('account.inviteLogin') : signup ? note() : t('account.loginLead');
  const form = client ? `<form data-action="email">
    ${field('email',t('account.email'),t('account.emailPh'),'type="email" autocomplete="email"')}
    ${submit(t('account.sendCode'))}
    <small>${t('account.mailNote')} <a href="${privacyUrl()}">${t('action.privacy')}</a>.</small>
  </form>` : `<p class="info">${t('account.preview')}</p>
    <a class="btn gold" href="/demo/">${t('account.openDemo')}</a>`;
  show(title,`<p>${description}</p>${invite?inviteWorld():inviteNote()}${form}`,signup?t('account.tryTag'):t('account.loginTag'));
}

function showCode() {
  screen = 'code';
  show(t('account.checkInbox'),`<p>${t('account.codeSent',{email:'<b>'+escape(email)+'</b>'})}</p>
    <form data-action="verify">
      ${field('code',t('account.code'),'123456','autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6,10}"')}
      ${submit(t('action.login'))}
    </form><button type="button" data-action="login" class="link">${t('account.otherEmail')}</button>`,t('account.loginTag'));
  root.querySelector('input')?.focus();
}

async function sendCode(data) {
  email=data.email.trim();
  const response = await client.auth.signInWithOtp({
    email,
    options:{
      shouldCreateUser:true,
      emailRedirectTo:location.origin+'/account/'+(signup?'?start':'')
    }
  });
  if (response.error) throw new Error(t('account.err.send'));
  showCode();
}

async function verify(data) {
  const response = await client.auth.verifyOtp({email,token:data.code.trim(),type:'email'});
  if (response.error) throw new Error(t('account.err.code'));
  await home(true);
}

function billing(team) {
  if (!team.owner) return team.active ? '' : `<p>${t('account.ownerPay')}</p>`;
  const paying = ['active','trialing'].includes(team.status);
  const subscribed = team.status && !['canceled','incomplete_expired'].includes(team.status);
  const trial = Date.parse(team.trial)>Date.now();
  const status = paying ? (team.ending?t('account.status.ending',{date:date(team.until)}):team.status==='trialing'?t('account.status.trialPay',{date:date(team.until)}):t('account.status.nextPay',{date:date(team.until)}))
    : subscribed ? t('account.status.checkStripe')
    : trial ? t('account.status.trialUntil',{date:date(team.trial)}) : t('account.status.none');
  if (trial && !subscribed) return `<p>${status}</p>`;
  const checkout = subscribed ? '' : client.billing
    ? '<p>'+t('account.checkoutNote',{price})+'</p>' +
      button('checkout',t('account.toStripe'),'glass',team.id)
    : `<small>${t('account.payPaused')}</small>`;
  const portal = team.customer && client.portal
    ? button('portal',subscribed?t('account.manageSub'):t('account.viewInvoices'),'glass',team.id) : '';
  return `<p>${status}</p>${checkout}${portal}`;
}

async function home(first=false) {
  const user = (await client.session())?.user;
  if (!user) return login();
  screen = 'home';
  const bill = params.get('billing');
  let teams = await client.api('/api/teams'+(invite?.coalition && !bill ? '?coalition='+encodeURIComponent(waitingInvite().code) : ''));
  let message = '';
  // Een coalitielink: wie er al in zit, gaat meteen naar de coalitiepagina. Anders kiest de leider welke alliantie aansluit.
  if (invite?.coalition && !bill) {
    const inside = teams.filter(team=>team.coalition==='in'), ready = inside.find(team=>team.active);
    if (!inside.length && !invite.used) { partners = teams; return coalition(); }
    if (!inside.length) inviteProblem = 'account.coalUsed';
    dropInvite();
    invite = null;
    if (ready) return location.replace('/app/?id='+ready.id+'#coalitie');
  }
  // Kwam iemand hier via een uitnodigingslink, dan ontbreekt alleen nog de spelernaam. Wie al lid is, gaat meteen door.
  if (invite && !bill) {
    const known = teams.find(team=>team.id===invite.id);
    if (!known) return invited();
    dropInvite();
    invite = null;
    if (known.active) return location.replace('/app/?id='+known.id);
  }
  // Kwam iemand hier via de koppelknop in Discord, dan gaat het na het inloggen meteen verder in het dashboard.
  const join = waitingJoin();
  if (join && !bill) {
    if (teams.some(team=>team.id===join && team.active)) return location.replace('/app/?id='+join);
    message = t('account.discordInvite');
  }
  if (bill) {
    history.replaceState(null,'','/account/');
    params.delete('billing');
    if (bill==='cancel') message=t('account.payCancel');
    else if (['return','success'].includes(bill) && client.portal) {
      const owned=teams.find(t=>t.owner);
      if (owned) {
        await client.api('/api/refresh',{},owned.id);
        teams = await client.api('/api/teams');
        if (bill==='success') message=t('account.backFromStripe');
      }
    }
  }
  if (first && signup && !teams.length) return create();
  show(t('account.myAlliances'),`<p>${escape(user.email)}</p>${inviteNote()}
    ${message?'<p class="info">'+message+'</p>':''}
    ${teams.map(trow=>`<article>
      <h3>${escape(trow.name)} [${escape(trow.tag)}]</h3>
      <small>${escape(trow.world)} · ${trow.owner?t('account.owner'):t('account.participant')}</small>
      ${trow.active?`<a class="btn gold" href="/app/?id=${trow.id}">${t('account.openDash')}</a>`:''}
      ${billing(trow)}
    </article>`).join('')}
    ${!teams.some(trow=>trow.owner)?button('new',t('account.createAlliance')):''}
    ${button('invitation',t('account.join'),'glass secondary')}
    <button class="link" data-action="logout" type="button">${t('account.logout')}</button>`);
}

function create() {
  screen = 'create';
  show(t('account.createTitle'),`<p>${note()}</p>
    <form data-action="create">
      ${field('name',t('account.allianceName'),'Legio Aurea','maxlength="40"')}
      ${field('tag',t('account.tagField'),'LEG','maxlength="8"')}
      ${field('playerName',t('account.playerName'),'Aurelia','minlength="2" maxlength="40"')}
      ${field('world',t('account.world'),'ts8.x1.international.travian.com','autocapitalize="off" spellcheck="false" maxlength="155"'+(invite?.coalition?' value="'+escape(invite.world)+'"':''))}
      <small>${t('account.worldHint')}</small>
      ${submit(t('account.startDays',{days:plan.trialDays}))}
    </form>${back()}`,t('account.newAlliance'));
}

function invitation() {
  screen = 'join';
  show(t('account.joinTitle'),`<p>${t('account.joinLead')}</p>
    <form data-action="join">
      ${field('code',t('account.codeField'),t('account.codePh'),'maxlength="65" autocomplete="off" spellcheck="false"')}
      ${field('playerName',t('account.playerName'),'Maximus','minlength="2" maxlength="40"')}
      ${submit(t('account.joinSubmit'))}
    </form>${back()}`);
  root.querySelector('[name=code]').oninput = e => {
    const personal = e.target.value.includes('.');
    const player = root.querySelector('[name=playerName]');
    player.disabled = personal;
    player.closest('label').hidden=personal;
  };
}

// Zoekt op bij welke alliantie de link hoort. Een storing laat de link staan; een ongeldige link vervalt.
async function loadInvite() {
  const link = waitingInvite();
  if (!link || signup || params.has('billing')) return;
  const response = await fetch('/api/invite?'+(link.kind==='c'?'coalition':'code')+'='+encodeURIComponent(link.code),{cache:'no-store'});
  if (response.ok) invite = await response.json();
  else if (response.status!==404) throw new Error();
  if (invite?.active || invite?.coalition) return;
  inviteProblem = invite ? 'account.inviteClosed' : link.kind==='c' ? 'account.coalBad' : 'account.inviteBad';
  invite = null;
  dropInvite();
}

function invited() {
  screen = 'invited';
  show(inviteTitle(),`<p>${t('account.inviteLead')}</p>${inviteWorld()}
    <form data-action="accept">
      ${field('playerName',t('account.playerName'),'Maximus','minlength="2" maxlength="40" autocomplete="off" spellcheck="false"')}
      ${submit(t('account.joinSubmit'))}
    </form><button type="button" data-action="decline" class="link">${t('account.inviteSkip')}</button>`);
  root.querySelector('input').focus();
}

// De uitnodiging voor een coalitie: per eigen alliantie op die wereld aansluiten, of wat er nog moet gebeuren.
function coalition() {
  screen = 'coalition';
  const here = partners.filter(team=>team.coalition!=='world');
  show(inviteTitle(),`<p>${t('account.coalLead',{name:inviter()})}</p>${inviteWorld()}
    ${here.map(team=>`<article><h3>${escape(team.name)} [${escape(team.tag)}]</h3>
      ${!team.active?`<p>${t('account.coalPaused')}</p>`:team.coalition==='join'?button('partner',t('account.coalJoin',{tag:escape(team.tag)}),'gold',team.id):`<p>${t('account.coalAsk')}</p>`}</article>`).join('')}
    ${here.some(team=>team.coalition==='ask')?button('copy',t('account.coalCopy'),'glass'):''}
    ${here.length?'':`<p>${t('account.coalNone')}</p>${partners.some(team=>team.owner)?'':button('new',t('account.createAlliance'))}${button('invitation',t('account.join'),'glass secondary')}`}
    <button type="button" data-action="decline" class="link">${t('account.coalSkip')}</button>`);
}

async function run(action,data={}) {
  if (root.getAttribute('aria-busy')==='true') return;
  root.setAttribute('aria-busy','true');
  problem.hidden=true;
  const buttons = root.querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  try {
    if (action==='login') login();
    if (action==='email') await sendCode(data);
    if (action==='verify') await verify(data);
    if (action==='logout') await client.logout();
    if (action==='home') await home();
    if (action==='new') create();
    if (action==='invitation') invitation();
    if (action==='decline') {
      dropInvite();
      invite = null;
      await home();
    }
    if (action==='accept') {
      const team = await client.api('/api/join',{...data,code:waitingInvite()?.code});
      dropInvite();
      location.assign('/app/?id='+team.id);
    }
    if (action==='partner') {
      await client.api('/api/coalition',{action:'join',code:waitingInvite()?.code},data.id);
      dropInvite();
      location.assign('/app/?id='+data.id+'#coalitie');
    }
    if (action==='copy') {
      await navigator.clipboard.writeText(location.origin+'/c/'+waitingInvite().code).catch(()=>{ throw new Error(t('account.coalNoCopy')); });
      root.querySelector('[data-action=copy]').textContent = t('invite.linkCopied');
    }
    if (['create','join'].includes(action)) {
      const team = await client.api('/api/'+action,data);
      // Net een alliantie gemaakt voor een coalitie: terug naar die uitnodiging.
      if (action==='create' && invite?.coalition) await home();
      else location.assign('/app/?id='+team.id);
    }
    if (['checkout','portal'].includes(action)) {
      const {url} = await client.api('/api/'+action,{},data.id);
      location.assign(url);
    }
  } catch (e) { error(e.message); }
  finally { buttons.forEach(b=>b.disabled=false); root.removeAttribute('aria-busy'); }
}
root.addEventListener('click',e=>{
  const button=e.target.closest('button[data-action]');
  if (button) run(button.dataset.action,button.dataset);
});
root.addEventListener('submit',e=>{
  e.preventDefault();
  run(e.target.dataset.action,Object.fromEntries(new FormData(e.target)));
});

keepInvite();
try {
  client=await connect();
  if (client) await loadInvite();
  if (client) await home(true);
  else login();
} catch {
  screen = 'error';
  show(t('account.err.conn'),`<p>${t('account.retryP')}</p><a href="/account/" class="btn glass">${t('account.retry')}</a>`);
}
