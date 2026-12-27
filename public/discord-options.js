// Iedereen in het gekozen kanaal kan deze informatie lezen. Alleen leden
// die hun profiel hebben gekoppeld, kunnen reageren.
import { t, getLang } from './i18n.js';

export const TOPICS = {
  announcements: ['Prikbord','Titel en tekst van nieuwe aankondigingen'],
  tasks: ['Groepstaken','Taken voor iedereen, met de deadline en voortgang'],
  events: ['Agenda','Afspraak, tijd, locatie en aanwezigheid'],
  polls: ['Stemmingen','Vraag, opties en de stemverdeling'],
  defense: ['Verdediging','Speler, dorp, coördinaten, deadline en tekort'],
  ops: ['Operaties','Operatienaam, doel, landing en aantal geplande golven'],
  resreq: ['Grondstoffen','Ontvanger, dorp en nog benodigde hoeveelheden'],
  claims: ['Nieuwe dorpen','Wie welke vallei claimt en wanneer de kolonisten aankomen'],
  sitters: ['Sitters','Wie een sitter zoekt, met een knop om het over te nemen'],
  goals: ['Alliantiebonussen','Donatiedoel, voortgang en resterend bedrag'],
  report: ['Dagbericht','Totalen van leden, kaart en planning'],
  members: ['Aanmeldingen','Wie lid wil worden, met knoppen om toe te laten of te weigeren']
};
// De server zoals de bot hem inricht: categorieën met hun kanalen, in de volgorde waarin leden ze zien. In de kanalen van
// TOPICS en in start schrijft alleen de bot. In de andere praten de leden; de categorie lead is alleen voor de leiding.
export const LAYOUT = {
  info: ['start','announcements','events','polls','report'],
  talk: ['chat','questions','sitters','battles','voice'],
  war: ['defense','ops','warchat','warvoice'],
  eco: ['resreq','claims','tasks','goals'],
  lead: ['leaders','members','diplomacy']
};
export const ROOMS = Object.values(LAYOUT).flat();
export const VOICE = ['voice','warvoice'];
// Niet elke alliantie heeft deze nodig. Ze staan in het dashboard klaar om aan te vinken.
export const OPTIONAL = ['warvoice','diplomacy'];
export const groupOf = k => Object.keys(LAYOUT).find(g => LAYOUT[g].includes(k));
// Rechten in de uitnodiging: kanalen bekijken, berichten versturen, links insluiten en kanalen beheren.
// Het laatste recht gebruikt de bot alleen om op verzoek van de leider kanalen aan te maken.
export const BOT_PERMISSIONS = '19472';
// Online komen daar bijnamen beheren, rollen beheren en leden verwijderen bij: gekoppelde leden krijgen hun Travian-naam en een
// rol voor hun volk, en wie de alliantie verlaat, gaat van de server als de leider dat aanzette.
export const CLOUD_PERMISSIONS = '402672658';
// Rollen die de bot op verzoek aanmaakt. Zonder extra rechten kan hij ze veilig uitdelen: member aan gekoppelde leden, lead
// aan de leiding uit Allytact. Defense en offense kiest een lid zelf, om vermeld te worden.
export const RANKS = {
  member: { color: 0 },
  lead: { color: 0xe0b040, hoist: true },
  defense: { color: 0x3f8fbf, mentionable: true },
  offense: { color: 0xc95145, mentionable: true }
};
// Rechten die de leider aan de rol van de leiding of een eigen rol kan geven, met hun bits bij Discord. De bot moet elk
// recht zelf hebben om het te geven. Beheerder, verbannen en rollen of de server beheren horen daar bewust niet bij.
export const RIGHTS = {
  messages: [13], timeout: [40], nicknames: [27], voice: [22, 24], mention: [17], channels: [4], kick: [1]
};
export const permissionsFor = (rights, base = '0') => String(rights.flatMap(r => RIGHTS[r]).reduce((sum, bit) => sum | BigInt(1) << BigInt(bit), BigInt(base)));
export const botInvite = (appId, guildId, permissions = BOT_PERMISSIONS) => 'https://discord.com/oauth2/authorize?' + new URLSearchParams({
  client_id: appId, scope: 'bot applications.commands', permissions,
  ...(guildId ? { guild_id: guildId, disable_guild_select: 'true' } : {})
});
// Zo schrijft Discord een kanaalnaam: kleine letters en streepjes.
export const channelName = label => label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 90);
export const COMMANDS = [
  ['koppel', 'Gebruik je Discord-code of vraag met je spelernaam een koppeling aan.'],
  ['overzicht', 'Bekijk het dagbericht en de openstaande acties.'],
  ['taken', 'Bekijk je taken en vink ze per persoon af.'],
  ['prikbord', 'Lees de laatste aankondigingen en bevestig dat je ze zag.'],
  ['agenda', 'Bekijk afspraken en laat weten of je komt.'],
  ['overleg', 'Lees de algemene alliantiechat of plaats een bericht als de leider dit toestaat.'],
  ['stemmen', 'Bekijk lopende stemmingen en breng je stem uit.'],
  ['verdediging', 'Bekijk oproepen en de ontbrekende hulp.'],
  ['oproep', 'Meld een inkomende aanval op een eigen dorp.'],
  ['hulp', 'Plan verdediging vanuit je eigen dorp met de looptijd uit het spel.'],
  ['operaties', 'Bekijk je planning of meld een golf aan met dorp, operatiecode en looptijd.'],
  ['grondstoffen', 'Bekijk openstaande verzoeken en tekorten.'],
  ['toezeggen', 'Reserveer een deel van een grondstoffenverzoek.'],
  ['bonussen', 'Bekijk de voortgang van gezamenlijke donaties.'],
  ['bijdrage', 'Noteer een in Travian bijgeschreven bijdrage.'],
  ['opgave', 'Werk de troepenopgave van een eigen dorp bij.'],
  ['verzoek', 'Vraag grondstoffen voor je eigen dorp.'],
  ['status', 'Zet je beschikbaarheid op actief, even weg of vakantie.'],
  ['meldingen', 'Zet herinneringen via privéberichten aan of uit.'],
  ['bericht', 'Plaats een aankondiging als lid van de leiding.'],
  ['taak', 'Maak als leiding een taak voor een lid of iedereen.'],
  ['afspraak', 'Plan als leiding een afspraak in de agenda.'],
  ['stemming', 'Open als leiding een stemming met twee tot acht opties.'],
  ['ontkoppel', 'Verbreek de koppeling met je spelersprofiel.'],
  ['help', 'Toon de commando’s en de manier van koppelen.']
];

// Een tweede commando, /oorlog. Discord staat per commando hoogstens 25 onderdelen toe.
export const WAR_COMMANDS = [
  ['nu', 'Zie de oorlogssituatie: aanvallen, tekorten, graan en nachtwacht.'],
  ['planning', 'Zie al je persoonlijke opdrachten op volgorde.'],
  ['versterkingen', 'Zie de beschikbare verdediging per regio.'],
  ['nachtwacht', 'Zie wie de nachtwacht houdt en neem een dienst op je.'],
  ['vijand', 'Zie wat de alliantie over een speler weet.'],
  ['gereed', 'Bevestig dat je je golven voor een operatie verstuurt.'],
  ['tekorten', 'Zie wat er ontbreekt: verdediging, graan, grondstoffen en wachtdiensten.'],
  ['nood', 'Stuur een noodoproep naar wie nu waakt en de beschikbare leiding.']
];

// Talen van de Discord-bot. Website en dashboard kennen er vijf (LANGS in i18n.js), de bot ook Turks en Grieks.
export const BOT_LANGUAGES = {
  de: 'Deutsch', en: 'English', es: 'Español', it: 'Italiano', nl: 'Nederlands', tr: 'Türkçe', el: 'Ελληνικά'
};

// Commando's en opties staan in Discord in de taal van de bot (zie commandsFor in discord/commands.mjs). De
// Nederlandse naam blijft de sleutel die de bot ontvangt. Volgorde: en, de, it, es, tr, el. Namen zijn kleine
// letters zonder spaties.
export const DISCORD_NAMES = {
  alliantie: ['alliance', 'allianz', 'alleanza', 'alianza', 'birlik', 'συμμαχία'],
  koppel: ['link', 'koppeln', 'collega', 'vincular', 'bağla', 'σύνδεση'],
  overzicht: ['overview', 'übersicht', 'panoramica', 'resumen', 'özet', 'επισκόπηση'],
  taken: ['tasks', 'aufgaben', 'compiti', 'tareas', 'görevler', 'εργασίες'],
  prikbord: ['noticeboard', 'pinnwand', 'bacheca', 'tablón', 'duyurular', 'ανακοινώσεις'],
  agenda: ['agenda', 'termine', 'agenda', 'agenda', 'takvim', 'ημερολόγιο'],
  overleg: ['chat', 'chat', 'chat', 'chat', 'sohbet', 'συζήτηση'],
  stemmen: ['polls', 'umfragen', 'sondaggi', 'encuestas', 'oylamalar', 'ψηφοφορίες'],
  verdediging: ['defense', 'verteidigung', 'difesa', 'defensa', 'savunma', 'άμυνα'],
  oproep: ['alert', 'alarm', 'allarme', 'alerta', 'alarm', 'συναγερμός'],
  hulp: ['reinforce', 'unterstützen', 'rinforzo', 'refuerzo', 'destek', 'ενίσχυση'],
  operaties: ['operations', 'operationen', 'operazioni', 'operaciones', 'operasyonlar', 'επιχειρήσεις'],
  grondstoffen: ['resources', 'rohstoffe', 'risorse', 'recursos', 'hammaddeler', 'πόροι'],
  toezeggen: ['pledge', 'zusagen', 'promettere', 'prometer', 'taahhüt', 'δέσμευση'],
  bonussen: ['bonuses', 'boni', 'bonus', 'bonos', 'bonuslar', 'μπόνους'],
  bijdrage: ['contribute', 'beitrag', 'contributo', 'aporte', 'katkı', 'συνεισφορά'],
  opgave: ['troops', 'truppen', 'truppe', 'tropas', 'askerler', 'στρατεύματα'],
  verzoek: ['request', 'anfrage', 'richiesta', 'solicitud', 'talep', 'αίτημα'],
  status: ['status', 'status', 'stato', 'estado', 'durum', 'κατάσταση'],
  meldingen: ['notifications', 'benachrichtigungen', 'notifiche', 'avisos', 'bildirimler', 'ειδοποιήσεις'],
  bericht: ['announce', 'ankündigen', 'annuncio', 'anuncio', 'duyuru', 'ανακοίνωση'],
  taak: ['task', 'aufgabe', 'compito', 'tarea', 'görev', 'εργασία'],
  afspraak: ['event', 'termin', 'evento', 'evento', 'etkinlik', 'εκδήλωση'],
  stemming: ['poll', 'umfrage', 'sondaggio', 'encuesta', 'oylama', 'ψηφοφορία'],
  ontkoppel: ['unlink', 'entkoppeln', 'scollega', 'desvincular', 'ayır', 'αποσύνδεση'],
  help: ['help', 'hilfe', 'aiuto', 'ayuda', 'yardım', 'βοήθεια'],
  oorlog: ['war', 'krieg', 'guerra', 'guerra', 'savaş', 'πόλεμος'],
  nu: ['now', 'lage', 'situazione', 'ahora', 'şimdi', 'τώρα'],
  planning: ['schedule', 'planung', 'piano', 'plan', 'plan', 'πλάνο'],
  versterkingen: ['reinforcements', 'verstärkungen', 'rinforzi', 'refuerzos', 'takviyeler', 'ενισχύσεις'],
  nachtwacht: ['nightwatch', 'nachtwache', 'guardia', 'guardia', 'nöbet', 'σκοπιά'],
  vijand: ['enemy', 'feind', 'nemico', 'enemigo', 'düşman', 'εχθρός'],
  gereed: ['ready', 'bereit', 'pronto', 'listo', 'hazır', 'έτοιμος'],
  tekorten: ['shortages', 'fehlmengen', 'carenze', 'faltas', 'eksikler', 'ελλείψεις'],
  nood: ['emergency', 'notruf', 'emergenza', 'emergencia', 'acil', 'ανάγκη'],
  speler: ['player', 'spieler', 'giocatore', 'jugador', 'oyuncu', 'παίκτης'],
  code: ['code', 'code', 'codice', 'código', 'kod', 'κωδικός'],
  spelernaam: ['playername', 'spielername', 'giocatore', 'jugador', 'oyuncu', 'παίκτης'],
  dorp: ['village', 'dorf', 'villaggio', 'aldea', 'köy', 'χωριό'],
  looptijd: ['duration', 'laufzeit', 'durata', 'duración', 'süre', 'διάρκεια'],
  reistijd: ['duration', 'laufzeit', 'durata', 'duración', 'süre', 'διάρκεια'],
  vertraging: ['delay', 'verzögerung', 'ritardo', 'retraso', 'gecikme', 'καθυστέρηση'],
  golf: ['wave', 'welle', 'ondata', 'oleada', 'dalga', 'κύμα'],
  aankomst: ['arrival', 'ankunft', 'arrivo', 'llegada', 'varış', 'άφιξη'],
  verdedigers: ['defenders', 'verteidiger', 'difensori', 'defensores', 'savunmacılar', 'αμυντικοί'],
  vertrek: ['departure', 'abmarsch', 'partenza', 'salida', 'kalkış', 'αναχώρηση'],
  hout: ['wood', 'holz', 'legno', 'madera', 'odun', 'ξύλο'],
  klei: ['clay', 'lehm', 'argilla', 'barro', 'tuğla', 'πηλός'],
  ijzer: ['iron', 'eisen', 'ferro', 'hierro', 'demir', 'σίδερο'],
  graan: ['crop', 'getreide', 'grano', 'cereal', 'tahıl', 'σιτάρι'],
  reden: ['reason', 'grund', 'motivo', 'motivo', 'sebep', 'λόγος'],
  aantal: ['amount', 'betrag', 'importo', 'cantidad', 'miktar', 'ποσότητα'],
  voet: ['infantry', 'infanterie', 'fanteria', 'infantería', 'piyade', 'πεζικό'],
  paard: ['cavalry', 'kavallerie', 'cavalleria', 'caballería', 'süvari', 'ιππικό'],
  aanval: ['attack', 'angriff', 'attacco', 'ataque', 'saldırı', 'επίθεση'],
  verkenners: ['scouts', 'späher', 'esploratori', 'exploradores', 'casuslar', 'ανιχνευτές'],
  keuze: ['choice', 'auswahl', 'scelta', 'opción', 'seçim', 'επιλογή'],
  tekst: ['text', 'text', 'testo', 'texto', 'metin', 'κείμενο'],
  titel: ['title', 'titel', 'titolo', 'título', 'başlık', 'τίτλος'],
  lid: ['member', 'mitglied', 'membro', 'miembro', 'üye', 'μέλος'],
  deadline: ['deadline', 'frist', 'scadenza', 'plazo', 'son-tarih', 'προθεσμία'],
  start: ['start', 'beginn', 'inizio', 'inicio', 'başlangıç', 'έναρξη'],
  locatie: ['location', 'ort', 'luogo', 'lugar', 'konum', 'τοποθεσία'],
  opties: ['options', 'optionen', 'opzioni', 'opciones', 'seçenekler', 'επιλογές'],
  uren: ['hours', 'stunden', 'ore', 'horas', 'saat', 'ώρες']
};
const NAME_ORDER = ['en', 'de', 'it', 'es', 'tr', 'el'];
export function discordName(lang, key) {
  const i = NAME_ORDER.indexOf(lang);
  return i < 0 ? key : DISCORD_NAMES[key]?.[i] || key;
}
// De keuze in het menu van een bericht: Apps → Vertalen.
export const TRANSLATE_NAMES = {
  nl: 'Vertalen', en: 'Translate', de: 'Übersetzen', it: 'Traduci', es: 'Traducir', tr: 'Çevir', el: 'Μετάφραση'
};
// Zoals een lid het commando in Discord ziet, bijvoorbeeld /alliance tasks.
export function slash(lang, sub) {
  if (sub === 'oorlog') return '/' + discordName(lang, sub);
  return '/' + discordName(lang, WAR_COMMANDS.some(([k]) => k === sub) ? 'oorlog' : 'alliantie') + (sub ? ' ' + discordName(lang, sub) : '');
}

export function topicLabel(k) {
  return [t('dc.topic.' + k), t('dc.topic.' + k + '.p')];
}

// De naam in de taal van de bot, de uitleg in de taal van het dashboard.
export function commandList(lang = getLang(), list = COMMANDS) {
  return list.map(([k]) => [discordName(lang, k), t('dc.cmd.' + k)]);
}
