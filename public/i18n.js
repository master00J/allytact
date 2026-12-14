// Taal van de interface. Nederlands is de bron; Engels, Duits, Italiaans en Spaans zijn vertalingen.
import { catalogs } from './locales.js';

export const LANGS = {
  nl: 'Nederlands',
  en: 'English',
  de: 'Deutsch',
  it: 'Italiano',
  es: 'Español'
};
export const LOCALES = { nl: 'nl-NL', en: 'en-GB', de: 'de-DE', it: 'it-IT', es: 'es-ES' };
const KEY = 'allytact.lang';
const listeners = new Set();
let lang = 'nl';

function supported(code) {
  const c = String(code || '').slice(0, 2).toLowerCase();
  return Object.hasOwn(LANGS, c) ? c : '';
}

export function detectLang() {
  try {
    const saved = supported(globalThis.localStorage?.getItem(KEY));
    if (saved) return saved;
  } catch { /* privémodus */ }
  const nav = globalThis.navigator?.languages || [globalThis.navigator?.language];
  for (const item of nav || []) {
    const hit = supported(item);
    if (hit) return hit;
  }
  return 'nl';
}

export function getLang() { return lang; }
export function numberLocale() { return LOCALES[lang] || 'nl-NL'; }

export function setLang(code, { persist = true } = {}) {
  const next = supported(code) || 'nl';
  if (next === lang) {
    if (globalThis.document) document.documentElement.lang = next;
    return lang;
  }
  lang = next;
  try { if (persist) globalThis.localStorage?.setItem(KEY, lang); } catch { }
  if (globalThis.document) document.documentElement.lang = lang;
  listeners.forEach(fn => fn(lang));
  return lang;
}

export function onLang(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key, vars) {
  if (!key) return '';
  const dict = catalogs[lang] || catalogs.nl;
  let s = dict[key] ?? catalogs.nl[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k] == null ? '' : String(vars[k]));
  return s;
}

export function tn(n, one, many, vars) {
  return t(Number(n) === 1 ? one : many, { n, ...vars });
}

export function labeled(prefix, extras = {}) {
  const keys = Object.keys(catalogs.nl).filter(k => k.startsWith(prefix + '.')).map(k => k.slice(prefix.length + 1));
  const o = {};
  for (const k of keys) {
    Object.defineProperty(o, k, {
      enumerable: true,
      get() {
        const label = t(prefix + '.' + k);
        return extras[k] != null ? [label, extras[k]] : label;
      }
    });
  }
  return o;
}

export function unitLabel(tribe, slot) {
  if (slot === 'hero' || slot === -1) return t('unit.hero');
  return t('unit.' + tribe + '.' + slot) || '';
}

export function tribeLabel(tribe) {
  return t('tribe.' + tribe) || t('tribe.unknown');
}

export function roleLabel(role) {
  return t('roles.' + role) || role;
}

export function langPicker(extra = '') {
  return `<label class="lang-picker"${extra}><span class="vh" data-i18n="lang.label">${t('lang.label')}</span>
    <select data-chg="lang" data-action="lang" data-i18n-attr="aria-label:lang.label" aria-label="${t('lang.label')}">${Object.entries(LANGS).map(([k, n]) => `<option value="${k}"${k === lang ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
}

export function applyDom(root = document) {
  if (root.documentElement) root.documentElement.lang = lang;
  for (const el of root.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    const vars = {};
    for (const attr of el.attributes) {
      if (attr.name.startsWith('data-i18n-') && attr.name !== 'data-i18n' && attr.name !== 'data-i18n-html' && attr.name !== 'data-i18n-attr') {
        vars[attr.name.slice(10).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = attr.value;
      }
    }
    const value = t(key, vars);
    if (el.tagName === 'META') el.setAttribute('content', value);
    else if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.placeholder = value;
    else if (el.hasAttribute('data-i18n-html')) el.innerHTML = value;
    else el.textContent = value;
  }
  for (const el of root.querySelectorAll('[data-i18n-attr]')) {
    for (const part of el.getAttribute('data-i18n-attr').split(',')) {
      const [attr, key] = part.split(':').map(s => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    }
  }
  for (const el of root.querySelectorAll('[data-unit]')) {
    const [tribe, slot] = el.dataset.unit.split('.');
    const name = el.querySelector('b');
    const tribeEl = el.querySelector('span, small');
    if (name) name.textContent = unitLabel(tribe, slot);
    if (tribeEl) tribeEl.textContent = tribeLabel(tribe);
  }
  const pickers = root.querySelectorAll('.lang-picker select');
  pickers.forEach(sel => { sel.value = lang; });
}

export function bindLangPicker(root = document) {
  root.addEventListener('change', e => {
    const sel = e.target.closest('.lang-picker select, [data-chg=lang], [data-action=lang]');
    if (!sel) return;
    setLang(sel.value);
    applyDom(root);
  });
}

lang = detectLang();
if (globalThis.document) document.documentElement.lang = lang;
