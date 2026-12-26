// Privéberichten tussen twee leden. Volgorde: nl, en, de, it, es.
export function registerDm(add) {
  add('dm.title', 'Privéberichten', 'Private messages', 'Private Nachrichten', 'Messaggi privati', 'Mensajes privados');
  add('dm.unread', '{n} ongelezen', '{n} unread', '{n} ungelesen', '{n} non letti', '{n} sin leer');
  add('dm.unreadOne', '1 ongelezen', '1 unread', '1 ungelesen', '1 non letto', '1 sin leer');
  add('dm.online', 'Nu actief', 'Active now', 'Gerade aktiv', 'Attivo ora', 'Activo ahora');
  add('dm.find', 'Zoek een lid', 'Find a member', 'Mitglied suchen', 'Cerca un membro', 'Buscar un miembro');
  add('dm.none', 'Nog geen gesprekken', 'No conversations yet', 'Noch keine Gespräche', 'Ancora nessuna conversazione', 'Aún no hay conversaciones');
  add('dm.noneP', 'Kies hieronder een lid om een gesprek te beginnen.', 'Choose a member below to start a conversation.', 'Wähle unten ein Mitglied, um ein Gespräch zu beginnen.', 'Scegli un membro qui sotto per iniziare una conversazione.', 'Elige un miembro abajo para empezar una conversación.');
  add('dm.nobody', 'Geen lid gevonden met deze naam.', 'No member found with this name.', 'Kein Mitglied mit diesem Namen gefunden.', 'Nessun membro trovato con questo nome.', 'No se encontró ningún miembro con este nombre.');
  add('dm.alone', 'Er is nog niemand anders met een account. Nodig eerst leden uit.', 'Nobody else has an account yet. Invite members first.', 'Noch niemand sonst hat ein Konto. Lade zuerst Mitglieder ein.', 'Nessun altro ha ancora un account. Invita prima dei membri.', 'Nadie más tiene cuenta todavía. Invita primero a miembros.');
  add('dm.others', 'Andere leden', 'Other members', 'Andere Mitglieder', 'Altri membri', 'Otros miembros');
  add('dm.send', 'Bericht sturen', 'Send message', 'Nachricht senden', 'Invia messaggio', 'Enviar mensaje');
  add('dm.write', 'Schrijf een bericht', 'Write a message', 'Nachricht schreiben', 'Scrivi un messaggio', 'Escribe un mensaje');
  add('dm.to', 'Bericht aan {name}', 'Message to {name}', 'Nachricht an {name}', 'Messaggio a {name}', 'Mensaje para {name}');
  add('dm.with', 'Gesprek met {name}', 'Conversation with {name}', 'Gespräch mit {name}', 'Conversazione con {name}', 'Conversación con {name}');
  add('dm.start', 'Alleen jij en {name} zien dit gesprek.', 'Only you and {name} see this conversation.', 'Nur du und {name} sehen dieses Gespräch.', 'Solo tu e {name} vedete questa conversazione.', 'Solo tú y {name} veis esta conversación.');
  add('dm.you', 'Jij: {text}', 'You: {text}', 'Du: {text}', 'Tu: {text}', 'Tú: {text}');
  add('dm.seen', 'Gezien', 'Seen', 'Gesehen', 'Visto', 'Visto');
  add('dm.sending', 'Wordt verstuurd…', 'Sending…', 'Wird gesendet…', 'Invio in corso…', 'Enviando…');
  add('dm.gone', '{name} kan nu geen berichten ontvangen.', '{name} can’t receive messages right now.', '{name} kann gerade keine Nachrichten empfangen.', '{name} non può ricevere messaggi al momento.', '{name} no puede recibir mensajes ahora.');
  add('dm.close', 'Gesprek sluiten', 'Close conversation', 'Gespräch schließen', 'Chiudi conversazione', 'Cerrar conversación');
  add('dm.fold', 'Gesprek inklappen', 'Minimise conversation', 'Gespräch minimieren', 'Riduci conversazione', 'Minimizar conversación');
  add('dm.unfold', 'Gesprek openen', 'Open conversation', 'Gespräch öffnen', 'Apri conversazione', 'Abrir conversación');
  add('dm.closeAll', 'Privéberichten sluiten', 'Close private messages', 'Private Nachrichten schließen', 'Chiudi messaggi privati', 'Cerrar mensajes privados');
  add('dm.del', 'Bericht verwijderen', 'Delete message', 'Nachricht löschen', 'Elimina messaggio', 'Eliminar mensaje');
  add('dm.delP', 'Het bericht verdwijnt voor jullie allebei.', 'The message disappears for both of you.', 'Die Nachricht verschwindet für euch beide.', 'Il messaggio scompare per entrambi.', 'El mensaje desaparece para los dos.');
  add('dm.new', 'Nieuw bericht van {name}', 'New message from {name}', 'Neue Nachricht von {name}', 'Nuovo messaggio da {name}', 'Nuevo mensaje de {name}');
  add('dm.open', 'Openen', 'Open', 'Öffnen', 'Apri', 'Abrir');
  add('dm.keep', 'Berichten blijven {days} dagen bewaard.', 'Messages are kept for {days} days.', 'Nachrichten werden {days} Tage aufbewahrt.', 'I messaggi vengono conservati per {days} giorni.', 'Los mensajes se guardan {days} días.');
  add('labels.dms', 'Privébericht', 'Private message', 'Private Nachricht', 'Messaggio privato', 'Mensaje privado');
  add('push.k.dm', 'Nieuw privébericht', 'New private message', 'Neue private Nachricht', 'Nuovo messaggio privato', 'Nuevo mensaje privado');
  add('push.dm', 'Privébericht van {name}', 'Private message from {name}', 'Private Nachricht von {name}', 'Messaggio privato da {name}', 'Mensaje privado de {name}');
  add('push.dmP', 'Open Allytact om het te lezen.', 'Open Allytact to read it.', 'Öffne Allytact, um sie zu lesen.', 'Apri Allytact per leggerlo.', 'Abre Allytact para leerlo.');
  add('push.dmN', '{n} nieuwe berichten. Open Allytact om ze te lezen.', '{n} new messages. Open Allytact to read them.', '{n} neue Nachrichten. Öffne Allytact, um sie zu lesen.', '{n} nuovi messaggi. Apri Allytact per leggerli.', '{n} mensajes nuevos. Abre Allytact para leerlos.');
}
