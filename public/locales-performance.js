// Nederlandse bronteksten, daarna EN, DE, IT en ES zoals in locales.js.
export function registerPerformance(add) {
  add('perf.title', 'Deelname van leden', 'Member participation', 'Mitgliederbeteiligung', 'Partecipazione dei membri', 'Participación de los miembros');
  add('perf.team', 'Hele alliantie', 'Entire alliance', 'Gesamte Allianz', 'Intera alleanza', 'Toda la alianza');
  add('perf.days', 'Laatste {n} dagen', 'Last {n} days', 'Letzte {n} Tage', 'Ultimi {n} giorni', 'Últimos {n} días');
  add('perf.retention',
    'Alleen bewaarde bijdragen, per registratiedag in servertijd. Hulp vervalt 7 dagen na de aanval, golven en gesloten verzoeken na 14 dagen. Een ontbrekende dag zegt niets over activiteit.',
    'Only retained contributions, by day logged in server time. Help expires 7 days after the attack, waves and closed requests after 14 days. Missing dates do not imply inactivity.',
    'Nur gespeicherte Beiträge nach Eintragstag in Serverzeit. Hilfe entfällt 7 Tage nach dem Angriff, Wellen und geschlossene Anfragen nach 14 Tagen. Fehlende Tage bedeuten keine Inaktivität.',
    'Solo contributi conservati, per giorno di registrazione in ora del server. Gli aiuti scadono 7 giorni dopo l’attacco, le ondate e le richieste chiuse dopo 14 giorni. I giorni mancanti non indicano inattività.',
    'Solo contribuciones conservadas, por día de registro en hora del servidor. Las ayudas caducan 7 días después del ataque, las oleadas y las solicitudes cerradas a los 14 días. Los días que faltan no indican inactividad.');
  add('perf.history', 'Activiteit per serverdag', 'Activity by server day', 'Aktivität pro Servertag', 'Attività per giorno del server', 'Actividad por día del servidor');
  add('perf.noHistory', 'Geen bewaarde bijdragen in deze periode.', 'No retained contributions for this period.', 'Keine gespeicherten Beiträge in diesem Zeitraum.', 'Nessun contributo conservato in questo periodo.', 'No se conservan contribuciones de este periodo.');
  add('perf.mine', 'Mijn bijdragen', 'My contributions', 'Meine Beiträge', 'I miei contributi', 'Mis contribuciones');
  add('perf.participants', 'Deelnemers / leden', 'Participants / members', 'Teilnehmer / Mitglieder', 'Partecipanti / membri', 'Participantes / miembros');
  add('perf.readyReports', 'Nu inzetbaar / opgaven', 'Ready now / reports', 'Jetzt verfügbar / Meldungen', 'Disponibili ora / rapporti', 'Disponibles ahora / partes');
  add('perf.count', 'Bijdragen', 'Contributions', 'Beiträge', 'Contributi', 'Contribuciones');
  add('perf.operations', 'Operaties', 'Operations', 'Operationen', 'Operazioni', 'Operaciones');
  add('perf.calls', 'Oproepen', 'Calls', 'Aufrufe', 'Richieste di aiuto', 'Llamadas');
  add('perf.requests', 'Verzoeken', 'Requests', 'Anfragen', 'Richieste di risorse', 'Solicitudes');
  add('perf.last', 'Laatste bijdrage', 'Last contribution', 'Letzter Beitrag', 'Ultimo contributo', 'Última contribución');
  add('perf.waves', 'Golven', 'Waves', 'Wellen', 'Ondate', 'Oleadas');
  add('perf.waveTimely', 'Op tijd ingeschreven', 'Signed up on time', 'Rechtzeitig angemeldet', 'Iscrizioni in tempo', 'Inscripciones a tiempo');
  add('perf.sent', 'Verstuurd', 'Sent', 'Gesendet', 'Inviato', 'Enviado');
  add('perf.help', 'Hulp', 'Help', 'Hilfe', 'Aiuto', 'Ayuda');
  add('perf.helps', 'Hulptoezeggingen', 'Help pledges', 'Hilfszusagen', 'Aiuti promessi', 'Ayudas prometidas');
  add('perf.timely', 'Op tijd toegezegd', 'Timely pledges', 'Rechtzeitige Zusagen', 'Promesse in tempo', 'Promesas a tiempo');
  add('perf.timelySent', 'Op tijd verstuurd', 'Sent on time', 'Rechtzeitig gesendet', 'Inviati in tempo', 'Enviados a tiempo');
  add('perf.shipments', 'Zendingen', 'Shipments', 'Lieferungen', 'Spedizioni', 'Envíos');
  add('perf.received', 'Ontvangen', 'Received', 'Erhalten', 'Ricevuto', 'Recibido');
  add('perf.resTimely', 'Op tijd verwacht', 'Due on time', 'Pünktlich erwartet', 'Previsti in tempo', 'Previstos a tiempo');
  add('perf.gifts', 'Donaties', 'Donations', 'Spenden', 'Donazioni', 'Donaciones');
  add('perf.donated', 'Gedoneerd', 'Donated', 'Gespendet', 'Donato', 'Donado');
  add('perf.reports', 'Opgaven', 'Reports', 'Meldungen', 'Rapporti', 'Partes');
  add('perf.missing', 'Zonder opgave', 'Unreported', 'Ohne Meldung', 'Senza rapporto', 'Sin parte');
  add('perf.lastReport', 'Laatste opgave', 'Latest report', 'Letzte Meldung', 'Ultimo rapporto', 'Último parte');
  add('perf.strength', 'Sterkte', 'Strength', 'Stärke', 'Forza', 'Fuerza');
  add('perf.units', 'Eenheden', 'Units', 'Einheiten', 'Unità', 'Unidades');
  add('perf.detailed', 'Met punten', 'With points', 'Mit Punkten', 'Con punti', 'Con puntos');
  add('perf.filter', 'Ledenfilter', 'Member filter', 'Mitgliederfilter', 'Filtro membri', 'Filtro de miembros');
  add('perf.active', 'Met bijdragen', 'With contributions', 'Mit Beiträgen', 'Con contributi', 'Con contribuciones');
  add('perf.empty', 'Geen bijdragen bewaard', 'No contributions retained', 'Keine gespeicherten Beiträge', 'Nessun contributo conservato', 'Sin contribuciones guardadas');
  add('perf.pending', 'Verzending niet bevestigd', 'Dispatch unconfirmed', 'Versand unbestätigt', 'Invio non confermato', 'Envío sin confirmar');
  add('perf.update', 'Opgave ontbreekt of is oud', 'Missing or old report', 'Fehlende oder alte Meldung', 'Rapporto assente o vecchio', 'Parte ausente o antiguo');
  add('perf.sort', 'Sorteren op', 'Sort by', 'Sortieren nach', 'Ordina per', 'Ordenar por');
  add('perf.asc', 'Oplopend', 'Ascending', 'Aufsteigend', 'Crescente', 'Ascendente');
  add('perf.desc', 'Aflopend', 'Descending', 'Absteigend', 'Decrescente', 'Descendente');
  add('perf.results', '{n} van {total} leden', '{n} of {total} members', '{n} von {total} Mitgliedern', '{n} di {total} membri', '{n} de {total} miembros');
  add('perf.less', 'Minder tonen', 'Show less', 'Weniger anzeigen', 'Mostra meno', 'Mostrar menos');
  add('perf.noMatches', 'Geen leden met deze filters.', 'No members match these filters.', 'Keine Mitglieder für diese Filter.', 'Nessun membro corrisponde ai filtri.', 'No hay miembros con estos filtros.');

  add('perf.hint.overview',
    'Elke golf, hulptoezegging, zending of donatie telt één keer. Operaties, oproepen en verzoeken tellen per uniek doel waaraan het lid meedoet. Kies een speler voor details.',
    'Each wave, help pledge, shipment or donation counts once. Operations, calls and requests count distinct plans joined. Select a player for details.',
    'Jede Welle, Hilfszusage, Lieferung oder Spende zählt einmal. Operationen, Aufrufe und Anfragen zählen je beteiligtem Plan. Spieler für Details auswählen.',
    'Ogni ondata, aiuto promesso, spedizione o donazione conta una volta. Operazioni e richieste contano i singoli piani a cui si partecipa. Seleziona un giocatore per i dettagli.',
    'Cada oleada, promesa de ayuda, envío o donación cuenta una vez. Las operaciones, llamadas y solicitudes cuentan planes distintos en los que se participa. Elige un jugador para ver los detalles.');
  add('perf.hint.waves',
    'Ingeschreven uiterlijk bij gepland vertrek / golven met bekende vertrektijd. Verstuurd is een bevestiging, geen gemeten verzendtijd.',
    'Signed up by planned departure / waves with known departure. Sent is a confirmation, not a measured dispatch time.',
    'Bis zum geplanten Abmarsch angemeldet / Wellen mit bekannter Abmarschzeit. Gesendet ist eine Bestätigung, keine gemessene Sendezeit.',
    'Iscrizioni entro la partenza prevista / ondate con partenza nota. L’invio è confermato, non cronometrato.',
    'Inscripciones hasta la salida prevista / oleadas con salida conocida. El envío está confirmado, no cronometrado.');
  add('perf.hint.help',
    'Op tijd: aankomst uiterlijk bij de aanval en al verstuurd of vertrek nog haalbaar. Op tijd verstuurd is het bevestigde deel. Aantallen zijn toegezegd.',
    'Timely: due by the attack and sent or still able to depart. Sent on time is the confirmed subset. Quantities are pledges.',
    'Rechtzeitig: Ankunft bis zum Angriff und gesendet oder Abmarsch noch möglich. Rechtzeitig gesendet ist der bestätigte Teil. Mengen sind Zusagen.',
    'In tempo: arrivo entro l’attacco e invio già effettuato o ancora possibile. Gli invii in tempo sono la parte confermata. Le quantità sono promesse.',
    'A tiempo: llegada antes del ataque o al mismo tiempo y envío hecho o aún posible. Los envíos a tiempo son la parte confirmada. Las cantidades son promesas.');
  add('perf.hint.resources',
    'Grondstoffen zijn toegezegde hoeveelheden. Verstuurd omvat ontvangen zendingen. Op tijd verwacht: zendingen binnen de deadline / zendingen met bekende verzendtijd, reistijd en deadline. Donaties staan apart.',
    'Resources are pledged quantities. Sent includes received shipments. Due on time: within deadline / shipments with known dispatch time, travel time and deadline. Donations are separate.',
    'Rohstoffe sind zugesagte Mengen. Gesendet umfasst eingegangene Lieferungen. Pünktlich erwartet: fristgerecht / Lieferungen mit Abmarschzeit, Laufzeit und Frist. Spenden zählen separat.',
    'Le risorse sono quantità promesse. Gli invii includono le consegne ricevute. Previsti in tempo: entro la scadenza / invii con orario, durata e scadenza noti. Donazioni a parte.',
    'Los recursos son cantidades prometidas. Lo enviado incluye lo recibido. Previstos a tiempo: dentro del plazo / envíos con hora de salida, duración y plazo conocidos. Las donaciones van aparte.');
  add('perf.hint.army',
    'Huidige stand per dorp, los van de periode. Inzetbaar: actief lid, beschikbaar gemeld en maximaal 48 uur oud. Zonder opgave telt bekende dorpen.',
    'Current village snapshot, independent of period. Ready: active member, marked available and at most 48 hours old. Unreported counts known villages.',
    'Aktueller Stand je Dorf, unabhängig vom Zeitraum. Verfügbar: aktives Mitglied, verfügbar gemeldet und höchstens 48 Stunden alt. Ohne Meldung zählt bekannte Dörfer.',
    'Situazione attuale per villaggio, indipendente dal periodo. Disponibile: membro attivo, disponibilità dichiarata entro 48 ore. Senza rapporto conta i villaggi noti.',
    'Estado actual por aldea, independiente del periodo. Disponible: miembro activo, marcado como disponible y antigüedad máxima de 48 horas. Sin parte cuenta aldeas conocidas.');
  add('perf.hint.strength',
    'Alleen nu inzetbare dorpen. Basispunten zonder smidse of held, alleen bij bekende stam en exacte aantallen. Met punten: berekende / inzetbare dorpen. Een streepje is onbekend.',
    'Only villages ready now. Base points exclude smithy and hero and require a known tribe and exact counts. With points: calculated / ready villages. A dash means unknown.',
    'Nur aktuell verfügbare Dörfer. Grundpunkte ohne Schmiede oder Held, nur bei bekanntem Volk und genauen Zahlen. Mit Punkten: berechnete / verfügbare Dörfer. Strich bedeutet unbekannt.',
    'Solo villaggi disponibili ora. Punti base senza fabbro o eroe, solo con tribù nota e numeri esatti. Con punti: villaggi calcolati / disponibili. Il trattino indica dati ignoti.',
    'Solo aldeas disponibles ahora. Puntos base sin herrería ni héroe, solo con tribu conocida y cifras exactas. Con puntos: aldeas calculadas / disponibles. Un guion indica datos desconocidos.');

  add('perf.exact', 'Exacte reistijd', 'Exact travel time', 'Genaue Laufzeit', 'Tempo di marcia esatto', 'Tiempo de viaje exacto');
  add('perf.hero', 'Held dubbel ingepland', 'Hero booked twice', 'Held doppelt eingeplant', 'Eroe assegnato due volte', 'Héroe asignado dos veces');
  add('perf.overlap', 'Mogelijk conflict in vertrekdorp', 'Possible starting village conflict', 'Möglicher Konflikt im Startdorf', 'Possibile conflitto nel villaggio di partenza', 'Posible conflicto en la aldea de salida');
  add('perf.shortage', 'Meer eenheden dan recent opgegeven', 'More units than recently reported', 'Mehr Einheiten als zuletzt gemeldet', 'Più unità di quelle segnalate di recente', 'Más unidades de las indicadas en el parte reciente');
  add('perf.short',
    '{unit}: {need} gepland, {have} opgegeven, {n} tekort',
    '{unit}: {need} planned, {have} reported, {n} short',
    '{unit}: {need} geplant, {have} gemeldet, {n} fehlen',
    '{unit}: previste {need}, segnalate {have}, ne mancano {n}',
    '{unit}: {need} previstas, {have} declaradas, faltan {n}');
  add('perf.fix.hero',
    'Laat de held bij één inzet weg of verplaats het vertrek.',
    'Omit the hero from one plan or move the departure.',
    'Lass den Helden bei einem Einsatz weg oder verschiebe den Abmarsch.',
    'Rimuovi l’eroe da un piano o sposta la partenza.',
    'Quita al héroe de un plan o cambia la salida.');
  add('perf.fix.overlap',
    'De looptijden overlappen. Controleer of de eenheden apart beschikbaar zijn of kies een ander vertrekdorp.',
    'Travel windows overlap. Check that separate units are available or choose another starting village.',
    'Die Laufzeiten überschneiden sich. Prüfe, ob separate Einheiten verfügbar sind, oder wähle ein anderes Startdorf.',
    'I tempi di marcia si sovrappongono. Verifica di avere unità distinte o scegli un altro villaggio di partenza.',
    'Los viajes se solapan. Comprueba si hay unidades distintas disponibles o elige otra aldea de salida.');
  add('perf.fix.shortage',
    'Vergelijking per eenheid met de opgave van maximaal 48 uur oud. Verlaag het aantal, kies een ander dorp of werk de opgave bij.',
    'Compared by unit against a report at most 48 hours old. Reduce the count, switch villages or update the report.',
    'Vergleich je Einheit mit einer höchstens 48 Stunden alten Meldung. Senke die Anzahl, wechsle das Dorf oder aktualisiere die Meldung.',
    'Confronto per unità con un rapporto di massimo 48 ore. Riduci il numero, cambia villaggio o aggiorna il rapporto.',
    'Comparación por unidad con un parte de hasta 48 horas. Reduce la cantidad, cambia de aldea o actualiza el parte.');
  add('perf.return',
    'Laatste terugkeer rond {when} als de terugreis even lang duurt en hulp direct na de aanval vertrekt. Controleer dit in het spel.',
    'Last return around {when} if the trip back takes as long and help leaves just after the attack. Check in game.',
    'Letzte Rückkehr gegen {when} bei gleicher Rücklaufzeit und Abzug der Hilfe direkt nach dem Angriff. Im Spiel prüfen.',
    'Ultimo rientro verso {when} se il ritorno dura quanto l’andata e gli aiuti ripartono subito dopo l’attacco. Verifica nel gioco.',
    'Último regreso hacia {when} si la vuelta dura lo mismo y la ayuda sale justo después del ataque. Compruébalo en el juego.');
}
