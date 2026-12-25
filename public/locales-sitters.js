// Nederlandse bronteksten, daarna EN, DE, IT en ES zoals in locales.js. De namen van het tabblad en de knop in het spel
// volgen de hulppagina van Travian in die taal; in het Spaans heet een sitter daar representante.
export function registerSitters(add) {
  add('sit.title', 'Sitters', 'Sitters', 'Sitter', 'Sitter', 'Sitters');
  add('sit.ask', 'Sitter aanvragen', 'Request a sitter', 'Sitter anfragen', 'Chiedi un sitter', 'Pedir un sitter');
  add('sit.edit', 'Sitteraanvraag aanpassen', 'Edit sitter request', 'Sitteranfrage ändern', 'Modifica la richiesta di sitter', 'Editar la petición de sitter');
  add('sit.lead', 'Ben je een tijdje weg? Vraag hier een sitter aan. Een ander lid neemt het over en daarna stel jij die speler in bij Travian.',
    'Away for a while? Request a sitter here. Another member takes over, and then you add that player in Travian.',
    'Bist du eine Weile weg? Frag hier einen Sitter an. Ein anderes Mitglied übernimmt, danach trägst du diesen Spieler in Travian ein.',
    'Sei via per un po’? Chiedi qui un sitter. Un altro membro si offre e poi tu imposti quel giocatore in Travian.',
    '¿Vas a estar fuera un tiempo? Pide aquí un sitter. Otro miembro se ofrece y después tú añades a ese jugador en Travian.');
  add('sit.rule', 'Deel nooit je wachtwoord. Je stelt een sitter in bij Travian, onder Voorkeuren → Sitter, en kiest daar wat die mag doen. Een sitter logt in met het eigen account.',
    'Never share your password. You add a sitter in Travian under Preferences → Sitter, and choose there what they may do. A sitter logs in from their own account.',
    'Gib nie dein Passwort weiter. Einen Sitter trägst du in Travian unter Einstellungen → Sitter ein und legst dort fest, was er darf. Ein Sitter meldet sich mit dem eigenen Account an.',
    'Non condividere mai la password. Imposti un sitter in Travian, in Preferenze → Sitter, e lì scegli cosa può fare. Un sitter accede dal proprio account.',
    'No compartas nunca tu contraseña. Un sitter se añade en Travian, en Preferencias → Representante, y allí eliges qué puede hacer. Un sitter entra desde su propia cuenta.');
  add('sit.from', 'Weg vanaf', 'Away from', 'Weg ab', 'Via dal', 'Fuera desde');
  add('sit.until', 'Terug op', 'Back on', 'Zurück am', 'Di ritorno il', 'De vuelta el');
  add('sit.untilHint', 'Speelt alleen je sitter, dan stopt Travian de toegang na hoogstens 14 dagen.',
    'If only your sitter plays, Travian ends their access after 14 days at most.',
    'Spielt nur dein Sitter, beendet Travian den Zugriff nach höchstens 14 Tagen.',
    'Se gioca solo il sitter, Travian revoca l’accesso dopo 14 giorni al massimo.',
    'Si solo juega tu sitter, Travian le quita el acceso tras 14 días como máximo.');
  add('sit.what', 'Wat moet je sitter doen?', 'What should your sitter do?', 'Was soll dein Sitter tun?', 'Cosa deve fare il sitter?', '¿Qué debe hacer tu sitter?');
  add('sit.do.watch', 'Aanvallen in de gaten houden', 'Watch for attacks', 'Auf Angriffe achten', 'Tenere d’occhio gli attacchi', 'Vigilar los ataques');
  add('sit.do.build', 'Bouwen', 'Build', 'Bauen', 'Costruire', 'Construir');
  add('sit.do.train', 'Troepen trainen', 'Train troops', 'Truppen ausbilden', 'Addestrare truppe', 'Entrenar tropas');
  add('sit.do.raid', 'Raids sturen', 'Send raids', 'Raubzüge schicken', 'Inviare raid', 'Enviar saqueos');
  add('sit.do.crop', 'Graan op peil houden', 'Keep crop topped up', 'Getreide im Blick behalten', 'Non far mancare il grano', 'Que no falte cereal');
  add('sit.note', 'Extra uitleg', 'Extra details', 'Weitere Hinweise', 'Altri dettagli', 'Más detalles');
  add('sit.notePh', 'Bijvoorbeeld welk dorp voorgaat', 'For example which village comes first', 'Zum Beispiel, welches Dorf Vorrang hat', 'Per esempio quale villaggio viene prima', 'Por ejemplo, qué aldea va primero');
  add('sit.noteHint', 'Iedereen in de alliantie kan dit lezen.', 'Everyone in the alliance can read this.', 'Alle in der Allianz können das lesen.', 'Tutti nell’alleanza possono leggerlo.', 'Lo puede leer toda la alianza.');
  add('sit.none', 'Nog geen sitter', 'No sitter yet', 'Noch kein Sitter', 'Ancora nessun sitter', 'Aún sin sitter');
  add('sit.take', 'Ik neem het over', 'I’ll take over', 'Ich übernehme', 'Ci penso io', 'Me encargo yo');
  add('sit.taken', '{name} neemt het over', '{name} is taking over', '{name} übernimmt', 'Se ne occupa {name}', 'Se encarga {name}');
  add('sit.step', 'Voeg {name} toe in Travian: Voorkeuren → Sitter. Geef alleen de rechten die nodig zijn, want goud dat een sitter uitgeeft krijg je niet terug. Klik daarna hier op Ingesteld.',
    'Add {name} in Travian: Preferences → Sitter. Give only the permissions they need, because gold spent by a sitter is not refunded. Then click Added here.',
    'Trage {name} in Travian ein: Einstellungen → Sitter. Gib nur die nötigen Rechte, denn Gold, das ein Sitter ausgibt, wird nicht erstattet. Klicke danach hier auf Eingetragen.',
    'Aggiungi {name} in Travian: Preferenze → Sitter. Dai solo i permessi necessari, perché il Gold speso da un sitter non viene rimborsato. Poi fai clic qui su Impostato.',
    'Añade a {name} en Travian: Preferencias → Representante. Da solo los permisos necesarios, porque el oro que gasta un sitter no se devuelve. Después haz clic aquí en Añadido.');
  add('sit.set', 'Ingesteld', 'Added', 'Eingetragen', 'Impostato', 'Añadido');
  add('sit.wait', '{name} moet je nog instellen in Travian.', '{name} still has to add you in Travian.', '{name} muss dich noch in Travian eintragen.', '{name} deve ancora impostarti in Travian.', '{name} aún tiene que añadirte en Travian.');
  add('sit.placed', '{name} is ingesteld als sitter', '{name} is set as sitter', '{name} ist als Sitter eingetragen', '{name} è impostato come sitter', '{name} ya está como sitter');
  add('sit.login', 'Ga in Travian naar je eigen account en klik rechtsboven op Sitters.', 'Open your own account in Travian and click Sitters in the top right corner.',
    'Öffne in Travian deinen eigenen Account und klicke oben rechts auf Sitter.', 'Apri il tuo account in Travian e fai clic su Sitter in alto a destra.', 'Abre tu propia cuenta en Travian y haz clic en Representantes, arriba a la derecha.');
  add('sit.drop', 'Toch niet', 'I can’t after all', 'Doch nicht', 'Non posso più', 'Al final no puedo');
  add('sit.other', 'Andere sitter zoeken', 'Find another sitter', 'Anderen Sitter suchen', 'Cerca un altro sitter', 'Buscar otro sitter');
  add('sit.close', 'Niet meer nodig', 'No longer needed', 'Nicht mehr nötig', 'Non serve più', 'Ya no hace falta');
  add('sit.toStart', 'tot het begin', 'until it starts', 'bis zum Beginn', 'all’inizio', 'para empezar');
  add('sit.toEnd', 'tot het einde', 'until it ends', 'bis zum Ende', 'alla fine', 'para terminar');
  add('sit.emptyH', 'Niemand zoekt een sitter', 'Nobody needs a sitter', 'Niemand sucht einen Sitter', 'Nessuno cerca un sitter', 'Nadie busca un sitter');
  add('sit.emptyP', 'Een nieuwe aanvraag verschijnt hier voor de hele alliantie.', 'A new request appears here for the whole alliance.', 'Eine neue Anfrage erscheint hier für die ganze Allianz.', 'Una nuova richiesta appare qui per tutta l’alleanza.', 'Una nueva petición aparece aquí para toda la alianza.');
  add('sit.past', 'Afgelopen aanvragen ({n})', 'Past requests ({n})', 'Frühere Anfragen ({n})', 'Richieste passate ({n})', 'Peticiones anteriores ({n})');
  add('sit.asked', 'Je aanvraag staat klaar. Je ziet hier wie het overneemt.', 'Your request is posted. You will see here who takes over.', 'Deine Anfrage ist eingetragen. Hier siehst du, wer übernimmt.', 'La richiesta è pubblicata. Qui vedrai chi se ne occupa.', 'Tu petición está publicada. Aquí verás quién se encarga.');
  add('sit.changed', 'Aanvraag aangepast.', 'Request updated.', 'Anfrage geändert.', 'Richiesta modificata.', 'Petición modificada.');
  add('labels.sitters', 'Sitteraanvraag', 'Sitter request', 'Sitteranfrage', 'Richiesta di sitter', 'Petición de sitter');
  add('sit.tookIt', 'Je neemt het over. {name} stelt je nu in bij Travian.', 'You are taking over. {name} now adds you in Travian.', 'Du übernimmst. {name} trägt dich jetzt in Travian ein.', 'Te ne occupi tu. Ora {name} ti imposta in Travian.', 'Te encargas tú. Ahora {name} te añade en Travian.');
  add('sit.setOk', '{name} staat nu als sitter in je profiel.', '{name} is now listed as sitter in your profile.', '{name} steht jetzt als Sitter in deinem Profil.', '{name} ora è nel tuo profilo come sitter.', '{name} ya aparece como sitter en tu perfil.');
  add('sit.agenda', 'Je bent weg', 'You are away', 'Du bist weg', 'Sei via', 'Estás fuera');
  add('sit.feedWant', '{name} zoekt een sitter', '{name} needs a sitter', '{name} sucht einen Sitter', '{name} cerca un sitter', '{name} busca un sitter');
  add('sit.feedSet', 'Stel {name} in als je sitter', 'Add {name} as your sitter', 'Trage {name} als deinen Sitter ein', 'Imposta {name} come sitter', 'Añade a {name} como sitter');
  add('sit.feedSit', 'Je bent sitter van {name}', 'You are sitting for {name}', 'Du bist Sitter von {name}', 'Sei il sitter di {name}', 'Eres sitter de {name}');
}
