// Teksten van de rekenhulp, de gebouwnamen en de artefactplanner.
export function registerTools(add) {
  add('nav.tools', 'Rekenhulp', 'Calculators', 'Rechner', 'Calcolatori', 'Calculadoras');
  add('tools.lead', 'Reistijden, tegenaanvallen, oases, cultuurpunten, graan en bouwkosten. Alles rekent in je browser met de speldata van Legends; niets gaat naar het spel.', 'Travel times, counter attacks, oases, culture points, crop and building costs. Everything is calculated in your browser with Legends game data; nothing is sent to the game.', 'Laufzeiten, Gegenangriffe, Oasen, Kulturpunkte, Getreide und Baukosten. Alles wird in deinem Browser mit Legends-Spieldaten berechnet; nichts geht ans Spiel.', 'Tempi di marcia, contrattacchi, oasi, punti cultura, grano e costi di costruzione. Tutto viene calcolato nel browser con i dati di Legends; nulla viene inviato al gioco.', 'Tiempos de viaje, contraataques, oasis, puntos de cultura, cereal y costes de construcción. Todo se calcula en tu navegador con datos de Legends; no se envía nada al juego.');
  add('tools.tab.travel', 'Reistijd', 'Travel time', 'Laufzeit', 'Tempo di marcia', 'Tiempo de viaje');
  add('tools.tab.counter', 'Tegenaanval', 'Counter attack', 'Gegenangriff', 'Contrattacco', 'Contraataque');
  add('tools.tab.cp', 'Cultuurpunten', 'Culture points', 'Kulturpunkte', 'Punti cultura', 'Puntos de cultura');
  add('tools.tab.crop', 'Graanplanner', 'Crop planner', 'Getreideplaner', 'Pianificatore grano', 'Planificador de cereal');
  add('tools.tab.build', 'Bouwkosten', 'Building costs', 'Baukosten', 'Costi di costruzione', 'Costes de construcción');
  add('tools.h.travel', 'Hoe lang onderweg?', 'How long on the way?', 'Wie lange unterwegs?', 'Quanto tempo in marcia?', '¿Cuánto tiempo de viaje?');
  add('tools.h.counter', 'Raak hun leger net na thuiskomst', 'Hit their army just after it gets home', 'Triff ihre Armee kurz nach der Heimkehr', 'Colpisci il loro esercito appena rientrato', 'Golpea a su ejército justo al volver');
  add('tools.h.cp', 'Wanneer je volgende dorp?', 'When is your next village?', 'Wann kommt dein nächstes Dorf?', 'Quando il prossimo villaggio?', '¿Cuándo tu próxima aldea?');
  add('tools.h.crop', 'Wat levert het meeste graan op?', 'What gives the most crop?', 'Was bringt am meisten Getreide?', 'Cosa rende più grano?', '¿Qué da más cereal?');
  add('tools.h.build', 'Wat kost het samen?', 'What does it cost in total?', 'Was kostet es zusammen?', 'Quanto costa in tutto?', '¿Cuánto cuesta en total?');
  add('tools.p.travel', 'Kies een vertrekdorp en een doel. Met een aankomsttijd zie je ook wanneer elke eenheid moet vertrekken.', 'Pick a starting village and a target. With an arrival time you also see when each unit must leave.', 'Wähle ein Startdorf und ein Ziel. Mit einer Ankunftszeit siehst du auch, wann jede Einheit los muss.', 'Scegli un villaggio di partenza e un obiettivo. Con un orario di arrivo vedi anche quando deve partire ogni unità.', 'Elige una aldea de salida y un objetivo. Con una hora de llegada también ves cuándo debe salir cada unidad.');
  add('tools.p.counter', 'Een leger loopt even lang terug als heen. Kies een aanval uit de verdediging of vul hem zelf in.', 'An army walks back as long as it walked out. Pick an attack from defence or fill it in yourself.', 'Eine Armee läuft genauso lange zurück wie hin. Wähle einen Angriff aus der Verteidigung oder trag ihn selbst ein.', 'Un esercito impiega a tornare quanto ad andare. Scegli un attacco dalla difesa o inseriscilo tu.', 'Un ejército tarda en volver lo mismo que en ir. Elige un ataque de la defensa o rellénalo tú.');
  add('tools.p.cp', 'Je cultuurpunten en je productie per dag staan in je residentie of paleis.', 'Your culture points and your production per day are shown in your residence or palace.', 'Kulturpunkte und Produktion pro Tag stehen in deiner Residenz oder deinem Palast.', 'I punti cultura e la produzione giornaliera sono nella residenza o nel palazzo.', 'Los puntos de cultura y la producción diaria aparecen en tu residencia o palacio.');
  add('tools.p.crop', 'Vul de niveaus van je graanakkers in. De planner kiest steeds de uitbreiding die zich het snelst terugverdient.', 'Enter the levels of your croplands. The planner always picks the upgrade that pays for itself fastest.', 'Trag die Stufen deiner Getreidefarmen ein. Der Planer wählt immer den Ausbau, der sich am schnellsten bezahlt macht.', 'Inserisci i livelli dei tuoi campi di grano. Il pianificatore sceglie sempre il potenziamento che si ripaga prima.', 'Introduce los niveles de tus granjas. El planificador elige siempre la mejora que se amortiza antes.');
  add('tools.p.build', 'Kies tot zes gebouwen met hun huidige en gewenste niveau. Het totaal is ook wat je met de NPC-handelaar moet ruilen.', 'Pick up to six buildings with their current and desired level. The total is also what you trade with the NPC merchant.', 'Wähle bis zu sechs Gebäude mit aktueller und gewünschter Stufe. Die Summe ist auch, was du beim NPC-Händler tauschst.', 'Scegli fino a sei edifici con il livello attuale e quello voluto. Il totale è anche ciò che scambi con il mercante NPC.', 'Elige hasta seis edificios con su nivel actual y el deseado. El total es también lo que cambias con el comerciante NPC.');
  add('tools.otherXY', 'Andere coördinaten…', 'Other coordinates…', 'Andere Koordinaten…', 'Altre coordinate…', 'Otras coordenadas…');
  add('tools.from', 'Vertrekdorp', 'Starting village', 'Startdorf', 'Villaggio di partenza', 'Aldea de salida');
  add('tools.fromXY', 'Of coördinaten', 'Or coordinates', 'Oder Koordinaten', 'Oppure coordinate', 'O coordenadas');
  add('tools.to', 'Doel', 'Target', 'Ziel', 'Obiettivo', 'Objetivo');
  add('tools.ts', 'Toernooiveld', 'Tournament square', 'Turnierplatz', 'Piazza del torneo', 'Plaza de torneos');
  add('tools.boots', 'Laarzen held', 'Hero boots', 'Heldenstiefel', 'Stivali dell’eroe', 'Botas del héroe');
  add('tools.artefact', 'Snelheidsartefact', 'Speed artefact', 'Tempo-Artefakt', 'Artefatto velocità', 'Artefacto de velocidad');
  add('tools.arrive', 'Aankomst (optioneel)', 'Arrival (optional)', 'Ankunft (optional)', 'Arrivo (facoltativo)', 'Llegada (opcional)');
  add('tools.serverTime', 'Servertijd', 'Server time', 'Serverzeit', 'Ora del server', 'Hora del servidor');
  add('tools.fromCall', 'Uit een verdedigingsoproep', 'From a defence call', 'Aus einem Verteidigungsaufruf', 'Da una richiesta di difesa', 'De una llamada de defensa');
  add('tools.pickCall', 'Kies een oproep…', 'Pick a call…', 'Aufruf wählen…', 'Scegli una richiesta…', 'Elige una llamada…');
  add('tools.enemyXY', 'Dorp van de aanvaller', 'Attacker’s village', 'Dorf des Angreifers', 'Villaggio dell’attaccante', 'Aldea del atacante');
  add('tools.targetXY', 'Aangevallen dorp', 'Attacked village', 'Angegriffenes Dorf', 'Villaggio attaccato', 'Aldea atacada');
  add('tools.landing', 'Aankomst van de aanval', 'Arrival of the attack', 'Ankunft des Angriffs', 'Arrivo dell’attacco', 'Llegada del ataque');
  add('tools.enemyTribe', 'Volk van de aanvaller', 'Attacker’s tribe', 'Volk des Angreifers', 'Popolo dell’attaccante', 'Pueblo del atacante');
  add('tools.enemyUnit', 'Traagste eenheid', 'Slowest unit', 'Langsamste Einheit', 'Unità più lenta', 'Unidad más lenta');
  add('tools.enemyUnitHint', 'Kies de eenheid die past bij de looptijd van de aanval.', 'Pick the unit that matches the attack’s travel time.', 'Wähle die Einheit, die zur Laufzeit des Angriffs passt.', 'Scegli l’unità che corrisponde al tempo di marcia dell’attacco.', 'Elige la unidad que encaja con el tiempo de viaje del ataque.');
  add('tools.enemyTs', 'Toernooiveld aanvaller', 'Attacker’s tournament square', 'Turnierplatz Angreifer', 'Piazza del torneo attaccante', 'Plaza de torneos del atacante');
  add('tools.myVillage', 'Jouw vertrekdorp', 'Your starting village', 'Dein Startdorf', 'Il tuo villaggio di partenza', 'Tu aldea de salida');
  add('tools.myTs', 'Jouw toernooiveld', 'Your tournament square', 'Dein Turnierplatz', 'La tua piazza del torneo', 'Tu plaza de torneos');
  add('tools.offset', 'Seconden na thuiskomst', 'Seconds after return', 'Sekunden nach Heimkehr', 'Secondi dopo il rientro', 'Segundos tras el regreso');
  add('tools.offsetHint', 'Een paar seconden marge vangt kleine verschillen op.', 'A few seconds of margin absorbs small differences.', 'Ein paar Sekunden Puffer fangen kleine Abweichungen auf.', 'Qualche secondo di margine assorbe piccole differenze.', 'Unos segundos de margen absorben pequeñas diferencias.');
  add('tools.villagesNow', 'Dorpen nu', 'Villages now', 'Dörfer jetzt', 'Villaggi ora', 'Aldeas ahora');
  add('tools.cpNow', 'Cultuurpunten nu', 'Culture points now', 'Kulturpunkte jetzt', 'Punti cultura ora', 'Puntos de cultura ahora');
  add('tools.cpDay', 'Productie per dag', 'Production per day', 'Produktion pro Tag', 'Produzione al giorno', 'Producción por día');
  add('tools.cpDayHint', 'Tel punten uit feesten op bij je punten van nu.', 'Add points from celebrations to your current points.', 'Punkte aus Festen rechnest du zu den aktuellen Punkten.', 'Aggiungi i punti delle feste ai punti attuali.', 'Suma los puntos de las celebraciones a los actuales.');
  add('tools.speed', 'Wereldsnelheid', 'World speed', 'Weltgeschwindigkeit', 'Velocità del mondo', 'Velocidad del mundo');
  add('tools.cropLevels', 'Niveaus van je graanakkers', 'Levels of your croplands', 'Stufen deiner Getreidefarmen', 'Livelli dei tuoi campi di grano', 'Niveles de tus granjas');
  add('tools.cropLevelsHint', 'Eén getal per akker, bijvoorbeeld 5 5 4 4 3 3. Een graandorp heeft er 9 of 15.', 'One number per field, e.g. 5 5 4 4 3 3. A crop village has 9 or 15.', 'Eine Zahl pro Feld, z. B. 5 5 4 4 3 3. Ein Getreidedorf hat 9 oder 15.', 'Un numero per campo, ad esempio 5 5 4 4 3 3. Un villaggio a grano ne ha 9 o 15.', 'Un número por granja, por ejemplo 5 5 4 4 3 3. Una aldea de cereal tiene 9 o 15.');
  add('tools.oasis', 'Oasebonus graan', 'Oasis crop bonus', 'Oasenbonus Getreide', 'Bonus oasi grano', 'Bonus de oasis de cereal');
  add('tools.capital', 'Hoofddorp (akkers boven niveau 10)', 'Capital (fields above level 10)', 'Hauptdorf (Felder über Stufe 10)', 'Capitale (campi oltre il livello 10)', 'Capital (granjas por encima del nivel 10)');
  add('tools.building', 'Gebouw', 'Building', 'Gebäude', 'Edificio', 'Edificio');
  add('tools.fromLevel', 'Van niveau', 'From level', 'Von Stufe', 'Dal livello', 'Desde nivel');
  add('tools.toLevel', 'Naar niveau', 'To level', 'Bis Stufe', 'Al livello', 'Hasta nivel');
  add('tools.needXY', 'Vul een vertrekdorp en een doel in als x|y.', 'Enter a starting village and a target as x|y.', 'Gib Startdorf und Ziel als x|y ein.', 'Inserisci villaggio di partenza e obiettivo come x|y.', 'Introduce aldea de salida y objetivo como x|y.');
  add('tools.distLine', 'Van {from} naar {to}: {d} velden.', 'From {from} to {to}: {d} fields.', 'Von {from} nach {to}: {d} Felder.', 'Da {from} a {to}: {d} campi.', 'De {from} a {to}: {d} casillas.');
  add('tools.unit', 'Eenheid', 'Unit', 'Einheit', 'Unità', 'Unidad');
  add('tools.fieldsH', 'Velden/uur', 'Fields/hour', 'Felder/Std.', 'Campi/ora', 'Casillas/hora');
  add('tools.counterNeed', 'Vul het dorp van de aanvaller, het aangevallen dorp en de aankomst in.', 'Enter the attacker’s village, the attacked village and the arrival.', 'Gib Dorf des Angreifers, angegriffenes Dorf und Ankunft ein.', 'Inserisci il villaggio dell’attaccante, quello attaccato e l’arrivo.', 'Introduce la aldea del atacante, la aldea atacada y la llegada.');
  add('tools.counterHome', 'Met {unit} loopt de aanval {trip}: vertrokken om {sent}, thuis om {home} in {xy}.', 'With {unit} the attack travels {trip}: left at {sent}, home at {home} in {xy}.', 'Mit {unit} läuft der Angriff {trip}: los um {sent}, zu Hause um {home} in {xy}.', 'Con {unit} l’attacco impiega {trip}: partito alle {sent}, a casa alle {home} in {xy}.', 'Con {unit} el ataque tarda {trip}: salió a las {sent}, en casa a las {home} en {xy}.');
  add('tools.pickMine', 'Kies je vertrekdorp om je vertrektijden te zien.', 'Pick your starting village to see your departure times.', 'Wähle dein Startdorf, um deine Abmarschzeiten zu sehen.', 'Scegli il villaggio di partenza per vedere gli orari di partenza.', 'Elige tu aldea de salida para ver tus horas de salida.');
  add('tools.counterNote', 'Een held met laarzen, een ander toernooiveld of een snelheidsartefact verandert de terugweg. Controleer de looptijd in het spel.', 'A hero with boots, a different tournament square or a speed artefact changes the way back. Check the travel time in the game.', 'Ein Held mit Stiefeln, ein anderer Turnierplatz oder ein Tempo-Artefakt ändert den Rückweg. Prüfe die Laufzeit im Spiel.', 'Un eroe con stivali, un’altra piazza del torneo o un artefatto velocità cambiano il ritorno. Controlla il tempo di marcia nel gioco.', 'Un héroe con botas, otra plaza de torneos o un artefacto de velocidad cambian la vuelta. Comprueba el tiempo de viaje en el juego.');
  add('tools.counterOp', 'Plan als operatie', 'Plan as operation', 'Als Operation planen', 'Pianifica come operazione', 'Planificar como operación');
  add('tools.counterName', 'Tegenaanval', 'Counter attack', 'Gegenangriff', 'Contrattacco', 'Contraataque');
  add('tools.village', 'Dorp', 'Village', 'Dorf', 'Villaggio', 'Aldea');
  add('tools.villageN', 'Dorp {n}', 'Village {n}', 'Dorf {n}', 'Villaggio {n}', 'Aldea {n}');
  add('tools.cpNeeded', 'Nodig', 'Needed', 'Benötigt', 'Necessari', 'Necesarios');
  add('tools.cpLeft', 'Nog te gaan', 'Still to go', 'Fehlen noch', 'Mancano', 'Faltan');
  add('tools.cpWhen', 'Klaar op', 'Ready on', 'Fertig am', 'Pronto il', 'Listo el');
  add('tools.cpReady', 'Klaar', 'Ready', 'Bereit', 'Pronto', 'Listo');
  add('tools.inDays', 'over {n} dagen', 'in {n} days', 'in {n} Tagen', 'tra {n} giorni', 'en {n} días');
  add('tools.cpNoProd', 'Vul je productie in', 'Enter your production', 'Produktion eintragen', 'Inserisci la produzione', 'Introduce tu producción');
  add('tools.cpEstimate', '* Op deze snelheid is het getal een schatting. Het spel toont het precieze getal in je residentie of paleis.', '* At this speed the number is an estimate. The game shows the exact number in your residence or palace.', '* Bei dieser Geschwindigkeit ist die Zahl eine Schätzung. Das Spiel zeigt die genaue Zahl in Residenz oder Palast.', '* A questa velocità il numero è una stima. Il gioco mostra il numero esatto nella residenza o nel palazzo.', '* A esta velocidad la cifra es una estimación. El juego muestra la cifra exacta en tu residencia o palacio.');
  add('tools.cpNote', 'Daarnaast heb je een kolonistenplek nodig: residentie niveau 10 of 20, of paleis niveau 10, 15 of 20.', 'You also need a settler slot: residence level 10 or 20, or palace level 10, 15 or 20.', 'Außerdem brauchst du einen Siedlerplatz: Residenz Stufe 10 oder 20 oder Palast Stufe 10, 15 oder 20.', 'Serve anche uno slot per coloni: residenza livello 10 o 20, oppure palazzo livello 10, 15 o 20.', 'Además necesitas un hueco de colonos: residencia nivel 10 o 20, o palacio nivel 10, 15 o 20.');
  add('tools.cropNeed', 'Vul minstens één niveau in.', 'Enter at least one level.', 'Gib mindestens eine Stufe ein.', 'Inserisci almeno un livello.', 'Introduce al menos un nivel.');
  add('tools.cropNow', 'Nu: {n} graan per uur ({base} uit akkers, +{bonus}% bonus), zonder graanverbruik.', 'Now: {n} crop per hour ({base} from fields, +{bonus}% bonus), before crop upkeep.', 'Jetzt: {n} Getreide pro Stunde ({base} aus Feldern, +{bonus}% Bonus), ohne Verbrauch.', 'Ora: {n} grano all’ora ({base} dai campi, +{bonus}% bonus), senza consumo.', 'Ahora: {n} de cereal por hora ({base} de granjas, +{bonus}% de bonus), sin consumo.');
  add('tools.cost', 'Kosten', 'Cost', 'Kosten', 'Costo', 'Coste');
  add('tools.gain', 'Graan/uur erbij', 'Crop/hour gained', 'Getreide/Std. mehr', 'Grano/ora in più', 'Cereal/hora extra');
  add('tools.payback', 'Terugverdiend in', 'Pays back in', 'Amortisiert in', 'Si ripaga in', 'Se amortiza en');
  add('tools.after', 'Daarna per uur', 'Per hour after', 'Danach pro Stunde', 'Dopo, all’ora', 'Después, por hora');
  add('tools.levelN', 'niveau {n}', 'level {n}', 'Stufe {n}', 'livello {n}', 'nivel {n}');
  add('tools.cropDone', 'Alles staat op het hoogste niveau.', 'Everything is at the highest level.', 'Alles ist auf der höchsten Stufe.', 'Tutto è al livello massimo.', 'Todo está al nivel máximo.');
  add('tools.cropNote', 'Terugverdientijd: totale kosten gedeeld door het extra graan per uur. Bouwtijd, held en Plus-bonus tellen niet mee.', 'Payback time: total cost divided by the extra crop per hour. Build time, hero and Plus bonus are not included.', 'Amortisation: Gesamtkosten geteilt durch das zusätzliche Getreide pro Stunde. Bauzeit, Held und Plus-Bonus zählen nicht mit.', 'Tempo di rientro: costo totale diviso per il grano extra all’ora. Tempo di costruzione, eroe e bonus Plus non contano.', 'Tiempo de amortización: coste total dividido entre el cereal extra por hora. No cuentan el tiempo de obra, el héroe ni el bonus Plus.');
  add('tools.buildNeed', 'Kies een gebouw en een hoger doelniveau.', 'Pick a building and a higher target level.', 'Wähle ein Gebäude und eine höhere Zielstufe.', 'Scegli un edificio e un livello obiettivo più alto.', 'Elige un edificio y un nivel objetivo más alto.');
  add('tools.levels', 'Niveaus', 'Levels', 'Stufen', 'Livelli', 'Niveles');
  add('tools.npc', 'NPC-totaal', 'NPC total', 'NPC-Summe', 'Totale NPC', 'Total NPC');
  add('tools.total', 'Totaal', 'Total', 'Summe', 'Totale', 'Total');
  add('tools.buildNote', 'Kosten van gewone Legends-werelden. Het NPC-totaal is de som van hout, klei, ijzer en graan.', 'Costs of regular Legends worlds. The NPC total is the sum of wood, clay, iron and crop.', 'Kosten normaler Legends-Welten. Die NPC-Summe ist die Summe aus Holz, Lehm, Eisen und Getreide.', 'Costi dei mondi Legends normali. Il totale NPC è la somma di legno, argilla, ferro e grano.', 'Costes de los mundos normales de Legends. El total NPC es la suma de madera, barro, hierro y cereal.');

  const B = [
    ['woodcutter', 'Houthakker', 'Woodcutter', 'Holzfäller', 'Taglialegna', 'Leñador'],
    ['claypit', 'Klei-afgraving', 'Clay Pit', 'Lehmgrube', 'Pozzo d’argilla', 'Barrera'],
    ['ironmine', 'IJzermijn', 'Iron Mine', 'Eisenmine', 'Miniera di ferro', 'Mina de hierro'],
    ['cropland', 'Graanakker', 'Cropland', 'Getreidefarm', 'Campo di grano', 'Granja'],
    ['sawmill', 'Zaagmolen', 'Sawmill', 'Sägewerk', 'Segheria', 'Serrería'],
    ['brickyard', 'Steenbakkerij', 'Brickyard', 'Lehmbrennerei', 'Fornace', 'Ladrillar'],
    ['foundry', 'IJzergieterij', 'Iron Foundry', 'Eisengießerei', 'Fonderia', 'Fundición'],
    ['grainmill', 'Korenmolen', 'Grain Mill', 'Getreidemühle', 'Mulino', 'Molino'],
    ['bakery', 'Bakkerij', 'Bakery', 'Bäckerei', 'Panificio', 'Panadería'],
    ['warehouse', 'Pakhuis', 'Warehouse', 'Rohstofflager', 'Magazzino', 'Almacén'],
    ['granary', 'Graansilo', 'Granary', 'Kornspeicher', 'Granaio', 'Granero'],
    ['smithy', 'Smederij', 'Smithy', 'Schmiede', 'Fabbro', 'Herrería'],
    ['tournament', 'Toernooiveld', 'Tournament Square', 'Turnierplatz', 'Piazza del torneo', 'Plaza de torneos'],
    ['main', 'Hoofdgebouw', 'Main Building', 'Hauptgebäude', 'Edificio principale', 'Edificio principal'],
    ['rally', 'Verzamelplaats', 'Rally Point', 'Versammlungsplatz', 'Punto di raduno', 'Plaza de reuniones'],
    ['market', 'Marktplaats', 'Marketplace', 'Marktplatz', 'Mercato', 'Mercado'],
    ['embassy', 'Ambassade', 'Embassy', 'Botschaft', 'Ambasciata', 'Embajada'],
    ['barracks', 'Barakken', 'Barracks', 'Kaserne', 'Caserma', 'Cuartel'],
    ['stable', 'Stal', 'Stable', 'Stall', 'Scuderia', 'Establo'],
    ['workshop', 'Werkplaats', 'Workshop', 'Werkstatt', 'Officina', 'Taller'],
    ['academy', 'Academie', 'Academy', 'Akademie', 'Accademia', 'Academia'],
    ['cranny', 'Schuilplaats', 'Cranny', 'Versteck', 'Deposito segreto', 'Escondite'],
    ['townhall', 'Raadhuis', 'Town Hall', 'Rathaus', 'Municipio', 'Ayuntamiento'],
    ['residence', 'Residentie', 'Residence', 'Residenz', 'Residenza', 'Residencia'],
    ['palace', 'Paleis', 'Palace', 'Palast', 'Castello', 'Palacio'],
    ['treasury', 'Schatkamer', 'Treasury', 'Schatzkammer', 'Camera del tesoro', 'Tesoro'],
    ['tradeoffice', 'Handelskantoor', 'Trade Office', 'Handelskontor', 'Ufficio commerciale', 'Oficina de comercio'],
    ['greatbarracks', 'Grote barakken', 'Great Barracks', 'Große Kaserne', 'Grande caserma', 'Cuartel grande'],
    ['greatstable', 'Grote stal', 'Great Stable', 'Großer Stall', 'Grande scuderia', 'Establo grande'],
    ['citywall', 'Stadsmuur', 'City Wall', 'Stadtmauer', 'Mura cittadine', 'Muralla'],
    ['earthwall', 'Aarden wal', 'Earth Wall', 'Erdwall', 'Terrapieno', 'Terraplén'],
    ['palisade', 'Palissade', 'Palisade', 'Palisade', 'Palizzata', 'Empalizada'],
    ['stonemason', 'Steenhouwerij', 'Stonemason’s Lodge', 'Steinmetz', 'Scalpellino', 'Cantero'],
    ['brewery', 'Brouwerij', 'Brewery', 'Brauerei', 'Birrificio', 'Cervecería'],
    ['trapper', 'Vallenzetter', 'Trapper', 'Fallensteller', 'Trappolatore', 'Trampero'],
    ['heromansion', 'Heldenhof', 'Hero’s Mansion', 'Heldenhof', 'Dimora dell’eroe', 'Hogar del héroe'],
    ['greatwarehouse', 'Groot pakhuis', 'Great Warehouse', 'Großes Rohstofflager', 'Grande magazzino', 'Almacén grande'],
    ['greatgranary', 'Grote graansilo', 'Great Granary', 'Großer Kornspeicher', 'Grande granaio', 'Granero grande'],
    ['horsetrough', 'Paardendrinkplaats', 'Horse Drinking Trough', 'Pferdetränke', 'Abbeveratoio', 'Abrevadero'],
    ['wonder', 'Wereldwonder', 'Wonder of the World', 'Weltwunder', 'Meraviglia del mondo', 'Maravilla del mundo']
  ];
  for (const [k, ...names] of B) add('bld.' + k, ...names);
}

// Artefactplanner en de labels van de nieuwe lijsten.
export function registerArtefacts(add) {
  add('labels.watch', 'Volglijst', 'Watchlist', 'Beobachtung', 'Da seguire', 'Seguimiento');
  add('labels.artefacts', 'Artefact', 'Artefact', 'Artefakt', 'Artefatto', 'Artefacto');
  add('artsize.klein', 'Klein', 'Small', 'Klein', 'Piccolo', 'Pequeño');
  add('artsize.groot', 'Groot', 'Large', 'Groß', 'Grande', 'Grande');
  add('artsize.uniek', 'Uniek', 'Unique', 'Einzigartig', 'Unico', 'Único');
  add('arteff.bouw', 'Bouwmeester (stevigere gebouwen)', 'Architect (sturdier buildings)', 'Baumeister (stabilere Gebäude)', 'Architetto (edifici più solidi)', 'Arquitecto (edificios más sólidos)');
  add('arteff.snelheid', 'Snelheid van troepen', 'Troop speed', 'Truppentempo', 'Velocità delle truppe', 'Velocidad de tropas');
  add('arteff.oog', 'Arendsogen (verkenning)', 'Eagle eyes (scouting)', 'Adleraugen (Spähen)', 'Occhi d’aquila (esplorazione)', 'Ojos de águila (espionaje)');
  add('arteff.graan', 'Minder graanverbruik', 'Lower crop upkeep', 'Weniger Getreideverbrauch', 'Meno consumo di grano', 'Menos consumo de cereal');
  add('arteff.training', 'Snellere training', 'Faster training', 'Schnellere Ausbildung', 'Addestramento più rapido', 'Entrenamiento más rápido');
  add('arteff.opslag', 'Opslagplannen', 'Storage plans', 'Lagerpläne', 'Piani di magazzino', 'Planos de almacén');
  add('arteff.verwarring', 'Verwarring (schuilplaats en katapulten)', 'Confusion (cranny and catapults)', 'Verwirrung (Versteck und Katapulte)', 'Confusione (deposito e catapulte)', 'Confusión (escondite y catapultas)');
  add('arteff.dwaas', 'Dwaas artefact', 'Fool’s artefact', 'Narrenartefakt', 'Artefatto dello stolto', 'Artefacto del loco');
  add('arteff.plan', 'Bouwplan wereldwonder', 'Wonder of the World plan', 'Bauplan Weltwunder', 'Progetto della meraviglia', 'Plano de la maravilla');
  add('artstat.open', 'Nog niet gepland', 'Not planned yet', 'Noch nicht geplant', 'Non ancora pianificato', 'Aún sin planificar');
  add('artstat.gepland', 'Gepland', 'Planned', 'Geplant', 'Pianificato', 'Planificado');
  add('artstat.veroverd', 'Van ons', 'Ours', 'Unser', 'Nostro', 'Nuestro');
  add('art.title', 'Artefacten', 'Artefacts', 'Artefakte', 'Artefatti', 'Artefactos');
  add('art.lead', 'Houd bij waar artefacten liggen, wie van ons het dichtst bij zit en wie de verovering voorbereidt. Plan de aanval daarna als operatie.', 'Keep track of where artefacts are, who of us is closest and who prepares the capture. Then plan the attack as an operation.', 'Halte fest, wo Artefakte liegen, wer von uns am nächsten ist und wer die Eroberung vorbereitet. Plane den Angriff danach als Operation.', 'Tieni traccia di dove sono gli artefatti, chi di noi è più vicino e chi prepara la conquista. Poi pianifica l’attacco come operazione.', 'Lleva el control de dónde están los artefactos, quién de los nuestros está más cerca y quién prepara la captura. Después planifica el ataque como operación.');
  add('art.paste', 'Lijst plakken', 'Paste list', 'Liste einfügen', 'Incolla lista', 'Pegar lista');
  add('art.new', 'Artefact toevoegen', 'Add artefact', 'Artefakt hinzufügen', 'Aggiungi artefatto', 'Añadir artefacto');
  add('art.edit', 'Artefact bewerken', 'Edit artefact', 'Artefakt bearbeiten', 'Modifica artefatto', 'Editar artefacto');
  add('art.one', 'Artefact', 'Artefact', 'Artefakt', 'Artefatto', 'Artefacto');
  add('art.village', 'Dorp', 'Village', 'Dorf', 'Villaggio', 'Aldea');
  add('art.closest', 'Dichtst bij', 'Closest', 'Am nächsten', 'Più vicino', 'Más cerca');
  add('art.who', 'Wie verovert', 'Who captures', 'Wer erobert', 'Chi conquista', 'Quién captura');
  add('art.nobody', 'Nog niemand', 'Nobody yet', 'Noch niemand', 'Ancora nessuno', 'Nadie aún');
  add('art.plan', 'Plan aanval', 'Plan attack', 'Angriff planen', 'Pianifica attacco', 'Planificar ataque');
  add('art.fields', '{n} velden', '{n} fields', '{n} Felder', '{n} campi', '{n} casillas');
  add('art.noVillage', 'Niet op de dagkaart', 'Not on the daily map', 'Nicht auf der Tageskarte', 'Non sulla mappa giornaliera', 'No está en el mapa diario');
  add('art.emptyH', 'Nog geen artefacten', 'No artefacts yet', 'Noch keine Artefakte', 'Ancora nessun artefatto', 'Aún no hay artefactos');
  add('art.emptyP', 'Plak de lijst uit je schatkamer of voeg een artefact met de hand toe.', 'Paste the list from your treasury or add an artefact by hand.', 'Füge die Liste aus deiner Schatzkammer ein oder trag ein Artefakt von Hand ein.', 'Incolla la lista dalla camera del tesoro o aggiungi un artefatto a mano.', 'Pega la lista de tu tesoro o añade un artefacto a mano.');
  add('art.natars', 'Natarendorpen dicht bij ons', 'Natar villages close to us', 'Natarendörfer in unserer Nähe', 'Villaggi Natar vicino a noi', 'Aldeas natares cerca de nosotros');
  add('art.natarsP', 'daar verschijnen de artefacten', 'that is where artefacts appear', 'dort erscheinen die Artefakte', 'lì compaiono gli artefatti', 'ahí aparecen los artefactos');
  add('art.add', 'Toevoegen', 'Add', 'Hinzufügen', 'Aggiungi', 'Añadir');
  add('art.rule', 'Voor een klein artefact heb je een schatkamer op niveau 10 nodig, voor een groot of uniek artefact niveau 20. Je held gaat mee met een gewone aanval. Dat doe je zelf in het spel.', 'A small artefact needs a treasury at level 10, a large or unique one level 20. Your hero joins a normal attack. You do that yourself in the game.', 'Für ein kleines Artefakt brauchst du eine Schatzkammer auf Stufe 10, für ein großes oder einzigartiges Stufe 20. Dein Held geht bei einem normalen Angriff mit. Das machst du selbst im Spiel.', 'Per un artefatto piccolo serve una camera del tesoro al livello 10, per uno grande o unico il livello 20. L’eroe partecipa a un attacco normale. Lo fai tu nel gioco.', 'Para un artefacto pequeño necesitas un tesoro de nivel 10; para uno grande o único, nivel 20. Tu héroe va en un ataque normal. Eso lo haces tú en el juego.');
  add('art.name', 'Naam van het artefact', 'Artefact name', 'Name des Artefakts', 'Nome dell’artefatto', 'Nombre del artefacto');
  add('art.namePh', 'Bijvoorbeeld de laarzen van de titanen', 'For example the titan boots', 'Zum Beispiel die Titanenstiefel', 'Per esempio gli stivali del titano', 'Por ejemplo las botas del titán');
  add('art.size', 'Grootte', 'Size', 'Größe', 'Dimensione', 'Tamaño');
  add('art.effect', 'Werking', 'Effect', 'Wirkung', 'Effetto', 'Efecto');
  add('art.saved', 'Artefact opgeslagen.', 'Artefact saved.', 'Artefakt gespeichert.', 'Artefatto salvato.', 'Artefacto guardado.');
  add('art.import', 'Toevoegen', 'Add', 'Hinzufügen', 'Aggiungi', 'Añadir');
  add('art.pasteHint', 'Kopieer de lijst met artefacten uit je schatkamer en plak hem hier. Elke regel met coördinaten wordt een artefact; grootte en werking pas je daarna aan.', 'Copy the artefact list from your treasury and paste it here. Every line with coordinates becomes an artefact; adjust size and effect afterwards.', 'Kopiere die Artefaktliste aus deiner Schatzkammer und füge sie hier ein. Jede Zeile mit Koordinaten wird ein Artefakt; Größe und Wirkung passt du danach an.', 'Copia la lista degli artefatti dalla camera del tesoro e incollala qui. Ogni riga con coordinate diventa un artefatto; dimensione ed effetto li sistemi dopo.', 'Copia la lista de artefactos de tu tesoro y pégala aquí. Cada línea con coordenadas se convierte en un artefacto; el tamaño y el efecto los ajustas después.');
  add('art.pasteLabel', 'Lijst uit de schatkamer', 'List from the treasury', 'Liste aus der Schatzkammer', 'Lista dalla camera del tesoro', 'Lista del tesoro');
  add('art.found', '{n} dorpen met coördinaten gevonden.', '{n} villages with coordinates found.', '{n} Dörfer mit Koordinaten gefunden.', '{n} villaggi con coordinate trovati.', '{n} aldeas con coordenadas encontradas.');
  add('art.noneFound', 'Geen nieuwe regels met coördinaten gevonden.', 'No new lines with coordinates found.', 'Keine neuen Zeilen mit Koordinaten gefunden.', 'Nessuna nuova riga con coordinate trovata.', 'No se encontraron líneas nuevas con coordenadas.');
  add('art.imported', '{n} artefacten toegevoegd.', '{n} artefacts added.', '{n} Artefakte hinzugefügt.', '{n} artefatti aggiunti.', '{n} artefactos añadidos.');
}
