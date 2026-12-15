// De verkoopsite staat per taal vooraf vertaald (web/build.mjs); dit script laadt geen vertalingen.
// Een inloglink van Supabase komt op de hoofdpagina binnen; het account handelt hem af.
if (/[#&]access_token=/.test(location.hash)) location.replace('/account/' + location.hash);

const LANGS = ['nl', 'en', 'de', 'it', 'es'];
const page = document.documentElement.lang;
function remember(lang) {
  try { localStorage.setItem('allytact.lang', lang); } catch { /* privémodus */ }
  document.cookie = 'allytact-lang=' + lang + '; path=/; max-age=31536000; samesite=lax';
}
function visit(lang, target = lang === 'en' ? '/' : '/' + lang + '/') {
  if (target !== location.pathname) location.assign(target + location.hash);
}
// Een taalkeuze opent dezelfde pagina in die taal (data-href), anders de hoofdpagina.
document.querySelector('[data-site-lang]')?.addEventListener('change', e => {
  remember(e.target.value);
  visit(e.target.value, e.target.selectedOptions[0]?.dataset.href || undefined);
});
// Eerste bezoek is Engels op /. Een eerdere keuze (cookie/localStorage) gaat terug naar die taal.
if (location.pathname === '/' && page === 'en' && !/bot|crawl|spider|slurp/i.test(navigator.userAgent)) {
  let saved = '';
  try { saved = localStorage.getItem('allytact.lang') || ''; } catch { }
  if (LANGS.includes(saved) && saved !== 'en') visit(saved);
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

// ---------- Landingspagina: interactie ----------
// Alles werkt ook zonder JavaScript: dan staan de voorbeelden stil in hun eindtoestand.
const root = document.documentElement;
root.classList.add('js');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = new Intl.NumberFormat(page);
const hms = sec => {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
};
const clockOf = sec => { sec = ((Math.round(sec) % 86400) + 86400) % 86400; return hms(sec).padStart(8, '0'); };
for (const el of document.querySelectorAll('[data-num]')) el.textContent = num.format(Number(el.dataset.num));

// Kop met schaduw zodra de pagina scrolt.
const top = document.querySelector('.top');
const onScroll = () => top?.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Onderdelen schuiven rustig in beeld.
if ('IntersectionObserver' in window && !reduced) {
  const seen = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of document.querySelectorAll('.reveal')) seen.observe(el);
} else for (const el of document.querySelectorAll('.reveal')) el.classList.add('in');

// Aftellers die met de echte klok meelopen.
const started = Date.now();
const countdowns = [...document.querySelectorAll('[data-count]')];
setInterval(() => { for (const el of countdowns) el.textContent = hms(Number(el.dataset.count) - (Date.now() - started) / 1000); }, 1000);
for (const el of countdowns) el.textContent = hms(Number(el.dataset.count));

// ---- Verdediging: helpers melden zich, de balk vult tot de aanval gedekt is ----
const def = document.querySelector('.mock-def');
let defTimer;
function playDefense() {
  if (!def) return;
  clearInterval(defTimer);
  const need = Number(def.querySelector('[data-num]').dataset.num);
  const rows = [...def.querySelectorAll('[data-help]')];
  const fill = def.querySelector('[data-fill]'), shown = def.querySelector('[data-fill-num]'), done = def.querySelector('[data-covered]');
  let total = 0, i = 0;
  const show = () => {
    fill.style.width = Math.min(100, total / need * 100) + '%';
    shown.textContent = num.format(total);
    done.classList.toggle('on', total >= need);
  };
  const step = () => {
    if (i >= rows.length) return clearInterval(defTimer);
    rows[i].classList.add('on');
    total += Number(rows[i].dataset.help);
    i++;
    show();
  };
  for (const r of rows) r.classList.remove('on');
  done.classList.remove('on');
  show();
  if (reduced) { while (i < rows.length) step(); return; }
  defTimer = setInterval(step, 900);
  setTimeout(step, 250);
}

// ---- Aanvallen: vier golven die op dezelfde seconde landen ----
const atk = document.querySelector('.mock-atk');
if (atk) {
  const land = Math.ceil((Date.now() / 1000 + 26 * 60) / 60) * 60;
  atk.querySelector('[data-land]').textContent = clockOf(land);
  const sent = atk.querySelector('[data-t="sent"]')?.textContent || '';
  const waves = [...atk.querySelectorAll('[data-travel]')];
  const dots = [...atk.querySelectorAll('.track i')];
  const update = () => {
    const now = Date.now() / 1000;
    waves.forEach((w, i) => {
      const travel = Number(w.dataset.travel), depart = land - travel, left = depart - now;
      const done = left <= 0;
      w.classList.toggle('sent', done);
      w.querySelector('.go time').textContent = done ? '✓' : hms(left);
      if (done && sent) w.querySelector('.go small').textContent = sent;
      dots[i]?.style.setProperty('--p', Math.min(1, Math.max(0, (now - depart) / travel)).toFixed(4));
    });
  };
  update();
  setInterval(update, 1000);
}

// ---- Kaart: een voorbeeldwereld met kleurmodi en bereik ----
const mapMock = document.querySelector('.mock-map');
if (mapMock) {
  const svg = mapMock.querySelector('svg'), key = mapMock.querySelector('[data-key]');
  const label = k => mapMock.querySelector('[data-l="' + k + '"]')?.textContent || k;
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const groups = [
    { rel: 'ours', tag: 'LEG', x: -14, y: 2, n: 26, spread: 9 },
    { rel: 'ally', tag: 'NOVA', x: -18, y: -12, n: 18, spread: 8 },
    { rel: 'enemy', tag: 'RAV', x: 14, y: -4, n: 24, spread: 9 },
    { rel: 'other', tag: 'SOL', x: 8, y: 13, n: 16, spread: 8 },
    { rel: 'other', tag: '', x: 0, y: 0, n: 40, spread: 30 }
  ];
  const villages = [];
  for (const g of groups) for (let i = 0; i < g.n; i++) {
    const x = Math.round(g.x + (rnd() - .5) * g.spread * 2), y = Math.round(g.y + (rnd() - .5) * g.spread * 1.4);
    if (Math.abs(x) > 30 || Math.abs(y) > 19 || villages.some(v => v.x === x && v.y === y)) continue;
    const r = rnd();
    villages.push({ x, y, rel: g.rel, tag: g.tag, act: g.rel === 'ours' ? (r < .8 ? 'grow' : 'flat') : r < .45 ? 'grow' : r < .75 ? 'flat' : 'idle', size: .55 + rnd() * .4 });
  }
  const COLORS = {
    rel: { ours: '#edc47a', ally: '#68d3b3', enemy: '#ff866b', other: '#5a6a92' },
    ally: { LEG: '#edc47a', NOVA: '#3bc9db', RAV: '#ff6b5e', SOL: '#b197fc', '': '#46557c' },
    act: { grow: '#69db7c', flat: '#6b7a9e', idle: '#ff6b5e' }
  };
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  for (let i = -30; i <= 30; i += 10) { svg.append(el('line', { class: 'g', x1: i, y1: -21, x2: i, y2: 21 })); }
  for (let i = -20; i <= 20; i += 10) { svg.append(el('line', { class: 'g', x1: -32, y1: i, x2: 32, y2: i })); }
  const home = { x: -14, y: 2 };
  const reach = el('circle', { class: 'reach', cx: home.x, cy: -home.y, r: 11 });
  svg.append(reach);
  const rects = villages.map(v => { const r = el('rect', { x: v.x - v.size / 2, y: -v.y - v.size / 2, width: v.size, height: v.size, rx: .12 }); svg.append(r); return r; });
  const capital = el('rect', { x: home.x - .7, y: -home.y - .7, width: 1.4, height: 1.4, rx: .2, fill: '#edc47a', stroke: '#fff', 'stroke-width': .18 });
  svg.append(capital);
  for (const [text, x, y] of [['[LEG]', -14, 7], ['[NOVA]', -18, -7], ['[RAV]', 14, 1.5], ['[SOL]', 8, 18]]) {
    const t = el('text', { x, y: -y, 'text-anchor': 'middle' });
    t.textContent = text;
    svg.append(t);
  }
  let mode = 'rel';
  const paint = () => {
    villages.forEach((v, i) => rects[i].setAttribute('fill', mode === 'rel' ? COLORS.rel[v.rel] : mode === 'ally' ? COLORS.ally[v.tag] : COLORS.act[v.act]));
    const items = mode === 'rel' ? ['ours', 'ally', 'enemy', 'other'].map(k => [COLORS.rel[k], label(k)])
      : mode === 'ally' ? Object.entries(COLORS.ally).map(([tag, c]) => [c, tag ? '[' + tag + ']' : label('other')])
        : ['grow', 'flat', 'idle'].map(k => [COLORS.act[k], label(k)]);
    key.replaceChildren(...items.map(([c, text]) => { const s = document.createElement('span'), i = document.createElement('i'); i.style.background = c; s.append(i, text); return s; }));
  };
  for (const b of mapMock.querySelectorAll('[data-mode]')) b.addEventListener('click', () => {
    mode = b.dataset.mode;
    for (const o of mapMock.querySelectorAll('[data-mode]')) o.setAttribute('aria-pressed', String(o === b));
    paint();
  });
  const reachBtn = mapMock.querySelector('[data-reach]');
  reachBtn?.addEventListener('click', () => {
    const on = reachBtn.getAttribute('aria-pressed') !== 'true';
    reachBtn.setAttribute('aria-pressed', String(on));
    reach.classList.toggle('on', on);
  });
  paint();
}

// ---- Discord: het commando wordt getypt, daarna volgt het privéantwoord ----
const dc = document.querySelector('.mock-dc');
let typeTimer, replyTimer;
function playDiscord() {
  if (!dc) return;
  clearInterval(typeTimer);
  clearTimeout(replyTimer);
  const line = dc.querySelector('[data-type]'), reply = dc.querySelector('[data-reply]');
  const text = line.dataset.type;
  reply.classList.remove('on');
  if (reduced) { line.textContent = text; reply.classList.add('on'); return; }
  let i = 0;
  line.textContent = '';
  typeTimer = setInterval(() => {
    line.textContent = text.slice(0, ++i);
    if (i >= text.length) {
      clearInterval(typeTimer);
      replyTimer = setTimeout(() => reply.classList.add('on'), 650);
    }
  }, 55);
}

// ---- Tabs van de rondleiding, ook met de pijltjestoetsen ----
const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];
const plays = { 'pane-def': playDefense, 'pane-dc': playDiscord };
function select(tab, focus = false) {
  clearInterval(defTimer);
  clearInterval(typeTimer);
  clearTimeout(replyTimer);
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  if (focus) tab.focus();
  plays[tab.getAttribute('aria-controls')]?.();
}
for (const t of tabs) {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', e => {
    const i = tabs.indexOf(t);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next == null) return;
    e.preventDefault();
    select(tabs[(next + tabs.length) % tabs.length], true);
  });
}
// De verdediging speelt af zodra de rondleiding in beeld komt.
const tour = document.getElementById('functies');
if (tour && 'IntersectionObserver' in window) {
  const once = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    once.disconnect();
    const active = tabs.find(t => t.getAttribute('aria-selected') === 'true');
    if (active) plays[active.getAttribute('aria-controls')]?.();
  }, { threshold: .25 });
  once.observe(tour);
} else if (tour) playDefense();
// Op een onderwerppagina staat één voorbeeld zonder tabs: dat speelt af zodra het in beeld komt.
const solo = !tour && document.querySelector('.topic-mock');
if (solo) {
  const play = () => { playDefense(); playDiscord(); };
  if ('IntersectionObserver' in window) {
    const once = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      once.disconnect();
      play();
    }, { threshold: .25 });
    once.observe(solo);
  } else play();
}

// ---- Rekenhulp: looptijd en vertrektijd, met dezelfde regels als de app ----
const form = document.getElementById('calc');
const data = JSON.parse(document.getElementById('units-data')?.textContent || '{}');
if (form && Object.keys(data).length) {
  const F = form.elements, out = k => form.querySelector('[data-out="' + k + '"]');
  const words = k => form.querySelector('[data-t="' + k + '"]')?.textContent || '';
  const SPEED = { 1: 1, 2: 2, 3: 2, 5: 2, 10: 4 };
  const parse = v => {
    const m = /^\s*\(?\s*([-−]?\d{1,3})\s*[|,;/\s]\s*([-−]?\d{1,3})\s*\)?\s*$/.exec(v || '');
    if (!m) return null;
    const [x, y] = [m[1], m[2]].map(n => Number(n.replace('−', '-')));
    return Math.abs(x) <= 200 && Math.abs(y) <= 200 ? { x, y } : null;
  };
  const dist = (a, b) => {
    let dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
    dx = Math.min(dx, 401 - dx); dy = Math.min(dy, 401 - dy);
    return Math.sqrt(dx * dx + dy * dy);
  };
  F.tribe.replaceChildren(...Object.entries(data).map(([id, t]) => new Option(t.name, id)));
  const fillUnits = () => {
    const keep = F.unit.value;
    F.unit.replaceChildren(...data[F.tribe.value].units.map(([name, speed], i) => new Option(name + ' · ' + speed, String(i))));
    if (keep && F.unit.options[keep]) F.unit.value = keep;
  };
  F.tribe.addEventListener('change', fillUnits);
  fillUnits();
  const calc = () => {
    const a = parse(F.from.value), b = parse(F.to.value);
    F.from.setAttribute('aria-invalid', String(!a));
    F.to.setAttribute('aria-invalid', String(!b));
    out('bad').hidden = !!(a && b);
    if (!a || !b) { for (const k of ['dist', 'travel', 'depart', 'day']) out(k).textContent = k === 'day' ? '' : '–'; return; }
    const speed = data[F.tribe.value].units[F.unit.value][1];
    const ts = Math.min(20, Math.max(0, Math.round(Number(F.ts.value) || 0)));
    const d = dist(a, b), v = speed * (SPEED[F.ws.value] || 1);
    const travel = Math.round((Math.min(d, 20) + Math.max(0, d - 20) / (1 + 0.2 * ts)) / v * 3600);
    const [h, m, s] = (F.landing.value || '00:00:00').split(':').map(Number);
    const at = (h || 0) * 3600 + (m || 0) * 60 + (s || 0) - travel;
    const days = Math.floor(at / 86400);
    out('dist').textContent = words('fields').replace('{n}', d.toLocaleString(page, { maximumFractionDigits: 1 }));
    out('travel').textContent = hms(travel);
    out('depart').textContent = clockOf(at);
    out('day').textContent = days === -1 ? words('prev') : days < -1 ? words('ago').replace('{n}', String(-days)) : '';
  };
  form.addEventListener('input', calc);
  form.addEventListener('change', calc);
  form.addEventListener('submit', e => e.preventDefault());
  calc();
}

// ---- Prijs per lid ----
const per = document.querySelector('.per');
if (per) {
  const range = per.querySelector('input'), count = per.querySelector('[data-per-n]'), cost = per.querySelector('[data-per-cost]');
  const money = new Intl.NumberFormat(page, { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 });
  const update = () => {
    count.textContent = range.value;
    range.setAttribute('aria-valuenow', range.value);
    cost.textContent = money.format(Number(per.dataset.cents) / Number(range.value) / 100);
  };
  range.addEventListener('input', update);
  update();
}
