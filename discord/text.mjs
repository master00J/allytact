// Teksten van de Discord-bot. Alles op een server volgt de taal die de leider kiest, tenzij een lid voor zijn eigen
// antwoorden en privéberichten een andere taal koos. Volgorde: nl, en, de, it, es, tr, el. Sleutels die
// hier ontbreken komen uit de catalogus van het dashboard (bijvoorbeeld res.wood of dc.cmd.hulp). Het
// dashboard kent geen Turks en Grieks; die twee staan voor zulke sleutels onderaan (more).
import { catalogs } from '../public/locales.js';
import { LOCALES } from '../public/i18n.js';
import { findServer, translateServer } from '../public/server-text.js';
import { slash, TRANSLATE_NAMES } from '../public/discord-options.js';
import { SERVER_MORE } from './text-server.mjs';
import { FORM_TEXT } from './text-forms.mjs';
import { CARD_TEXT } from './text-cards.mjs';
import { SITTER_TEXT } from './text-sitters.mjs';
import { ORDER_TEXT } from './text-orders.mjs';
import { SETTLE_TEXT } from './text-settle.mjs';
import { STRIKE_TEXT } from './text-strikes.mjs';
import { WAR_TEXT } from './text-war.mjs';

export const BOT_LANGS = ['nl', 'en', 'de', 'it', 'es', 'tr', 'el'];
export const BOT_TEXT = {}, MORE_TEXT = {};
export const NUMBERS = { ...LOCALES, tr: 'tr-TR', el: 'el-GR' };
const EXTRA = ['tr', 'el'];
const add = (key, ...row) => { BOT_TEXT[key] = row; };
const more = (key, ...row) => { MORE_TEXT[key] = row; };
Object.assign(BOT_TEXT, FORM_TEXT, CARD_TEXT, SITTER_TEXT, ORDER_TEXT, SETTLE_TEXT, STRIKE_TEXT, WAR_TEXT);

export function botLang(code) {
  const c = String(code || '').slice(0, 2).toLowerCase();
  return BOT_LANGS.includes(c) ? c : '';
}
// Iemands Discord-taal als doel voor een vertaling. Alleen Chinees en Portugees houden hun land, want daar
// verschilt de schrijfwijze.
export const localeLang = locale => /^(zh|pt)-/.test(locale) ? locale : String(locale).split('-')[0];
// De naam van een taal zoals je die in lang schrijft, bijvoorbeeld Turks of Türkisch.
export function languageName(lang, code) {
  try { return new Intl.DisplayNames([lang], { type: 'language' }).of(code).replace(/^./u, c => c.toLocaleUpperCase(lang)); }
  catch { return code; }
}
export function say(lang, key, vars) {
  const l = botLang(lang) || 'nl', i = BOT_LANGS.indexOf(l);
  let s = BOT_TEXT[key]?.[i] ?? catalogs[l]?.[key] ?? MORE_TEXT[key]?.[EXTRA.indexOf(l)] ?? catalogs.en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k] == null ? '' : String(vars[k]));
  return s;
}
export const sayNum = (lang, n) => Number.isFinite(n) ? Math.round(n).toLocaleString(NUMBERS[botLang(lang) || 'nl']) : '–';
// Een melding van de server, die in het Nederlands antwoordt.
export function sayServer(lang, message) {
  if (!EXTRA.includes(lang)) return translateServer(message, lang);
  const hit = findServer(message), text = hit && SERVER_MORE[hit.row[0]]?.[EXTRA.indexOf(lang)];
  return text ? hit.fill(text) : translateServer(message, 'en');
}
// Grondstof als los woord in een zin; Duitse zelfstandige naamwoorden houden hun hoofdletter.
export const resWord = (lang, k) => { const w = say(lang, 'res.' + k); return lang === 'de' ? w : w.toLowerCase(); };
export const cmd = (lang, sub) => '**' + slash(botLang(lang) || 'nl', sub) + '**';

add('hq', 'Alliantie HQ', 'Alliance HQ', 'Allianz-HQ', 'QG dell’alleanza', 'CG de la alianza', 'Birlik Karargâhı', 'Αρχηγείο Συμμαχίας');
add('cmdDesc', 'Werk je planning bij in Alliantie HQ', 'Update your planning in Alliance HQ', 'Aktualisiere deine Planung im Allianz-HQ', 'Aggiorna la tua pianificazione nel QG dell’alleanza', 'Actualiza tu planificación en el CG de la alianza', 'Planını Birlik Karargâhı’nda güncelle', 'Ενημέρωσε το πλάνο σου στο Αρχηγείο Συμμαχίας');
add('openGame', 'Openen in Travian', 'Open in Travian', 'In Travian öffnen', 'Apri in Travian', 'Abrir en Travian', 'Travian’da aç', 'Άνοιγμα στο Travian');
add('oldMember', 'Oud lid', 'Former member', 'Ehemaliges Mitglied', 'Ex membro', 'Exmiembro', 'Eski üye', 'Πρώην μέλος');
add('alliance', 'Alliantie', 'Alliance', 'Allianz', 'Alleanza', 'Alianza', 'Birlik', 'Συμμαχία');

// Dagbericht
add('rep.totals', '{members} leden · {villages} dorpen · {pop} inwoners', '{members} members · {villages} villages · {pop} population', '{members} Mitglieder · {villages} Dörfer · {pop} Einwohner', '{members} membri · {villages} villaggi · {pop} abitanti', '{members} miembros · {villages} aldeas · {pop} habitantes', '{members} üye · {villages} köy · {pop} nüfus', '{members} μέλη · {villages} χωριά · πληθυσμός {pop}');
add('rep.map', 'Dagkaart {day}', 'Daily map {day}', 'Tageskarte {day}', 'Mappa del giorno {day}', 'Mapa del día {day}', 'Günlük harita {day}', 'Ημερήσιος χάρτης {day}');
add('rep.growth', ' · groei {n}', ' · growth {n}', ' · Wachstum {n}', ' · crescita {n}', ' · crecimiento {n}', ' · büyüme {n}', ' · ανάπτυξη {n}');
add('rep.noMap', 'Geen dagkaart beschikbaar', 'No daily map available', 'Keine Tageskarte verfügbar', 'Nessuna mappa del giorno disponibile', 'No hay mapa del día disponible', 'Günlük harita yok', 'Δεν υπάρχει ημερήσιος χάρτης');
add('rep.ahead', 'Vandaag en daarna', 'Today and beyond', 'Heute und danach', 'Oggi e oltre', 'Hoy y después', 'Bugün ve sonrası', 'Σήμερα και στη συνέχεια');
add('rep.fight', '{d} verdedigingsoproepen · {o} operaties', '{d} defense calls · {o} operations', '{d} Verteidigungsaufrufe · {o} Operationen', '{d} richieste di difesa · {o} operazioni', '{d} llamadas de defensa · {o} operaciones', '{d} savunma çağrısı · {o} operasyon', 'Κλήσεις άμυνας: {d} · επιχειρήσεις: {o}');
add('rep.res', '{r} verzoeken om grondstoffen · {p} stemmingen', '{r} resource requests · {p} polls', '{r} Rohstoffanfragen · {p} Umfragen', '{r} richieste di risorse · {p} sondaggi', '{r} solicitudes de recursos · {p} encuestas', '{r} hammadde talebi · {p} oylama', 'Αιτήματα πρώτων υλών: {r} · ψηφοφορίες: {p}');
add('rep.supply', 'Vaste bevoorrading: {n}', 'Standing supply: {n}', 'Feste Versorgung: {n}', 'Rifornimento fisso: {n}', 'Abastecimiento fijo: {n}', 'Sürekli ikmal: {n}', 'Μόνιμος εφοδιασμός: {n}');
add('rep.events', '{n} afspraken binnen 24 uur', '{n} events within 24 hours', '{n} Termine in den nächsten 24 Stunden', '{n} appuntamenti entro 24 ore', '{n} citas en las próximas 24 horas', '24 saat içinde {n} etkinlik', 'Εκδηλώσεις μέσα σε 24 ώρες: {n}');
add('rep.tasks', '{n} openstaande groepstaken', '{n} open group tasks', '{n} offene Gruppenaufgaben', '{n} compiti di gruppo aperti', '{n} tareas de grupo pendientes', '{n} açık grup görevi', 'Ανοιχτές ομαδικές εργασίες: {n}');
add('rep.use', 'Gebruik {tasks} of {agenda} voor je persoonlijke planning.', 'Use {tasks} or {agenda} for your personal planning.', 'Nutze {tasks} oder {agenda} für deine persönliche Planung.', 'Usa {tasks} o {agenda} per la tua pianificazione personale.', 'Usa {tasks} o {agenda} para tu planificación personal.', 'Kişisel planın için {tasks} veya {agenda} kullan.', 'Χρησιμοποίησε {tasks} ή {agenda} για το προσωπικό σου πλάνο.');

// Kaarten in kanalen
add('gone', 'Ingetrokken', 'Withdrawn', 'Zurückgezogen', 'Ritirato', 'Retirado', 'Kaldırıldı', 'Αποσύρθηκε');
add('goneP', 'Dit onderdeel is verwijderd uit het dashboard.', 'This item was removed from the dashboard.', 'Dieser Eintrag wurde aus dem Dashboard entfernt.', 'Questo elemento è stato rimosso dalla dashboard.', 'Este elemento se eliminó del panel.', 'Bu öğe panelden kaldırıldı.', 'Αυτό το στοιχείο αφαιρέθηκε από τον πίνακα.');
add('closed', 'Afgesloten · ', 'Closed · ', 'Abgeschlossen · ', 'Chiuso · ', 'Cerrado · ', 'Kapandı · ', 'Έκλεισε ·');
add('read', 'Gelezen', 'Read', 'Gelesen', 'Letto', 'Leído', 'Okudum', 'Το διάβασα');
add('readN', '{name} · {n} gelezen', '{name} · read by {n}', '{name} · {n}× gelesen', '{name} · letto da {n}', '{name} · leído por {n}', '{name} · {n} kişi okudu', '{name} · το διάβασαν {n}');
add('closes', 'Sluit {when}', 'Closes {when}', 'Endet {when}', 'Chiude {when}', 'Cierra {when}', 'Kapanış {when}', 'Κλείνει {when}');
add('option', 'Optie', 'Option', 'Option', 'Opzione', 'Opción', 'Seçenek', 'Επιλογή');
add('due', 'Uiterlijk {date}', 'Due {date}', 'Spätestens {date}', 'Entro il {date}', 'Como tarde el {date}', 'Son tarih {date}', 'Προθεσμία {date}');
add('noDue', 'Geen deadline', 'No deadline', 'Keine Frist', 'Nessuna scadenza', 'Sin plazo', 'Son tarih yok', 'Χωρίς προθεσμία');
add('doneOf', '{n} / {m} klaar', '{n} / {m} done', '{n} / {m} erledigt', '{n} / {m} fatti', '{n} / {m} hechas', '{n} / {m} tamamlandı', '{n} / {m} ολοκληρώθηκαν');
add('forYou', 'Taak voor jou', 'Task for you', 'Aufgabe für dich', 'Compito per te', 'Tarea para ti', 'Senin görevin', 'Εργασία για σένα');
add('done', 'Afgewerkt', 'Done', 'Erledigt', 'Fatto', 'Hecho', 'Tamamlandı', 'Ολοκληρώθηκε');
add('defTitle', 'Verdediging · {name}', 'Defense · {name}', 'Verteidigung · {name}', 'Difesa · {name}', 'Defensa · {name}', 'Savunma · {name}', 'Άμυνα · {name}');
add('arrival', 'Aankomst {when}', 'Arrival {when}', 'Ankunft {when}', 'Arrivo {when}', 'Llegada {when}', 'Varış {when}', 'Άφιξη {when}');
add('needDef.mix', 'Nog {n} verdediging', '{n} defense still needed', 'Noch {n} Verteidigung nötig', 'Servono ancora {n} di difesa', 'Faltan {n} de defensa', '{n} savunma daha gerekiyor', 'Λείπει ακόμη άμυνα: {n}');
add('needDef.inf', 'Nog {n} verdediging tegen infanterie', '{n} defense against infantry still needed', 'Noch {n} Verteidigung gegen Infanterie nötig', 'Servono ancora {n} di difesa contro la fanteria', 'Faltan {n} de defensa contra infantería', 'Piyadeye karşı {n} savunma daha gerekiyor', 'Λείπει ακόμη άμυνα κατά πεζικού: {n}');
add('needDef.cav', 'Nog {n} verdediging tegen cavalerie', '{n} defense against cavalry still needed', 'Noch {n} Verteidigung gegen Kavallerie nötig', 'Servono ancora {n} di difesa contro la cavalleria', 'Faltan {n} de defensa contra caballería', 'Süvariye karşı {n} savunma daha gerekiyor', 'Λείπει ακόμη άμυνα κατά ιππικού: {n}');
add('coalTitle', '{tag} vraagt hulp · {name}', '{tag} needs help · {name}', '{tag} braucht Hilfe · {name}', '{tag} chiede aiuto · {name}', '{tag} pide ayuda · {name}', '{tag} yardım istiyor · {name}', '{tag}: χρειάζεται βοήθεια · {name}');
add('coalVia', 'Bondgenoot uit coalitie {name}', 'Ally from coalition {name}', 'Verbündeter aus Koalition {name}', 'Alleato della coalizione {name}', 'Aliado de la coalición {name}', '{name} koalisyonundan müttefik', 'Σύμμαχος από τον συνασπισμό {name}');
add('coalPledged', 'Toezeggingen uit de coalitie: {n}', 'Pledges from the coalition: {n}', 'Zusagen aus der Koalition: {n}', 'Impegni dalla coalizione: {n}', 'Compromisos de la coalición: {n}', 'Koalisyondan söz verilen: {n}', 'Δεσμεύσεις από τον συνασπισμό: {n}');
add('coalHelp', 'Zeg hulp toe in het dashboard onder Coalitie.', 'Pledge help in the dashboard under Coalition.', 'Sag Hilfe im Dashboard unter Koalition zu.', 'Impegna aiuto nella dashboard sotto Coalizione.', 'Compromete ayuda en el panel, en Coalición.', 'Panelde Koalisyon bölümünden yardım sözü ver.', 'Δήλωσε βοήθεια στον πίνακα, στην ενότητα Συνασπισμός.');
add('needUnits', 'Nog {n} verdedigers', '{n} defenders still needed', 'Noch {n} Verteidiger nötig', 'Servono ancora {n} difensori', 'Faltan {n} defensores', '{n} savunmacı daha gerekiyor', 'Λείπουν ακόμη {n} αμυντικοί');
add('promised', '{n} toegezegde verdedigers', '{n} defenders pledged', '{n} zugesagte Verteidiger', '{n} difensori promessi', '{n} defensores comprometidos', '{n} savunmacı sözü verildi', 'Έχουν δηλωθεί {n} αμυντικοί');
add('needCrop', 'Nog {n} graan', '{n} crop still needed', 'Noch {n} Getreide nötig', 'Servono ancora {n} di grano', 'Faltan {n} de cereal', '{n} tahıl daha gerekiyor', 'Λείπει ακόμη σιτάρι: {n}');
add('useCode', '{cmd} · code {id}', '{cmd} · code {id}', '{cmd} · Code {id}', '{cmd} · codice {id}', '{cmd} · código {id}', '{cmd} · kod {id}', '{cmd} · κωδικός {id}');
add('opTitle', 'Operatie · {name}', 'Operation · {name}', 'Operation · {name}', 'Operazione · {name}', 'Operación · {name}', 'Operasyon · {name}', 'Επιχείρηση · {name}');
add('landing', 'Landing {when}', 'Landing {when}', 'Einschlag {when}', 'Impatto {when}', 'Impacto {when}', 'Vuruş {when}', 'Χτύπημα {when}');
add('waves', '{a} / {b} golven gemarkeerd als verstuurd', '{a} / {b} waves marked as sent', '{a} / {b} Wellen als gesendet markiert', '{a} / {b} ondate segnate come inviate', '{a} / {b} oleadas marcadas como enviadas', '{a} / {b} dalga gönderildi olarak işaretlendi', '{a} / {b} κύματα σημειωμένα ως σταλμένα');
add('resTitle', 'Grondstoffen voor {name}', 'Resources for {name}', 'Rohstoffe für {name}', 'Risorse per {name}', 'Recursos para {name}', '{name} için hammadde', 'Πρώτες ύλες για {name}');
add('before', 'Voor {when}', 'Before {when}', 'Vor {when}', 'Prima di {when}', 'Antes de {when}', 'En geç {when}', 'Πριν από {when}');
add('needRes', 'Nog {n} {res}', '{n} {res} still needed', 'Noch {n} {res} nötig', 'Servono ancora {n} di {res}', 'Faltan {n} de {res}', '{n} {res} daha gerekiyor', 'Λείπει ακόμη {res}: {n}');
add('goalProgress', '{a} / {b} grondstoffen', '{a} / {b} resources', '{a} / {b} Rohstoffe', '{a} / {b} risorse', '{a} / {b} recursos', '{a} / {b} hammadde', '{a} / {b} πρώτες ύλες');
add('goalLeft', 'Nog {n}', '{n} to go', 'Noch {n}', 'Mancano {n}', 'Faltan {n}', '{n} kaldı', 'Απομένουν {n}');
add('goalDone', 'Doel bereikt', 'Goal reached', 'Ziel erreicht', 'Obiettivo raggiunto', 'Objetivo alcanzado', 'Hedefe ulaşıldı', 'Ο στόχος επιτεύχθηκε');
add('depDef', 'Verdediging {to} vanuit {from}', 'Defense {to} from {from}', 'Verteidigung {to} von {from}', 'Difesa {to} da {from}', 'Defensa {to} desde {from}', 'Savunma {to}, çıkış {from}', 'Άμυνα {to} από {from}');

// Herinneringen en privéberichten
add('remind', 'Herinnering · {title}', 'Reminder · {title}', 'Erinnerung · {title}', 'Promemoria · {title}', 'Recordatorio · {title}', 'Hatırlatma · {title}', 'Υπενθύμιση · {title}');
add('depSoon', 'Je vertrektijd nadert', 'Your departure time is near', 'Deine Abmarschzeit naht', 'Il tuo orario di partenza si avvicina', 'Se acerca tu hora de salida', 'Kalkış saatin yaklaşıyor', 'Πλησιάζει η ώρα αναχώρησής σου');
add('checkSend', 'Controleer de planning en verstuur zelf in Travian.', 'Check the plan and send it yourself in Travian.', 'Prüfe die Planung und schicke selbst in Travian.', 'Controlla il piano e invia tu stesso in Travian.', 'Revisa el plan y envía tú mismo en Travian.', 'Planı kontrol et ve Travian’da kendin gönder.', 'Έλεγξε το πλάνο και κάνε την αποστολή εσύ στο Travian.');
add('resExpected', 'Grondstoffen verwacht', 'Resources expected', 'Rohstoffe erwartet', 'Risorse in arrivo', 'Recursos en camino', 'Hammadde bekleniyor', 'Αναμένονται πρώτες ύλες');
add('sendMerchants', 'Verstuur je handelaren', 'Send your merchants', 'Schick deine Händler', 'Invia i tuoi mercanti', 'Envía tus comerciantes', 'Tüccarlarını gönder', 'Στείλε τους εμπόρους σου');
add('soonEvent', 'Straks · {title}', 'Soon · {title}', 'Gleich · {title}', 'Tra poco · {title}', 'Pronto · {title}', 'Yakında · {title}', 'Σύντομα · {title}');

// Antwoorden op commando's
add('help.link', 'Gebruik {cmd} met een Discord-code uit het dashboard. Als de leider aanvragen toestaat kun je ook alleen je spelernaam opgeven.', 'Use {cmd} with a Discord code from the dashboard. If the leader allows requests, you can also give just your player name.', 'Nutze {cmd} mit einem Discord-Code aus dem Dashboard. Wenn der Leiter Anfragen erlaubt, reicht auch dein Spielername.', 'Usa {cmd} con un codice Discord dalla dashboard. Se il capo consente le richieste, basta anche il tuo nome giocatore.', 'Usa {cmd} con un código de Discord del panel. Si el líder permite solicitudes, también basta tu nombre de jugador.', 'Paneldeki Discord kodunla {cmd} kullan. Lider taleplere izin veriyorsa yalnızca oyuncu adını da yazabilirsin.', 'Χρησιμοποίησε {cmd} με έναν κωδικό Discord από τον πίνακα. Αν ο αρχηγός επιτρέπει αιτήματα, αρκεί και μόνο το όνομα παίκτη σου.');
add('help.then', '{cmd} gevolgd door', '{cmd} followed by', '{cmd} gefolgt von', '{cmd} seguito da', '{cmd} seguido de', '{cmd} ve ardından', '{cmd} και μετά');
add('help.war', 'Voor de oorlog: {cmd} gevolgd door', 'For the war: {cmd} followed by', 'Für den Krieg: {cmd} gefolgt von', 'Per la guerra: {cmd} seguito da', 'Para la guerra: {cmd} seguido de', 'Savaş için: {cmd} ve ardından', 'Για τον πόλεμο: {cmd} και μετά');
add('help.foot', 'Antwoorden op opdrachten zie je privé. Wijzigingen zijn volgens je rol zichtbaar in het dashboard en ingestelde kanalen. Spelacties doe je zelf in Travian.', 'Only you see replies to commands. Changes show up in the dashboard and configured channels according to your role. You perform game actions yourself in Travian.', 'Antworten auf Befehle siehst nur du. Änderungen erscheinen je nach Rolle im Dashboard und in den eingestellten Kanälen. Spielaktionen machst du selbst in Travian.', 'Le risposte ai comandi le vedi solo tu. Le modifiche compaiono, in base al tuo ruolo, nella dashboard e nei canali impostati. Le azioni di gioco le fai tu in Travian.', 'Las respuestas a los comandos solo las ves tú. Los cambios aparecen en el panel y en los canales configurados según tu rol. Las acciones del juego las haces tú en Travian.', 'Komut yanıtlarını yalnızca sen görürsün. Değişiklikler, rolüne göre panelde ve ayarlanan kanallarda görünür. Oyundaki işlemleri Travian’da kendin yaparsın.', 'Τις απαντήσεις στις εντολές τις βλέπεις μόνο εσύ. Οι αλλαγές εμφανίζονται στον πίνακα και στα ορισμένα κανάλια ανάλογα με τον ρόλο σου. Τις ενέργειες στο παιχνίδι τις κάνεις εσύ στο Travian.');
add('depAt', 'Vertrek {when}', 'Departure {when}', 'Abmarsch {when}', 'Partenza {when}', 'Salida {when}', 'Kalkış {when}', 'Αναχώρηση {when}');
add('markAfterOwn', 'Markeer pas na je eigen verzending in Travian.', 'Only mark it after you sent it yourself in Travian.', 'Markiere erst, nachdem du selbst in Travian geschickt hast.', 'Segnalo solo dopo averlo inviato tu in Travian.', 'Márcalo solo después de enviarlo tú en Travian.', 'Yalnızca Travian’da kendin gönderdikten sonra işaretle.', 'Σημείωσέ το μόνο αφού το στείλεις εσύ στο Travian.');
add('markSent', 'Als verstuurd markeren', 'Mark as sent', 'Als gesendet markieren', 'Segna come inviato', 'Marcar como enviado', 'Gönderildi olarak işaretle', 'Σήμανση ως σταλμένο');
add('myPledge', 'Jouw toezegging aan {name}', 'Your pledge to {name}', 'Deine Zusage an {name}', 'Il tuo impegno per {name}', 'Tu compromiso con {name}', '{name} için verdiğin söz', 'Η δέσμευσή σου προς {name}');
add('markAfter', 'Markeer pas na verzending in Travian.', 'Only mark it after sending in Travian.', 'Markiere erst nach dem Senden in Travian.', 'Segnalo solo dopo l’invio in Travian.', 'Márcalo solo después de enviarlo en Travian.', 'Yalnızca Travian’da gönderdikten sonra işaretle.', 'Σημείωσέ το μόνο μετά την αποστολή στο Travian.');
add('allClear', 'Je bent bij. Geen openstaande items voor {cmd}.', 'You are up to date. Nothing open for {cmd}.', 'Alles erledigt. Nichts offen für {cmd}.', 'Sei in pari. Niente di aperto per {cmd}.', 'Estás al día. Nada pendiente en {cmd}.', 'Her şey tamam. {cmd} için açık bir şey yok.', 'Όλα εντάξει. Δεν υπάρχει κάτι ανοιχτό για {cmd}.');
add('page', '{hq} · {i} van {n}', '{hq} · {i} of {n}', '{hq} · {i} von {n}', '{hq} · {i} di {n}', '{hq} · {i} de {n}', '{hq} · {i} / {n}', '{hq} · {i} από {n}');
add('prev', 'Vorige', 'Previous', 'Zurück', 'Precedente', 'Anterior', 'Önceki', 'Προηγούμενο');
add('next', 'Volgende', 'Next', 'Weiter', 'Successivo', 'Siguiente', 'Sonraki', 'Επόμενο');
add('marked', 'Gemarkeerd als verstuurd in het dashboard.', 'Marked as sent in the dashboard.', 'Im Dashboard als gesendet markiert.', 'Segnato come inviato nella dashboard.', 'Marcado como enviado en el panel.', 'Panelde gönderildi olarak işaretlendi.', 'Σημειώθηκε ως σταλμένο στον πίνακα.');
add('waveOk', 'Golf ingepland · vertrek {when}. Verstuur zelf in Travian.', 'Wave planned · departure {when}. Send it yourself in Travian.', 'Welle geplant · Abmarsch {when}. Schicke selbst in Travian.', 'Ondata pianificata · partenza {when}. Inviala tu in Travian.', 'Oleada planificada · salida {when}. Envíala tú en Travian.', 'Dalga planlandı · kalkış {when}. Travian’da kendin gönder.', 'Το κύμα προγραμματίστηκε · αναχώρηση {when}. Στείλ’ το εσύ στο Travian.');
add('openTasks', '{name} · {n} openstaande taken', '{name} · {n} open tasks', '{name} · {n} offene Aufgaben', '{name} · {n} compiti aperti', '{name} · {n} tareas pendientes', '{name} · {n} açık görev', '{name} · ανοιχτές εργασίες: {n}');
add('nextDep', 'Volgende vertrek · {title} {when}', 'Next departure · {title} {when}', 'Nächster Abmarsch · {title} {when}', 'Prossima partenza · {title} {when}', 'Próxima salida · {title} {when}', 'Sonraki kalkış · {title} {when}', 'Επόμενη αναχώρηση · {title} {when}');
add('chatPosted', 'Geplaatst in de algemene alliantiechat.', 'Posted in the general alliance chat.', 'Im allgemeinen Allianzchat gepostet.', 'Pubblicato nella chat generale dell’alleanza.', 'Publicado en el chat general de la alianza.', 'Genel birlik sohbetine gönderildi.', 'Δημοσιεύτηκε στη γενική συζήτηση της συμμαχίας.');
add('chatTitle', 'Algemene alliantiechat', 'General alliance chat', 'Allgemeiner Allianzchat', 'Chat generale dell’alleanza', 'Chat general de la alianza', 'Genel birlik sohbeti', 'Γενική συζήτηση συμμαχίας');
add('chatEmpty', 'Nog geen berichten. Voeg tekst toe aan {cmd} om een bericht te plaatsen.', 'No messages yet. Add text to {cmd} to post a message.', 'Noch keine Nachrichten. Füge bei {cmd} Text hinzu, um etwas zu posten.', 'Ancora nessun messaggio. Aggiungi testo a {cmd} per pubblicare.', 'Aún no hay mensajes. Añade texto a {cmd} para publicar.', 'Henüz mesaj yok. Mesaj göndermek için {cmd} komutuna metin ekle.', 'Δεν υπάρχουν μηνύματα ακόμη. Πρόσθεσε κείμενο στην εντολή {cmd} για να γράψεις.');
add('statusOk', 'Je beschikbaarheid is bijgewerkt.', 'Your availability was updated.', 'Deine Verfügbarkeit wurde aktualisiert.', 'La tua disponibilità è stata aggiornata.', 'Tu disponibilidad se actualizó.', 'Müsaitlik durumun güncellendi.', 'Η διαθεσιμότητά σου ενημερώθηκε.');
add('callOk', 'Oproep geplaatst voor {xy} · {when}', 'Call posted for {xy} · {when}', 'Aufruf für {xy} erstellt · {when}', 'Richiesta pubblicata per {xy} · {when}', 'Llamada publicada para {xy} · {when}', '{xy} için çağrı oluşturuldu · {when}', 'Η κλήση για {xy} δημοσιεύτηκε · {when}');
add('helpOk', 'Hulp ingepland. Vertrek {send} · aankomst {eta}. Verstuur zelf in Travian.', 'Help planned. Departure {send} · arrival {eta}. Send it yourself in Travian.', 'Hilfe geplant. Abmarsch {send} · Ankunft {eta}. Schicke selbst in Travian.', 'Aiuto pianificato. Partenza {send} · arrivo {eta}. Invialo tu in Travian.', 'Ayuda planificada. Salida {send} · llegada {eta}. Envíala tú en Travian.', 'Destek planlandı. Kalkış {send} · varış {eta}. Travian’da kendin gönder.', 'Η βοήθεια προγραμματίστηκε. Αναχώρηση {send} · άφιξη {eta}. Στείλ’ τη εσύ στο Travian.');
add('troopsOk', 'Opgave voor {xy} opgeslagen. Alleen jij en de militaire leiding zien de aantallen in het dashboard.', 'Troop report for {xy} saved. Only you and the military leadership see the numbers in the dashboard.', 'Truppenmeldung für {xy} gespeichert. Nur du und die Militärleitung sehen die Zahlen im Dashboard.', 'Dichiarazione truppe per {xy} salvata. Solo tu e la guida militare vedete i numeri nella dashboard.', 'Informe de tropas de {xy} guardado. Solo tú y el mando militar veis las cifras en el panel.', '{xy} için asker bildirimi kaydedildi. Sayıları panelde yalnızca sen ve askeri yönetim görür.', 'Η αναφορά στρατευμάτων για {xy} αποθηκεύτηκε. Τους αριθμούς τους βλέπετε στον πίνακα μόνο εσύ και η στρατιωτική ηγεσία.');
add('reqOk', 'Verzoek geplaatst voor {xy}.', 'Request posted for {xy}.', 'Anfrage für {xy} erstellt.', 'Richiesta pubblicata per {xy}.', 'Solicitud publicada para {xy}.', '{xy} için talep oluşturuldu.', 'Το αίτημα για {xy} δημοσιεύτηκε.');
add('pledgeOk', 'Toezegging opgeslagen. Verstuur de grondstoffen zelf in Travian.', 'Pledge saved. Send the resources yourself in Travian.', 'Zusage gespeichert. Schicke die Rohstoffe selbst in Travian.', 'Impegno salvato. Invia tu le risorse in Travian.', 'Compromiso guardado. Envía tú los recursos en Travian.', 'Söz kaydedildi. Hammaddeyi Travian’da kendin gönder.', 'Η δέσμευση αποθηκεύτηκε. Στείλε τις πρώτες ύλες εσύ στο Travian.');
add('donateOk', 'Bijdrage geregistreerd. De stand van de bonus is bijgewerkt.', 'Contribution recorded. The bonus progress was updated.', 'Beitrag erfasst. Der Bonusstand wurde aktualisiert.', 'Contributo registrato. Lo stato del bonus è aggiornato.', 'Aportación registrada. El progreso del bono se actualizó.', 'Katkı kaydedildi. Bonus ilerlemesi güncellendi.', 'Η συνεισφορά καταγράφηκε. Η πρόοδος του μπόνους ενημερώθηκε.');
add('leadOk', '{title} staat in het dashboard.', '{title} is in the dashboard.', '{title} steht im Dashboard.', '{title} è nella dashboard.', '{title} está en el panel.', '{title} panele eklendi.', '{title}: προστέθηκε στον πίνακα.');
add('denied', 'Gebruik je persoonlijke Discord-code via {cmd}. Vraag de leider om hulp als je al gekoppeld bent.', 'Use your personal Discord code with {cmd}. Ask the leader for help if you are already linked.', 'Nutze deinen persönlichen Discord-Code mit {cmd}. Frag den Leiter, wenn du schon verknüpft bist.', 'Usa il tuo codice Discord personale con {cmd}. Chiedi aiuto al capo se sei già collegato.', 'Usa tu código personal de Discord con {cmd}. Pide ayuda al líder si ya estás vinculado.', 'Kişisel Discord kodunla {cmd} kullan. Zaten bağlıysan liderden yardım iste.', 'Χρησιμοποίησε τον προσωπικό σου κωδικό Discord με {cmd}. Αν έχεις ήδη συνδεθεί, ζήτησε βοήθεια από τον αρχηγό.');
add('roleCheck', 'Controleer de server en vereiste Discord-rol bij de leider.', 'Check the server and the required Discord role with the leader.', 'Kläre Server und benötigte Discord-Rolle mit dem Leiter.', 'Verifica con il capo il server e il ruolo Discord richiesto.', 'Consulta con el líder el servidor y el rol de Discord necesario.', 'Sunucuyu ve gerekli Discord rolünü liderle kontrol et.', 'Έλεγξε με τον αρχηγό τον διακομιστή και τον απαιτούμενο ρόλο Discord.');
add('handled', 'Deze actie is al verwerkt.', 'This action was already processed.', 'Diese Aktion wurde schon verarbeitet.', 'Questa azione è già stata elaborata.', 'Esta acción ya se procesó.', 'Bu işlem zaten yapıldı.', 'Αυτή η ενέργεια έχει ήδη εκτελεστεί.');
add('reqTitle', 'Aanvraag ontvangen', 'Request received', 'Anfrage erhalten', 'Richiesta ricevuta', 'Solicitud recibida', 'Talep alındı', 'Το αίτημα ελήφθη');
add('reqP', 'De leider controleert je identiteit. Je hebt nog geen toegang. Probeer na bevestiging {cmd}.', 'The leader will verify your identity. You do not have access yet. After confirmation, try {cmd}.', 'Der Leiter prüft deine Identität. Du hast noch keinen Zugang. Versuche nach der Bestätigung {cmd}.', 'Il capo verifica la tua identità. Non hai ancora accesso. Dopo la conferma prova {cmd}.', 'El líder verificará tu identidad. Aún no tienes acceso. Tras la confirmación, prueba {cmd}.', 'Lider kimliğini kontrol edecek. Henüz erişimin yok. Onaydan sonra {cmd} komutunu dene.', 'Ο αρχηγός θα ελέγξει την ταυτότητά σου. Δεν έχεις πρόσβαση ακόμη. Μετά την επιβεβαίωση δοκίμασε {cmd}.');
add('linked', 'Gekoppeld aan {name}', 'Linked to {name}', 'Verknüpft mit {name}', 'Collegato a {name}', 'Vinculado a {name}', '{name} ile bağlandı', 'Συνδέθηκε με {name}');
add('linkedP', 'Open {overview} voor je planning. Met {dm} kies je of je privéberichten krijgt, bijvoorbeeld als jouw hulp nog op tijd kan zijn.', 'Open {overview} for your planning. With {dm} you choose whether you get direct messages, for example when your help can still be in time.', 'Öffne {overview} für deine Planung. Mit {dm} wählst du, ob du Direktnachrichten bekommst, zum Beispiel wenn deine Hilfe noch rechtzeitig kommt.', 'Apri {overview} per la tua pianificazione. Con {dm} scegli se ricevere messaggi privati, per esempio quando il tuo aiuto può ancora arrivare in tempo.', 'Abre {overview} para tu planificación. Con {dm} eliges si recibes mensajes directos, por ejemplo cuando tu ayuda aún puede llegar a tiempo.', 'Planın için {overview} komutunu aç. {dm} ile özel mesaj alıp almayacağını seçersin, örneğin yardımın hâlâ zamanında ulaşabilecekse.', 'Άνοιξε {overview} για το πλάνο σου. Με {dm} διαλέγεις αν θα παίρνεις προσωπικά μηνύματα, για παράδειγμα όταν η βοήθειά σου προλαβαίνει ακόμη.');
add('tongue', 'Taal van jouw antwoorden', 'Language of your replies', 'Sprache deiner Antworten', 'Lingua delle tue risposte', 'Idioma de tus respuestas', 'Yanıtlarının dili', 'Γλώσσα των απαντήσεών σου');
add('unlinked', 'Je Discord-account is ontkoppeld.', 'Your Discord account was unlinked.', 'Dein Discord-Konto wurde entkoppelt.', 'Il tuo account Discord è stato scollegato.', 'Tu cuenta de Discord se desvinculó.', 'Discord hesabının bağlantısı kaldırıldı.', 'Ο λογαριασμός σου Discord αποσυνδέθηκε.');
add('dmOn', 'Je krijgt een privébericht als jouw hulp nog op tijd kan zijn, en over je taken, afspraken en vertrek. Uitzetten kan altijd.', 'You will get a direct message when your help can still be in time, and about your tasks, events and departures. You can turn this off at any time.', 'Du bekommst eine Direktnachricht, wenn deine Hilfe noch rechtzeitig kommt, und zu deinen Aufgaben, Terminen und Abmärschen. Ausschalten geht jederzeit.', 'Riceverai un messaggio privato quando il tuo aiuto può ancora arrivare in tempo, e su compiti, appuntamenti e partenze. Puoi disattivarlo quando vuoi.', 'Recibirás un mensaje directo cuando tu ayuda aún pueda llegar a tiempo, y sobre tus tareas, citas y salidas. Puedes desactivarlo cuando quieras.', 'Yardımın hâlâ zamanında ulaşabilecekse ve görevlerin, etkinliklerin, kalkışların için özel mesaj alacaksın. İstediğin zaman kapatabilirsin.', 'Θα παίρνεις προσωπικό μήνυμα όταν η βοήθειά σου προλαβαίνει ακόμη, καθώς και για εργασίες, εκδηλώσεις και αναχωρήσεις. Το απενεργοποιείς όποτε θέλεις.');
add('dmOff', 'Privéberichten zijn uitgeschakeld.', 'Direct messages are turned off.', 'Direktnachrichten sind ausgeschaltet.', 'I messaggi privati sono disattivati.', 'Los mensajes directos están desactivados.', 'Özel mesajlar kapatıldı.', 'Τα προσωπικά μηνύματα είναι απενεργοποιημένα.');
add('failed', 'Dit lukte niet. Controleer de huidige planning in het dashboard.', 'That did not work. Check the current planning in the dashboard.', 'Das hat nicht geklappt. Prüfe die aktuelle Planung im Dashboard.', 'Non è riuscito. Controlla la pianificazione attuale nella dashboard.', 'No funcionó. Revisa la planificación actual en el panel.', 'Bu işe yaramadı. Panelde güncel planı kontrol et.', 'Αυτό δεν πέτυχε. Έλεγξε το τρέχον πλάνο στον πίνακα.');
add('retryCheck', 'Controleer de actuele status in het dashboard voordat je de actie opnieuw uitvoert.', 'Check the current status in the dashboard before you repeat the action.', 'Prüfe den aktuellen Stand im Dashboard, bevor du die Aktion wiederholst.', 'Controlla lo stato attuale nella dashboard prima di ripetere l’azione.', 'Revisa el estado actual en el panel antes de repetir la acción.', 'İşlemi tekrarlamadan önce panelde güncel durumu kontrol et.', 'Έλεγξε την τρέχουσα κατάσταση στον πίνακα πριν επαναλάβεις την ενέργεια.');
add('test', 'De koppeling met Discord werkt. Dit is een test zonder alliantiegegevens.', 'The Discord connection works. This is a test without alliance data.', 'Die Verbindung mit Discord funktioniert. Dies ist ein Test ohne Allianzdaten.', 'Il collegamento con Discord funziona. Questo è un test senza dati dell’alleanza.', 'La conexión con Discord funciona. Esta es una prueba sin datos de la alianza.', 'Discord bağlantısı çalışıyor. Bu, birlik verisi içermeyen bir testtir.', 'Η σύνδεση με το Discord λειτουργεί. Αυτή είναι δοκιμή χωρίς δεδομένα της συμμαχίας.');

// Online versie: één bot voor alle allianties
add('srv.notLinked', 'Deze Discord-server is nog niet aan een alliantie gekoppeld. De leider maakt een servercode in het dashboard bij Discord. Iemand met het recht Server beheren gebruikt die met {cmd}.', 'This Discord server is not linked to an alliance yet. The leader creates a server code in the dashboard under Discord. Someone with the Manage Server permission uses it with {cmd}.', 'Dieser Discord-Server ist noch mit keiner Allianz verknüpft. Der Leiter erstellt im Dashboard unter Discord einen Servercode. Jemand mit dem Recht „Server verwalten“ nutzt ihn mit {cmd}.', 'Questo server Discord non è ancora collegato a un’alleanza. Il capo crea un codice server nella dashboard alla voce Discord. Qualcuno con il permesso Gestisci server lo usa con {cmd}.', 'Este servidor de Discord aún no está vinculado a una alianza. El líder crea un código de servidor en el panel, en Discord. Alguien con el permiso Gestionar servidor lo usa con {cmd}.', 'Bu Discord sunucusu henüz bir birliğe bağlı değil. Lider, paneldeki Discord bölümünde bir sunucu kodu oluşturur. Sunucuyu Yönet yetkisi olan biri bu kodu {cmd} ile kullanır.', 'Αυτός ο διακομιστής Discord δεν έχει συνδεθεί ακόμη με συμμαχία. Ο αρχηγός δημιουργεί έναν κωδικό διακομιστή στον πίνακα, στην ενότητα Discord. Κάποιος με το δικαίωμα Διαχείριση διακομιστή τον χρησιμοποιεί με {cmd}.');
add('srv.linked', 'Gekoppeld aan {name}', 'Linked to {name}', 'Mit {name} verknüpft', 'Collegato a {name}', 'Vinculado a {name}', '{name} ile bağlandı', 'Συνδέθηκε με {name}');
add('srv.linkedP', '**Kanalen.** De bot richt de server in: een algemene chat, spraak, een kanaal per onderwerp en een besloten deel voor de leiding. Kies eerst de rol van de leiding (dat mag ook later) en daarna wie mag meelezen. Dan maakt hij ze meteen aan. Liever eigen kanalen? Wijs ze toe in het dashboard bij Discord.\n\nLeden koppelen hun profiel met {cmd}.', '**Channels.** The bot sets up the server: a general chat, voice, a channel per topic and a private part for the leadership. First choose the leadership role (you can also do this later), then who may read along. The channels are created right away. Prefer your own channels? Assign them in the dashboard under Discord.\n\nMembers link their profile with {cmd}.', '**Kanäle.** Der Bot richtet den Server ein: ein allgemeiner Chat, Sprache, ein Kanal je Thema und ein geschützter Bereich für die Führung. Wähle zuerst die Rolle der Führung (das geht auch später) und dann, wer mitlesen darf. Danach legt er sie sofort an. Lieber eigene Kanäle? Weise sie im Dashboard unter Discord zu.\n\nMitglieder verknüpfen ihr Profil mit {cmd}.', '**Canali.** Il bot organizza il server: una chat generale, la voce, un canale per argomento e una parte riservata ai capi. Scegli prima il ruolo dei capi (puoi farlo anche dopo) e poi chi può leggere. I canali vengono creati subito. Preferisci i tuoi canali? Assegnali nella dashboard alla voce Discord.\n\nI membri collegano il profilo con {cmd}.', '**Canales.** El bot organiza el servidor: un chat general, voz, un canal por tema y una parte privada para los líderes. Elige primero el rol de los líderes (también puedes hacerlo después) y luego quién puede leer. Los crea al momento. ¿Prefieres tus propios canales? Asígnalos en el panel, en Discord.\n\nLos miembros vinculan su perfil con {cmd}.', '**Kanallar.** Bot sunucuyu düzenler: genel sohbet, ses kanalı, her konu için bir kanal ve yönetim için kapalı bir bölüm. Önce yönetim rolünü seç (sonra da yapabilirsin), ardından kimlerin okuyabileceğini. Kanallar hemen oluşturulur. Kendi kanallarını mı tercih edersin? Onları paneldeki Discord bölümünde ata.\n\nÜyeler profillerini {cmd} ile bağlar.', '**Κανάλια.** Το bot οργανώνει τον διακομιστή: γενική συζήτηση, κανάλι φωνής, ένα κανάλι ανά θέμα και ένα κλειστό μέρος για την ηγεσία. Διάλεξε πρώτα τον ρόλο της ηγεσίας (γίνεται και αργότερα) και μετά ποιος μπορεί να διαβάζει. Δημιουργούνται αμέσως. Προτιμάς δικά σου κανάλια; Όρισέ τα στον πίνακα, στην ενότητα Discord.\n\nΤα μέλη συνδέουν το προφίλ τους με {cmd}.');
add('srv.people', 'Gekoppelde leden krijgen op deze server hun Travian-naam en een rol voor hun volk. Uitzetten kan in het dashboard bij Discord.', 'Linked members get their Travian name and a role for their tribe on this server. You can turn this off in the dashboard under Discord.', 'Verknüpfte Mitglieder bekommen auf diesem Server ihren Travian-Namen und eine Rolle für ihr Volk. Abschalten kannst du das im Dashboard unter Discord.', 'I membri collegati ricevono su questo server il loro nome Travian e un ruolo per la loro tribù. Puoi disattivarlo nella dashboard, sotto Discord.', 'Los miembros vinculados reciben en este servidor su nombre de Travian y un rol para su tribu. Puedes desactivarlo en el panel, en Discord.', 'Bağlanan üyeler bu sunucuda Travian adlarını ve halkları için bir rol alır. Bunu panelde Discord bölümünden kapatabilirsin.', 'Τα συνδεδεμένα μέλη παίρνουν σε αυτόν τον διακομιστή το όνομά τους στο Travian και έναν ρόλο για τη φυλή τους. Μπορείς να το απενεργοποιήσεις στον πίνακα, στο Discord.');
add('srv.lang', 'Taal van de bot op deze server: **{lang}**, bijvoorbeeld {ex}. Past een andere taal beter, kies die dan eerst hieronder. Wie liever een andere taal leest, kiest die voor zichzelf onder het help-commando.', 'Language of the bot on this server: **{lang}**, for example {ex}. If another language suits you better, pick it below first. Members who prefer another language can pick it for themselves under the help command.', 'Sprache des Bots auf diesem Server: **{lang}**, zum Beispiel {ex}. Passt eine andere Sprache besser, wähle sie zuerst unten aus. Wer lieber eine andere Sprache liest, wählt sie für sich selbst unter dem Hilfe-Befehl.', 'Lingua del bot su questo server: **{lang}**, per esempio {ex}. Se preferisci un’altra lingua, sceglila prima qui sotto. Chi preferisce un’altra lingua la sceglie per sé sotto il comando di aiuto.', 'Idioma del bot en este servidor: **{lang}**, por ejemplo {ex}. Si prefieres otro idioma, elígelo primero aquí abajo. Quien prefiera otro idioma lo elige para sí mismo en el comando de ayuda.', 'Botun bu sunucudaki dili: **{lang}**, örneğin {ex}. Başka bir dil daha uygunsa önce aşağıdan onu seç. Başka bir dil isteyen üye, yardım komutunun altından kendisi için seçebilir.', 'Γλώσσα του bot σε αυτόν τον διακομιστή: **{lang}**, για παράδειγμα {ex}. Αν προτιμάς άλλη γλώσσα, διάλεξέ την πρώτα παρακάτω. Όποιος προτιμά άλλη γλώσσα τη διαλέγει για τον εαυτό του κάτω από την εντολή βοήθειας.');
add('rooms.pick', 'Wie mag meelezen? Kies een rol', 'Who may read along? Choose a role', 'Wer darf mitlesen? Wähle eine Rolle', 'Chi può leggere? Scegli un ruolo', '¿Quién puede leer? Elige un rol', 'Kimler okuyabilsin? Bir rol seç', 'Ποιος μπορεί να διαβάζει; Διάλεξε ρόλο');
add('rooms.lead', 'Rol van de leiding (mag ook later)', 'Leadership role (can be done later)', 'Rolle der Führung (geht auch später)', 'Ruolo dei capi (anche più tardi)', 'Rol de los líderes (también después)', 'Yönetim rolü (sonra da olur)', 'Ρόλος ηγεσίας (γίνεται και αργότερα)');
add('rooms.everyone', 'Iedereen op de server', 'Everyone on the server', 'Alle auf dem Server', 'Tutti sul server', 'Todos en el servidor', 'Sunucudaki herkes', 'Όλοι στον διακομιστή');
add('rooms.right', 'De bot mag hier nog geen kanalen maken. Sta eerst Kanalen beheren toe met de knop hieronder en kies daarna een rol.', 'The bot may not create channels here yet. First allow Manage Channels with the button below, then choose a role.', 'Der Bot darf hier noch keine Kanäle anlegen. Erlaube zuerst Kanäle verwalten mit der Schaltfläche unten und wähle danach eine Rolle.', 'Il bot non può ancora creare canali qui. Prima consenti Gestisci canali con il pulsante qui sotto, poi scegli un ruolo.', 'El bot aún no puede crear canales aquí. Primero permite Gestionar canales con el botón de abajo y después elige un rol.', 'Bot burada henüz kanal oluşturamıyor. Önce aşağıdaki düğmeyle Kanalları Yönet yetkisini ver, sonra bir rol seç.', 'Το bot δεν μπορεί ακόμη να δημιουργήσει κανάλια εδώ. Επίτρεψε πρώτα τη Διαχείριση καναλιών με το παρακάτω κουμπί και μετά διάλεξε έναν ρόλο.');
add('rooms.allow', 'Kanalen beheren toestaan', 'Allow Manage Channels', 'Kanäle verwalten erlauben', 'Consenti Gestisci canali', 'Permitir Gestionar canales', 'Kanalları Yönet yetkisi ver', 'Να επιτραπεί η Διαχείριση καναλιών');
add('rooms.done', 'De kanalen staan klaar', 'The channels are ready', 'Die Kanäle sind bereit', 'I canali sono pronti', 'Los canales están listos', 'Kanallar hazır', 'Τα κανάλια είναι έτοιμα');
add('rooms.ranks', 'Maak ook de rollen', 'Create the roles too', 'Auch die Rollen anlegen', 'Crea anche i ruoli', 'Crear también los roles', 'Rolleri de oluştur', 'Δημιουργία και ρόλων');
add('rooms.ranksP', '**Rollen.** Nog geen rollen? Klik op **{btn}**. De bot maakt dan Leden, Leiding, Verdedigers en Aanvallers en meteen alle kanalen. Wie zijn profiel koppelt, ziet daarna vanzelf de kanalen.', '**Roles.** No roles yet? Click **{btn}**. The bot then creates Members, Leadership, Defenders and Attackers plus all channels. Members see the channels as soon as they link their profile.', '**Rollen.** Noch keine Rollen? Klicke auf **{btn}**. Der Bot legt dann Mitglieder, Führung, Verteidiger und Angreifer und gleich alle Kanäle an. Wer sein Profil verknüpft, sieht danach die Kanäle von selbst.', '**Ruoli.** Non hai ancora ruoli? Clicca su **{btn}**. Il bot crea Membri, Capi, Difensori e Attaccanti e subito tutti i canali. Chi collega il proprio profilo vede poi i canali da solo.', '**Roles.** ¿Aún no tienes roles? Haz clic en **{btn}**. El bot crea Miembros, Líderes, Defensores y Atacantes y todos los canales. Quien vincula su perfil ve los canales al momento.', '**Roller.** Henüz rol yok mu? **{btn}** düğmesine tıkla. Bot Üyeler, Yönetim, Savunmacılar ve Saldırganlar rollerini ve tüm kanalları oluşturur. Profilini bağlayan üye kanalları kendiliğinden görür.', '**Ρόλοι.** Δεν έχεις ακόμη ρόλους; Πάτησε **{btn}**. Το bot δημιουργεί τους ρόλους Μέλη, Ηγεσία, Αμυντικοί και Επιθετικοί και όλα τα κανάλια. Όποιος συνδέει το προφίλ του βλέπει μετά αυτόματα τα κανάλια.');
add('rooms.ranksMore', 'Extra rechten geef je in Discord bij Serverinstellingen, Rollen. Een rol met extra rechten deelt de bot niet meer zelf uit.', 'Give extra permissions in Discord under Server Settings, Roles. The bot no longer hands out a role with extra permissions.', 'Zusätzliche Rechte vergibst du in Discord unter Servereinstellungen, Rollen. Eine Rolle mit zusätzlichen Rechten verteilt der Bot nicht mehr selbst.', 'I permessi aggiuntivi si danno in Discord in Impostazioni server, Ruoli. Il bot non assegna più da solo un ruolo con permessi aggiuntivi.', 'Los permisos adicionales se dan en Discord en Ajustes del servidor, Roles. El bot ya no reparte por su cuenta un rol con permisos adicionales.', 'Ek yetkileri Discord’da Sunucu Ayarları, Roller bölümünden ver. Bot, ek yetkisi olan bir rolü artık kendisi dağıtmaz.', 'Επιπλέον δικαιώματα δίνεις στο Discord, στις Ρυθμίσεις διακομιστή, Ρόλοι. Το bot δεν δίνει πια μόνο του έναν ρόλο με επιπλέον δικαιώματα.');
add('rooms.next', 'Nieuwe meldingen verschijnen hier vanzelf. Tijden, herinneringen en een rol voor verdedigingsoproepen stel je in het dashboard in bij Discord.', 'New notifications appear here automatically. Set times, reminders and a role for defense calls in the dashboard under Discord.', 'Neue Meldungen erscheinen hier von selbst. Zeiten, Erinnerungen und eine Rolle für Verteidigungsaufrufe stellst du im Dashboard unter Discord ein.', 'I nuovi avvisi compaiono qui da soli. Orari, promemoria e un ruolo per le richieste di difesa si impostano nella dashboard alla voce Discord.', 'Los avisos nuevos aparecen aquí solos. Las horas, los recordatorios y un rol para las llamadas de defensa se configuran en el panel, en Discord.', 'Yeni bildirimler burada kendiliğinden görünür. Saatleri, hatırlatmaları ve savunma çağrıları için rolü paneldeki Discord bölümünde ayarla.', 'Οι νέες ειδοποιήσεις εμφανίζονται εδώ αυτόματα. Ώρες, υπενθυμίσεις και ρόλο για κλήσεις άμυνας ορίζεις στον πίνακα, στην ενότητα Discord.');
add('rooms.noLead', 'De kanalen van de leiding ziet nu alleen wie beheerder van de server is. Geef in Discord de rol van de leiding toegang tot die categorie.', 'Only server administrators can see the leadership channels now. In Discord, give the leadership role access to that category.', 'Die Kanäle der Führung sehen jetzt nur Administratoren des Servers. Gib in Discord der Rolle der Führung Zugriff auf diese Kategorie.', 'Ora solo gli amministratori del server vedono i canali dei capi. In Discord dai al ruolo dei capi l’accesso a quella categoria.', 'Ahora solo los administradores del servidor ven los canales de los líderes. En Discord, da acceso a esa categoría al rol de los líderes.', 'Yönetim kanallarını şimdilik yalnızca sunucu yöneticileri görür. Discord’da yönetim rolüne o kategoriye erişim ver.', 'Τα κανάλια της ηγεσίας τα βλέπουν τώρα μόνο οι διαχειριστές του διακομιστή. Στο Discord δώσε στον ρόλο της ηγεσίας πρόσβαση σε αυτή την κατηγορία.');
add('expired', 'Het Allytact-abonnement van deze alliantie is niet actief. De eigenaar regelt dit bij Mijn account.', 'This alliance’s Allytact subscription is not active. The owner can sort this out under My account.', 'Das Allytact-Abo dieser Allianz ist nicht aktiv. Der Eigentümer regelt das unter Mein Konto.', 'L’abbonamento Allytact di questa alleanza non è attivo. Il proprietario può sistemarlo in Il mio account.', 'La suscripción de Allytact de esta alianza no está activa. El propietario puede resolverlo en Mi cuenta.', 'Bu birliğin Allytact aboneliği etkin değil. Sahibi bunu Hesabım bölümünde halledebilir.', 'Η συνδρομή Allytact αυτής της συμμαχίας δεν είναι ενεργή. Ο κάτοχος το τακτοποιεί στον λογαριασμό του.');
add('paused', 'De leider heeft Discord tijdelijk gepauzeerd.', 'The leader has paused Discord for now.', 'Der Leiter hat Discord vorübergehend pausiert.', 'Il capo ha messo Discord in pausa per ora.', 'El líder ha pausado Discord por ahora.', 'Lider Discord’u şimdilik duraklattı.', 'Ο αρχηγός έχει θέσει προσωρινά το Discord σε παύση.');

// Beschrijvingen van de slash-commando's en hun opties (maximaal 100 tekens)
add('o.title', 'Korte titel', 'Short title', 'Kurzer Titel', 'Titolo breve', 'Título corto', 'Kısa başlık', 'Σύντομος τίτλος');
add('o.village', 'Kies een eigen dorp of vul x|y in', 'Pick one of your villages or enter x|y', 'Wähle ein eigenes Dorf oder gib x|y ein', 'Scegli un tuo villaggio o inserisci x|y', 'Elige una de tus aldeas o escribe x|y', 'Köylerinden birini seç veya x|y gir', 'Διάλεξε ένα χωριό σου ή γράψε x|y');
add('o.code', 'Kies uit de lijst of gebruik de code uit het bericht', 'Pick from the list or use the code from the message', 'Wähle aus der Liste oder nutze den Code aus der Nachricht', 'Scegli dalla lista o usa il codice del messaggio', 'Elige de la lista o usa el código del mensaje', 'Listeden seç veya mesajdaki kodu kullan', 'Διάλεξε από τη λίστα ή χρησιμοποίησε τον κωδικό του μηνύματος');
add('o.amount', 'Hoeveelheid {res}', 'Amount of {res}', 'Menge {res}', 'Quantità di {res}', 'Cantidad de {res}', '{res} miktarı', 'Ποσότητα: {res}');
add('o.time', ' in servertijd, JJJJ-MM-DD UU:MM of UU:MM:SS', ' in server time, YYYY-MM-DD HH:MM or HH:MM:SS', ' in Serverzeit, JJJJ-MM-TT HH:MM oder HH:MM:SS', ' in ora del server, AAAA-MM-GG HH:MM o HH:MM:SS', ' en hora del servidor, AAAA-MM-DD HH:MM o HH:MM:SS', ' (sunucu saati, YYYY-AA-GG SS:DD veya SS:DD:SN)', ' σε ώρα διακομιστή, ΕΕΕΕ-ΜΜ-ΗΗ ΩΩ:ΛΛ ή ΩΩ:ΛΛ:ΔΔ');
add('o.linkCode', 'Eenmalige Discord-code uit het dashboard', 'One-time Discord code from the dashboard', 'Einmaliger Discord-Code aus dem Dashboard', 'Codice Discord monouso dalla dashboard', 'Código de Discord de un solo uso del panel', 'Panelden alınan tek kullanımlık Discord kodu', 'Κωδικός Discord μίας χρήσης από τον πίνακα');
add('o.player', 'Alleen voor een aanvraag zonder code, na verificatie door de leider', 'Only for a request without a code, after the leader verifies you', 'Nur für eine Anfrage ohne Code, nach Prüfung durch den Leiter', 'Solo per una richiesta senza codice, dopo la verifica del capo', 'Solo para una solicitud sin código, tras la verificación del líder', 'Yalnızca kodsuz talep için, lider seni doğruladıktan sonra', 'Μόνο για αίτημα χωρίς κωδικό, αφού σε επιβεβαιώσει ο αρχηγός');
add('o.duration', 'Exacte duur uit Travian in UU:MM:SS', 'Exact duration from Travian in HH:MM:SS', 'Genaue Dauer aus Travian in HH:MM:SS', 'Durata esatta da Travian in HH:MM:SS', 'Duración exacta de Travian en HH:MM:SS', 'Travian’daki tam süre, SS:DD:SN', 'Ακριβής διάρκεια από το Travian σε ΩΩ:ΛΛ:ΔΔ');
add('o.delay', 'Extra seconden na de geplande landing', 'Extra seconds after the planned landing', 'Zusätzliche Sekunden nach dem geplanten Einschlag', 'Secondi in più dopo l’impatto pianificato', 'Segundos extra tras el impacto planificado', 'Planlanan vuruştan sonra ek saniye', 'Επιπλέον δευτερόλεπτα μετά το προγραμματισμένο χτύπημα');
add('o.wave', 'Soort golf', 'Wave type', 'Art der Welle', 'Tipo di ondata', 'Tipo de oleada', 'Dalga türü', 'Τύπος κύματος');
add('o.arrival', 'Aankomst', 'Arrival', 'Ankunft', 'Arrivo', 'Llegada', 'Varış', 'Άφιξη');
add('o.want', 'Hoeveel verdedigers wil je ontvangen?', 'How many defenders do you want to receive?', 'Wie viele Verteidiger möchtest du erhalten?', 'Quanti difensori vuoi ricevere?', '¿Cuántos defensores quieres recibir?', 'Kaç savunmacı istiyorsun?', 'Πόσους αμυντικούς θέλεις να λάβεις;');
add('o.cropNeed', 'Benodigd graan', 'Crop needed', 'Benötigtes Getreide', 'Grano necessario', 'Cereal necesario', 'Gereken tahıl', 'Απαιτούμενο σιτάρι');
add('o.units', 'Aantal verdedigers', 'Number of defenders', 'Anzahl Verteidiger', 'Numero di difensori', 'Número de defensores', 'Savunmacı sayısı', 'Αριθμός αμυντικών');
add('o.depart', 'Gepland vertrek', 'Planned departure', 'Geplanter Abmarsch', 'Partenza pianificata', 'Salida planificada', 'Planlanan kalkış', 'Προγραμματισμένη αναχώρηση');
add('o.market', 'Duur uit de marktplaats in UU:MM:SS', 'Duration from the marketplace in HH:MM:SS', 'Dauer vom Marktplatz in HH:MM:SS', 'Durata dal mercato in HH:MM:SS', 'Duración del mercado en HH:MM:SS', 'Pazar yerindeki süre, SS:DD:SN', 'Διάρκεια από την αγορά σε ΩΩ:ΛΛ:ΔΔ');
add('o.reason', 'Waarvoor zijn de grondstoffen nodig?', 'What are the resources for?', 'Wofür werden die Rohstoffe gebraucht?', 'A cosa servono le risorse?', '¿Para qué son los recursos?', 'Hammadde ne için gerekiyor?', 'Για ποιον λόγο χρειάζονται οι πρώτες ύλες;');
add('o.credited', 'Bijgeschreven bedrag inclusief eventuele bonus', 'Credited amount including any bonus', 'Gutgeschriebener Betrag inklusive Bonus', 'Importo accreditato, bonus incluso', 'Cantidad abonada, bonificación incluida', 'Bonus dahil hesaba geçen miktar', 'Ποσό που πιστώθηκε, μαζί με τυχόν μπόνους');
add('o.inf', 'Verdedigers te voet', 'Defenders on foot', 'Verteidiger zu Fuß', 'Difensori a piedi', 'Defensores a pie', 'Yaya savunmacılar', 'Πεζοί αμυντικοί');
add('o.cav', 'Verdedigers te paard', 'Mounted defenders', 'Berittene Verteidiger', 'Difensori a cavallo', 'Defensores a caballo', 'Atlı savunmacılar', 'Έφιπποι αμυντικοί');
add('o.att', 'Aanvallers', 'Attackers', 'Angreifer', 'Attaccanti', 'Atacantes', 'Saldırı birlikleri', 'Επιτιθέμενοι');
add('o.scouts', 'Verkenners', 'Scouts', 'Späher', 'Esploratori', 'Exploradores', 'Casuslar', 'Ανιχνευτές');
add('o.cropHave', 'Beschikbaar graan', 'Available crop', 'Verfügbares Getreide', 'Grano disponibile', 'Cereal disponible', 'Mevcut tahıl', 'Διαθέσιμο σιτάρι');
add('o.status', 'Je beschikbaarheid', 'Your availability', 'Deine Verfügbarkeit', 'La tua disponibilità', 'Tu disponibilidad', 'Müsaitlik durumun', 'Η διαθεσιμότητά σου');
add('o.dm', 'Privéberichten voor jouw planning', 'Direct messages for your planning', 'Direktnachrichten für deine Planung', 'Messaggi privati per la tua pianificazione', 'Mensajes directos para tu planificación', 'Planın için özel mesajlar', 'Προσωπικά μηνύματα για το πλάνο σου');
add('o.on', 'Aan', 'On', 'An', 'Attivi', 'Activados', 'Açık', 'Ενεργά');
add('o.off', 'Uit', 'Off', 'Aus', 'Disattivati', 'Desactivados', 'Kapalı', 'Ανενεργά');
add('o.chat', 'Bericht aan de algemene alliantiechat. Leeg laten om de laatste berichten te lezen.', 'Message for the general alliance chat. Leave empty to read the latest messages.', 'Nachricht an den Allianzchat. Leer lassen, um die neuesten Nachrichten zu lesen.', 'Messaggio per la chat generale. Lascia vuoto per leggere gli ultimi messaggi.', 'Mensaje para el chat general. Déjalo vacío para leer los últimos mensajes.', 'Genel birlik sohbetine mesaj. Son mesajları okumak için boş bırak.', 'Μήνυμα για τη γενική συζήτηση. Άφησέ το κενό για να διαβάσεις τα τελευταία μηνύματα.');
add('o.board', 'Tekst voor het prikbord', 'Text for the noticeboard', 'Text für die Pinnwand', 'Testo per la bacheca', 'Texto para el tablón', 'Duyuru metni', 'Κείμενο για τον πίνακα ανακοινώσεων');
add('o.member', 'Kies een lid, of laat leeg voor iedereen', 'Pick a member, or leave empty for everyone', 'Wähle ein Mitglied oder lass es leer für alle', 'Scegli un membro o lascia vuoto per tutti', 'Elige un miembro o déjalo vacío para todos', 'Bir üye seç veya herkes için boş bırak', 'Διάλεξε μέλος ή άφησέ το κενό για όλους');
add('o.date', 'Datum als JJJJ-MM-DD', 'Date as YYYY-MM-DD', 'Datum als JJJJ-MM-TT', 'Data come AAAA-MM-GG', 'Fecha como AAAA-MM-DD', 'Tarih, YYYY-AA-GG', 'Ημερομηνία ως ΕΕΕΕ-ΜΜ-ΗΗ');
add('o.start', 'Begin', 'Start', 'Beginn', 'Inizio', 'Inicio', 'Başlangıç', 'Έναρξη');
add('o.place', 'Waar spreken we af?', 'Where do we meet?', 'Wo treffen wir uns?', 'Dove ci troviamo?', '¿Dónde quedamos?', 'Nerede buluşuyoruz?', 'Πού συναντιόμαστε;');
add('o.options', 'Twee tot acht keuzes gescheiden door een puntkomma', 'Two to eight choices separated by a semicolon', 'Zwei bis acht Optionen, getrennt durch Semikolon', 'Da due a otto scelte separate da punto e virgola', 'De dos a ocho opciones separadas por punto y coma', 'Noktalı virgülle ayrılmış iki ila sekiz seçenek', 'Δύο έως οκτώ επιλογές χωρισμένες με ερωτηματικό (;)');
add('o.hours', 'Sluiten na dit aantal uur', 'Close after this many hours', 'Nach so vielen Stunden schließen', 'Chiudi dopo queste ore', 'Cerrar tras estas horas', 'Bu kadar saat sonra kapat', 'Κλείσιμο μετά από τόσες ώρες');

// Een bericht vertalen
add('tr.name', ...BOT_LANGS.map(l => TRANSLATE_NAMES[l]));
add('tr.how', 'Een bericht in een andere taal? Klik er met rechts op, of houd het ingedrukt op je telefoon. Kies **Apps** en dan **{name}**. Alleen jij ziet de vertaling.', 'A message in another language? Right-click it, or press and hold it on your phone. Choose **Apps**, then **{name}**. Only you see the translation.', 'Eine Nachricht in einer anderen Sprache? Klicke sie mit rechts an oder halte sie am Handy gedrückt. Wähle **Apps** und dann **{name}**. Nur du siehst die Übersetzung.', 'Un messaggio in un’altra lingua? Fai clic destro sul messaggio o tienilo premuto sul telefono. Scegli **App** e poi **{name}**. Solo tu vedi la traduzione.', '¿Un mensaje en otro idioma? Haz clic derecho en él o mantenlo pulsado en el móvil. Elige **Aplicaciones** y luego **{name}**. Solo tú ves la traducción.', 'Başka dilde bir mesaj mı var? Mesaja sağ tıkla veya telefonda basılı tut. **Uygulamalar**, ardından **{name}** seç. Çeviriyi yalnızca sen görürsün.', 'Μήνυμα σε άλλη γλώσσα; Κάνε δεξί κλικ πάνω του ή κράτησέ το πατημένο στο κινητό. Διάλεξε **Εφαρμογές** και μετά **{name}**. Τη μετάφραση τη βλέπεις μόνο εσύ.');
add('tr.original', 'Oorspronkelijk bericht', 'Original message', 'Originalnachricht', 'Messaggio originale', 'Mensaje original', 'Özgün mesaj', 'Αρχικό μήνυμα');
add('tr.same', 'Dit bericht is al in jouw taal.', 'This message is already in your language.', 'Diese Nachricht ist schon in deiner Sprache.', 'Questo messaggio è già nella tua lingua.', 'Este mensaje ya está en tu idioma.', 'Bu mesaj zaten senin dilinde.', 'Αυτό το μήνυμα είναι ήδη στη γλώσσα σου.');
add('tr.empty', 'Dit bericht bevat geen tekst om te vertalen.', 'This message has no text to translate.', 'Diese Nachricht enthält keinen Text zum Übersetzen.', 'Questo messaggio non contiene testo da tradurre.', 'Este mensaje no tiene texto para traducir.', 'Bu mesajda çevrilecek metin yok.', 'Αυτό το μήνυμα δεν έχει κείμενο για μετάφραση.');
add('tr.wait', 'Je hebt net veel berichten laten vertalen. Probeer het over tien minuten opnieuw.', 'You just had a lot of messages translated. Try again in ten minutes.', 'Du hast gerade viele Nachrichten übersetzen lassen. Versuche es in zehn Minuten erneut.', 'Hai appena fatto tradurre molti messaggi. Riprova tra dieci minuti.', 'Acabas de traducir muchos mensajes. Inténtalo de nuevo en diez minutos.', 'Az önce çok sayıda mesaj çevirttin. On dakika sonra tekrar dene.', 'Μόλις ζήτησες πολλές μεταφράσεις. Δοκίμασε ξανά σε δέκα λεπτά.');
add('tr.day', 'Jullie alliantie heeft het maximum aantal vertalingen van vandaag bereikt. Morgen kan het weer.', 'Your alliance has reached today’s maximum number of translations. You can translate again tomorrow.', 'Eure Allianz hat die Höchstzahl an Übersetzungen für heute erreicht. Morgen geht es weiter.', 'La vostra alleanza ha raggiunto il numero massimo di traduzioni di oggi. Domani si può di nuovo.', 'Vuestra alianza ha alcanzado el máximo de traducciones de hoy. Mañana podréis traducir de nuevo.', 'Birliğiniz bugünkü çeviri sınırına ulaştı. Yarın yeniden çevirebilirsiniz.', 'Η συμμαχία σας έφτασε το σημερινό όριο μεταφράσεων. Αύριο μπορείτε ξανά.');
add('tr.fail', 'Vertalen lukte niet. Probeer het zo opnieuw.', 'The translation failed. Try again in a moment.', 'Die Übersetzung hat nicht geklappt. Versuche es gleich noch einmal.', 'La traduzione non è riuscita. Riprova tra poco.', 'La traducción ha fallado. Inténtalo de nuevo en un momento.', 'Çeviri başarısız oldu. Birazdan tekrar dene.', 'Η μετάφραση απέτυχε. Δοκίμασε ξανά σε λίγο.');
add('tr.off', 'De leider heeft vertalen uitgezet.', 'The leader has turned off translation.', 'Der Leiter hat das Übersetzen ausgeschaltet.', 'Il capo ha disattivato la traduzione.', 'El líder ha desactivado la traducción.', 'Lider çeviriyi kapattı.', 'Ο αρχηγός έχει απενεργοποιήσει τη μετάφραση.');

// Turks en Grieks voor de teksten die de bot uit de catalogus van het dashboard haalt.
more('status.actief', 'Aktif', 'Ενεργός');
more('status.weg', 'Uzakta', 'Λείπω');
more('status.vakantie', 'Tatilde', 'Διακοπές');
more('ballot.yes', 'Katılıyorum', 'Θα έρθω');
more('ballot.maybe', 'Belki', 'Ίσως');
more('ballot.no', 'Katılmıyorum', 'Δεν θα έρθω');
more('wave.opruimen', 'Temizleme', 'Καθαρισμός');
more('wave.kata', 'Mancınıklar', 'Καταπέλτες');
more('wave.verovering', 'Fetih', 'Κατάκτηση');
more('wave.nep', 'Sahte', 'Ψεύτικη');
more('tribe.1', 'Romalılar', 'Ρωμαίοι');
more('tribe.2', 'Cermenler', 'Τεύτονες');
more('tribe.3', 'Galyalılar', 'Γαλάτες');
more('tribe.6', 'Mısırlılar', 'Αιγύπτιοι');
more('tribe.7', 'Hunlar', 'Ούννοι');
more('tribe.8', 'Spartalılar', 'Σπαρτιάτες');
more('tribe.9', 'Vikingler', 'Βίκινγκς');
more('res.wood', 'Odun', 'Ξύλο');
more('res.clay', 'Tuğla', 'Πηλός');
more('res.iron', 'Demir', 'Σίδερο');
more('res.crop', 'Tahıl', 'Σιτάρι');
more('dc.topic.announcements', 'Duyurular', 'Ανακοινώσεις');
more('dc.topic.announcements.p', 'Yeni duyuruların başlığı ve metni', 'Τίτλος και κείμενο νέων ανακοινώσεων');
more('dc.topic.tasks', 'Grup görevleri', 'Ομαδικές εργασίες');
more('dc.topic.tasks.p', 'Herkes için görevler, son tarih ve ilerleme', 'Εργασίες για όλους, με προθεσμία και πρόοδο');
more('dc.topic.events', 'Takvim', 'Ημερολόγιο');
more('dc.topic.events.p', 'Etkinlik, saat, yer ve katılım', 'Εκδήλωση, ώρα, τοποθεσία και συμμετοχή');
more('dc.topic.polls', 'Oylamalar', 'Ψηφοφορίες');
more('dc.topic.polls.p', 'Soru, seçenekler ve oy dağılımı', 'Ερώτηση, επιλογές και κατανομή ψήφων');
more('dc.topic.defense', 'Savunma', 'Άμυνα');
more('dc.topic.defense.p', 'Oyuncu, köy, koordinatlar, son saat ve eksik; ayrıca koalisyon ortaklarının yardım çağrıları', 'Παίκτης, χωριό, συντεταγμένες, προθεσμία και έλλειμμα· επίσης αιτήματα βοήθειας από εταίρους του συνασπισμού');
more('dc.topic.ops', 'Operasyonlar', 'Επιχειρήσεις');
more('dc.topic.ops.p', 'Operasyon adı, hedef, vuruş ve planlanan dalgalar', 'Όνομα επιχείρησης, στόχος, χτύπημα και προγραμματισμένα κύματα');
more('dc.topic.resreq', 'Hammaddeler', 'Πρώτες ύλες');
more('dc.topic.resreq.p', 'Alıcı, köy ve kalan miktarlar', 'Παραλήπτης, χωριό και ποσότητες που απομένουν');
more('dc.topic.sitters', 'Temsilciler', 'Sitters');
more('dc.topic.sitters.p', 'Kim temsilci arıyor, üstlenmek için bir düğmeyle', 'Ποιος ψάχνει sitter, με κουμπί για να το αναλάβεις');
more('dc.topic.claims', 'Yeni köyler', 'Νέα χωριά');
more('dc.topic.claims.p', 'Kim hangi vadiyi ayırdı ve göçmenler ne zaman varıyor', 'Ποιος κρατάει ποια κοιλάδα και πότε φτάνουν οι άποικοι');
more('claim.15c', '15 tahıl tarlası', '15 σιταροχώραφα');
more('claim.9c', '9 tahıl tarlası', '9 σιταροχώραφα');
more('claim.7c', '7 tahıl tarlası', '7 σιταροχώραφα');
more('claim.normaal', 'Normal vadi', 'Κανονική κοιλάδα');
more('claim.anders', 'Diğer', 'Άλλο');
more('sit.do.watch', 'Saldırıları takip etmek', 'Προσοχή για επιθέσεις');
more('sit.do.build', 'İnşa etmek', 'Χτίσιμο');
more('sit.do.train', 'Asker eğitmek', 'Εκπαίδευση στρατευμάτων');
more('sit.do.raid', 'Yağma göndermek', 'Αποστολή επιδρομών');
more('sit.do.crop', 'Tahılı eksik bırakmamak', 'Να μη λείψει το σιτάρι');
more('dc.topic.goals', 'Birlik bonusları', 'Μπόνους συμμαχίας');
more('dc.topic.goals.p', 'Bağış hedefi, ilerleme ve kalan miktar', 'Στόχος δωρεών, πρόοδος και υπόλοιπο');
more('dc.topic.report', 'Günlük rapor', 'Ημερήσια αναφορά');
more('dc.topic.report.p', 'Üye, harita ve plan özetleri', 'Σύνολα μελών, χάρτη και πλάνου');
more('dc.topic.members', 'Başvurular', 'Αιτήσεις');
more('dc.topic.members.p', 'Katılmak isteyenler, kabul veya ret düğmeleriyle', 'Ποιος θέλει να γίνει μέλος, με κουμπιά αποδοχής ή απόρριψης');
more('dc.topic.start', 'Buradan başla', 'Ξεκίνα εδώ');
more('dc.topic.start.p', 'Bu sunucu nasıl çalışır; Travian profilini bağlama düğmesi de burada', 'Πώς λειτουργεί ο διακομιστής, με το κουμπί για να συνδέσεις το προφίλ σου');
more('dc.topic.chat', 'Genel sohbet', 'Γενική συζήτηση');
more('dc.topic.chat.p', 'Bütün birlikle burada konuş', 'Μίλα εδώ με όλη τη συμμαχία');
more('dc.topic.questions', 'Soru ve yardım', 'Ερωτήσεις και βοήθεια');
more('dc.topic.questions.p', 'Travian, köylerin veya Allytact hakkında sorular', 'Ερωτήσεις για το Travian, τα χωριά σου ή το Allytact');
more('dc.topic.battles', 'Savaş raporları', 'Αναφορές μάχης');
more('dc.topic.battles.p', 'Saldırı, savunma ve keşif raporlarını paylaş', 'Μοιράσου αναφορές από επιθέσεις, άμυνα και ανιχνεύσεις');
more('dc.topic.voice', 'Sesli sohbet', 'Φωνητική συνομιλία');
more('dc.topic.voice.p', 'Mikrofonla konuşun', 'Μιλήστε με το μικρόφωνο');
more('dc.topic.warchat', 'Savaş sohbeti', 'Πολεμική συζήτηση');
more('dc.topic.warchat.p', 'Saldırı ve savunmayı konuşun', 'Συζήτηση για επιθέσεις και άμυνα');
more('dc.topic.warvoice', 'Harekât odası', 'Αίθουσα επιχειρήσεων');
more('dc.topic.warvoice.p', 'Operasyon veya büyük savunma için ses kanalı', 'Κανάλι φωνής για μια επιχείρηση ή μεγάλη άμυνα');
more('dc.topic.leaders', 'Yönetim sohbeti', 'Συζήτηση ηγεσίας');
more('dc.topic.leaders.p', 'Yönetim için, diğer üyelere kapalı', 'Για την ηγεσία, κρυφό από τα άλλα μέλη');
more('dc.topic.diplomacy', 'Diplomasi', 'Διπλωματία');
more('dc.topic.diplomacy.p', 'Diğer birliklerle anlaşmalar', 'Συμφωνίες με άλλες συμμαχίες');
more('dc.rank.member', 'Üyeler', 'Μέλη');
more('dc.rank.member.p', 'Profilini bağlayan üye bu rolü kendiliğinden alır.', 'Όποιος συνδέει το προφίλ του παίρνει αυτόν τον ρόλο αυτόματα.');
more('dc.rank.lead', 'Yönetim', 'Ηγεσία');
more('dc.rank.lead.p', 'Allytact’ta yönetimde olan üye bu rolü kendiliğinden alır.', 'Όποιος ανήκει στην ηγεσία στο Allytact παίρνει αυτόν τον ρόλο αυτόματα.');
more('dc.rank.defense', 'Savunmacılar', 'Αμυντικοί');
more('dc.rank.defense.p', 'Üyeler bu rolü Discord’da kendileri seçer ve yeni bir çağrıda etiketlenir.', 'Τα μέλη επιλέγουν μόνα τους αυτόν τον ρόλο στο Discord και αναφέρονται σε κάθε νέα κλήση.');
more('dc.rank.offense', 'Saldırganlar', 'Επιθετικοί');
more('dc.rank.offense.p', 'Üyeler bu rolü Discord’da kendileri seçer. Yönetim onları bir operasyonda etiketleyebilir.', 'Τα μέλη επιλέγουν μόνα τους αυτόν τον ρόλο στο Discord. Έτσι η ηγεσία μπορεί να τα αναφέρει σε μια επιχείρηση.');
more('dc.group.info', 'Allytact', 'Allytact');
more('dc.group.talk', 'Genel', 'Γενικά');
more('dc.group.war', 'Savaş', 'Πόλεμος');
more('dc.group.eco', 'Ekonomi', 'Οικονομία');
more('dc.group.lead', 'Yönetim', 'Ηγεσία');
more('dc.cmd.koppel', 'Discord kodunu kullan veya oyuncu adınla bağlantı iste.', 'Χρησιμοποίησε τον κωδικό σου ή ζήτησε σύνδεση με το όνομα παίκτη σου.');
more('dc.cmd.overzicht', 'Günlük raporu ve açık işleri gör.', 'Δες την ημερήσια αναφορά και τις ανοιχτές ενέργειες.');
more('dc.cmd.taken', 'Görevlerini gör ve tek tek işaretle.', 'Δες τις εργασίες σου και σημείωσέ τες ως ολοκληρωμένες.');
more('dc.cmd.prikbord', 'Son duyuruları oku ve gördüğünü onayla.', 'Διάβασε τις τελευταίες ανακοινώσεις και επιβεβαίωσέ το.');
more('dc.cmd.agenda', 'Etkinlikleri gör ve katılıp katılmayacağını bildir.', 'Δες τις εκδηλώσεις και δήλωσε αν θα έρθεις.');
more('dc.cmd.overleg', 'Genel birlik sohbetini oku veya lider izin veriyorsa mesaj yaz.', 'Διάβασε τη γενική συζήτηση ή γράψε, αν το επιτρέπει ο αρχηγός.');
more('dc.cmd.stemmen', 'Açık oylamaları gör ve oyunu kullan.', 'Δες τις ανοιχτές ψηφοφορίες και ψήφισε.');
more('dc.cmd.verdediging', 'Çağrıları ve eksik desteği gör.', 'Δες τις κλήσεις και τη βοήθεια που λείπει.');
more('dc.cmd.oproep', 'Gelen saldırıyı bildir: toplanma noktanı yapıştır veya köy ve varış gir.', 'Ανάφερε επίθεση: επικόλλησε την πλατεία συγκέντρωσης ή δώσε χωριό και άφιξη.');
more('dc.cmd.hulp', 'Oyundaki süreyle kendi köyünden savunma planla.', 'Προγραμμάτισε άμυνα από χωριό σου με τη διάρκεια του παιχνιδιού.');
more('dc.cmd.operaties', 'Planını gör veya köy, operasyon kodu ve süreyle dalga ekle.', 'Δες το πλάνο σου ή πρόσθεσε κύμα με χωριό, κωδικό και διάρκεια.');
more('dc.cmd.grondstoffen', 'Açık talepleri ve eksikleri gör.', 'Δες τα ανοιχτά αιτήματα και τις ελλείψεις.');
more('dc.cmd.toezeggen', 'Bir hammadde talebinin bir kısmını üstlen.', 'Ανάλαβε μέρος ενός αιτήματος πρώτων υλών.');
more('dc.cmd.bonussen', 'Ortak bağışların ilerlemesini gör.', 'Δες την πρόοδο των κοινών δωρεών.');
more('dc.cmd.bijdrage', 'Travian’da yaptığın bir katkıyı kaydet.', 'Κατάγραψε μια συνεισφορά που έκανες στο Travian.');
more('dc.cmd.opgave', 'Köylerinden birinin asker bildirimini güncelle.', 'Ενημέρωσε την αναφορά στρατευμάτων ενός χωριού σου.');
more('dc.cmd.verzoek', 'Kendi köyün için hammadde iste.', 'Ζήτησε πρώτες ύλες για δικό σου χωριό.');
more('dc.cmd.status', 'Durumunu aktif, uzakta veya tatilde olarak ayarla.', 'Όρισε τη διαθεσιμότητά σου: ενεργός, λείπω ή διακοπές.');
more('dc.cmd.meldingen', 'Çağrı, görev ve kalkışlar için özel mesajları aç veya kapat.', 'Προσωπικά μηνύματα για κλήσεις, εργασίες και αναχωρήσεις: ναι ή όχι.');
more('dc.cmd.bericht', 'Yönetim olarak bir duyuru yayınla.', 'Δημοσίευσε ανακοίνωση ως ηγεσία.');
more('dc.cmd.taak', 'Yönetim olarak bir üye veya herkes için görev oluştur.', 'Δημιούργησε ως ηγεσία εργασία για ένα μέλος ή για όλους.');
more('dc.cmd.afspraak', 'Yönetim olarak takvime bir etkinlik ekle.', 'Πρόσθεσε ως ηγεσία μια εκδήλωση στο ημερολόγιο.');
more('dc.cmd.stemming', 'Yönetim olarak iki ila sekiz seçenekli bir oylama aç.', 'Άνοιξε ως ηγεσία ψηφοφορία με δύο έως οκτώ επιλογές.');
more('dc.cmd.ontkoppel', 'Oyuncu profilinin bağlantısını kaldır.', 'Αποσύνδεσε το προφίλ παίκτη σου.');
more('dc.cmd.nu', 'Savaş durumu: saldırılar, eksikler, tahıl ve nöbet.', 'Κατάσταση πολέμου: επιθέσεις, ελλείψεις, σιτάρι και σκοπιά.');
more('dc.cmd.planning', 'Kişisel görevlerinin tamamını sırayla gör.', 'Δες όλες τις προσωπικές σου υποχρεώσεις με τη σειρά.');
more('dc.cmd.versterkingen', 'Bölgelere göre kullanılabilir savunmayı gör.', 'Δες τη διαθέσιμη άμυνα ανά περιοχή.');
more('dc.cmd.nachtwacht', 'Gece nöbetini kimin tuttuğunu gör ve bir nöbet üstlen.', 'Δες ποιος φυλάει σκοπιά και ανάλαβε μια βάρδια.');
more('dc.cmd.vijand', 'Birliğin bir oyuncu hakkında bildiklerini gör.', 'Δες τι γνωρίζει η συμμαχία για έναν παίκτη.');
more('dc.cmd.gereed', 'Bir operasyondaki dalgalarını göndereceğini onayla.', 'Επιβεβαίωσε ότι στέλνεις τα κύματά σου σε μια επιχείρηση.');
more('dc.cmd.tekorten', 'Eksik savunma, tahıl, hammadde ve nöbetleri gör.', 'Δες τι λείπει: άμυνα, σιτάρι, πόροι και βάρδιες.');
more('dc.cmd.nood', 'Nöbetçilere ve müsait yöneticilere acil çağrı gönder.', 'Στείλε επείγουσα κλήση σε όσους φυλάνε και στη διαθέσιμη ηγεσία.');
more('dc.cmd.help', 'Komutları ve nasıl bağlanacağını göster.', 'Εμφάνισε τις εντολές και τον τρόπο σύνδεσης.');
