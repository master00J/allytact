import {connect} from './client.js';
import {plan,price} from '../cloud/plan.mjs';

const root = document.querySelector('#body');
const problem = document.querySelector('.error');
const params = new URLSearchParams(location.search);
const signup = params.has('start');
const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date = value => new Date(value).toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'});
const field = (name,label,placeholder,attrs='') => `<label>${label}<input name="${name}" placeholder="${placeholder}" required ${attrs}></label>`;
const button = (action,text,cls='gold',id='')=>`<button type="button" class="btn ${cls}" data-action="${action}" data-id="${id}">${text}</button>`;
const submit = text => `<button type="submit" class="btn gold">${text}</button>`;
const back = '<button type="button" data-action="home" class="link">Terug naar mijn account</button>';
const note = `${plan.trialDays} dagen gratis zonder betaalkaart. Daarna kies je zelf of je doorgaat voor ${price} per maand excl. btw.`;
let client, email;

function show(title,html,tag='Mijn account') {
  problem.hidden = true;
  root.innerHTML = `<div class="eyebrow">${tag} <i></i></div><h1>${title}</h1>${html}`;
}
function error(text) {
  problem.textContent = text;
  problem.hidden = false;
}

function login() {
  const title = signup ? 'Start je alliantie' : 'Welkom terug';
  const description = signup ? note : 'Log in om je alliantie te openen of je aan te sluiten bij je team.';
  const form = client ? `<form data-action="email">
    ${field('email','E-mailadres','jij@voorbeeld.nl','type="email" autocomplete="email"')}
    ${submit('Stuur mij een inlogcode')}
    <small>We mailen een eenmalige code onder het onderwerp “Je inlogcode voor Allytact”. Typ die code hier. Klik niet op een link in de mail. Bij je eerste aanmelding maken we een account aan. Lees hoe we met je <a href="/privacy/">gegevens omgaan</a>.</small>
  </form>` : `<p class="info">Dit is een voorvertoning. Registreren en inloggen zijn nog niet beschikbaar. In de demo kun je alle rollen uitproberen zonder account.</p>
    <a class="btn gold" href="/demo/">Open de demo</a>`;
  show(title,`<p>${description}</p>${form}`,signup?'Gratis proberen':'Inloggen');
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
  if (response.error) throw new Error('Versturen mislukt. Controleer je e-mailadres en probeer het over een minuut opnieuw.');
  show('Controleer je inbox',`<p>Vul de code in die we naar <b>${escape(email)}</b> hebben gestuurd. Onderwerp: <b>Je inlogcode voor Allytact</b>.</p>
    <form data-action="verify">
      ${field('code','E-mailcode','123456','autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6,10}"')}
      ${submit('Inloggen')}
    </form><button type="button" data-action="login" class="link">Ander e-mailadres of opnieuw versturen</button>`,'Inloggen');
  root.querySelector('input').focus();
}

async function verify(data) {
  const response = await client.auth.verifyOtp({email,token:data.code.trim(),type:'email'});
  if (response.error) throw new Error('De code klopt niet of is verlopen. Vraag zo nodig een nieuwe code aan.');
  await home(true);
}

function billing(team) {
  if (!team.owner) return team.active ? '' : '<p>De eigenaar kan het abonnement activeren.</p>';
  const paying = ['active','trialing'].includes(team.status);
  const subscribed = team.status && !['canceled','incomplete_expired'].includes(team.status);
  const trial = Date.parse(team.trial)>Date.now();
  const status = paying ? (team.ending?'Opgezegd, toegang tot ':team.status==='trialing'?'Eerste betaling op ':'Volgende betaling op ')+date(team.until)
    : subscribed ? 'Controleer je betaling in Stripe.'
    : trial ? 'Gratis proefperiode tot '+date(team.trial)+'. Daarna kies je zelf of je doorgaat.' : 'Je hebt geen actief abonnement.';
  // Account creation and the free period stay on Allytact. Checkout is only
  // offered after the trial, never as a step in signup.
  if (trial && !subscribed) return `<p>${status}</p>`;
  const checkout = subscribed ? '' : client.billing
    ? '<p>'+price+' per maand excl. btw. Stripe toont het totaal voordat je bevestigt.</p>' +
      button('checkout','Naar Stripe','glass',team.id)
    : '<small>Nieuwe betalingen zijn tijdelijk uit. Bestaande abonnementen kun je nog beheren.</small>';
  const portal = team.customer && client.portal
    ? button('portal',subscribed?'Abonnement beheren':'Facturen bekijken','glass',team.id) : '';
  return `<p>${status}</p>${checkout}${portal}`;
}

async function home(first=false) {
  const user = (await client.session())?.user;
  if (!user) return login();
  let teams = await client.api('/api/teams');
  const bill = params.get('billing');
  let message = '';
  if (bill) {
    history.replaceState(null,'','/account/');
    params.delete('billing');
    if (bill==='cancel') message='Betaling afgebroken. Er is niets gewijzigd.';
    else if (['return','success'].includes(bill) && client.portal) {
      const owned=teams.find(t=>t.owner);
      if (owned) {
        await client.api('/api/refresh',{},owned.id);
        teams = await client.api('/api/teams');
        if (bill==='success') message='Je bent terug van Stripe. Hieronder zie je de actuele status van je abonnement.';
      }
    }
  }
  if (first && signup && !teams.length) return create();
  show('Mijn allianties',`<p>${escape(user.email)}</p>
    ${message?'<p class="info">'+message+'</p>':''}
    ${teams.map(t=>`<article>
      <h3>${escape(t.name)} [${escape(t.tag)}]</h3>
      <small>${escape(t.world)} · ${t.owner?'Eigenaar':'Deelnemer'}</small>
      ${t.active?`<a class="btn gold" href="/app/?id=${t.id}">Open dashboard</a>`:''}
      ${billing(t)}
    </article>`).join('')}
    ${!teams.some(t=>t.owner)?button('new','Alliantie aanmaken'):''}
    ${button('invitation','Lid worden','glass secondary')}
    <button class="link" data-action="logout" type="button">Uitloggen</button>`);
}

function create() {
  show('Je alliantie aanmaken',`<p>${note}</p>
    <form data-action="create">
      ${field('name','Alliantienaam','Legio Aurea','maxlength="40"')}
      ${field('tag','Tag','LEG','maxlength="8"')}
      ${field('playerName','Jouw spelernaam','Aurelia','minlength="2" maxlength="40"')}
      ${field('world','Spelwereld','ts8.x1.international.travian.com','autocapitalize="off" spellcheck="false" maxlength="155"')}
      <small>Neem de servernaam uit je adresbalk over. Je spelwereld ligt na het aanmaken vast.</small>
      ${submit('Start '+plan.trialDays+' dagen gratis')}
    </form>${back}`,'Nieuwe alliantie');
}

function invitation() {
  show('Lid worden',`<p>Vraag je leider om een toegangscode. Bij een persoonlijke koppelcode krijg je je bestaande profiel.</p>
    <form data-action="join">
      ${field('code','Toegangscode of koppelcode','Code van je leider','maxlength="65" autocomplete="off" spellcheck="false"')}
      ${field('playerName','Jouw spelernaam','Maximus','minlength="2" maxlength="40"')}
      ${submit('Aanmelden bij alliantie')}
    </form>${back}`);
  root.querySelector('[name=code]').oninput = e => {
    const personal = e.target.value.includes('.');
    const player = root.querySelector('[name=playerName]');
    player.disabled = personal;
    player.closest('label').hidden=personal;
  };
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
    if (['create','join'].includes(action)) {
      const team = await client.api('/api/'+action,data);
      location.assign('/app/?id='+team.id);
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

try {
  client=await connect();
  if (client) await home(true);
  else login();
} catch {
  show('Verbinding mislukt','<p>Probeer het over een ogenblik opnieuw.</p><a href="/account/" class="btn glass">Opnieuw proberen</a>');
}
