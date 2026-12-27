// Onderwerppagina's voor zoekmachines: per onderwerp één pagina per taal, met een eigen adres in die
// taal. Elke pagina legt uit wat het onderwerp in Travian inhoudt, toont het voorbeeld van de
// landingspagina en beantwoordt drie vragen. Alles klopt met wat Allytact echt doet.
// {days} wordt bij het bouwen vervangen door de proefperiode.

export const TOPIC_ORDER = ['calc', 'attack', 'defense', 'discord', 'map', 'coalition'];

export const TOPICS = {
  calc: {
    icon: 'Timer', part: 'calc', calculator: true, demo: '/demo/#rekenhulp',
    slug: { nl: 'travian-looptijd-berekenen/', en: 'travian-travel-time-calculator/', de: 'travian-laufzeit-rechner/', it: 'travian-calcolatore-tempo-viaggio/', es: 'travian-calculadora-tiempo-viaje/' },
    short: { nl: 'Looptijd berekenen', en: 'Travel time calculator', de: 'Laufzeit-Rechner', it: 'Calcolo del tempo di viaggio', es: 'Calculadora de tiempo de viaje' }
  },
  attack: {
    icon: 'Swords', part: 'mock_atk', demo: '/demo/#aanvallen',
    slug: { nl: 'travian-aanval-plannen/', en: 'travian-attack-planner/', de: 'travian-angriffsplaner/', it: 'travian-pianificatore-attacchi/', es: 'travian-planificador-ataques/' },
    short: { nl: 'Aanvallen plannen', en: 'Attack planner', de: 'Angriffsplaner', it: 'Pianificatore di attacchi', es: 'Planificador de ataques' }
  },
  defense: {
    icon: 'ShieldCheck', part: 'mock_def', demo: '/demo/#verdediging',
    slug: { nl: 'travian-verdediging/', en: 'travian-defense-planner/', de: 'travian-verteidigung/', it: 'travian-difesa/', es: 'travian-defensa/' },
    short: { nl: 'Verdediging coördineren', en: 'Defense planner', de: 'Verteidigung koordinieren', it: 'Coordinare la difesa', es: 'Coordinar la defensa' }
  },
  discord: {
    // Het oefen-HQ heeft geen Discord-server. De gids demonstreert het commando zelf.
    icon: 'MessageCircle', part: 'mock_dc', demo: '#voorbeeld',
    slug: { nl: 'travian-discord-bot/', en: 'travian-discord-bot/', de: 'travian-discord-bot/', it: 'travian-bot-discord/', es: 'travian-bot-discord/' },
    short: { nl: 'Discord-bot voor Travian', en: 'Travian Discord bot', de: 'Discord-Bot für Travian', it: 'Bot Discord per Travian', es: 'Bot de Discord para Travian' }
  },
  map: {
    icon: 'Map', part: 'mock_map', demo: '/demo/#kaart',
    slug: { nl: 'travian-kaart-inactieven/', en: 'travian-map-inactive-finder/', de: 'travian-karte-inaktive/', it: 'travian-mappa-inattivi/', es: 'travian-mapa-inactivos/' },
    short: { nl: 'Kaart en inactieven', en: 'Map and inactive finder', de: 'Karte und Inaktive', it: 'Mappa e inattivi', es: 'Mapa e inactivos' }
  },
  coalition: {
    icon: 'Handshake', part: 'mock_coal', demo: '/demo/#coalitie',
    slug: { nl: 'travian-confederatie-coalitie/', en: 'travian-confederacy-coalition/', de: 'travian-buendnis-koalition/', it: 'travian-confederazione-coalizione/', es: 'travian-confederacion-coalicion/' },
    short: { nl: 'Samenwerken met je confederatie', en: 'Confederacy and coalition', de: 'Bündnis und Koalition', it: 'Confederazione e coalizione', es: 'Confederación y coalición' }
  }
};

// Per onderwerp en taal: title, description, h1, lead, secties (h, p), vier punten en drie vragen.
export const TOPIC_TEXT = {
  calc: {
    nl: {
      title: 'Travian looptijd berekenen: gratis calculator | Allytact',
      description: 'Bereken gratis de looptijd en vertrektijd van je troepen in Travian Legends. Met toernooiveld, wereldsnelheid en de kaartrand, direct in je browser.',
      h1: 'Travian looptijd en vertrektijd berekenen',
      lead: 'Vul je eenheid, je dorp en het doel in. De calculator rekent de looptijd uit en vertelt je wanneer je moet vertrekken om op de seconde te landen.',
      sections: [
        { h: 'Hoe Travian de looptijd berekent', p: 'De looptijd hangt af van de afstand en de snelheid van je traagste eenheid. De eerste 20 velden loop je altijd op basissnelheid; daarna versnelt het toernooiveld je troepen met 20 procent per niveau. De kaart loopt rond: van 200|0 naar −200|0 is maar één veld.' },
        { h: 'Terugrekenen vanaf de landingstijd', p: 'Bij een aanval of verdediging telt de aankomsttijd. Vul die in als servertijd en de calculator trekt de looptijd ervan af. Valt de vertrektijd op de dag ervoor, dan zie je dat er meteen bij.' },
        { h: 'Voor een hele operatie in één keer', p: 'In Allytact gebeurt dit voor elke speler van een operatie tegelijk. Iedereen ziet zijn eigen vertrektijd, krijgt een herinnering en opent de verzamelplaats met doel en troepen al ingevuld.' }
      ],
      points: ['Alle eenheden van de zeven volken', 'Toernooiveld 0 tot 20 en wereldsnelheid x1 tot x10', 'Afstand over de kaartrand heen', 'Werkt in je browser, zonder account'],
      faq: [
        { q: 'Telt de calculator met artefacten of laarzen?', a: 'Nee. De calculator gebruikt de basissnelheid van de eenheid, het toernooiveld en de wereldsnelheid. Heb je een snelheidsartefact of laarzen voor je held, neem dan de looptijd uit het spel over. In Allytact vul je die exacte looptijd per golf in.' },
        { q: 'Waarom is de looptijd over lange afstand korter dan verwacht?', a: 'Na de eerste 20 velden telt je toernooiveld mee. Op niveau 10 gaan je troepen voorbij die 20 velden drie keer zo snel als normaal.' },
        { q: 'Is de calculator gratis?', a: 'Ja. De calculator werkt zonder account. Wil je vertrektijden voor je hele alliantie plannen, probeer Allytact dan {days} dagen gratis.' }
      ]
    },
    en: {
      title: 'Travian travel time calculator (free) | Allytact',
      description: 'Free Travian Legends travel time calculator: find out when to send your troops, with tournament square, world speed and map wrap. Runs in your browser.',
      h1: 'Travian travel time and departure calculator',
      lead: 'Enter your unit, your village and the target. The calculator works out the travel time and tells you when to send so your troops land on the second.',
      sections: [
        { h: 'How Travian calculates travel time', p: 'Travel time depends on the distance and the speed of your slowest unit. The first 20 fields always run at base speed; beyond that, the tournament square speeds your troops up by 20 percent per level. The map wraps around: from 200|0 to −200|0 is just one field.' },
        { h: 'Counting back from the landing time', p: 'For attacks and defense, the arrival time is what matters. Enter it as server time and the calculator subtracts the travel time. If the departure falls on the previous day, you see that right away.' },
        { h: 'For a whole operation at once', p: 'In Allytact this happens for every player in an operation at the same time. Everyone sees their own departure time, gets a reminder and opens the rally point with target and troops already filled in.' }
      ],
      points: ['All units of the seven tribes', 'Tournament square 0 to 20 and world speed x1 to x10', 'Distance across the map edge', 'Runs in your browser, no account needed'],
      faq: [
        { q: 'Does the calculator include artefacts or boots?', a: 'No. It uses the unit’s base speed, the tournament square and the world speed. If you have a speed artefact or hero boots, use the travel time shown in the game. In Allytact you can enter that exact travel time for each wave.' },
        { q: 'Why is the travel time shorter than expected over long distances?', a: 'After the first 20 fields your tournament square counts. At level 10, your troops move three times as fast beyond those 20 fields.' },
        { q: 'Is the calculator free?', a: 'Yes. The calculator works without an account. To plan departure times for your whole alliance, try Allytact free for {days} days.' }
      ]
    },
    de: {
      title: 'Travian Laufzeit-Rechner (kostenlos) | Allytact',
      description: 'Berechne kostenlos Laufzeit und Abmarschzeit deiner Truppen in Travian Legends. Mit Turnierplatz, Weltgeschwindigkeit und Kartenrand, direkt im Browser.',
      h1: 'Travian Laufzeit und Abmarschzeit berechnen',
      lead: 'Gib deine Einheit, dein Dorf und das Ziel ein. Der Rechner ermittelt die Laufzeit und sagt dir, wann du losschicken musst, um auf die Sekunde zu landen.',
      sections: [
        { h: 'So berechnet Travian die Laufzeit', p: 'Die Laufzeit hängt von der Entfernung und der Geschwindigkeit deiner langsamsten Einheit ab. Die ersten 20 Felder laufen immer mit Grundgeschwindigkeit; danach beschleunigt der Turnierplatz deine Truppen um 20 Prozent pro Stufe. Die Karte ist rund: Von 200|0 nach −200|0 ist es nur ein Feld.' },
        { h: 'Rückwärts von der Landezeit', p: 'Bei Angriff und Verteidigung zählt die Ankunftszeit. Gib sie als Serverzeit ein und der Rechner zieht die Laufzeit ab. Fällt der Abmarsch auf den Vortag, siehst du das sofort.' },
        { h: 'Für eine ganze Operation auf einmal', p: 'In Allytact passiert das für jeden Spieler einer Operation gleichzeitig. Jeder sieht seine eigene Abmarschzeit, bekommt eine Erinnerung und öffnet den Versammlungsplatz mit Ziel und Truppen.' }
      ],
      points: ['Alle Einheiten der sieben Völker', 'Turnierplatz 0 bis 20 und Weltgeschwindigkeit x1 bis x10', 'Entfernung über den Kartenrand hinweg', 'Läuft im Browser, ohne Konto'],
      faq: [
        { q: 'Berücksichtigt der Rechner Artefakte oder Stiefel?', a: 'Nein. Er nutzt die Grundgeschwindigkeit der Einheit, den Turnierplatz und die Weltgeschwindigkeit. Mit Tempo-Artefakt oder Heldenstiefeln übernimmst du die Laufzeit aus dem Spiel. In Allytact trägst du diese genaue Laufzeit pro Welle ein.' },
        { q: 'Warum ist die Laufzeit auf langen Strecken kürzer als erwartet?', a: 'Nach den ersten 20 Feldern zählt dein Turnierplatz. Auf Stufe 10 laufen deine Truppen jenseits dieser 20 Felder dreimal so schnell.' },
        { q: 'Ist der Rechner kostenlos?', a: 'Ja. Der Rechner funktioniert ohne Konto. Willst du Abmarschzeiten für deine ganze Allianz planen, teste Allytact {days} Tage kostenlos.' }
      ]
    },
    it: {
      title: 'Calcolatore tempo di viaggio Travian (gratis) | Allytact',
      description: 'Calcola gratis durata e orario di partenza delle tue truppe in Travian Legends, con piazza del torneo, velocità del mondo e bordo della mappa. Nel browser.',
      h1: 'Calcola durata e orario di partenza in Travian',
      lead: 'Inserisci l’unità, il tuo villaggio e l’obiettivo. Il calcolatore trova la durata del viaggio e ti dice quando partire per arrivare al secondo.',
      sections: [
        { h: 'Come Travian calcola la durata', p: 'La durata dipende dalla distanza e dalla velocità dell’unità più lenta. I primi 20 campi si percorrono sempre a velocità base; oltre, la piazza del torneo accelera le truppe del 20 per cento per livello. La mappa è circolare: da 200|0 a −200|0 c’è un solo campo.' },
        { h: 'Partire dall’orario di arrivo', p: 'Per attacco e difesa conta l’orario di arrivo. Inseriscilo come ora del server e il calcolatore sottrae la durata. Se la partenza cade il giorno prima, lo vedi subito.' },
        { h: 'Per un’intera operazione in una volta', p: 'In Allytact questo avviene per ogni giocatore di un’operazione insieme. Ognuno vede il proprio orario di partenza, riceve un promemoria e apre il punto di raduno con obiettivo e truppe già inseriti.' }
      ],
      points: ['Tutte le unità delle sette tribù', 'Piazza del torneo da 0 a 20 e velocità del mondo da x1 a x10', 'Distanza oltre il bordo della mappa', 'Funziona nel browser, senza account'],
      faq: [
        { q: 'Il calcolatore considera artefatti o stivali?', a: 'No. Usa la velocità base dell’unità, la piazza del torneo e la velocità del mondo. Con un artefatto di velocità o gli stivali dell’eroe, usa la durata mostrata nel gioco. In Allytact puoi inserire quella durata esatta per ogni ondata.' },
        { q: 'Perché sulle lunghe distanze la durata è più breve del previsto?', a: 'Dopo i primi 20 campi conta la piazza del torneo. Al livello 10 le truppe vanno tre volte più veloci oltre quei 20 campi.' },
        { q: 'Il calcolatore è gratuito?', a: 'Sì. Il calcolatore funziona senza account. Per pianificare gli orari di partenza di tutta l’alleanza, prova Allytact gratis per {days} giorni.' }
      ]
    },
    es: {
      title: 'Calculadora de tiempo de viaje de Travian | Allytact',
      description: 'Calcula gratis el tiempo de viaje y la hora de salida de tus tropas en Travian Legends, con plaza de torneos, velocidad del mundo y borde del mapa.',
      h1: 'Calcula el tiempo de viaje y la hora de salida en Travian',
      lead: 'Introduce tu unidad, tu aldea y el objetivo. La calculadora obtiene el tiempo de viaje y te dice cuándo enviar para llegar al segundo.',
      sections: [
        { h: 'Cómo calcula Travian el tiempo de viaje', p: 'El tiempo de viaje depende de la distancia y de la velocidad de tu unidad más lenta. Las primeras 20 casillas siempre van a velocidad base; después, la plaza de torneos acelera tus tropas un 20 por ciento por nivel. El mapa da la vuelta: de 200|0 a −200|0 hay solo una casilla.' },
        { h: 'Contar hacia atrás desde la llegada', p: 'En ataque y defensa importa la hora de llegada. Introdúcela como hora del servidor y la calculadora resta el tiempo de viaje. Si la salida cae el día anterior, lo ves al instante.' },
        { h: 'Para toda una operación a la vez', p: 'En Allytact esto ocurre para cada jugador de una operación al mismo tiempo. Cada uno ve su hora de salida, recibe un recordatorio y abre el punto de reunión con el objetivo y las tropas ya puestos.' }
      ],
      points: ['Todas las unidades de las siete tribus', 'Plaza de torneos de 0 a 20 y velocidad del mundo de x1 a x10', 'Distancia a través del borde del mapa', 'Funciona en tu navegador, sin cuenta'],
      faq: [
        { q: '¿La calculadora tiene en cuenta artefactos o botas?', a: 'No. Usa la velocidad base de la unidad, la plaza de torneos y la velocidad del mundo. Si tienes un artefacto de velocidad o botas para el héroe, usa el tiempo que muestra el juego. En Allytact puedes introducir ese tiempo exacto para cada oleada.' },
        { q: '¿Por qué el tiempo es menor de lo esperado en distancias largas?', a: 'Después de las primeras 20 casillas cuenta tu plaza de torneos. En el nivel 10, tus tropas van tres veces más rápido más allá de esas 20 casillas.' },
        { q: '¿La calculadora es gratuita?', a: 'Sí. La calculadora funciona sin cuenta. Para planificar las horas de salida de toda tu alianza, prueba Allytact gratis durante {days} días.' }
      ]
    }
  },
  attack: {
    nl: {
      title: 'Travian aanvallen plannen met je alliantie | Allytact',
      description: 'Plan Travian-operaties met golven die op dezelfde seconde landen. Elke speler ziet zijn vertrektijd en krijgt een herinnering, ook via Discord.',
      h1: 'Travian-aanvallen plannen die op de seconde landen',
      lead: 'Een verovering slaagt als opruimers, katapulten en veroveraars in de juiste volgorde aankomen. Allytact zet iedere golf op dezelfde landingstijd en rekent per speler de vertrektijd uit.',
      sections: [
        { h: 'Eén doel, één landingstijd', p: 'De leiding kiest het doel en de landingstijd. Spelers voegen hun golf toe met hun dorp en de looptijd uit het spel. Met een vertraging per golf bepaal je de volgorde op de seconde.' },
        { h: 'Iedereen weet wanneer hij moet vertrekken', p: 'Elke speler ziet zijn eigen vertrektijd met een aftelling. Vlak voor vertrek komt er een herinnering, in het dashboard of als privébericht in Discord. Eén klik opent de verzamelplaats met doel en troepen ingevuld; versturen doe je zelf.' },
        { h: 'Doelwitten uit de dagkaart', p: 'Zoek vijanden en inactieve spelers in de buurt van jullie dorpen en open meteen een operatie. Inlichtingen uit verkenningsrapporten staan bij het doel, zodat je weet wat er verdedigt.' }
      ],
      points: ['Golven voor opruimen, katapulten, verovering en nepaanvallen', 'Vertraging per golf voor de juiste volgorde', 'Herinneringen in het dashboard en via Discord', 'Verzamelplaats openen met troepen al ingevuld'],
      faq: [
        { q: 'Verstuurt Allytact de aanvallen voor mij?', a: 'Nee. Allytact plant en herinnert, maar verstuurt niets. Je opent de verzamelplaats in het spel en drukt zelf op Versturen. Zo blijf je binnen de spelregels.' },
        { q: 'Hoe nauwkeurig zijn de vertrektijden?', a: 'Zo nauwkeurig als de looptijd die je invult. Gebruik de looptijd die het spel toont bij het versturen; dan klopt de vertrektijd op de seconde.' },
        { q: 'Kunnen leden zelf hun golf toevoegen?', a: 'Ja, in het dashboard of met een commando in Discord. De leiding ziet alle golven per operatie en kan golven aan spelers toewijzen.' }
      ]
    },
    en: {
      title: 'Travian attack planner for your alliance | Allytact',
      description: 'Plan Travian operations with waves that land in the same second. Every player sees their departure time and gets a reminder, also via Discord.',
      h1: 'Plan Travian attacks that land on the second',
      lead: 'A conquest works when clearers, catapults and chiefs arrive in the right order. Allytact puts every wave on the same landing time and works out the departure time for each player.',
      sections: [
        { h: 'One target, one landing time', p: 'Leadership picks the target and the landing time. Players add their wave with their village and the travel time from the game. A delay per wave sets the order to the second.' },
        { h: 'Everyone knows when to send', p: 'Each player sees their own departure time with a countdown. Right before it, a reminder arrives in the dashboard or as a private Discord message. One click opens the rally point with target and troops filled in; you send it yourself.' },
        { h: 'Targets from the daily map', p: 'Find enemies and inactive players near your alliance’s villages and start an operation straight away. Intel from scout reports is stored with the target, so you know what is defending.' }
      ],
      points: ['Waves for clearing, catapults, conquest and fakes', 'A delay per wave for the right order', 'Reminders in the dashboard and via Discord', 'Rally point opens with troops already filled in'],
      faq: [
        { q: 'Does Allytact send the attacks for me?', a: 'No. Allytact plans and reminds, but never sends anything. You open the rally point in the game and press Send yourself. That keeps you within the game rules.' },
        { q: 'How accurate are the departure times?', a: 'As accurate as the travel time you enter. Use the travel time the game shows when sending, and the departure time is right to the second.' },
        { q: 'Can members add their own wave?', a: 'Yes, in the dashboard or with a Discord command. Leadership sees every wave per operation and can assign waves to players.' }
      ]
    },
    de: {
      title: 'Travian Angriffsplaner für deine Allianz | Allytact',
      description: 'Plane Travian-Operationen mit Wellen, die in derselben Sekunde landen. Jeder Spieler sieht seine Abmarschzeit und bekommt eine Erinnerung, auch über Discord.',
      h1: 'Travian-Angriffe planen, die auf die Sekunde landen',
      lead: 'Eine Eroberung klappt, wenn Abräumer, Katapulte und Eroberer in der richtigen Reihenfolge ankommen. Allytact setzt jede Welle auf dieselbe Landezeit und berechnet für jeden Spieler die Abmarschzeit.',
      sections: [
        { h: 'Ein Ziel, eine Landezeit', p: 'Die Führung wählt Ziel und Landezeit. Spieler fügen ihre Welle mit ihrem Dorf und der Laufzeit aus dem Spiel hinzu. Mit einer Verzögerung pro Welle legst du die Reihenfolge auf die Sekunde fest.' },
        { h: 'Jeder weiß, wann er losschicken muss', p: 'Jeder Spieler sieht seine eigene Abmarschzeit mit Countdown. Kurz vorher kommt eine Erinnerung im Dashboard oder als private Discord-Nachricht. Ein Klick öffnet den Versammlungsplatz mit Ziel und Truppen; senden tust du selbst.' },
        { h: 'Ziele aus der Tageskarte', p: 'Finde Feinde und inaktive Spieler in der Nähe eurer Dörfer und starte direkt eine Operation. Aufklärung aus Späherberichten steht beim Ziel, damit du weißt, was verteidigt.' }
      ],
      points: ['Wellen für Abräumen, Katapulte, Eroberung und Fakes', 'Verzögerung pro Welle für die richtige Reihenfolge', 'Erinnerungen im Dashboard und über Discord', 'Versammlungsplatz mit vorausgefüllten Truppen'],
      faq: [
        { q: 'Schickt Allytact die Angriffe für mich?', a: 'Nein. Allytact plant und erinnert, sendet aber nichts. Du öffnest den Versammlungsplatz im Spiel und drückst selbst auf Senden. So bleibst du innerhalb der Spielregeln.' },
        { q: 'Wie genau sind die Abmarschzeiten?', a: 'So genau wie die Laufzeit, die du einträgst. Nutze die Laufzeit, die das Spiel beim Senden zeigt, dann stimmt die Abmarschzeit auf die Sekunde.' },
        { q: 'Können Mitglieder ihre Welle selbst hinzufügen?', a: 'Ja, im Dashboard oder mit einem Discord-Befehl. Die Führung sieht alle Wellen pro Operation und kann Wellen Spielern zuweisen.' }
      ]
    },
    it: {
      title: 'Pianificatore di attacchi Travian per alleanze | Allytact',
      description: 'Pianifica operazioni Travian con ondate che arrivano nello stesso secondo. Ogni giocatore vede l’orario di partenza e riceve un promemoria, anche su Discord.',
      h1: 'Pianifica attacchi Travian che arrivano al secondo',
      lead: 'Una conquista riesce quando pulizia, catapulte e conquistatori arrivano nell’ordine giusto. Allytact mette ogni ondata sullo stesso orario di arrivo e calcola l’orario di partenza di ogni giocatore.',
      sections: [
        { h: 'Un obiettivo, un orario di arrivo', p: 'I capi scelgono l’obiettivo e l’orario di arrivo. I giocatori aggiungono la loro ondata con il villaggio e la durata del gioco. Con un ritardo per ondata fissi l’ordine al secondo.' },
        { h: 'Tutti sanno quando partire', p: 'Ogni giocatore vede il proprio orario di partenza con un conto alla rovescia. Poco prima arriva un promemoria nella dashboard o in un messaggio privato su Discord. Un clic apre il punto di raduno con obiettivo e truppe; l’invio lo fai tu.' },
        { h: 'Obiettivi dalla mappa del giorno', p: 'Trova nemici e giocatori inattivi vicino ai villaggi dell’alleanza e avvia subito un’operazione. Le informazioni dei rapporti di esplorazione restano con l’obiettivo, così sai cosa lo difende.' }
      ],
      points: ['Ondate di pulizia, catapulte, conquista e finte', 'Ritardo per ondata per l’ordine giusto', 'Promemoria nella dashboard e su Discord', 'Punto di raduno con le truppe già inserite'],
      faq: [
        { q: 'Allytact invia gli attacchi al posto mio?', a: 'No. Allytact pianifica e ricorda, ma non invia nulla. Apri il punto di raduno nel gioco e premi Invia tu. Così resti nelle regole del gioco.' },
        { q: 'Quanto sono precisi gli orari di partenza?', a: 'Precisi quanto la durata che inserisci. Usa la durata che il gioco mostra al momento dell’invio e l’orario di partenza è giusto al secondo.' },
        { q: 'I membri possono aggiungere la propria ondata?', a: 'Sì, nella dashboard o con un comando Discord. I capi vedono tutte le ondate di ogni operazione e possono assegnarle ai giocatori.' }
      ]
    },
    es: {
      title: 'Planificador de ataques de Travian | Allytact',
      description: 'Planifica operaciones de Travian con oleadas que llegan en el mismo segundo. Cada jugador ve su hora de salida y recibe un recordatorio, también por Discord.',
      h1: 'Planifica ataques de Travian que llegan al segundo',
      lead: 'Una conquista funciona cuando la limpieza, las catapultas y los conquistadores llegan en el orden correcto. Allytact pone cada oleada en la misma hora de llegada y calcula la hora de salida de cada jugador.',
      sections: [
        { h: 'Un objetivo, una hora de llegada', p: 'El mando elige el objetivo y la hora de llegada. Los jugadores añaden su oleada con su aldea y el tiempo de viaje del juego. Con un retraso por oleada fijas el orden al segundo.' },
        { h: 'Todos saben cuándo enviar', p: 'Cada jugador ve su propia hora de salida con una cuenta atrás. Justo antes llega un recordatorio en el panel o como mensaje privado en Discord. Un clic abre el punto de reunión con el objetivo y las tropas; el envío lo haces tú.' },
        { h: 'Objetivos del mapa diario', p: 'Encuentra enemigos y jugadores inactivos cerca de las aldeas de tu alianza y empieza una operación al momento. La información de los informes de exploración queda con el objetivo, para que sepas qué lo defiende.' }
      ],
      points: ['Oleadas de limpieza, catapultas, conquista y falsas', 'Retraso por oleada para el orden correcto', 'Recordatorios en el panel y por Discord', 'Punto de reunión con las tropas ya puestas'],
      faq: [
        { q: '¿Allytact envía los ataques por mí?', a: 'No. Allytact planifica y recuerda, pero no envía nada. Abres el punto de reunión en el juego y pulsas Enviar tú mismo. Así te mantienes dentro de las reglas.' },
        { q: '¿Qué precisión tienen las horas de salida?', a: 'La misma que el tiempo de viaje que introduces. Usa el tiempo que muestra el juego al enviar y la hora de salida será exacta al segundo.' },
        { q: '¿Pueden los miembros añadir su propia oleada?', a: 'Sí, en el panel o con un comando de Discord. El mando ve todas las oleadas de cada operación y puede asignarlas a jugadores.' }
      ]
    }
  },
  defense: {
    nl: {
      title: 'Travian verdediging coördineren in je alliantie | Allytact',
      description: 'Meld inkomende aanvallen, vraag verdediging tegen infanterie of cavalerie en zie wie op tijd kan helpen. Voor allianties in Travian Legends.',
      h1: 'Travian-verdediging coördineren zonder chaos',
      lead: 'Bij een inkomende aanval telt elke minuut. Allytact laat zien hoeveel verdediging nog nodig is, wie op tijd kan komen en wanneer elke helper moet vertrekken.',
      sections: [
        { h: 'Meld een aanval in seconden', p: 'Plak de inkomende bewegingen uit de verzamelplaats of meld een aanval met de hand. De oproep komt bij de verdedigers in het dashboard en, als je dat wilt, met een vermelding in je Discord-kanaal.' },
        { h: 'Verdediging in punten, niet in gokwerk', p: 'Vraag verdedigingspunten tegen infanterie, cavalerie of gemengd. Leden zeggen hulp toe per eenheid en Allytact telt de punten op. Zo zie je meteen wat er nog ontbreekt.' },
        { h: 'Wie kan er op tijd zijn?', p: 'Allytact rekent per dorp met de traagste eenheid en het toernooiveld. Je ziet welke dorpen op tijd kunnen helpen en wanneer elke helper moet vertrekken, met een veilige marge.' }
      ],
      points: ['Inkomende aanvallen plakken of handmatig melden', 'Behoefte tegen infanterie, cavalerie of gemengd', 'Toezeggingen per eenheid, opgeteld in punten', 'Vertrektijd en herinnering per helper'],
      faq: [
        { q: 'Moet ik mijn troepen delen met de hele alliantie?', a: 'Nee. Volledige troepenopgaven zien alleen de speler zelf, de leider en de aanvals- en verdedigingsleiding. Andere leden zien alleen wat nodig is voor de oproep.' },
        { q: 'Kan een oproep ook graan vragen?', a: 'Ja. Naast verdediging kan een oproep graan vragen, zodat de troepen in het dorp niet verhongeren.' },
        { q: 'Krijgen verdedigers een melding?', a: 'Ja. In het dashboard staat de oproep bovenaan, en met de Discord-bot komt hij in het gekozen kanaal, met een vermelding van de rol die jij instelt.' }
      ]
    },
    en: {
      title: 'Travian defense planner for alliances | Allytact',
      description: 'Report incoming attacks, ask for defense against infantry or cavalry and see who can help in time. Built for Travian Legends alliances.',
      h1: 'Coordinate Travian defense without the chaos',
      lead: 'When an attack is incoming, every minute counts. Allytact shows how much defense is still needed, who can arrive in time and when each helper has to send.',
      sections: [
        { h: 'Report an attack in seconds', p: 'Paste the incoming movements from the rally point or report an attack by hand. The call reaches your defenders in the dashboard and, if you like, with a mention in your Discord channel.' },
        { h: 'Defense in points, not guesswork', p: 'Ask for defense points against infantry, cavalry or mixed. Members pledge help per unit and Allytact adds up the points, so you see at once what is still missing.' },
        { h: 'Who can make it in time?', p: 'Allytact calculates each village with its slowest unit and the tournament square. You see which villages can help in time and when each helper has to send, with a safety margin.' }
      ],
      points: ['Paste incoming attacks or report them by hand', 'Needs against infantry, cavalry or mixed', 'Pledges per unit, added up in points', 'Departure time and reminder for each helper'],
      faq: [
        { q: 'Do I have to share my troops with the whole alliance?', a: 'No. Full troop reports are only visible to the player, the leader and the attack and defense leads. Other members only see what the call needs.' },
        { q: 'Can a call also ask for crop?', a: 'Yes. Besides defense, a call can ask for crop so the troops in the village do not starve.' },
        { q: 'Do defenders get notified?', a: 'Yes. The call appears at the top of the dashboard, and with the Discord bot it lands in the chosen channel, mentioning the role you set.' }
      ]
    },
    de: {
      title: 'Travian Verteidigung koordinieren | Allytact',
      description: 'Melde eingehende Angriffe, fordere Verteidigung gegen Infanterie oder Kavallerie an und sieh, wer rechtzeitig helfen kann. Für Allianzen in Travian Legends.',
      h1: 'Travian-Verteidigung koordinieren ohne Chaos',
      lead: 'Bei einem eingehenden Angriff zählt jede Minute. Allytact zeigt, wie viel Verteidigung noch fehlt, wer rechtzeitig ankommt und wann jeder Helfer losschicken muss.',
      sections: [
        { h: 'Einen Angriff in Sekunden melden', p: 'Füge die eingehenden Bewegungen vom Versammlungsplatz ein oder melde einen Angriff von Hand. Der Aufruf erreicht deine Verteidiger im Dashboard und auf Wunsch mit einer Erwähnung in deinem Discord-Kanal.' },
        { h: 'Verteidigung in Punkten statt Raten', p: 'Fordere Verteidigungspunkte gegen Infanterie, Kavallerie oder gemischt an. Mitglieder sagen Hilfe pro Einheit zu und Allytact zählt die Punkte zusammen. So siehst du sofort, was noch fehlt.' },
        { h: 'Wer schafft es rechtzeitig?', p: 'Allytact rechnet für jedes Dorf mit der langsamsten Einheit und dem Turnierplatz. Du siehst, welche Dörfer rechtzeitig helfen können und wann jeder Helfer losschicken muss, mit Sicherheitspuffer.' }
      ],
      points: ['Eingehende Angriffe einfügen oder von Hand melden', 'Bedarf gegen Infanterie, Kavallerie oder gemischt', 'Zusagen pro Einheit, in Punkten zusammengezählt', 'Abmarschzeit und Erinnerung für jeden Helfer'],
      faq: [
        { q: 'Muss ich meine Truppen mit der ganzen Allianz teilen?', a: 'Nein. Vollständige Truppenmeldungen sehen nur der Spieler selbst, der Leiter und die Angriffs- und Verteidigungsleitung. Andere Mitglieder sehen nur, was der Aufruf braucht.' },
        { q: 'Kann ein Aufruf auch Getreide anfordern?', a: 'Ja. Neben Verteidigung kann ein Aufruf Getreide anfordern, damit die Truppen im Dorf nicht verhungern.' },
        { q: 'Bekommen Verteidiger eine Meldung?', a: 'Ja. Der Aufruf steht oben im Dashboard, und mit dem Discord-Bot landet er im gewählten Kanal, mit einer Erwähnung der Rolle, die du festlegst.' }
      ]
    },
    it: {
      title: 'Coordinare la difesa in Travian | Allytact',
      description: 'Segnala gli attacchi in arrivo, chiedi difesa contro fanteria o cavalleria e vedi chi può aiutare in tempo. Per le alleanze di Travian Legends.',
      h1: 'Coordina la difesa in Travian senza caos',
      lead: 'Con un attacco in arrivo ogni minuto conta. Allytact mostra quanta difesa serve ancora, chi arriva in tempo e quando deve partire ogni aiutante.',
      sections: [
        { h: 'Segnala un attacco in pochi secondi', p: 'Incolla i movimenti in arrivo dal punto di raduno o segnala un attacco a mano. La richiesta raggiunge i difensori nella dashboard e, se vuoi, con una menzione nel tuo canale Discord.' },
        { h: 'Difesa in punti, non a occhio', p: 'Chiedi punti difesa contro fanteria, cavalleria o misti. I membri promettono aiuti per unità e Allytact somma i punti, così vedi subito cosa manca.' },
        { h: 'Chi può arrivare in tempo?', p: 'Allytact calcola ogni villaggio con l’unità più lenta e la piazza del torneo. Vedi quali villaggi possono aiutare in tempo e quando deve partire ogni aiutante, con un margine di sicurezza.' }
      ],
      points: ['Incolla gli attacchi in arrivo o segnalali a mano', 'Fabbisogno contro fanteria, cavalleria o misto', 'Promesse per unità, sommate in punti', 'Orario di partenza e promemoria per ogni aiutante'],
      faq: [
        { q: 'Devo condividere le mie truppe con tutta l’alleanza?', a: 'No. I rapporti completi delle truppe li vedono solo il giocatore, il capo e i responsabili di attacco e difesa. Gli altri membri vedono solo ciò che serve alla richiesta.' },
        { q: 'Una richiesta può chiedere anche grano?', a: 'Sì. Oltre alla difesa, una richiesta può chiedere grano, così le truppe nel villaggio non muoiono di fame.' },
        { q: 'I difensori ricevono un avviso?', a: 'Sì. La richiesta compare in cima alla dashboard e, con il bot Discord, arriva nel canale scelto, menzionando il ruolo che imposti.' }
      ]
    },
    es: {
      title: 'Coordina la defensa en Travian | Allytact',
      description: 'Avisa de ataques entrantes, pide defensa contra infantería o caballería y mira quién puede ayudar a tiempo. Para alianzas de Travian Legends.',
      h1: 'Coordina la defensa en Travian sin caos',
      lead: 'Ante un ataque entrante cada minuto cuenta. Allytact muestra cuánta defensa falta, quién llega a tiempo y cuándo debe enviar cada ayudante.',
      sections: [
        { h: 'Avisa de un ataque en segundos', p: 'Pega los movimientos entrantes del punto de reunión o avisa de un ataque a mano. La llamada llega a tus defensores en el panel y, si quieres, con una mención en tu canal de Discord.' },
        { h: 'Defensa en puntos, no a ojo', p: 'Pide puntos de defensa contra infantería, caballería o mixta. Los miembros prometen ayuda por unidad y Allytact suma los puntos, así ves al instante lo que falta.' },
        { h: '¿Quién puede llegar a tiempo?', p: 'Allytact calcula cada aldea con su unidad más lenta y la plaza de torneos. Ves qué aldeas pueden ayudar a tiempo y cuándo debe enviar cada ayudante, con margen de seguridad.' }
      ],
      points: ['Pega ataques entrantes o avisa a mano', 'Necesidad contra infantería, caballería o mixta', 'Promesas por unidad, sumadas en puntos', 'Hora de salida y recordatorio para cada ayudante'],
      faq: [
        { q: '¿Tengo que compartir mis tropas con toda la alianza?', a: 'No. Los informes completos de tropas solo los ven el jugador, el líder y los responsables de ataque y defensa. Los demás miembros solo ven lo que necesita la llamada.' },
        { q: '¿Una llamada también puede pedir cereal?', a: 'Sí. Además de defensa, una llamada puede pedir cereal para que las tropas de la aldea no pasen hambre.' },
        { q: '¿Los defensores reciben un aviso?', a: 'Sí. La llamada aparece arriba en el panel y, con el bot de Discord, llega al canal elegido mencionando el rol que configures.' }
      ]
    }
  },
  discord: {
    nl: {
      title: 'Travian Discord-bot voor je alliantie | Allytact',
      description: 'Koppel je Discord-server aan Allytact: oproepen, operaties en het dagbericht in de juiste kanalen, en leden die reageren met knoppen en commando’s.',
      h1: 'De Discord-bot voor Travian-allianties',
      lead: 'Je alliantie praat al in Discord. Met de Allytact-bot komen verdedigingsoproepen, operaties, stemmingen en het dagbericht daar vanzelf binnen, en reageren leden zonder het dashboard te openen.',
      sections: [
        { h: 'Koppelen zonder tokens', p: 'Voeg de bot toe aan je server en koppel hem met een eenmalige servercode uit het dashboard. Je hoeft geen eigen bot te maken of een token te kopiëren. Daarna kies je de taal en wie de meldingen mag lezen, en maakt de bot zelf een kanaal per onderwerp.' },
        { h: 'Reageren met knoppen en commando’s', p: 'Leden stemmen, bevestigen taken en melden zich voor afspraken met knoppen. Met commando’s plannen ze hulp of een golf, zeggen ze grondstoffen toe of werken ze hun troepen bij. Antwoorden ziet alleen het lid zelf.' },
        { h: 'Herinneringen in je eigen taal', p: 'Wie dat wil, krijgt vlak voor zijn vertrektijd een privébericht met een knop naar de verzamelplaats. De bot spreekt Nederlands, Engels, Duits, Italiaans, Spaans, Turks en Grieks. De leider kiest de taal voor de server, en elk lid kan voor zijn eigen antwoorden een andere kiezen. Schrijft iemand in een andere taal, dan vertaalt hij dat bericht op verzoek, alleen voor wie erom vraagt.' }
      ],
      points: ['Kanalen per onderwerp: verdediging, operaties, agenda, stemmingen en meer', 'Commando’s voor hulp, golven, toezeggingen en troepen', 'Privéherinneringen voor vertrektijden', 'Leest je kanalen en ledenlijst niet'],
      faq: [
        { q: 'Welke rechten heeft de bot nodig?', a: 'Kanalen bekijken en beheren, berichten versturen, links insluiten, bijnamen en rollen beheren, en leden verwijderen. Kanalen beheren gebruikt de bot alleen om op jouw verzoek kanalen aan te maken of te hernoemen. Met bijnamen en rollen beheren krijgen gekoppelde leden hun Travian-naam en een rol voor hun volk; dat kun je uitzetten. Leden verwijderen gebruikt hij alleen als je dat zelf aanzet: wie de alliantie verlaat, gaat dan ook van de server. De bot kan ook rollen voor leden en leiding aanmaken. Een rol met extra rechten deelt hij nooit zelf uit. Beheerdersrechten zijn niet nodig, en de bot leest niet mee in je kanalen. Laat een lid een bericht vertalen, dan krijgt de bot alleen dat ene bericht.' },
        { q: 'Wie mag de server koppelen?', a: 'De leider maakt een servercode in het dashboard. Iemand met het recht Server beheren gebruikt die code in Discord. Een code werkt één keer en 30 minuten lang.' },
        { q: 'Kost de bot extra?', a: 'Nee. De Discord-bot zit in het abonnement van je alliantie, net als alle andere functies.' }
      ]
    },
    en: {
      title: 'Travian Discord bot for your alliance | Allytact',
      description: 'Link your Discord server to Allytact: calls, operations and the daily report in the right channels, and members who respond with buttons and commands.',
      h1: 'The Discord bot for Travian alliances',
      lead: 'Your alliance already talks in Discord. With the Allytact bot, defense calls, operations, polls and the daily report arrive there automatically, and members respond without opening the dashboard.',
      sections: [
        { h: 'Link it without tokens', p: 'Add the bot to your server and link it with a one-time server code from the dashboard. No need to build your own bot or copy a token. Then choose the language and who may read the notifications, and the bot creates a channel for each topic.' },
        { h: 'Respond with buttons and commands', p: 'Members vote, confirm tasks and sign up for events with buttons. With commands they plan help or a wave, pledge resources or update their troops. Replies are visible only to the member.' },
        { h: 'Reminders in your own language', p: 'Anyone who wants can get a private message right before their departure time, with a button to the rally point. The bot speaks English, Dutch, German, Italian, Spanish, Turkish and Greek. The leader picks the language for the server, and every member can choose another one for their own replies. When someone writes in another language, it translates that message on request, only for the member who asks.' }
      ],
      points: ['Channels per topic: defense, operations, calendar, polls and more', 'Commands for help, waves, pledges and troops', 'Private reminders for departure times', 'Does not read your channels or member list'],
      faq: [
        { q: 'Which permissions does the bot need?', a: 'View and manage channels, send messages, embed links, manage nicknames and roles, and kick members. The bot uses Manage Channels only to create or rename channels when you ask for it. Managing nicknames and roles gives linked members their Travian name and a role for their tribe; you can turn that off. It uses Kick Members only if you switch that on yourself: anyone who leaves the alliance then also leaves the server. The bot can also create roles for members and leadership. It never hands out a role with extra permissions itself. No admin rights are needed, and the bot does not read along in your channels. When a member has a message translated, the bot gets only that one message.' },
        { q: 'Who can link the server?', a: 'The leader creates a server code in the dashboard. Someone with the Manage Server permission uses that code in Discord. A code works once, for 30 minutes.' },
        { q: 'Does the bot cost extra?', a: 'No. The Discord bot is part of your alliance’s subscription, like every other feature.' }
      ]
    },
    de: {
      title: 'Travian Discord-Bot für deine Allianz | Allytact',
      description: 'Verknüpfe deinen Discord-Server mit Allytact: Aufrufe, Operationen und Tagesbericht im richtigen Kanal, Mitglieder antworten per Schaltfläche oder Befehl.',
      h1: 'Der Discord-Bot für Travian-Allianzen',
      lead: 'Deine Allianz redet schon auf Discord. Mit dem Allytact-Bot kommen Verteidigungsaufrufe, Operationen, Umfragen und der Tagesbericht automatisch dort an, und Mitglieder reagieren, ohne das Dashboard zu öffnen.',
      sections: [
        { h: 'Verknüpfen ohne Tokens', p: 'Füge den Bot deinem Server hinzu und verknüpfe ihn mit einem einmaligen Servercode aus dem Dashboard. Du musst keinen eigenen Bot bauen und kein Token kopieren. Danach wählst du die Sprache und wer die Meldungen lesen darf, und der Bot legt für jedes Thema einen Kanal an.' },
        { h: 'Reagieren mit Schaltflächen und Befehlen', p: 'Mitglieder stimmen ab, bestätigen Aufgaben und melden sich mit Schaltflächen für Termine an. Mit Befehlen planen sie Hilfe oder eine Welle, sagen Rohstoffe zu oder aktualisieren ihre Truppen. Antworten sieht nur das Mitglied selbst.' },
        { h: 'Erinnerungen in deiner eigenen Sprache', p: 'Wer möchte, bekommt kurz vor seiner Abmarschzeit eine private Nachricht mit einem Knopf zum Versammlungsplatz. Der Bot spricht Deutsch, Englisch, Niederländisch, Italienisch, Spanisch, Türkisch und Griechisch. Der Leiter wählt die Sprache für den Server, und jedes Mitglied kann für seine eigenen Antworten eine andere wählen. Schreibt jemand in einer anderen Sprache, übersetzt er diese Nachricht auf Wunsch, nur für den, der danach fragt.' }
      ],
      points: ['Kanäle pro Thema: Verteidigung, Operationen, Kalender, Umfragen und mehr', 'Befehle für Hilfe, Wellen, Zusagen und Truppen', 'Private Erinnerungen für Abmarschzeiten', 'Liest deine Kanäle und die Mitgliederliste nicht'],
      faq: [
        { q: 'Welche Rechte braucht der Bot?', a: 'Kanäle ansehen und verwalten, Nachrichten senden, Links einbetten, Nicknamen und Rollen verwalten sowie Mitglieder kicken. Kanäle verwalten nutzt der Bot nur, um auf deinen Wunsch Kanäle anzulegen oder umzubenennen. Mit Nicknamen und Rollen verwalten bekommen verknüpfte Mitglieder ihren Travian-Namen und eine Rolle für ihr Volk; das kannst du abschalten. Mitglieder kickt er nur, wenn du das selbst einschaltest: Wer die Allianz verlässt, wird dann auch vom Server entfernt. Der Bot kann auch Rollen für Mitglieder und Führung anlegen. Eine Rolle mit zusätzlichen Rechten vergibt er nie selbst. Adminrechte sind nicht nötig, und der Bot liest in deinen Kanälen nicht mit. Lässt ein Mitglied eine Nachricht übersetzen, bekommt der Bot nur diese eine Nachricht.' },
        { q: 'Wer darf den Server verknüpfen?', a: 'Der Leiter erstellt im Dashboard einen Servercode. Jemand mit dem Recht „Server verwalten“ nutzt diesen Code in Discord. Ein Code gilt einmal und 30 Minuten lang.' },
        { q: 'Kostet der Bot extra?', a: 'Nein. Der Discord-Bot gehört zum Abo deiner Allianz, wie alle anderen Funktionen.' }
      ]
    },
    it: {
      title: 'Bot Discord per Travian e la tua alleanza | Allytact',
      description: 'Collega il tuo server Discord ad Allytact: richieste, operazioni e rapporto giornaliero nei canali giusti, e membri che rispondono con pulsanti e comandi.',
      h1: 'Il bot Discord per le alleanze di Travian',
      lead: 'La tua alleanza parla già su Discord. Con il bot di Allytact, richieste di difesa, operazioni, sondaggi e il rapporto giornaliero arrivano lì da soli, e i membri rispondono senza aprire la dashboard.',
      sections: [
        { h: 'Collegamento senza token', p: 'Aggiungi il bot al tuo server e collegalo con un codice server monouso dalla dashboard. Non serve creare un bot o copiare un token. Poi scegli la lingua e chi può leggere gli avvisi, e il bot crea un canale per ogni argomento.' },
        { h: 'Rispondere con pulsanti e comandi', p: 'I membri votano, confermano compiti e si iscrivono agli appuntamenti con i pulsanti. Con i comandi pianificano aiuti o un’ondata, promettono risorse o aggiornano le truppe. Le risposte le vede solo il membro.' },
        { h: 'Promemoria nella tua lingua', p: 'Chi vuole riceve un messaggio privato poco prima del suo orario di partenza, con un pulsante per il punto di raduno. Il bot parla italiano, inglese, tedesco, olandese, spagnolo, turco e greco. Il capo sceglie la lingua per il server e ogni membro può sceglierne un’altra per le proprie risposte. Se qualcuno scrive in un’altra lingua, traduce quel messaggio su richiesta, solo per chi lo chiede.' }
      ],
      points: ['Canali per argomento: difesa, operazioni, agenda, sondaggi e altro', 'Comandi per aiuti, ondate, promesse e truppe', 'Promemoria privati per gli orari di partenza', 'Non legge i tuoi canali né l’elenco dei membri'],
      faq: [
        { q: 'Quali permessi servono al bot?', a: 'Vedere e gestire i canali, inviare messaggi, incorporare link, gestire soprannomi e ruoli ed espellere membri. Il bot usa Gestisci canali solo per creare o rinominare canali quando lo chiedi tu. Con soprannomi e ruoli i membri collegati ricevono il loro nome Travian e un ruolo per la loro tribù; puoi disattivarlo. Espelle membri solo se lo attivi tu: chi lascia l’alleanza esce allora anche dal server. Il bot può anche creare ruoli per i membri e i capi. Non assegna mai da solo un ruolo con permessi aggiuntivi. Non servono permessi di amministratore e il bot non legge i tuoi canali. Se un membro fa tradurre un messaggio, il bot riceve solo quello.' },
        { q: 'Chi può collegare il server?', a: 'Il capo crea un codice server nella dashboard. Qualcuno con il permesso Gestisci server usa quel codice su Discord. Un codice vale una volta, per 30 minuti.' },
        { q: 'Il bot costa di più?', a: 'No. Il bot Discord è incluso nell’abbonamento dell’alleanza, come tutte le altre funzioni.' }
      ]
    },
    es: {
      title: 'Bot de Discord para Travian y tu alianza | Allytact',
      description: 'Vincula tu servidor de Discord con Allytact: llamadas, operaciones e informe diario en los canales correctos, y miembros que responden con botones y comandos.',
      h1: 'El bot de Discord para alianzas de Travian',
      lead: 'Tu alianza ya habla en Discord. Con el bot de Allytact, las llamadas de defensa, las operaciones, las encuestas y el informe diario llegan allí solos, y los miembros responden sin abrir el panel.',
      sections: [
        { h: 'Vinculación sin tokens', p: 'Añade el bot a tu servidor y vincúlalo con un código de servidor de un solo uso del panel. No hace falta crear tu propio bot ni copiar un token. Después eliges el idioma y quién puede leer los avisos, y el bot crea un canal por tema.' },
        { h: 'Responder con botones y comandos', p: 'Los miembros votan, confirman tareas y se apuntan a eventos con botones. Con comandos planifican ayuda o una oleada, prometen recursos o actualizan sus tropas. Las respuestas solo las ve el propio miembro.' },
        { h: 'Recordatorios en tu propio idioma', p: 'Quien quiera recibe un mensaje privado justo antes de su hora de salida, con un botón al punto de reunión. El bot habla español, inglés, alemán, italiano, neerlandés, turco y griego. El líder elige el idioma del servidor y cada miembro puede elegir otro para sus propias respuestas. Si alguien escribe en otro idioma, traduce ese mensaje a petición, solo para quien lo pide.' }
      ],
      points: ['Canales por tema: defensa, operaciones, agenda, encuestas y más', 'Comandos para ayuda, oleadas, promesas y tropas', 'Recordatorios privados para horas de salida', 'No lee tus canales ni la lista de miembros'],
      faq: [
        { q: '¿Qué permisos necesita el bot?', a: 'Ver y gestionar canales, enviar mensajes, insertar enlaces, gestionar apodos y roles, y expulsar miembros. El bot usa Gestionar canales solo para crear o renombrar canales cuando tú lo pides. Con apodos y roles, los miembros vinculados reciben su nombre de Travian y un rol para su tribu; puedes desactivarlo. Solo expulsa a miembros si tú lo activas: quien deja la alianza sale entonces también del servidor. El bot también puede crear roles para miembros y líderes. Nunca reparte por su cuenta un rol con permisos adicionales. No necesita permisos de administrador y no lee tus canales. Si un miembro pide traducir un mensaje, el bot recibe solo ese mensaje.' },
        { q: '¿Quién puede vincular el servidor?', a: 'El líder crea un código de servidor en el panel. Alguien con el permiso Gestionar servidor usa ese código en Discord. Un código sirve una vez, durante 30 minutos.' },
        { q: '¿El bot cuesta más?', a: 'No. El bot de Discord está incluido en la suscripción de tu alianza, como todas las demás funciones.' }
      ]
    }
  },
  map: {
    nl: {
      title: 'Travian-kaart met inactieven en veroveringen | Allytact',
      description: 'Verken de wereldkaart van Travian Legends per volk of alliantie. Herken dorpen, vind mogelijk inactieve spelers en bekijk veroveringen op de dagkaart.',
      h1: 'De Travian-kaart voor je alliantie',
      lead: 'Wat is er sinds gisteren veranderd rond je hoofddorp? Op de dagelijkse wereldkaart zie je nieuwe dorpen, veroveringen en de groei van spelers in je buurt.',
      sections: [
        { tribes: true, h: 'Zo herken je de acht volken op de wereldkaart', p: 'Zoom in op een dorp. De rode pannendaken horen bij de Romeinen, de ronde joerten bij de Hunnen. Kies bij de kleuren voor ‘Volk’ en klik in de legenda op een volk om zijn dorpen te markeren. De grootte van het dorp geeft een indicatie van het inwonertal.' },
        { h: 'Kleur op relatie, alliantie of activiteit', p: 'Kleur de kaart op jullie diplomatie, op de grootste allianties of op activiteit. Groeiende spelers zijn groen; wie al drie dagen niet groeit, valt rood op. Alliantienamen staan midden in hun gebied.' },
        { h: 'Inactieven en doelwitten vinden', p: 'Filter op inactieve spelers en een minimum aan inwoners, of zoek doelwitten vanaf het dichtstbijzijnde dorp van de alliantie. Zo vind je farms en veroveringsdoelen zonder eindeloos te zoeken.' },
        { h: 'Bereik meten en plekken reserveren', p: 'Toon hoe ver een eenheid komt binnen een aantal uur, meet de afstand tussen twee velden en reserveer plekken voor nieuwe dorpen, zodat leden elkaar niet in de weg zitten.' }
      ],
      points: ['Dagwijzigingen: nieuwe dorpen, veroveringen en verdwenen dorpen', 'Inactieve spelers na drie dagen zonder groei', 'Bereikcirkel per eenheid en afstand meten', 'Kaartbeeld opslaan als afbeelding voor Discord'],
      faq: [
        { q: 'Waar komen de kaartgegevens vandaan?', a: 'Uit map.sql, de openbare dagkaart die Travian voor elke spelwereld publiceert. Allytact haalt die op en vergelijkt hem met de vorige dag. Er is geen spelaccount voor nodig.' },
        { q: 'Hoe weet Allytact wie inactief is?', a: 'Allytact vergelijkt het inwonertal per speler op opeenvolgende dagkaarten. Na drie dagen zonder groei markeert de kaart een speler als mogelijk inactief. De kaart bevat geen inlogtijden.' },
        { q: 'Staan oases en vrije valleien op de kaart?', a: 'Nee, die staan niet in de openbare kaart. Leden kunnen vrije plekken wel zelf markeren en reserveren voor nieuwe dorpen.' }
      ]
    },
    en: {
      title: 'Travian map with inactive players and conquests | Allytact',
      description: 'Explore the Travian Legends world map by tribe or alliance. Recognize villages, find potentially inactive players and track conquests on the daily map.',
      h1: 'The Travian map for your alliance',
      lead: 'What changed around your capital overnight? The daily world map shows new villages, conquests and population growth for nearby players.',
      sections: [
        { tribes: true, h: 'How to spot all eight tribes on the world map', p: 'Zoom in on a village. Look for red tile roofs for the Romans and round yurts for the Huns. Choose Tribe as the colour mode and select a tribe in the legend to highlight its villages. Larger settlements indicate a higher population.' },
        { h: 'Colour by relation, alliance or activity', p: 'Colour the map by your diplomacy, by the largest alliances or by activity. Growing players show green; anyone who has not grown for three days stands out in red. Alliance names sit in the middle of their territory.' },
        { h: 'Find inactive players and targets', p: 'Filter on inactive players and a minimum population, or search for targets from your alliance’s nearest village. That way you find farms and conquest targets without endless searching.' },
        { h: 'Measure reach and reserve spots', p: 'Show how far a unit gets within a number of hours, measure the distance between two tiles and reserve spots for new villages, so members do not get in each other’s way.' }
      ],
      points: ['Daily changes: new villages, conquests and lost villages', 'Inactive players after three days without growth', 'Reach circle per unit and distance measurement', 'Save the map view as an image for Discord'],
      faq: [
        { q: 'Where does the map data come from?', a: 'From map.sql, the public daily map Travian publishes for every game world. Allytact fetches it and compares it with the previous day. No game account is needed.' },
        { q: 'How does Allytact know who is inactive?', a: 'Allytact compares each player’s population across daily maps. Three days without growth flags a player as potentially inactive. The map does not contain login times.' },
        { q: 'Are oases and free valleys on the map?', a: 'No, they are not in the public map. Members can mark free spots themselves and reserve them for new villages.' }
      ]
    },
    de: {
      title: 'Travian-Karte mit Inaktiven und Eroberungen | Allytact',
      description: 'Erkunde die Weltkarte von Travian Legends nach Volk oder Allianz. Erkenne Dörfer, finde möglicherweise Inaktive und verfolge Eroberungen auf der Tageskarte.',
      h1: 'Die Travian-Karte für deine Allianz',
      lead: 'Was hat sich seit gestern rund um dein Hauptdorf verändert? Die tägliche Weltkarte zeigt neue Dörfer, Eroberungen und das Bevölkerungswachstum der Spieler in deiner Nähe.',
      sections: [
        { tribes: true, h: 'So erkennst du die acht Völker auf der Weltkarte', p: 'Zoome auf ein Dorf. Die Römer erkennst du an roten Ziegeldächern, die Hunnen an runden Jurten. Wähle den Farbmodus „Volk“ und klicke auf ein Volk in der Legende, um seine Dörfer hervorzuheben. Größere Siedlungen haben mehr Einwohner.' },
        { h: 'Nach Beziehung, Allianz oder Aktivität färben', p: 'Färbe die Karte nach eurer Diplomatie, nach den größten Allianzen oder nach Aktivität. Wachsende Spieler sind grün; wer seit drei Tagen nicht wächst, fällt rot auf. Allianznamen stehen mitten in ihrem Gebiet.' },
        { h: 'Inaktive und Ziele finden', p: 'Filtere nach inaktiven Spielern und einer Mindestzahl an Einwohnern oder suche Ziele vom nächsten Dorf der Allianz aus. So findest du Farmen und Eroberungsziele ohne endloses Suchen.' },
        { h: 'Reichweite messen und Plätze reservieren', p: 'Zeige, wie weit eine Einheit in einigen Stunden kommt, miss die Entfernung zwischen zwei Feldern und reserviere Plätze für neue Dörfer, damit sich Mitglieder nicht in die Quere kommen.' }
      ],
      points: ['Tagesänderungen: neue Dörfer, Eroberungen und verschwundene Dörfer', 'Inaktive nach drei Tagen ohne Wachstum', 'Reichweitenkreis pro Einheit und Entfernung messen', 'Kartenansicht als Bild für Discord speichern'],
      faq: [
        { q: 'Woher kommen die Kartendaten?', a: 'Aus map.sql, der öffentlichen Tageskarte, die Travian für jede Spielwelt veröffentlicht. Allytact holt sie ab und vergleicht sie mit dem Vortag. Ein Spielkonto ist nicht nötig.' },
        { q: 'Woher weiß Allytact, wer inaktiv ist?', a: 'Allytact vergleicht die Einwohnerzahl jedes Spielers auf den Tageskarten. Nach drei Tagen ohne Wachstum gilt ein Spieler als möglicherweise inaktiv. Die Karte enthält keine Anmeldezeiten.' },
        { q: 'Stehen Oasen und freie Täler auf der Karte?', a: 'Nein, sie sind nicht in der öffentlichen Karte. Mitglieder können freie Plätze aber selbst markieren und für neue Dörfer reservieren.' }
      ]
    },
    it: {
      title: 'Mappa Travian con inattivi e conquiste | Allytact',
      description: 'Esplora la mappa di Travian Legends per tribù o alleanza. Riconosci i villaggi, trova i giocatori potenzialmente inattivi e segui le conquiste del giorno.',
      h1: 'La mappa di Travian per la tua alleanza',
      lead: 'Cosa è cambiato da ieri intorno alla tua capitale? La mappa giornaliera del mondo mostra nuovi villaggi, conquiste e crescita della popolazione dei giocatori vicini.',
      sections: [
        { tribes: true, h: 'Come riconoscere le otto tribù sulla mappa', p: 'Ingrandisci un villaggio. I tetti di tegole rosse indicano i Romani e le iurte rotonde gli Unni. Scegli la modalità di colore «Tribù» e seleziona una tribù nella legenda per evidenziarne i villaggi. Gli insediamenti più grandi indicano più abitanti.' },
        { h: 'Colora per relazione, alleanza o attività', p: 'Colora la mappa secondo la vostra diplomazia, le alleanze più grandi o l’attività. I giocatori in crescita sono verdi; chi non cresce da tre giorni spicca in rosso. I nomi delle alleanze stanno al centro del loro territorio.' },
        { h: 'Trovare inattivi e obiettivi', p: 'Filtra i giocatori inattivi e un minimo di abitanti, o cerca obiettivi a partire dal villaggio dell’alleanza più vicino. Così trovi farm e obiettivi di conquista senza cercare all’infinito.' },
        { h: 'Misurare la portata e riservare posti', p: 'Mostra fin dove arriva un’unità in alcune ore, misura la distanza tra due caselle e riserva posti per nuovi villaggi, così i membri non si ostacolano.' }
      ],
      points: ['Cambiamenti del giorno: nuovi villaggi, conquiste e villaggi scomparsi', 'Giocatori inattivi dopo tre giorni senza crescita', 'Cerchio di portata per unità e misura della distanza', 'Salva la vista della mappa come immagine per Discord'],
      faq: [
        { q: 'Da dove vengono i dati della mappa?', a: 'Da map.sql, la mappa pubblica del giorno che Travian pubblica per ogni mondo. Allytact la scarica e la confronta con il giorno prima. Non serve un account di gioco.' },
        { q: 'Come sa Allytact chi è inattivo?', a: 'Allytact confronta la popolazione di ciascun giocatore sulle mappe giornaliere. Dopo tre giorni senza crescita segnala una possibile inattività. La mappa non contiene gli orari di accesso.' },
        { q: 'Oasi e valli libere sono sulla mappa?', a: 'No, non sono nella mappa pubblica. I membri possono però segnare i posti liberi e riservarli per nuovi villaggi.' }
      ]
    },
    es: {
      title: 'Mapa de Travian con inactivos y conquistas | Allytact',
      description: 'Explora el mapa de Travian Legends por tribu o alianza. Identifica aldeas, encuentra posibles jugadores inactivos y sigue las conquistas diarias.',
      h1: 'El mapa de Travian para tu alianza',
      lead: '¿Qué ha cambiado desde ayer alrededor de tu capital? El mapa diario del mundo muestra aldeas nuevas, conquistas y el crecimiento de la población de los jugadores cercanos.',
      sections: [
        { tribes: true, h: 'Cómo reconocer las ocho tribus en el mapa', p: 'Acerca el mapa a una aldea. Los tejados de tejas rojas identifican a los romanos y las yurtas redondas a los hunos. Elige el modo de color «Tribu» y selecciona una tribu en la leyenda para destacar sus aldeas. Las aldeas más grandes indican una población mayor.' },
        { h: 'Colorea por relación, alianza o actividad', p: 'Colorea el mapa según vuestra diplomacia, las alianzas más grandes o la actividad. Los jugadores que crecen se ven en verde; quien lleva tres días sin crecer destaca en rojo. Los nombres de las alianzas aparecen en el centro de su territorio.' },
        { h: 'Encuentra inactivos y objetivos', p: 'Filtra jugadores inactivos y un mínimo de habitantes, o busca objetivos desde la aldea de la alianza más cercana. Así encuentras granjas y objetivos de conquista sin buscar sin fin.' },
        { h: 'Mide el alcance y reserva sitios', p: 'Muestra hasta dónde llega una unidad en unas horas, mide la distancia entre dos casillas y reserva sitios para nuevas aldeas, para que los miembros no se estorben.' }
      ],
      points: ['Cambios del día: aldeas nuevas, conquistas y aldeas desaparecidas', 'Jugadores inactivos tras tres días sin crecer', 'Círculo de alcance por unidad y medición de distancia', 'Guarda la vista del mapa como imagen para Discord'],
      faq: [
        { q: '¿De dónde vienen los datos del mapa?', a: 'De map.sql, el mapa público diario que Travian publica para cada mundo. Allytact lo descarga y lo compara con el día anterior. No hace falta cuenta de juego.' },
        { q: '¿Cómo sabe Allytact quién está inactivo?', a: 'Allytact compara la población de cada jugador en los mapas diarios. Tras tres días sin crecimiento, lo marca como posiblemente inactivo. El mapa no contiene horarios de inicio de sesión.' },
        { q: '¿Aparecen oasis y valles libres en el mapa?', a: 'No, no están en el mapa público. Los miembros pueden marcar sitios libres y reservarlos para nuevas aldeas.' }
      ]
    }
  },
  coalition: {
    nl: {
      title: 'Travian confederatie: samenwerken als coalitie | Allytact',
      description: 'Werk samen met je confederatie, wing of NAP-partner in Travian Legends: één chat, gedeelde verdedigingsoproepen en gezamenlijke operaties tussen allianties.',
      h1: 'Samenwerken met je confederatie in Travian',
      lead: 'Een confederatie of wing is in Travian vaak net zo belangrijk als je eigen alliantie. Met een coalitie in Allytact plannen jullie samen: één chat, gedeelde hulpvragen en golven die tegelijk landen, terwijl elke alliantie haar eigen hoofdkwartier houdt.',
      sections: [
        { h: 'Eén ruimte voor meerdere allianties', p: 'De leider of diplomaat start een coalitie en nodigt een partner uit met een link die voor één alliantie werkt en een week geldig is. Er passen tot acht allianties in een coalitie, allemaal op dezelfde spelwereld. Elke alliantie bepaalt zelf of al haar leden meedoen of alleen de leiding.' },
        { h: 'Hulp over de grens van je alliantie', p: 'Deel een verdedigingsoproep met één klik. Partners zien het dorp, de aankomst en wat er nog nodig is, en zeggen hulp toe met hun eigen dorpen en troepen. Die hulp telt meteen mee in de dekking van jullie oproep, en de Discord-bot zet de hulpvraag ook in het verdedigingskanaal van de partners.' },
        { h: 'Golven van verschillende allianties tegelijk', p: 'Deel een operatie en laat partners een golf toevoegen op jullie landingstijd. Iedereen ziet zijn eigen vertrektijd en opent de verzamelplaats met het doel ingevuld. Met gedeelde kaartmarkeringen wijzen jullie doelen en gevaren aan en reserveren leden plekken voor nieuwe dorpen.' }
      ],
      points: ['Chat voor iedereen en een kanaal voor de leiding', 'Gedeelde verdedigingsoproepen met hulp van partners', 'Gezamenlijke operaties met één landingstijd', 'Troepenopgaven blijven binnen de eigen alliantie'],
      faq: [
        { q: 'Moet elke alliantie Allytact hebben?', a: 'Ja. Elke alliantie in de coalitie heeft een eigen Allytact-omgeving met een eigen abonnement. Leden blijven gratis, en een coalitie kost niets extra.' },
        { q: 'Wat zien partners van onze alliantie?', a: 'Alleen wat jullie delen: berichten in de coalitiechat, gedeelde oproepen en operaties, en gedeelde kaartmarkeringen. Troepenopgaven, interne hulp, taken en jullie eigen chat blijven privé.' },
        { q: 'Kunnen we een coalitie weer verlaten?', a: 'Ja. De leider of diplomaat verlaat de coalitie met één klik. Jullie gedeelde oproepen, operaties en markeringen verdwijnen dan uit de coalitie. De hoofdalliantie kan ook een partner verwijderen.' }
      ]
    },
    en: {
      title: 'Travian confederacy tool: plan as a coalition | Allytact',
      description: 'Work with your confederacy, wing or NAP partner in Travian Legends: one shared chat, shared defense calls and joint operations across alliances.',
      h1: 'Working with your confederacy in Travian',
      lead: 'In Travian a confederacy or wing often matters as much as your own alliance. With a coalition in Allytact you plan together: one chat, shared help requests and waves that land at once, while each alliance keeps its own headquarters.',
      sections: [
        { h: 'One space for several alliances', p: 'The leader or diplomat starts a coalition and invites a partner with a link that works for one alliance and is valid for a week. Up to eight alliances fit in a coalition, all on the same game world. Each alliance decides whether all its members take part or only its leaders.' },
        { h: 'Help across alliance borders', p: 'Share a defense call with one click. Partners see the village, the arrival and what is still needed, and pledge help from their own villages and troops. That help counts straight away in your call’s coverage, and the Discord bot also posts the request in the partners’ defense channel.' },
        { h: 'Waves from several alliances at once', p: 'Share an operation and let partners add a wave on your landing time. Everyone sees their own departure time and opens the rally point with the target filled in. With shared map marks you point out targets and dangers, and members reserve spots for new villages.' }
      ],
      points: ['A chat for everyone and a channel for leaders', 'Shared defense calls with help from partners', 'Joint operations on one landing time', 'Troop reports stay inside your own alliance'],
      faq: [
        { q: 'Does every alliance need Allytact?', a: 'Yes. Each alliance in the coalition has its own Allytact space with its own subscription. Members stay free, and a coalition costs nothing extra.' },
        { q: 'What do partners see of our alliance?', a: 'Only what you share: messages in the coalition chat, shared calls and operations, and shared map marks. Troop reports, internal help, tasks and your own chat stay private.' },
        { q: 'Can we leave a coalition again?', a: 'Yes. The leader or diplomat leaves the coalition with one click. Your shared calls, operations and marks then disappear from the coalition. The host alliance can also remove a partner.' }
      ]
    },
    de: {
      title: 'Travian Bündnis-Tool: gemeinsam als Koalition | Allytact',
      description: 'Arbeite mit deinem Bündnis, Wing oder NAP-Partner in Travian Legends zusammen: ein Chat, geteilte Verteidigungsaufrufe und gemeinsame Operationen.',
      h1: 'Zusammenarbeit im Bündnis bei Travian',
      lead: 'In Travian ist ein Bündnis oder Wing oft so wichtig wie die eigene Allianz. Mit einer Koalition in Allytact plant ihr gemeinsam: ein Chat, geteilte Hilferufe und Wellen, die zugleich landen, während jede Allianz ihr eigenes Hauptquartier behält.',
      sections: [
        { h: 'Ein Raum für mehrere Allianzen', p: 'Leiter oder Diplomat gründet eine Koalition und lädt einen Partner mit einem Link ein, der für eine Allianz und eine Woche lang gilt. Bis zu acht Allianzen passen in eine Koalition, alle auf derselben Spielwelt. Jede Allianz entscheidet selbst, ob alle Mitglieder mitmachen oder nur die Führung.' },
        { h: 'Hilfe über die Allianzgrenze hinweg', p: 'Teile einen Verteidigungsaufruf mit einem Klick. Partner sehen Dorf, Ankunft und Restbedarf und sagen Hilfe aus ihren eigenen Dörfern und Truppen zu. Diese Hilfe zählt sofort in der Abdeckung eures Aufrufs, und der Discord-Bot postet den Hilferuf auch im Verteidigungskanal der Partner.' },
        { h: 'Wellen mehrerer Allianzen zugleich', p: 'Teile eine Operation und lass Partner eine Welle auf eure Landezeit setzen. Jeder sieht seine eigene Abfahrtszeit und öffnet den Versammlungsplatz mit eingetragenem Ziel. Mit geteilten Kartenmarkierungen zeigt ihr Ziele und Gefahren, und Mitglieder reservieren Plätze für neue Dörfer.' }
      ],
      points: ['Ein Chat für alle und ein Kanal für die Führung', 'Geteilte Verteidigungsaufrufe mit Hilfe von Partnern', 'Gemeinsame Operationen mit einer Landezeit', 'Truppenmeldungen bleiben in der eigenen Allianz'],
      faq: [
        { q: 'Braucht jede Allianz Allytact?', a: 'Ja. Jede Allianz der Koalition hat einen eigenen Allytact-Bereich mit eigenem Abonnement. Mitglieder bleiben kostenlos, und eine Koalition kostet nichts extra.' },
        { q: 'Was sehen Partner von unserer Allianz?', a: 'Nur, was ihr teilt: Nachrichten im Koalitionschat, geteilte Aufrufe und Operationen sowie geteilte Kartenmarkierungen. Truppenmeldungen, interne Hilfe, Aufgaben und euer eigener Chat bleiben privat.' },
        { q: 'Können wir eine Koalition wieder verlassen?', a: 'Ja. Leiter oder Diplomat verlässt die Koalition mit einem Klick. Eure geteilten Aufrufe, Operationen und Markierungen verschwinden dann aus der Koalition. Die Hauptallianz kann auch einen Partner entfernen.' }
      ]
    },
    it: {
      title: 'Confederazione Travian: pianificate in coalizione | Allytact',
      description: 'Collabora con la tua confederazione, wing o partner PNA in Travian Legends: una chat, chiamate di difesa condivise e operazioni congiunte tra alleanze.',
      h1: 'Collaborare con la tua confederazione su Travian',
      lead: 'Su Travian una confederazione o una wing conta spesso quanto la tua alleanza. Con una coalizione in Allytact pianificate insieme: una chat, richieste di aiuto condivise e ondate che arrivano insieme, mentre ogni alleanza mantiene il proprio quartier generale.',
      sections: [
        { h: 'Uno spazio per più alleanze', p: 'Il capo o il diplomatico avvia una coalizione e invita un partner con un link valido per un’alleanza e per una settimana. Una coalizione accoglie fino a otto alleanze, tutte sullo stesso mondo di gioco. Ogni alleanza decide se partecipano tutti i membri o solo i capi.' },
        { h: 'Aiuto oltre i confini dell’alleanza', p: 'Condividi una chiamata di difesa con un clic. I partner vedono il villaggio, l’arrivo e ciò che manca, e impegnano aiuto dai propri villaggi e truppe. Quell’aiuto conta subito nella copertura della vostra chiamata, e il bot Discord pubblica la richiesta anche nel canale difesa dei partner.' },
        { h: 'Ondate di più alleanze insieme', p: 'Condividi un’operazione e lascia che i partner aggiungano un’ondata sul vostro orario di arrivo. Ognuno vede il proprio orario di partenza e apre il punto di raduno con l’obiettivo già inserito. Con i segni condivisi sulla mappa indicate obiettivi e pericoli, e i membri riservano posti per nuovi villaggi.' }
      ],
      points: ['Una chat per tutti e un canale per i capi', 'Chiamate di difesa condivise con l’aiuto dei partner', 'Operazioni congiunte su un unico orario di arrivo', 'I rapporti delle truppe restano nella propria alleanza'],
      faq: [
        { q: 'Ogni alleanza deve avere Allytact?', a: 'Sì. Ogni alleanza della coalizione ha il proprio spazio Allytact con il proprio abbonamento. I membri restano gratuiti e una coalizione non costa nulla in più.' },
        { q: 'Cosa vedono i partner della nostra alleanza?', a: 'Solo ciò che condividete: i messaggi nella chat della coalizione, chiamate e operazioni condivise e i segni condivisi sulla mappa. Rapporti delle truppe, aiuto interno, compiti e la vostra chat restano privati.' },
        { q: 'Possiamo lasciare una coalizione?', a: 'Sì. Il capo o il diplomatico lascia la coalizione con un clic. Le vostre chiamate, operazioni e i vostri segni condivisi spariscono allora dalla coalizione. L’alleanza principale può anche rimuovere un partner.' }
      ]
    },
    es: {
      title: 'Confederación en Travian: planificad en coalición | Allytact',
      description: 'Colabora con tu confederación, wing o socio PNA en Travian Legends: un chat, avisos de defensa compartidos y operaciones conjuntas entre alianzas.',
      h1: 'Colaborar con tu confederación en Travian',
      lead: 'En Travian una confederación o una wing suele importar tanto como tu propia alianza. Con una coalición en Allytact planificáis juntos: un chat, peticiones de ayuda compartidas y oleadas que llegan a la vez, mientras cada alianza mantiene su propio cuartel general.',
      sections: [
        { h: 'Un espacio para varias alianzas', p: 'El líder o el diplomático crea una coalición e invita a un socio con un enlace que sirve para una alianza y durante una semana. En una coalición caben hasta ocho alianzas, todas del mismo mundo. Cada alianza decide si participan todos sus miembros o solo los líderes.' },
        { h: 'Ayuda más allá de tu alianza', p: 'Comparte un aviso de defensa con un clic. Los socios ven la aldea, la llegada y lo que falta, y comprometen ayuda desde sus propias aldeas y tropas. Esa ayuda cuenta al instante en la cobertura de vuestro aviso, y el bot de Discord publica la petición también en el canal de defensa de los socios.' },
        { h: 'Oleadas de varias alianzas a la vez', p: 'Comparte una operación y deja que los socios añadan una oleada a vuestra hora de llegada. Cada uno ve su propia hora de salida y abre el punto de reunión con el objetivo ya puesto. Con las marcas compartidas en el mapa señaláis objetivos y peligros, y los miembros reservan sitios para aldeas nuevas.' }
      ],
      points: ['Un chat para todos y un canal para los líderes', 'Avisos de defensa compartidos con ayuda de los socios', 'Operaciones conjuntas con una sola hora de llegada', 'Los informes de tropas se quedan en tu propia alianza'],
      faq: [
        { q: '¿Cada alianza necesita Allytact?', a: 'Sí. Cada alianza de la coalición tiene su propio espacio de Allytact con su propia suscripción. Los miembros siguen siendo gratis y una coalición no cuesta nada extra.' },
        { q: '¿Qué ven los socios de nuestra alianza?', a: 'Solo lo que compartís: mensajes en el chat de la coalición, avisos y operaciones compartidos y marcas compartidas en el mapa. Informes de tropas, ayuda interna, tareas y vuestro propio chat siguen siendo privados.' },
        { q: '¿Podemos salir de una coalición?', a: 'Sí. El líder o el diplomático sale de la coalición con un clic. Vuestros avisos, operaciones y marcas compartidos desaparecen entonces de la coalición. La alianza principal también puede quitar a un socio.' }
      ]
    }
  }
};
