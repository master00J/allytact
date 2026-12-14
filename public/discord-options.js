// Iedereen in het gekozen kanaal kan deze informatie lezen. Alleen leden
// die hun profiel hebben gekoppeld, kunnen reageren.
import { t } from './i18n.js';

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

export function topicLabel(k) {
  return [t('dc.topic.' + k), t('dc.topic.' + k + '.p')];
}

export function commandList() {
  return COMMANDS.map(([k]) => [k, t('dc.cmd.' + k)]);
}
