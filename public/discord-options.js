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
  goals: ['Alliantiebonussen','Donatiedoel, voortgang en resterend bedrag'],
  report: ['Dagbericht','Totalen van leden, kaart en planning']
};
// Rechten in de uitnodiging: kanalen bekijken, berichten versturen, links insluiten en kanalen beheren.
// Het laatste recht gebruikt de bot alleen om op verzoek van de leider kanalen aan te maken.
export const BOT_PERMISSIONS = '19472';
export const botInvite = (appId, guildId) => 'https://discord.com/oauth2/authorize?' + new URLSearchParams({
  client_id: appId, scope: 'bot applications.commands', permissions: BOT_PERMISSIONS,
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

// Discord toont commando's en opties in de taal van de gebruiker. De Nederlandse naam blijft de
// sleutel die de bot ontvangt. Volgorde: en, de, it, es. Namen zijn kleine letters zonder spaties.
export const DISCORD_NAMES = {
  alliantie: ['alliance', 'allianz', 'alleanza', 'alianza'],
  koppel: ['link', 'koppeln', 'collega', 'vincular'],
  overzicht: ['overview', 'übersicht', 'panoramica', 'resumen'],
  taken: ['tasks', 'aufgaben', 'compiti', 'tareas'],
  prikbord: ['noticeboard', 'pinnwand', 'bacheca', 'tablón'],
  agenda: ['agenda', 'termine', 'agenda', 'agenda'],
  overleg: ['chat', 'chat', 'chat', 'chat'],
  stemmen: ['polls', 'umfragen', 'sondaggi', 'encuestas'],
  verdediging: ['defense', 'verteidigung', 'difesa', 'defensa'],
  oproep: ['alert', 'alarm', 'allarme', 'alerta'],
  hulp: ['reinforce', 'unterstützen', 'rinforzo', 'refuerzo'],
  operaties: ['operations', 'operationen', 'operazioni', 'operaciones'],
  grondstoffen: ['resources', 'rohstoffe', 'risorse', 'recursos'],
  toezeggen: ['pledge', 'zusagen', 'promettere', 'prometer'],
  bonussen: ['bonuses', 'boni', 'bonus', 'bonos'],
  bijdrage: ['contribute', 'beitrag', 'contributo', 'aporte'],
  opgave: ['troops', 'truppen', 'truppe', 'tropas'],
  verzoek: ['request', 'anfrage', 'richiesta', 'solicitud'],
  status: ['status', 'status', 'stato', 'estado'],
  meldingen: ['notifications', 'benachrichtigungen', 'notifiche', 'avisos'],
  bericht: ['announce', 'ankündigen', 'annuncio', 'anuncio'],
  taak: ['task', 'aufgabe', 'compito', 'tarea'],
  afspraak: ['event', 'termin', 'evento', 'evento'],
  stemming: ['poll', 'umfrage', 'sondaggio', 'encuesta'],
  ontkoppel: ['unlink', 'entkoppeln', 'scollega', 'desvincular'],
  help: ['help', 'hilfe', 'aiuto', 'ayuda'],
  code: ['code', 'code', 'codice', 'código'],
  spelernaam: ['playername', 'spielername', 'giocatore', 'jugador'],
  dorp: ['village', 'dorf', 'villaggio', 'aldea'],
  looptijd: ['duration', 'laufzeit', 'durata', 'duración'],
  reistijd: ['duration', 'laufzeit', 'durata', 'duración'],
  vertraging: ['delay', 'verzögerung', 'ritardo', 'retraso'],
  golf: ['wave', 'welle', 'ondata', 'oleada'],
  aankomst: ['arrival', 'ankunft', 'arrivo', 'llegada'],
  verdedigers: ['defenders', 'verteidiger', 'difensori', 'defensores'],
  vertrek: ['departure', 'abmarsch', 'partenza', 'salida'],
  hout: ['wood', 'holz', 'legno', 'madera'],
  klei: ['clay', 'lehm', 'argilla', 'barro'],
  ijzer: ['iron', 'eisen', 'ferro', 'hierro'],
  graan: ['crop', 'getreide', 'grano', 'cereal'],
  reden: ['reason', 'grund', 'motivo', 'motivo'],
  aantal: ['amount', 'betrag', 'importo', 'cantidad'],
  voet: ['infantry', 'infanterie', 'fanteria', 'infantería'],
  paard: ['cavalry', 'kavallerie', 'cavalleria', 'caballería'],
  aanval: ['attack', 'angriff', 'attacco', 'ataque'],
  verkenners: ['scouts', 'späher', 'esploratori', 'exploradores'],
  keuze: ['choice', 'auswahl', 'scelta', 'opción'],
  tekst: ['text', 'text', 'testo', 'texto'],
  titel: ['title', 'titel', 'titolo', 'título'],
  lid: ['member', 'mitglied', 'membro', 'miembro'],
  deadline: ['deadline', 'frist', 'scadenza', 'plazo'],
  start: ['start', 'beginn', 'inizio', 'inicio'],
  locatie: ['location', 'ort', 'luogo', 'lugar'],
  opties: ['options', 'optionen', 'opzioni', 'opciones'],
  uren: ['hours', 'stunden', 'ore', 'horas']
};
const NAME_ORDER = ['en', 'de', 'it', 'es'];
export function discordName(lang, key) {
  const i = NAME_ORDER.indexOf(lang);
  return i < 0 ? key : DISCORD_NAMES[key]?.[i] || key;
}
// Zoals een lid het commando in Discord ziet, bijvoorbeeld /alliance tasks.
export function slash(lang, sub) {
  return '/' + discordName(lang, 'alliantie') + (sub ? ' ' + discordName(lang, sub) : '');
}

export function topicLabel(k) {
  return [t('dc.topic.' + k), t('dc.topic.' + k + '.p')];
}

export function commandList() {
  return COMMANDS.map(([k]) => [discordName(getLang(), k), t('dc.cmd.' + k)]);
}
