// Losse pagina's zoals privacy: vertaald in de browser, met dezelfde taalkeuze als de app.
import { applyDom, bindLangPicker, langPicker } from '../public/i18n.js';

document.querySelector('.account')?.insertAdjacentHTML('afterbegin', langPicker());
applyDom();
bindLangPicker();
