// De URL bepaalt de taal van vooraf vertaalde pagina's, ook bij een andere opgeslagen voorkeur.
document.querySelector('[data-site-lang]')?.addEventListener('change', e => {
  const lang = e.target.value;
  const target = e.target.selectedOptions[0].dataset.href;
  try { localStorage.setItem('allytact.lang', lang); } catch { /* privémodus */ }
  document.cookie = 'allytact-lang=' + lang + '; path=/; max-age=31536000; samesite=lax';
  if (target && target !== location.pathname) location.assign(target + location.hash);
});
