const menu = document.getElementById('toggle');
function toggle(open) {
  menu.setAttribute('aria-expanded', String(open));
  document.getElementById('nav').classList.toggle('open', open);
}
menu.onclick = () => toggle(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => { if (!menu.contains(e.target)) toggle(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggle(false);
    menu.focus();
  }
});

const clock = document.getElementById('clock');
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
