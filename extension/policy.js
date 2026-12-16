// Gedeeld door de achtergrond en de geïsoleerde scriptomgeving op het HQ.
const selectionPolicy = Object.freeze({
  message: 'allytact:selection',
  isHQ(url) {
    return url.origin === 'https://www.allytact.com' && !url.username && !url.password &&
      (url.pathname === '/app/' || url.pathname === '/demo/');
  },
  isText(text) {
    return typeof text === 'string' && text.length <= 32768 && /\S/u.test(text) && !text.includes('\0');
  }
});
