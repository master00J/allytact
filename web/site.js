// De verkoopsite staat per taal vooraf vertaald (web/build.mjs); dit script laadt geen vertalingen.
// Een inloglink van Supabase komt op de hoofdpagina binnen; het account handelt hem af.
if (/[#&]access_token=/.test(location.hash)) location.replace('/account/' + location.hash);

const LANGS = ['nl', 'en', 'de', 'it', 'es'];
const page = document.documentElement.lang;
function remember(lang) {
  try { localStorage.setItem('allytact.lang', lang); } catch { /* privémodus */ }
  document.cookie = 'allytact-lang=' + lang + '; path=/; max-age=31536000; samesite=lax';
}
function visit(lang) {
  const target = lang === 'nl' ? '/' : '/' + lang + '/';
  if (target !== location.pathname) location.assign(target + location.hash);
}
document.querySelector('[data-site-lang]')?.addEventListener('change', e => {
  remember(e.target.value);
  visit(e.target.value);
});
// Normaal stuurt Vercel bezoekers al naar hun taal. Lukt dat niet, dan doet de browser het.
// Zoekmachines blijven op de Nederlandse pagina; elke taal heeft een eigen adres voor hen.
if (location.pathname === '/' && page === 'nl' && !/bot|crawl|spider|slurp/i.test(navigator.userAgent)) {
  let saved = '';
  try { saved = localStorage.getItem('allytact.lang') || ''; } catch { }
  const wanted = LANGS.includes(saved) ? saved
    : (navigator.languages || [navigator.language]).map(l => String(l || '').slice(0, 2).toLowerCase()).find(l => LANGS.includes(l));
  if (wanted && wanted !== 'nl') visit(wanted);
}

const menu = document.getElementById('toggle');

function toggle(open) {
  if (!menu) return;
  menu.setAttribute('aria-expanded', String(open));
  document.getElementById('nav')?.classList.toggle('open', open);
}
if (menu) {
  menu.onclick = () => toggle(menu.getAttribute('aria-expanded') !== 'true');
  document.addEventListener('click', e => { if (!menu.contains(e.target) && !e.target.closest('#nav')) toggle(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      toggle(false);
      menu.focus();
    }
  });
}

const clock = document.getElementById('clock');
if (clock) {
  const targets = Array.from(document.querySelectorAll('[data-after]'), el => ({
    el, at: Date.now() + Number(el.dataset.after) * 60000
  }));
  const time = date => date.toISOString().slice(11, 19);
  function tick() {
    clock.textContent = time(new Date());
    for (const { el, at } of targets) el.textContent = time(new Date(Math.max(0, at - Date.now())));
  }
  tick();
  setInterval(tick, 1000);
}
