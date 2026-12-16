// Inkomende aanvallen, handmatige heldwaarnemingen en rapportmappen.
export function registerThreats(add) {
  add('labels.heroes', 'Heldwaarneming', 'Hero observation', 'Heldenbeobachtung', 'Osservazione eroe', 'Observación del héroe');
  add('th.title', 'Inkomende aanvallen', 'Incoming attacks', 'Eingehende Angriffe', 'Attacchi in arrivo', 'Ataques entrantes');
  add('th.legend',
    'Oproepen voor hetzelfde dorp binnen 60 seconden vormen een cluster. Bij een tekort of onbekend doel: dringend binnen 15 minuten, hoog binnen een uur of bij meerdere golven. Dit zegt niet of een aanval echt is.',
    'Calls for the same village within 60 seconds form a cluster. A shortfall or unknown target is urgent within 15 minutes, high within an hour or with multiple waves. This does not tell you if an attack is real.',
    'Aufrufe für dasselbe Dorf innerhalb von 60 Sekunden bilden eine Gruppe. Bei fehlender Hilfe oder unbekannter Menge: dringend innerhalb von 15 Minuten, hoch innerhalb einer Stunde oder bei mehreren Wellen. Das zeigt nicht, ob der Angriff echt ist.',
    'Le richieste per lo stesso villaggio entro 60 secondi formano un gruppo. Se mancano aiuti o la quantità è ignota: urgente entro 15 minuti, priorità alta entro un’ora o con più ondate. Non indica se l’attacco è reale.',
    'Las llamadas para la misma aldea en 60 segundos forman un grupo. Si falta ayuda o se desconoce la cantidad: urgente en 15 minutos, alta en una hora o con varias oleadas. No indica si el ataque es real.');
  add('th.priority', 'Prioriteit', 'Priority', 'Priorität', 'Priorità', 'Prioridad');
  add('th.priority.urgent', 'Dringend', 'Urgent', 'Dringend', 'Urgente', 'Urgente');
  add('th.priority.high', 'Hoog', 'High', 'Hoch', 'Alta', 'Alta');
  add('th.priority.normal', 'Normaal', 'Normal', 'Normal', 'Normale', 'Normal');
  add('th.priority.check', 'Vertrek checken', 'Check departure', 'Versand prüfen', 'Verifica partenza', 'Verificar salida');
  add('th.priority.covered', 'Gedekt', 'Covered', 'Gedeckt', 'Coperto', 'Cubierto');
  add('th.priority.past', 'Voorbij', 'Past', 'Vorbei', 'Passato', 'Pasado');
  add('th.status.short', 'Tekort', 'Shortfall', 'Fehlmenge', 'Aiuti mancanti', 'Falta ayuda');
  add('th.status.unknown', 'Aantal ontbreekt', 'Quantity missing', 'Menge fehlt', 'Quantità mancante', 'Falta la cantidad');
  add('th.status.pledged', 'Toegezegd', 'Pledged', 'Zugesagt', 'Promesso', 'Prometido');
  add('th.status.sent', 'Genoeg verstuurd', 'Enough sent', 'Genug gesendet', 'Invii sufficienti', 'Envíos suficientes');
  add('th.sort', 'Oproepen sorteren', 'Sort calls', 'Aufrufe sortieren', 'Ordina richieste', 'Ordenar llamadas');
  add('th.onTime', 'Op tijd / nodig', 'On time / needed', 'Pünktlich / nötig', 'In tempo / richiesti', 'A tiempo / necesarios');
  add('th.points', 'Verdedigingspunten', 'Defense points', 'Verteidigungspunkte', 'Punti difesa', 'Puntos de defensa');
  add('th.short', '{n} tekort', '{n} short', '{n} fehlen', 'mancano {n}', 'faltan {n}');
  add('th.cluster', 'Cluster: {calls} oproepen, {waves} golven', 'Cluster: {calls} calls, {waves} waves', 'Gruppe: {calls} Aufrufe, {waves} Wellen', 'Gruppo: {calls} richieste, {waves} ondate', 'Grupo: {calls} llamadas, {waves} oleadas');
  add('th.details', 'Analyse · rapporten: {n}', 'Analysis · reports: {n}', 'Analyse · Berichte: {n}', 'Analisi · rapporti: {n}', 'Análisis · informes: {n}');
  add('th.nextSend', 'Eerstvolgende geplande vertrek', 'Next scheduled departure', 'Nächster geplanter Versand', 'Prossima partenza prevista', 'Próxima salida prevista');
  add('th.skipped', 'Niet meegeteld: {late} te laat, {missed} zonder vertrekbevestiging na de geplande tijd.', 'Excluded: {late} late, {missed} not marked sent after the scheduled time.', 'Nicht gezählt: {late} zu spät, {missed} nach der geplanten Zeit nicht als gesendet markiert.', 'Esclusi: {late} in ritardo, {missed} senza conferma dopo l’orario previsto.', 'No cuentan: {late} tarde y {missed} sin confirmar tras la hora prevista.');
  add('th.byVillage', 'Rapporten over het opgegeven vertrekdorp. Controleer de herkomst: dit kan het hoofddorp zijn.', 'Reports for the listed origin. Check the source: this may be the capital.', 'Berichte zum angegebenen Startdorf. Bitte prüfen: Es kann das Hauptdorf sein.', 'Rapporti sul villaggio di partenza indicato. Verifica l’origine: potrebbe essere la capitale.', 'Informes de la aldea de origen indicada. Verifica el origen: puede ser la capital.');
  add('th.byPlayer', 'Vertrekdorp onbekend. Rapporten worden alleen op speler gekoppeld.', 'Origin unknown. Reports are matched by player only.', 'Startdorf unbekannt. Berichte werden nur nach Spieler zugeordnet.', 'Partenza ignota. Rapporti associati solo per giocatore.', 'Origen desconocido. Los informes se vinculan solo por jugador.');
  add('th.conflict', 'De dagkaart noemt een andere eigenaar. Controleer speler en vertrekdorp.', 'The daily map shows a different owner. Check the player and origin.', 'Die Tageskarte zeigt einen anderen Besitzer. Prüfe Spieler und Startdorf.', 'La mappa giornaliera mostra un altro proprietario. Controlla giocatore e partenza.', 'El mapa diario muestra otro propietario. Comprueba el jugador y el origen.');
  add('th.report', 'Rapport toevoegen', 'Add report', 'Bericht hinzufügen', 'Aggiungi rapporto', 'Añadir informe');
  add('th.older', 'Oudere rapporten ({n})', 'Older reports ({n})', 'Ältere Berichte ({n})', 'Rapporti precedenti ({n})', 'Informes anteriores ({n})');
  add('th.observe', 'Held noteren', 'Record hero', 'Held erfassen', 'Registra eroe', 'Registrar héroe');
  add('th.timeline', 'Heldentijdlijn', 'Hero timeline', 'Heldenverlauf', 'Cronologia eroi', 'Historial de héroes');
  add('th.xp', 'Ervaring', 'Experience', 'Erfahrung', 'Esperienza', 'Experiencia');
  add('th.level', 'Niveau', 'Level', 'Stufe', 'Livello', 'Nivel');
  add('th.equipment', 'Uitrusting', 'Equipment', 'Ausrüstung', 'Equipaggiamento', 'Equipo');
  add('th.seen', 'Gezien (servertijd)', 'Seen (server time)', 'Gesehen (Serverzeit)', 'Visto (ora del server)', 'Visto (hora del servidor)');
  add('th.changed', 'Held gewijzigd', 'Hero changed', 'Held geändert', 'Eroe modificato', 'Cambio de héroe');
  add('th.hint',
    'Plak alleen spelgegevens als tekst, één veld per regel, of vul ze zelf in. Geen links, HTML of inloggegevens. Alleen de gecontroleerde velden worden gedeeld met je alliantie. Laat onbekende waarden leeg.',
    'Paste game data as text, one field per line, or fill it in yourself. No links, HTML or login details. Only reviewed fields are shared with your alliance. Leave unknown values blank.',
    'Füge nur Spieldaten als Text ein, ein Feld pro Zeile, oder trage sie selbst ein. Keine Links, kein HTML oder Anmeldedaten. Nur geprüfte Felder werden mit deiner Allianz geteilt. Unbekanntes leer lassen.',
    'Incolla solo dati di gioco come testo, un campo per riga, o compilali a mano. Niente link, HTML o credenziali. Condividi solo i campi verificati con la tua alleanza. Lascia vuoti i valori ignoti.',
    'Pega solo datos del juego como texto, un campo por línea, o escríbelos a mano. Sin enlaces, HTML ni credenciales. Solo se comparten los campos revisados con tu alianza. Deja en blanco lo que desconozcas.');
  add('th.paste', 'Waarneming plakken (optioneel)', 'Paste observation (optional)', 'Beobachtung einfügen (optional)', 'Incolla osservazione (facoltativo)', 'Pegar observación (opcional)');
  add('th.example', 'Speler: Raven\nErvaring: 12500\nUitrusting: Laarzen', 'Player: Raven\nExperience: 12500\nEquipment: Boots', 'Spieler: Raven\nErfahrung: 12500\nAusrüstung: Stiefel', 'Giocatore: Raven\nEsperienza: 12500\nEquipaggiamento: Stivali', 'Jugador: Raven\nExperiencia: 12500\nEquipo: Botas');
  add('th.read', 'Velden invullen', 'Fill fields', 'Felder ausfüllen', 'Compila campi', 'Rellenar campos');
  add('th.badPaste', 'Geen geldige waarneming. Volg het voorbeeld of vul de velden zelf in.', 'Invalid observation. Follow the example or fill in the fields manually.', 'Ungültige Beobachtung. Folge dem Beispiel oder fülle die Felder selbst aus.', 'Osservazione non valida. Segui l’esempio o compila i campi a mano.', 'Observación no válida. Sigue el ejemplo o rellena los campos a mano.');
  add('th.review', 'Controleer de speler, de tijd en de ingevulde velden.', 'Check the player, time and filled fields.', 'Prüfe Spieler, Zeit und ausgefüllte Felder.', 'Verifica giocatore, ora e campi compilati.', 'Comprueba el jugador, la hora y los campos.');
  add('th.readFirst', 'Gebruik eerst ‘Velden invullen’ of wis de geplakte tekst.', 'Use “Fill fields” first or clear the pasted text.', 'Nutze zuerst „Felder ausfüllen“ oder lösche den eingefügten Text.', 'Usa prima “Compila campi” o cancella il testo incollato.', 'Usa primero «Rellenar campos» o borra el texto pegado.');
  add('th.plain', 'Gebruik gewone tekst zonder links, HTML of inloggegevens.', 'Use plain text without links, HTML or login details.', 'Verwende Text ohne Links, HTML oder Anmeldedaten.', 'Usa testo semplice senza link, HTML o credenziali.', 'Usa texto sin enlaces, HTML ni credenciales.');
  add('th.badTime', 'Vul een geldig tijdstip in dat niet in de toekomst ligt.', 'Enter a valid time that is not in the future.', 'Gib eine gültige Zeit ein, die nicht in der Zukunft liegt.', 'Inserisci un orario valido non nel futuro.', 'Indica una hora válida que no esté en el futuro.');
  add('th.needField', 'Vul ervaring, niveau of uitrusting in.', 'Enter experience, level or equipment.', 'Gib Erfahrung, Stufe oder Ausrüstung ein.', 'Inserisci esperienza, livello o equipaggiamento.', 'Indica experiencia, nivel o equipo.');
  add('th.duplicate', 'Deze speler heeft al een waarneming op dat tijdstip.', 'This player already has an observation at that time.', 'Für diesen Spieler gibt es zu dieser Zeit bereits eine Beobachtung.', 'Esiste già un’osservazione per questo giocatore a quest’ora.', 'Ya hay una observación de este jugador a esa hora.');
  add('th.saved', 'Heldwaarneming opgeslagen.', 'Hero observation saved.', 'Heldenbeobachtung gespeichert.', 'Osservazione eroe salvata.', 'Observación del héroe guardada.');
  add('th.prior', 'Laatste rapport tot dan', 'Latest report by then', 'Letzter Bericht bis dahin', 'Ultimo rapporto fino ad allora', 'Último informe hasta entonces');
  add('th.historyHint',
    'Elk veld wordt vergeleken met de vorige bekende waarde van die speler. Een wijziging zegt niet of de held meereist.',
    'Each field is compared with its previous known value for that player. A change does not tell you whether the hero is travelling with the troops.',
    'Jedes Feld wird mit dem letzten bekannten Wert des Spielers verglichen. Eine Änderung zeigt nicht, ob der Held mitläuft.',
    'Ogni campo si confronta con l’ultimo valore noto del giocatore. Un cambiamento non indica se l’eroe è con le truppe.',
    'Cada campo se compara con el último valor conocido del jugador. Un cambio no indica si el héroe viaja con las tropas.');
  add('th.noHistory', 'Nog geen waarnemingen.', 'No observations yet.', 'Noch keine Beobachtungen.', 'Nessuna osservazione.', 'Aún no hay observaciones.');
  add('th.folder', 'Map', 'Folder', 'Ordner', 'Cartella', 'Carpeta');
  add('th.folderHero', 'Map en held', 'Folder and hero', 'Ordner und Held', 'Cartella ed eroe', 'Carpeta y héroe');
  add('th.unfiled', 'Zonder map', 'Unfiled', 'Ohne Ordner', 'Senza cartella', 'Sin carpeta');
  add('th.move', 'Verplaatsen', 'Move', 'Verschieben', 'Sposta', 'Mover');
  add('th.newFolder', 'Of maak een nieuwe map', 'Or create a new folder', 'Oder neuen Ordner anlegen', 'Oppure crea una cartella', 'O crea una carpeta');
  add('th.moved', 'Rapport verplaatst: {folder}.', 'Report moved: {folder}.', 'Bericht verschoben: {folder}.', 'Rapporto spostato: {folder}.', 'Informe movido: {folder}.');
  add('th.search', 'Dorp, speler of tekst', 'Village, player or text', 'Dorf, Spieler oder Text', 'Villaggio, giocatore o testo', 'Aldea, jugador o texto');
  add('th.noResults', 'Geen rapporten met deze filters.', 'No reports match these filters.', 'Keine Berichte für diese Filter.', 'Nessun rapporto con questi filtri.', 'Ningún informe con estos filtros.');
  add('th.clear', 'Filters wissen', 'Clear filters', 'Filter löschen', 'Azzera filtri', 'Borrar filtros');
  add('th.all', 'Alle', 'All', 'Alle', 'Tutti', 'Todos');
  add('th.previous', 'Vorige', 'Previous', 'Zurück', 'Precedente', 'Anterior');
  add('th.next', 'Volgende', 'Next', 'Weiter', 'Successiva', 'Siguiente');
  add('th.range', '{from}–{to} van {n}', '{from}–{to} of {n}', '{from}–{to} von {n}', '{from}–{to} di {n}', '{from}–{to} de {n}');
}
