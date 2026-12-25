// Teksten van het venster waarin elk Travian-scherm geplakt kan worden.
export function registerPaste(add) {
  add('pa.button', 'Plakken uit Travian', 'Paste from Travian', 'Aus Travian einfügen', 'Incolla da Travian', 'Pegar de Travian');
  add('pa.short', 'Plakken', 'Paste', 'Einfügen', 'Incolla', 'Pegar');
  add('pa.intro',
    'Kopieer een heel scherm in Travian (Ctrl+A, Ctrl+C) en plak het hier. Op je telefoon: houd de tekst ingedrukt en kies Alles selecteren en Kopiëren. Je ziet eerst wat Allytact heeft gelezen.',
    'Copy a whole screen in Travian (Ctrl+A, Ctrl+C) and paste it here. On your phone: press and hold the text, then choose Select all and Copy. You first see what Allytact has read.',
    'Kopiere einen ganzen Bildschirm in Travian (Strg+A, Strg+C) und füge ihn hier ein. Am Handy: Text gedrückt halten, dann Alles auswählen und Kopieren. Du siehst zuerst, was Allytact gelesen hat.',
    'Copia un’intera schermata in Travian (Ctrl+A, Ctrl+C) e incollala qui. Sul telefono: tieni premuto il testo, poi scegli Seleziona tutto e Copia. Prima vedi che cosa ha letto Allytact.',
    'Copia una pantalla entera en Travian (Ctrl+A, Ctrl+C) y pégala aquí. En el móvil: mantén pulsado el texto y elige Seleccionar todo y Copiar. Primero ves lo que ha leído Allytact.');
  add('pa.text', 'Gekopieerd scherm', 'Copied screen', 'Kopierter Bildschirm', 'Schermata copiata', 'Pantalla copiada');
  add('pa.ph', 'Plak hier', 'Paste here', 'Hier einfügen', 'Incolla qui', 'Pega aquí');
  add('pa.screens', 'Deze schermen herkent Allytact', 'Screens Allytact recognises', 'Diese Bildschirme erkennt Allytact', 'Schermate che Allytact riconosce', 'Pantallas que reconoce Allytact');
  add('pa.s.rally', 'Verzamelplaats: inkomende aanvallen en je eigen troepen', 'Rally point: incoming attacks and your own troops', 'Versammlungsplatz: eintreffende Angriffe und deine eigenen Truppen', 'Punto di raduno: attacchi in arrivo e le tue truppe', 'Punto de encuentro: ataques entrantes y tus propias tropas');
  add('pa.s.market', 'Marktplaats: inkomende handelaren', 'Marketplace: incoming merchants', 'Marktplatz: eintreffende Händler', 'Mercato: mercanti in arrivo', 'Mercado: mercaderes entrantes');
  add('pa.s.farm', 'Farmlijst: al je doelen', 'Farm list: all your targets', 'Farmliste: alle deine Ziele', 'Lista farm: tutti i tuoi obiettivi', 'Lista de saqueo: todos tus objetivos');
  add('pa.s.troops', 'Plus-overzicht Troepen: al je dorpen', 'Plus troop overview: all your villages', 'Plus-Truppenübersicht: alle deine Dörfer', 'Panoramica Plus delle truppe: tutti i tuoi villaggi', 'Resumen Plus de tropas: todas tus aldeas');
  add('pa.s.report', 'Gevechts- of verkenningsrapport', 'Battle or scouting report', 'Kampf- oder Spähbericht', 'Rapporto di battaglia o di spionaggio', 'Informe de batalla o de espionaje');
  add('pa.s.hero', 'Held: het tabblad Eigenschappen', 'Hero: the Attributes tab', 'Held: der Reiter Attribute', 'Eroe: la scheda Attributi', 'Héroe: la pestaña Atributos');
  add('pa.k.attacks', 'Inkomende aanvallen', 'Incoming attacks', 'Eintreffende Angriffe', 'Attacchi in arrivo', 'Ataques entrantes');
  add('pa.k.troops', 'Eigen troepen', 'Own troops', 'Eigene Truppen', 'Truppe proprie', 'Tropas propias');
  add('pa.k.merchants', 'Inkomende handelaren', 'Incoming merchants', 'Eintreffende Händler', 'Mercanti in arrivo', 'Mercaderes entrantes');
  add('pa.k.farms', 'Farmlijsten', 'Farm lists', 'Farmlisten', 'Liste farm', 'Listas de saqueo');
  add('pa.k.hero', 'Held', 'Hero', 'Held', 'Eroe', 'Héroe');
  add('pa.k.report', 'Rapport', 'Report', 'Bericht', 'Rapporto', 'Informe');
  add('pa.seen', 'Herkend: {what}', 'Recognised: {what}', 'Erkannt: {what}', 'Riconosciuto: {what}', 'Reconocido: {what}');
  add('pa.both', 'Wat wil je opslaan?', 'What do you want to save?', 'Was möchtest du speichern?', 'Che cosa vuoi salvare?', '¿Qué quieres guardar?');
  add('pa.unknown',
    'Hier herkent Allytact geen scherm in. Kopieer de hele pagina, niet alleen een stukje.',
    'Allytact does not recognise a screen in this. Copy the whole page, not just a part.',
    'Allytact erkennt darin keinen Bildschirm. Kopiere die ganze Seite, nicht nur einen Teil.',
    'Allytact non riconosce una schermata in questo testo. Copia tutta la pagina, non solo una parte.',
    'Allytact no reconoce ninguna pantalla en este texto. Copia la página entera, no solo una parte.');
  add('pa.own',
    'Hier staan alleen je eigen troepen of handelaren die onderweg zijn. Er is niets om op te slaan.',
    'This only shows your own troops or merchants on their way. There is nothing to save.',
    'Hier stehen nur deine eigenen Truppen oder Händler, die unterwegs sind. Es gibt nichts zu speichern.',
    'Qui ci sono solo le tue truppe o i tuoi mercanti in viaggio. Non c’è nulla da salvare.',
    'Aquí solo están tus propias tropas o mercaderes en camino. No hay nada que guardar.');
  add('pa.past',
    'Alles op dit scherm is al aangekomen. Ververs het scherm in Travian en kopieer het opnieuw.',
    'Everything on this screen has already arrived. Refresh the screen in Travian and copy it again.',
    'Alles auf diesem Bildschirm ist schon angekommen. Lade ihn in Travian neu und kopiere ihn noch einmal.',
    'Tutto su questa schermata è già arrivato. Aggiornala in Travian e copiala di nuovo.',
    'Todo lo de esta pantalla ya ha llegado. Actualízala en Travian y cópiala de nuevo.');
  add('pa.zone',
    'De klok op dit scherm loopt niet gelijk met de servertijd van Allytact. Vergelijk de aankomsttijden met het spel voordat je opslaat.',
    'The clock on this screen differs from the server time in Allytact. Compare the arrival times with the game before you save.',
    'Die Uhr auf diesem Bildschirm weicht von der Serverzeit in Allytact ab. Vergleiche die Ankunftszeiten mit dem Spiel, bevor du speicherst.',
    'L’orologio di questa schermata non coincide con l’ora del server in Allytact. Confronta gli orari di arrivo con il gioco prima di salvare.',
    'El reloj de esta pantalla no coincide con la hora del servidor en Allytact. Compara las horas de llegada con el juego antes de guardar.');
  add('pa.choose', 'Kies een dorp', 'Choose a village', 'Wähle ein Dorf', 'Scegli un villaggio', 'Elige una aldea');
  add('pa.noTime', 'Aankomsttijd niet gevonden', 'Arrival time not found', 'Ankunftszeit nicht gefunden', 'Orario di arrivo non trovato', 'Hora de llegada no encontrada');
  add('pa.noAttacker', 'Aanvaller onbekend', 'Attacker unknown', 'Angreifer unbekannt', 'Attaccante sconosciuto', 'Atacante desconocido');
  add('pa.waves', '{n} golven', '{n} waves', '{n} Wellen', '{n} ondate', '{n} oleadas');
  add('pa.raid', 'Overval', 'Raid', 'Raubzug', 'Raid', 'Asalto');
  add('pa.new', 'Nieuw', 'New', 'Neu', 'Nuovo', 'Nuevo');
  add('pa.known', 'Staat er al in', 'Already listed', 'Steht schon drin', 'Già presente', 'Ya está');
  add('pa.more', 'Golven: {a} → {b}', 'Waves: {a} → {b}', 'Wellen: {a} → {b}', 'Ondate: {a} → {b}', 'Oleadas: {a} → {b}');
  add('pa.nothing', 'Alles op dit scherm staat al in Allytact.', 'Everything on this screen is already in Allytact.', 'Alles auf diesem Bildschirm steht schon in Allytact.', 'Tutto su questa schermata è già in Allytact.', 'Todo lo de esta pantalla ya está en Allytact.');
  add('pa.callsSaved', 'Aanvallen opgeslagen: {n}', 'Attacks saved: {n}', 'Angriffe gespeichert: {n}', 'Attacchi salvati: {n}', 'Ataques guardados: {n}');
  add('pa.targets', 'Doelen: {n} · nieuw: {m}', 'Targets: {n} · new: {m}', 'Ziele: {n} · neu: {m}', 'Obiettivi: {n} · nuovi: {m}', 'Objetivos: {n} · nuevos: {m}');
  add('pa.adds', 'komt bij je bestaande lijst', 'added to your existing list', 'kommt zu deiner bestehenden Liste', 'si aggiunge alla tua lista', 'se añade a tu lista');
  add('pa.missing', 'Niet op de kaart gevonden ({n}):', 'Not found on the map ({n}):', 'Nicht auf der Karte gefunden ({n}):', 'Non trovati sulla mappa ({n}):', 'No encontrados en el mapa ({n}):');
  add('pa.farmNote',
    'Alleen de doelen gaan mee. Travian toont in de farmlijst geen draagvermogen en verliezen, dus opbrengst voeg je toe met rapporten.',
    'Only the targets are saved. The Travian farm list does not show carrying capacity or losses, so add returns with reports.',
    'Nur die Ziele werden gespeichert. Die Farmliste in Travian zeigt weder Tragfähigkeit noch Verluste, Erträge ergänzt du mit Berichten.',
    'Vengono salvati solo gli obiettivi. La lista farm di Travian non mostra capacità di carico e perdite, quindi aggiungi la resa con i rapporti.',
    'Solo se guardan los objetivos. La lista de saqueo de Travian no muestra capacidad de carga ni bajas, así que añade el rendimiento con informes.');
  add('pa.farmSaved', 'Farmlijsten opgeslagen. Nieuwe doelen: {n}', 'Farm lists saved. New targets: {n}', 'Farmlisten gespeichert. Neue Ziele: {n}', 'Liste farm salvate. Nuovi obiettivi: {n}', 'Listas de saqueo guardadas. Objetivos nuevos: {n}');
  add('pa.need', 'Waar horen deze vrachten bij?', 'What are these shipments for?', 'Wozu gehören diese Lieferungen?', 'A che cosa servono questi carichi?', '¿Para qué son estos envíos?');
  add('pa.request', 'Grondstoffenaanvraag', 'Resource request', 'Rohstoffanfrage', 'Richiesta di risorse', 'Petición de recursos');
  add('pa.noNeed',
    'Er staat geen bevoorrading of grondstoffenaanvraag open die jij mag bijwerken. Maak er eerst een en plak daarna opnieuw.',
    'There is no open supply target or resource request you may update. Create one first, then paste again.',
    'Es gibt keine offene Versorgung oder Rohstoffanfrage, die du bearbeiten darfst. Lege zuerst eine an und füge dann erneut ein.',
    'Non c’è alcun rifornimento o richiesta di risorse aperta che puoi aggiornare. Creane una, poi incolla di nuovo.',
    'No hay ningún abastecimiento ni petición de recursos abierta que puedas actualizar. Crea una primero y vuelve a pegar.');
  add('pa.noRight', 'Met jouw rol kun je dit niet opslaan.', 'Your role cannot save this.', 'Mit deiner Rolle kannst du das nicht speichern.', 'Con il tuo ruolo non puoi salvare questi dati.', 'Con tu rol no puedes guardar esto.');
  add('pa.count', 'Dorpen gelezen: {n}.', 'Villages read: {n}.', 'Dörfer gelesen: {n}.', 'Villaggi letti: {n}.', 'Aldeas leídas: {n}.');
  add('pa.check', 'In het volgende venster controleer je de gegevens. Daarna pas wordt er iets opgeslagen.', 'You check the details in the next window. Nothing is saved before that.', 'Im nächsten Fenster prüfst du die Angaben. Erst danach wird etwas gespeichert.', 'Nella finestra successiva controlli i dati. Prima di allora non viene salvato nulla.', 'En la siguiente ventana compruebas los datos. Hasta entonces no se guarda nada.');
  add('pa.next', 'Controleren', 'Review', 'Prüfen', 'Controlla', 'Revisar');
  add('pa.whose', 'Het dorp {xy} in deze kopie is van {name}. Ben jij dat? Koppel je account, dan kan Allytact je troepen en aanvallen opslaan.', 'The village {xy} in this copy belongs to {name}. Is that you? Link your account so Allytact can save your troops and attacks.', 'Das Dorf {xy} in dieser Kopie gehört {name}. Bist du das? Verknüpfe dein Konto, dann kann Allytact deine Truppen und Angriffe speichern.', 'Il villaggio {xy} in questa copia è di {name}. Sei tu? Collega il tuo account, così Allytact può salvare le tue truppe e gli attacchi.', 'La aldea {xy} de esta copia es de {name}. ¿Eres tú? Vincula tu cuenta para que Allytact pueda guardar tus tropas y ataques.');
  add('pa.linkFirst', 'Allytact kent je dorpen nog niet. Koppel eerst je account, dan kan het je troepen en aanvallen opslaan.', 'Allytact does not know your villages yet. Link your account first so it can save your troops and attacks.', 'Allytact kennt deine Dörfer noch nicht. Verknüpfe zuerst dein Konto, dann kann es deine Truppen und Angriffe speichern.', 'Allytact non conosce ancora i tuoi villaggi. Collega prima il tuo account, così può salvare le tue truppe e gli attacchi.', 'Allytact aún no conoce tus aldeas. Vincula primero tu cuenta para que pueda guardar tus tropas y ataques.');

  // Je speler op de dagkaart kiezen.
  add('ml.title', 'Koppel je Travian-account', 'Link your Travian account', 'Verknüpfe dein Travian-Konto', 'Collega il tuo account Travian', 'Vincula tu cuenta de Travian');
  add('ml.titleFor', '{name} koppelen', 'Link {name}', '{name} verknüpfen', 'Collega {name}', 'Vincular a {name}');
  add('ml.lead', 'Kies je speler. Je volk, dorpen en inwoners komen dan elke dag vanzelf van de kaart.', 'Pick your player. Your tribe, villages and population then come from the map every day.', 'Wähle deinen Spieler. Volk, Dörfer und Einwohner kommen dann jeden Tag von selbst von der Karte.', 'Scegli il tuo giocatore. Tribù, villaggi e popolazione arrivano poi ogni giorno dalla mappa.', 'Elige tu jugador. Tu tribu, tus aldeas y tu población llegan entonces cada día desde el mapa.');
  add('ml.guess', 'Ben jij {name}? {about}', 'Are you {name}? {about}', 'Bist du {name}? {about}', 'Sei {name}? {about}', '¿Eres {name}? {about}');
  add('ml.yes', 'Ja, dat ben ik', 'Yes, that is me', 'Ja, das bin ich', 'Sì, sono io', 'Sí, soy yo');
  add('ml.other', 'Iemand anders', 'Someone else', 'Jemand anderes', 'Qualcun altro', 'Otra persona');
  add('ml.pick', 'Koppelen', 'Link', 'Verknüpfen', 'Collega', 'Vincular');
  add('ml.link', 'Deze speler koppelen', 'Link this player', 'Diesen Spieler verknüpfen', 'Collega questo giocatore', 'Vincular este jugador');
  add('ml.cell', 'Koppel aan de kaart', 'Link to the map', 'Mit der Karte verknüpfen', 'Collega alla mappa', 'Vincular al mapa');
  add('ml.who', 'Je spelersnaam of een van je dorpen', 'Your player name or one of your villages', 'Dein Spielername oder eines deiner Dörfer', 'Il tuo nome giocatore o uno dei tuoi villaggi', 'Tu nombre de jugador o una de tus aldeas');
  add('ml.whoFor', 'Spelersnaam of een van de dorpen', 'Player name or one of the villages', 'Spielername oder eines der Dörfer', 'Nome giocatore o uno dei villaggi', 'Nombre de jugador o una de las aldeas');
  add('ml.ph', 'Naam of (12|-34)', 'Name or (12|-34)', 'Name oder (12|-34)', 'Nome o (12|-34)', 'Nombre o (12|-34)');
  add('ml.hint', 'Typ de naam zoals die in Travian staat. Weet je die niet precies, vul dan de coördinaten van een dorp in.', 'Type the name as it is in Travian. Not sure? Enter the coordinates of a village.', 'Schreib den Namen so wie in Travian. Nicht sicher? Gib die Koordinaten eines Dorfes ein.', 'Scrivi il nome come in Travian. Non sei sicuro? Inserisci le coordinate di un villaggio.', 'Escribe el nombre como en Travian. ¿No estás seguro? Pon las coordenadas de una aldea.');
  add('ml.pop', '{n} inwoners', '{n} population', '{n} Einwohner', '{n} abitanti', '{n} habitantes');
  add('ml.unknown', 'Deze speler staat niet op de dagkaart. Controleer de naam of vul de coördinaten van een dorp in.', 'This player is not on the daily map. Check the name or enter the coordinates of a village.', 'Dieser Spieler steht nicht auf der Tageskarte. Prüfe den Namen oder gib die Koordinaten eines Dorfes ein.', 'Questo giocatore non è sulla mappa giornaliera. Controlla il nome o inserisci le coordinate di un villaggio.', 'Este jugador no está en el mapa diario. Revisa el nombre o pon las coordenadas de una aldea.');
  add('ml.noMap', 'De dagkaart is nu niet geladen. Vul de coördinaten van een dorp in, dan bewaart Allytact dat dorp alvast.', 'The daily map is not loaded right now. Enter the coordinates of a village and Allytact saves that village for now.', 'Die Tageskarte ist gerade nicht geladen. Gib die Koordinaten eines Dorfes ein, dann speichert Allytact dieses Dorf schon einmal.', 'La mappa giornaliera non è caricata. Inserisci le coordinate di un villaggio e Allytact salva intanto quel villaggio.', 'El mapa diario no está cargado ahora. Pon las coordenadas de una aldea y Allytact guarda esa aldea por ahora.');
  add('ml.notYet', 'Op {xy} staat nog geen dorp op de dagkaart. Die wordt één keer per dag vernieuwd. Je kunt het dorp nu zelf toevoegen en later je speler kiezen.', 'There is no village at {xy} on the daily map yet. It is refreshed once a day. You can add the village yourself now and pick your player later.', 'Auf {xy} steht auf der Tageskarte noch kein Dorf. Sie wird einmal am Tag erneuert. Du kannst das Dorf jetzt selbst eintragen und deinen Spieler später wählen.', 'Su {xy} non c’è ancora un villaggio nella mappa giornaliera, che si aggiorna una volta al giorno. Puoi aggiungere ora il villaggio e scegliere il giocatore più tardi.', 'En {xy} todavía no hay ninguna aldea en el mapa diario, que se renueva una vez al día. Puedes añadir la aldea ahora y elegir tu jugador más tarde.');
  add('ml.taken', '{name} is al gekoppeld aan {other}.', '{name} is already linked to {other}.', '{name} ist schon mit {other} verknüpft.', '{name} è già collegato a {other}.', '{name} ya está vinculado a {other}.');
  add('ml.add', 'Dorp toevoegen', 'Add village', 'Dorf hinzufügen', 'Aggiungi villaggio', 'Añadir aldea');
  add('ml.added', 'Dorp {xy} toegevoegd.', 'Village {xy} added.', 'Dorf {xy} hinzugefügt.', 'Villaggio {xy} aggiunto.', 'Aldea {xy} añadida.');
  add('ml.done', '{name} gekoppeld: {about}.', '{name} linked: {about}.', '{name} verknüpft: {about}.', '{name} collegato: {about}.', '{name} vinculado: {about}.');
}
