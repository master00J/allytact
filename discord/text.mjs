// Teksten van de Discord-bot. Kanaalberichten volgen de taal die de leider kiest; antwoorden en
// privéberichten volgen de Discord-taal van het lid. Volgorde: nl, en, de, it, es. Sleutels die hier
// ontbreken komen uit de catalogus van het dashboard (bijvoorbeeld res.wood of dc.cmd.hulp).
import { catalogs } from '../public/locales.js';
import { LOCALES } from '../public/i18n.js';
import { slash } from '../public/discord-options.js';

export const BOT_LANGS = ['nl', 'en', 'de', 'it', 'es'];
export const BOT_TEXT = {};
const add = (key, ...row) => { BOT_TEXT[key] = row; };

export function botLang(code) {
  const c = String(code || '').slice(0, 2).toLowerCase();
  return BOT_LANGS.includes(c) ? c : '';
}
export function say(lang, key, vars) {
  const l = botLang(lang) || 'nl', i = BOT_LANGS.indexOf(l);
  let s = BOT_TEXT[key]?.[i] ?? catalogs[l]?.[key] ?? catalogs.nl[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k] == null ? '' : String(vars[k]));
  return s;
}
export const sayNum = (lang, n) => Number.isFinite(n) ? Math.round(n).toLocaleString(LOCALES[botLang(lang) || 'nl']) : '–';
// Grondstof als los woord in een zin; Duitse zelfstandige naamwoorden houden hun hoofdletter.
export const resWord = (lang, k) => { const w = say(lang, 'res.' + k); return lang === 'de' ? w : w.toLowerCase(); };
export const cmd = (lang, sub) => '**' + slash(botLang(lang) || 'nl', sub) + '**';

add('hq', 'Alliantie HQ', 'Alliance HQ', 'Allianz-HQ', 'QG dell’alleanza', 'CG de la alianza');
add('cmdDesc', 'Werk je planning bij in Alliantie HQ', 'Update your planning in Alliance HQ', 'Aktualisiere deine Planung im Allianz-HQ', 'Aggiorna la tua pianificazione nel QG dell’alleanza', 'Actualiza tu planificación en el CG de la alianza');
add('openGame', 'Openen in Travian', 'Open in Travian', 'In Travian öffnen', 'Apri in Travian', 'Abrir en Travian');
add('oldMember', 'Oud lid', 'Former member', 'Ehemaliges Mitglied', 'Ex membro', 'Exmiembro');
add('alliance', 'Alliantie', 'Alliance', 'Allianz', 'Alleanza', 'Alianza');

// Dagbericht
add('rep.totals', '{members} leden · {villages} dorpen · {pop} inwoners', '{members} members · {villages} villages · {pop} population', '{members} Mitglieder · {villages} Dörfer · {pop} Einwohner', '{members} membri · {villages} villaggi · {pop} abitanti', '{members} miembros · {villages} aldeas · {pop} habitantes');
add('rep.map', 'Dagkaart {day}', 'Daily map {day}', 'Tageskarte {day}', 'Mappa del giorno {day}', 'Mapa del día {day}');
add('rep.growth', ' · groei {n}', ' · growth {n}', ' · Wachstum {n}', ' · crescita {n}', ' · crecimiento {n}');
add('rep.noMap', 'Geen dagkaart beschikbaar', 'No daily map available', 'Keine Tageskarte verfügbar', 'Nessuna mappa del giorno disponibile', 'No hay mapa del día disponible');
add('rep.ahead', 'Vandaag en daarna', 'Today and beyond', 'Heute und danach', 'Oggi e oltre', 'Hoy y después');
add('rep.fight', '{d} verdedigingsoproepen · {o} operaties', '{d} defense calls · {o} operations', '{d} Verteidigungsaufrufe · {o} Operationen', '{d} richieste di difesa · {o} operazioni', '{d} llamadas de defensa · {o} operaciones');
add('rep.res', '{r} verzoeken om grondstoffen · {p} stemmingen', '{r} resource requests · {p} polls', '{r} Rohstoffanfragen · {p} Umfragen', '{r} richieste di risorse · {p} sondaggi', '{r} solicitudes de recursos · {p} encuestas');
add('rep.supply', 'Vaste bevoorrading: {n}', 'Standing supply: {n}', 'Feste Versorgung: {n}', 'Rifornimento fisso: {n}', 'Abastecimiento fijo: {n}');
add('rep.events', '{n} afspraken binnen 24 uur', '{n} events within 24 hours', '{n} Termine in den nächsten 24 Stunden', '{n} appuntamenti entro 24 ore', '{n} citas en las próximas 24 horas');
add('rep.tasks', '{n} openstaande groepstaken', '{n} open group tasks', '{n} offene Gruppenaufgaben', '{n} compiti di gruppo aperti', '{n} tareas de grupo pendientes');
add('rep.use', 'Gebruik {tasks} of {agenda} voor je persoonlijke planning.', 'Use {tasks} or {agenda} for your personal planning.', 'Nutze {tasks} oder {agenda} für deine persönliche Planung.', 'Usa {tasks} o {agenda} per la tua pianificazione personale.', 'Usa {tasks} o {agenda} para tu planificación personal.');

// Kaarten in kanalen
add('gone', 'Ingetrokken', 'Withdrawn', 'Zurückgezogen', 'Ritirato', 'Retirado');
add('goneP', 'Dit onderdeel is verwijderd uit het dashboard.', 'This item was removed from the dashboard.', 'Dieser Eintrag wurde aus dem Dashboard entfernt.', 'Questo elemento è stato rimosso dalla dashboard.', 'Este elemento se eliminó del panel.');
add('closed', 'Afgesloten · ', 'Closed · ', 'Abgeschlossen · ', 'Chiuso · ', 'Cerrado · ');
add('read', 'Gelezen', 'Read', 'Gelesen', 'Letto', 'Leído');
add('readN', '{name} · {n} gelezen', '{name} · read by {n}', '{name} · {n}× gelesen', '{name} · letto da {n}', '{name} · leído por {n}');
add('closes', 'Sluit {when}', 'Closes {when}', 'Endet {when}', 'Chiude {when}', 'Cierra {when}');
add('option', 'Optie', 'Option', 'Option', 'Opzione', 'Opción');
add('due', 'Uiterlijk {date}', 'Due {date}', 'Spätestens {date}', 'Entro il {date}', 'Como tarde el {date}');
add('noDue', 'Geen deadline', 'No deadline', 'Keine Frist', 'Nessuna scadenza', 'Sin plazo');
add('doneOf', '{n} / {m} klaar', '{n} / {m} done', '{n} / {m} erledigt', '{n} / {m} fatti', '{n} / {m} hechas');
add('forYou', 'Taak voor jou', 'Task for you', 'Aufgabe für dich', 'Compito per te', 'Tarea para ti');
add('done', 'Afgewerkt', 'Done', 'Erledigt', 'Fatto', 'Hecho');
add('defTitle', 'Verdediging · {name}', 'Defense · {name}', 'Verteidigung · {name}', 'Difesa · {name}', 'Defensa · {name}');
add('arrival', 'Aankomst {when}', 'Arrival {when}', 'Ankunft {when}', 'Arrivo {when}', 'Llegada {when}');
add('needDef.mix', 'Nog {n} verdediging', '{n} defense still needed', 'Noch {n} Verteidigung nötig', 'Servono ancora {n} di difesa', 'Faltan {n} de defensa');
add('needDef.inf', 'Nog {n} verdediging tegen infanterie', '{n} defense against infantry still needed', 'Noch {n} Verteidigung gegen Infanterie nötig', 'Servono ancora {n} di difesa contro la fanteria', 'Faltan {n} de defensa contra infantería');
add('needDef.cav', 'Nog {n} verdediging tegen cavalerie', '{n} defense against cavalry still needed', 'Noch {n} Verteidigung gegen Kavallerie nötig', 'Servono ancora {n} di difesa contro la cavalleria', 'Faltan {n} de defensa contra caballería');
add('coalTitle', '{tag} vraagt hulp · {name}', '{tag} needs help · {name}', '{tag} braucht Hilfe · {name}', '{tag} chiede aiuto · {name}', '{tag} pide ayuda · {name}');
add('coalVia', 'Bondgenoot uit coalitie {name}', 'Ally from coalition {name}', 'Verbündeter aus Koalition {name}', 'Alleato della coalizione {name}', 'Aliado de la coalición {name}');
add('coalPledged', 'Toezeggingen uit de coalitie: {n}', 'Pledges from the coalition: {n}', 'Zusagen aus der Koalition: {n}', 'Impegni dalla coalizione: {n}', 'Compromisos de la coalición: {n}');
add('coalHelp', 'Zeg hulp toe in het dashboard onder Coalitie.', 'Pledge help in the dashboard under Coalition.', 'Sag Hilfe im Dashboard unter Koalition zu.', 'Impegna aiuto nella dashboard sotto Coalizione.', 'Compromete ayuda en el panel, en Coalición.');
add('needUnits', 'Nog {n} verdedigers', '{n} defenders still needed', 'Noch {n} Verteidiger nötig', 'Servono ancora {n} difensori', 'Faltan {n} defensores');
add('promised', '{n} toegezegde verdedigers', '{n} defenders pledged', '{n} zugesagte Verteidiger', '{n} difensori promessi', '{n} defensores comprometidos');
add('needCrop', 'Nog {n} graan', '{n} crop still needed', 'Noch {n} Getreide nötig', 'Servono ancora {n} di grano', 'Faltan {n} de cereal');
add('useCode', '{cmd} · code {id}', '{cmd} · code {id}', '{cmd} · Code {id}', '{cmd} · codice {id}', '{cmd} · código {id}');
add('opTitle', 'Operatie · {name}', 'Operation · {name}', 'Operation · {name}', 'Operazione · {name}', 'Operación · {name}');
add('landing', 'Landing {when}', 'Landing {when}', 'Einschlag {when}', 'Impatto {when}', 'Impacto {when}');
add('waves', '{a} / {b} golven gemarkeerd als verstuurd', '{a} / {b} waves marked as sent', '{a} / {b} Wellen als gesendet markiert', '{a} / {b} ondate segnate come inviate', '{a} / {b} oleadas marcadas como enviadas');
add('resTitle', 'Grondstoffen voor {name}', 'Resources for {name}', 'Rohstoffe für {name}', 'Risorse per {name}', 'Recursos para {name}');
add('before', 'Voor {when}', 'Before {when}', 'Vor {when}', 'Prima di {when}', 'Antes de {when}');
add('needRes', 'Nog {n} {res}', '{n} {res} still needed', 'Noch {n} {res} nötig', 'Servono ancora {n} di {res}', 'Faltan {n} de {res}');
add('goalProgress', '{a} / {b} grondstoffen', '{a} / {b} resources', '{a} / {b} Rohstoffe', '{a} / {b} risorse', '{a} / {b} recursos');
add('goalLeft', 'Nog {n}', '{n} to go', 'Noch {n}', 'Mancano {n}', 'Faltan {n}');
add('goalDone', 'Doel bereikt', 'Goal reached', 'Ziel erreicht', 'Obiettivo raggiunto', 'Objetivo alcanzado');
add('depDef', 'Verdediging {to} vanuit {from}', 'Defense {to} from {from}', 'Verteidigung {to} von {from}', 'Difesa {to} da {from}', 'Defensa {to} desde {from}');

// Herinneringen en privéberichten
add('remind', 'Herinnering · {title}', 'Reminder · {title}', 'Erinnerung · {title}', 'Promemoria · {title}', 'Recordatorio · {title}');
add('depSoon', 'Je vertrektijd nadert', 'Your departure time is near', 'Deine Abmarschzeit naht', 'Il tuo orario di partenza si avvicina', 'Se acerca tu hora de salida');
add('checkSend', 'Controleer de planning en verstuur zelf in Travian.', 'Check the plan and send it yourself in Travian.', 'Prüfe die Planung und schicke selbst in Travian.', 'Controlla il piano e invia tu stesso in Travian.', 'Revisa el plan y envía tú mismo en Travian.');
add('resExpected', 'Grondstoffen verwacht', 'Resources expected', 'Rohstoffe erwartet', 'Risorse in arrivo', 'Recursos en camino');
add('sendMerchants', 'Verstuur je handelaren', 'Send your merchants', 'Schick deine Händler', 'Invia i tuoi mercanti', 'Envía tus comerciantes');
add('soonEvent', 'Straks · {title}', 'Soon · {title}', 'Gleich · {title}', 'Tra poco · {title}', 'Pronto · {title}');

// Antwoorden op commando's
add('help.link', 'Gebruik {cmd} met een Discord-code uit het dashboard. Als de leider aanvragen toestaat kun je ook alleen je spelernaam opgeven.', 'Use {cmd} with a Discord code from the dashboard. If the leader allows requests, you can also give just your player name.', 'Nutze {cmd} mit einem Discord-Code aus dem Dashboard. Wenn der Leiter Anfragen erlaubt, reicht auch dein Spielername.', 'Usa {cmd} con un codice Discord dalla dashboard. Se il capo consente le richieste, basta anche il tuo nome giocatore.', 'Usa {cmd} con un código de Discord del panel. Si el líder permite solicitudes, también basta tu nombre de jugador.');
add('help.then', '{cmd} gevolgd door', '{cmd} followed by', '{cmd} gefolgt von', '{cmd} seguito da', '{cmd} seguido de');
add('help.foot', 'Antwoorden op opdrachten zie je privé. Wijzigingen zijn volgens je rol zichtbaar in het dashboard en ingestelde kanalen. Spelacties doe je zelf in Travian.', 'Only you see replies to commands. Changes show up in the dashboard and configured channels according to your role. You perform game actions yourself in Travian.', 'Antworten auf Befehle siehst nur du. Änderungen erscheinen je nach Rolle im Dashboard und in den eingestellten Kanälen. Spielaktionen machst du selbst in Travian.', 'Le risposte ai comandi le vedi solo tu. Le modifiche compaiono, in base al tuo ruolo, nella dashboard e nei canali impostati. Le azioni di gioco le fai tu in Travian.', 'Las respuestas a los comandos solo las ves tú. Los cambios aparecen en el panel y en los canales configurados según tu rol. Las acciones del juego las haces tú en Travian.');
add('depAt', 'Vertrek {when}', 'Departure {when}', 'Abmarsch {when}', 'Partenza {when}', 'Salida {when}');
add('markAfterOwn', 'Markeer pas na je eigen verzending in Travian.', 'Only mark it after you sent it yourself in Travian.', 'Markiere erst, nachdem du selbst in Travian geschickt hast.', 'Segnalo solo dopo averlo inviato tu in Travian.', 'Márcalo solo después de enviarlo tú en Travian.');
add('markSent', 'Als verstuurd markeren', 'Mark as sent', 'Als gesendet markieren', 'Segna come inviato', 'Marcar como enviado');
add('myPledge', 'Jouw toezegging aan {name}', 'Your pledge to {name}', 'Deine Zusage an {name}', 'Il tuo impegno per {name}', 'Tu compromiso con {name}');
add('markAfter', 'Markeer pas na verzending in Travian.', 'Only mark it after sending in Travian.', 'Markiere erst nach dem Senden in Travian.', 'Segnalo solo dopo l’invio in Travian.', 'Márcalo solo después de enviarlo en Travian.');
add('allClear', 'Je bent bij. Geen openstaande items voor {cmd}.', 'You are up to date. Nothing open for {cmd}.', 'Alles erledigt. Nichts offen für {cmd}.', 'Sei in pari. Niente di aperto per {cmd}.', 'Estás al día. Nada pendiente en {cmd}.');
add('page', '{hq} · {i} van {n}', '{hq} · {i} of {n}', '{hq} · {i} von {n}', '{hq} · {i} di {n}', '{hq} · {i} de {n}');
add('prev', 'Vorige', 'Previous', 'Zurück', 'Precedente', 'Anterior');
add('next', 'Volgende', 'Next', 'Weiter', 'Successivo', 'Siguiente');
add('marked', 'Gemarkeerd als verstuurd in het dashboard.', 'Marked as sent in the dashboard.', 'Im Dashboard als gesendet markiert.', 'Segnato come inviato nella dashboard.', 'Marcado como enviado en el panel.');
add('waveOk', 'Golf ingepland · vertrek {when}. Verstuur zelf in Travian.', 'Wave planned · departure {when}. Send it yourself in Travian.', 'Welle geplant · Abmarsch {when}. Schicke selbst in Travian.', 'Ondata pianificata · partenza {when}. Inviala tu in Travian.', 'Oleada planificada · salida {when}. Envíala tú en Travian.');
add('openTasks', '{name} · {n} openstaande taken', '{name} · {n} open tasks', '{name} · {n} offene Aufgaben', '{name} · {n} compiti aperti', '{name} · {n} tareas pendientes');
add('nextDep', 'Volgende vertrek · {title} {when}', 'Next departure · {title} {when}', 'Nächster Abmarsch · {title} {when}', 'Prossima partenza · {title} {when}', 'Próxima salida · {title} {when}');
add('chatPosted', 'Geplaatst in de algemene alliantiechat.', 'Posted in the general alliance chat.', 'Im allgemeinen Allianzchat gepostet.', 'Pubblicato nella chat generale dell’alleanza.', 'Publicado en el chat general de la alianza.');
add('chatTitle', 'Algemene alliantiechat', 'General alliance chat', 'Allgemeiner Allianzchat', 'Chat generale dell’alleanza', 'Chat general de la alianza');
add('chatEmpty', 'Nog geen berichten. Voeg tekst toe aan {cmd} om een bericht te plaatsen.', 'No messages yet. Add text to {cmd} to post a message.', 'Noch keine Nachrichten. Füge bei {cmd} Text hinzu, um etwas zu posten.', 'Ancora nessun messaggio. Aggiungi testo a {cmd} per pubblicare.', 'Aún no hay mensajes. Añade texto a {cmd} para publicar.');
add('statusOk', 'Je beschikbaarheid is bijgewerkt.', 'Your availability was updated.', 'Deine Verfügbarkeit wurde aktualisiert.', 'La tua disponibilità è stata aggiornata.', 'Tu disponibilidad se actualizó.');
add('callOk', 'Oproep geplaatst voor {xy} · {when}', 'Call posted for {xy} · {when}', 'Aufruf für {xy} erstellt · {when}', 'Richiesta pubblicata per {xy} · {when}', 'Llamada publicada para {xy} · {when}');
add('helpOk', 'Hulp ingepland. Vertrek {send} · aankomst {eta}. Verstuur zelf in Travian.', 'Help planned. Departure {send} · arrival {eta}. Send it yourself in Travian.', 'Hilfe geplant. Abmarsch {send} · Ankunft {eta}. Schicke selbst in Travian.', 'Aiuto pianificato. Partenza {send} · arrivo {eta}. Invialo tu in Travian.', 'Ayuda planificada. Salida {send} · llegada {eta}. Envíala tú en Travian.');
add('troopsOk', 'Opgave voor {xy} opgeslagen. Alleen jij en de militaire leiding zien de aantallen in het dashboard.', 'Troop report for {xy} saved. Only you and the military leadership see the numbers in the dashboard.', 'Truppenmeldung für {xy} gespeichert. Nur du und die Militärleitung sehen die Zahlen im Dashboard.', 'Dichiarazione truppe per {xy} salvata. Solo tu e la guida militare vedete i numeri nella dashboard.', 'Informe de tropas de {xy} guardado. Solo tú y el mando militar veis las cifras en el panel.');
add('reqOk', 'Verzoek geplaatst voor {xy}.', 'Request posted for {xy}.', 'Anfrage für {xy} erstellt.', 'Richiesta pubblicata per {xy}.', 'Solicitud publicada para {xy}.');
add('pledgeOk', 'Toezegging opgeslagen. Verstuur de grondstoffen zelf in Travian.', 'Pledge saved. Send the resources yourself in Travian.', 'Zusage gespeichert. Schicke die Rohstoffe selbst in Travian.', 'Impegno salvato. Invia tu le risorse in Travian.', 'Compromiso guardado. Envía tú los recursos en Travian.');
add('donateOk', 'Bijdrage geregistreerd. De stand van de bonus is bijgewerkt.', 'Contribution recorded. The bonus progress was updated.', 'Beitrag erfasst. Der Bonusstand wurde aktualisiert.', 'Contributo registrato. Lo stato del bonus è aggiornato.', 'Aportación registrada. El progreso del bono se actualizó.');
add('leadOk', '{title} staat in het dashboard.', '{title} is in the dashboard.', '{title} steht im Dashboard.', '{title} è nella dashboard.', '{title} está en el panel.');
add('denied', 'Gebruik je persoonlijke Discord-code via {cmd}. Vraag de leider om hulp als je al gekoppeld bent.', 'Use your personal Discord code with {cmd}. Ask the leader for help if you are already linked.', 'Nutze deinen persönlichen Discord-Code mit {cmd}. Frag den Leiter, wenn du schon verknüpft bist.', 'Usa il tuo codice Discord personale con {cmd}. Chiedi aiuto al capo se sei già collegato.', 'Usa tu código personal de Discord con {cmd}. Pide ayuda al líder si ya estás vinculado.');
add('roleCheck', 'Controleer de server en vereiste Discord-rol bij de leider.', 'Check the server and the required Discord role with the leader.', 'Kläre Server und benötigte Discord-Rolle mit dem Leiter.', 'Verifica con il capo il server e il ruolo Discord richiesto.', 'Consulta con el líder el servidor y el rol de Discord necesario.');
add('handled', 'Deze actie is al verwerkt.', 'This action was already processed.', 'Diese Aktion wurde schon verarbeitet.', 'Questa azione è già stata elaborata.', 'Esta acción ya se procesó.');
add('reqTitle', 'Aanvraag ontvangen', 'Request received', 'Anfrage erhalten', 'Richiesta ricevuta', 'Solicitud recibida');
add('reqP', 'De leider controleert je identiteit. Je hebt nog geen toegang. Probeer na bevestiging {cmd}.', 'The leader will verify your identity. You do not have access yet. After confirmation, try {cmd}.', 'Der Leiter prüft deine Identität. Du hast noch keinen Zugang. Versuche nach der Bestätigung {cmd}.', 'Il capo verifica la tua identità. Non hai ancora accesso. Dopo la conferma prova {cmd}.', 'El líder verificará tu identidad. Aún no tienes acceso. Tras la confirmación, prueba {cmd}.');
add('linked', 'Gekoppeld aan {name}', 'Linked to {name}', 'Verknüpft mit {name}', 'Collegato a {name}', 'Vinculado a {name}');
add('linkedP', 'Open {overview} voor je planning. Gebruik {dm} voor privéberichten.', 'Open {overview} for your planning. Use {dm} for direct messages.', 'Öffne {overview} für deine Planung. Nutze {dm} für Direktnachrichten.', 'Apri {overview} per la tua pianificazione. Usa {dm} per i messaggi privati.', 'Abre {overview} para tu planificación. Usa {dm} para los mensajes directos.');
add('unlinked', 'Je Discord-account is ontkoppeld.', 'Your Discord account was unlinked.', 'Dein Discord-Konto wurde entkoppelt.', 'Il tuo account Discord è stato scollegato.', 'Tu cuenta de Discord se desvinculó.');
add('dmOn', 'Je ontvangt privéberichten over je persoonlijke taken, afspraken en vertrek.', 'You will get direct messages about your personal tasks, events and departures.', 'Du erhältst Direktnachrichten zu deinen Aufgaben, Terminen und Abmärschen.', 'Riceverai messaggi privati su compiti, appuntamenti e partenze personali.', 'Recibirás mensajes directos sobre tus tareas, citas y salidas.');
add('dmOff', 'Privéberichten zijn uitgeschakeld.', 'Direct messages are turned off.', 'Direktnachrichten sind ausgeschaltet.', 'I messaggi privati sono disattivati.', 'Los mensajes directos están desactivados.');
add('failed', 'Dit lukte niet. Controleer de huidige planning in het dashboard.', 'That did not work. Check the current planning in the dashboard.', 'Das hat nicht geklappt. Prüfe die aktuelle Planung im Dashboard.', 'Non è riuscito. Controlla la pianificazione attuale nella dashboard.', 'No funcionó. Revisa la planificación actual en el panel.');
add('retryCheck', 'Controleer de actuele status in het dashboard voordat je de actie opnieuw uitvoert.', 'Check the current status in the dashboard before you repeat the action.', 'Prüfe den aktuellen Stand im Dashboard, bevor du die Aktion wiederholst.', 'Controlla lo stato attuale nella dashboard prima di ripetere l’azione.', 'Revisa el estado actual en el panel antes de repetir la acción.');
add('test', 'De koppeling met Discord werkt. Dit is een test zonder alliantiegegevens.', 'The Discord connection works. This is a test without alliance data.', 'Die Verbindung mit Discord funktioniert. Dies ist ein Test ohne Allianzdaten.', 'Il collegamento con Discord funziona. Questo è un test senza dati dell’alleanza.', 'La conexión con Discord funciona. Esta es una prueba sin datos de la alianza.');

// Online versie: één bot voor alle allianties
add('srv.notLinked', 'Deze Discord-server is nog niet aan een alliantie gekoppeld. De leider maakt een servercode in het dashboard bij Discord. Iemand met het recht Server beheren gebruikt die met {cmd}.', 'This Discord server is not linked to an alliance yet. The leader creates a server code in the dashboard under Discord. Someone with the Manage Server permission uses it with {cmd}.', 'Dieser Discord-Server ist noch mit keiner Allianz verknüpft. Der Leiter erstellt im Dashboard unter Discord einen Servercode. Jemand mit dem Recht „Server verwalten“ nutzt ihn mit {cmd}.', 'Questo server Discord non è ancora collegato a un’alleanza. Il capo crea un codice server nella dashboard alla voce Discord. Qualcuno con il permesso Gestisci server lo usa con {cmd}.', 'Este servidor de Discord aún no está vinculado a una alianza. El líder crea un código de servidor en el panel, en Discord. Alguien con el permiso Gestionar servidor lo usa con {cmd}.');
add('srv.linked', 'Gekoppeld aan {name}', 'Linked to {name}', 'Mit {name} verknüpft', 'Collegato a {name}', 'Vinculado a {name}');
add('srv.linkedP', 'Wie mag de meldingen lezen? Kies een rol. De bot maakt dan zelf een categorie met een kanaal per onderwerp. Liever eigen kanalen? Wijs ze toe in het dashboard bij Discord.\n\nLeden koppelen hun profiel met {cmd} en hun persoonlijke code.', 'Who may read the notifications? Choose a role. The bot then creates a category with a channel per topic. Prefer your own channels? Assign them in the dashboard under Discord.\n\nMembers link their profile with {cmd} and their personal code.', 'Wer darf die Meldungen lesen? Wähle eine Rolle. Der Bot legt dann selbst eine Kategorie mit einem Kanal je Thema an. Lieber eigene Kanäle? Weise sie im Dashboard unter Discord zu.\n\nMitglieder verknüpfen ihr Profil mit {cmd} und ihrem persönlichen Code.', 'Chi può leggere gli avvisi? Scegli un ruolo. Il bot crea poi una categoria con un canale per argomento. Preferisci i tuoi canali? Assegnali nella dashboard alla voce Discord.\n\nI membri collegano il profilo con {cmd} e il loro codice personale.', '¿Quién puede leer los avisos? Elige un rol. El bot crea entonces una categoría con un canal por tema. ¿Prefieres tus propios canales? Asígnalos en el panel, en Discord.\n\nLos miembros vinculan su perfil con {cmd} y su código personal.');
add('rooms.pick', 'Kies een rol', 'Choose a role', 'Wähle eine Rolle', 'Scegli un ruolo', 'Elige un rol');
add('rooms.everyone', 'Iedereen op de server', 'Everyone on the server', 'Alle auf dem Server', 'Tutti sul server', 'Todos en el servidor');
add('rooms.right', 'De bot mag hier nog geen kanalen maken. Sta eerst Kanalen beheren toe met de knop hieronder en kies daarna een rol.', 'The bot may not create channels here yet. First allow Manage Channels with the button below, then choose a role.', 'Der Bot darf hier noch keine Kanäle anlegen. Erlaube zuerst Kanäle verwalten mit der Schaltfläche unten und wähle danach eine Rolle.', 'Il bot non può ancora creare canali qui. Prima consenti Gestisci canali con il pulsante qui sotto, poi scegli un ruolo.', 'El bot aún no puede crear canales aquí. Primero permite Gestionar canales con el botón de abajo y después elige un rol.');
add('rooms.allow', 'Kanalen beheren toestaan', 'Allow Manage Channels', 'Kanäle verwalten erlauben', 'Consenti Gestisci canali', 'Permitir Gestionar canales');
add('rooms.done', 'De kanalen staan klaar', 'The channels are ready', 'Die Kanäle sind bereit', 'I canali sono pronti', 'Los canales están listos');
add('rooms.next', 'Nieuwe meldingen verschijnen hier vanzelf. Tijden, herinneringen en een rol voor verdedigingsoproepen stel je in het dashboard in bij Discord.', 'New notifications appear here automatically. Set times, reminders and a role for defense calls in the dashboard under Discord.', 'Neue Meldungen erscheinen hier von selbst. Zeiten, Erinnerungen und eine Rolle für Verteidigungsaufrufe stellst du im Dashboard unter Discord ein.', 'I nuovi avvisi compaiono qui da soli. Orari, promemoria e un ruolo per le richieste di difesa si impostano nella dashboard alla voce Discord.', 'Los avisos nuevos aparecen aquí solos. Las horas, los recordatorios y un rol para las llamadas de defensa se configuran en el panel, en Discord.');
add('expired', 'Het Allytact-abonnement van deze alliantie is niet actief. De eigenaar regelt dit bij Mijn account.', 'This alliance’s Allytact subscription is not active. The owner can sort this out under My account.', 'Das Allytact-Abo dieser Allianz ist nicht aktiv. Der Eigentümer regelt das unter Mein Konto.', 'L’abbonamento Allytact di questa alleanza non è attivo. Il proprietario può sistemarlo in Il mio account.', 'La suscripción de Allytact de esta alianza no está activa. El propietario puede resolverlo en Mi cuenta.');
add('paused', 'De leider heeft Discord tijdelijk gepauzeerd.', 'The leader has paused Discord for now.', 'Der Leiter hat Discord vorübergehend pausiert.', 'Il capo ha messo Discord in pausa per ora.', 'El líder ha pausado Discord por ahora.');

// Beschrijvingen van de slash-commando's en hun opties (maximaal 100 tekens)
add('o.title', 'Korte titel', 'Short title', 'Kurzer Titel', 'Titolo breve', 'Título corto');
add('o.village', 'Kies een eigen dorp of vul x|y in', 'Pick one of your villages or enter x|y', 'Wähle ein eigenes Dorf oder gib x|y ein', 'Scegli un tuo villaggio o inserisci x|y', 'Elige una de tus aldeas o escribe x|y');
add('o.code', 'Kies uit de lijst of gebruik de code uit het bericht', 'Pick from the list or use the code from the message', 'Wähle aus der Liste oder nutze den Code aus der Nachricht', 'Scegli dalla lista o usa il codice del messaggio', 'Elige de la lista o usa el código del mensaje');
add('o.amount', 'Hoeveelheid {res}', 'Amount of {res}', 'Menge {res}', 'Quantità di {res}', 'Cantidad de {res}');
add('o.time', ' in servertijd, JJJJ-MM-DD UU:MM of UU:MM:SS', ' in server time, YYYY-MM-DD HH:MM or HH:MM:SS', ' in Serverzeit, JJJJ-MM-TT HH:MM oder HH:MM:SS', ' in ora del server, AAAA-MM-GG HH:MM o HH:MM:SS', ' en hora del servidor, AAAA-MM-DD HH:MM o HH:MM:SS');
add('o.linkCode', 'Eenmalige Discord-code uit het dashboard', 'One-time Discord code from the dashboard', 'Einmaliger Discord-Code aus dem Dashboard', 'Codice Discord monouso dalla dashboard', 'Código de Discord de un solo uso del panel');
add('o.player', 'Alleen voor een aanvraag zonder code, na verificatie door de leider', 'Only for a request without a code, after the leader verifies you', 'Nur für eine Anfrage ohne Code, nach Prüfung durch den Leiter', 'Solo per una richiesta senza codice, dopo la verifica del capo', 'Solo para una solicitud sin código, tras la verificación del líder');
add('o.duration', 'Exacte duur uit Travian in UU:MM:SS', 'Exact duration from Travian in HH:MM:SS', 'Genaue Dauer aus Travian in HH:MM:SS', 'Durata esatta da Travian in HH:MM:SS', 'Duración exacta de Travian en HH:MM:SS');
add('o.delay', 'Extra seconden na de geplande landing', 'Extra seconds after the planned landing', 'Zusätzliche Sekunden nach dem geplanten Einschlag', 'Secondi in più dopo l’impatto pianificato', 'Segundos extra tras el impacto planificado');
add('o.wave', 'Soort golf', 'Wave type', 'Art der Welle', 'Tipo di ondata', 'Tipo de oleada');
add('o.arrival', 'Aankomst', 'Arrival', 'Ankunft', 'Arrivo', 'Llegada');
add('o.want', 'Hoeveel verdedigers wil je ontvangen?', 'How many defenders do you want to receive?', 'Wie viele Verteidiger möchtest du erhalten?', 'Quanti difensori vuoi ricevere?', '¿Cuántos defensores quieres recibir?');
add('o.cropNeed', 'Benodigd graan', 'Crop needed', 'Benötigtes Getreide', 'Grano necessario', 'Cereal necesario');
add('o.units', 'Aantal verdedigers', 'Number of defenders', 'Anzahl Verteidiger', 'Numero di difensori', 'Número de defensores');
add('o.depart', 'Gepland vertrek', 'Planned departure', 'Geplanter Abmarsch', 'Partenza pianificata', 'Salida planificada');
add('o.market', 'Duur uit de marktplaats in UU:MM:SS', 'Duration from the marketplace in HH:MM:SS', 'Dauer vom Marktplatz in HH:MM:SS', 'Durata dal mercato in HH:MM:SS', 'Duración del mercado en HH:MM:SS');
add('o.reason', 'Waarvoor zijn de grondstoffen nodig?', 'What are the resources for?', 'Wofür werden die Rohstoffe gebraucht?', 'A cosa servono le risorse?', '¿Para qué son los recursos?');
add('o.credited', 'Bijgeschreven bedrag inclusief eventuele bonus', 'Credited amount including any bonus', 'Gutgeschriebener Betrag inklusive Bonus', 'Importo accreditato, bonus incluso', 'Cantidad abonada, bonificación incluida');
add('o.inf', 'Verdedigers te voet', 'Defenders on foot', 'Verteidiger zu Fuß', 'Difensori a piedi', 'Defensores a pie');
add('o.cav', 'Verdedigers te paard', 'Mounted defenders', 'Berittene Verteidiger', 'Difensori a cavallo', 'Defensores a caballo');
add('o.att', 'Aanvallers', 'Attackers', 'Angreifer', 'Attaccanti', 'Atacantes');
add('o.scouts', 'Verkenners', 'Scouts', 'Späher', 'Esploratori', 'Exploradores');
add('o.cropHave', 'Beschikbaar graan', 'Available crop', 'Verfügbares Getreide', 'Grano disponibile', 'Cereal disponible');
add('o.status', 'Je beschikbaarheid', 'Your availability', 'Deine Verfügbarkeit', 'La tua disponibilità', 'Tu disponibilidad');
add('o.dm', 'Privéberichten voor jouw planning', 'Direct messages for your planning', 'Direktnachrichten für deine Planung', 'Messaggi privati per la tua pianificazione', 'Mensajes directos para tu planificación');
add('o.on', 'Aan', 'On', 'An', 'Attivi', 'Activados');
add('o.off', 'Uit', 'Off', 'Aus', 'Disattivati', 'Desactivados');
add('o.chat', 'Bericht aan de algemene alliantiechat. Leeg laten om de laatste berichten te lezen.', 'Message for the general alliance chat. Leave empty to read the latest messages.', 'Nachricht an den Allianzchat. Leer lassen, um die neuesten Nachrichten zu lesen.', 'Messaggio per la chat generale. Lascia vuoto per leggere gli ultimi messaggi.', 'Mensaje para el chat general. Déjalo vacío para leer los últimos mensajes.');
add('o.board', 'Tekst voor het prikbord', 'Text for the noticeboard', 'Text für die Pinnwand', 'Testo per la bacheca', 'Texto para el tablón');
add('o.member', 'Kies een lid, of laat leeg voor iedereen', 'Pick a member, or leave empty for everyone', 'Wähle ein Mitglied oder lass es leer für alle', 'Scegli un membro o lascia vuoto per tutti', 'Elige un miembro o déjalo vacío para todos');
add('o.date', 'Datum als JJJJ-MM-DD', 'Date as YYYY-MM-DD', 'Datum als JJJJ-MM-TT', 'Data come AAAA-MM-GG', 'Fecha como AAAA-MM-DD');
add('o.start', 'Begin', 'Start', 'Beginn', 'Inizio', 'Inicio');
add('o.place', 'Waar spreken we af?', 'Where do we meet?', 'Wo treffen wir uns?', 'Dove ci troviamo?', '¿Dónde quedamos?');
add('o.options', 'Twee tot acht keuzes gescheiden door een puntkomma', 'Two to eight choices separated by a semicolon', 'Zwei bis acht Optionen, getrennt durch Semikolon', 'Da due a otto scelte separate da punto e virgola', 'De dos a ocho opciones separadas por punto y coma');
add('o.hours', 'Sluiten na dit aantal uur', 'Close after this many hours', 'Nach so vielen Stunden schließen', 'Chiudi dopo queste ore', 'Cerrar tras estas horas');
