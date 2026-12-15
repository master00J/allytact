// Laadt de vertalingen van één taal. Zonder bouwstap (lokale server, tests) komen alle talen
// uit locales.js; web/build.mjs vervangt dit bestand door één los bestand per taal.
export async function loadCatalog(lang) {
  const { catalogs } = await import('./locales.js');
  return catalogs[lang] || catalogs.en;
}
