// Een losse, vluchtige oefenwereld. Geen kaartdownload, geen database of accounts van de echte alliantie.
import { PLAYABLE, troopFields, UNIT_CLASS, dist, estimateTrip, travelSec, units, defensePoints } from './public/calc.js';
import { viewer, createCoalition, joinCoalition, act } from './cloud/coalition.mjs';
import { worldTotals } from './world.mjs';
function sampleUnits(tribe, i) {
  const u = Array(10).fill(0), cls = UNIT_CLASS[tribe] || [];
  const find = role => cls.findIndex(c => c === role);
  const inf = find('inf'), cav = find('cav'), atk = find('atk'), scout = find('scout');
  if (inf >= 0) u[inf] = 280 + 25 * i;
  if (cav >= 0) u[cav] = 70 + 15 * i;
  else if (atk >= 0) u[atk] += 70 + 15 * i;
  if (atk >= 0) u[atk] += 460 - 12 * i;
  if (scout >= 0) u[scout] = 15 + i;
  if (i % 3 === 1) { u[6] = 40 + 10 * i; u[7] = 25 + 5 * i; }
  if (i === 1) u[8] = 3;
  if (i === 5) u[8] = 1;
  return u;
}
// Teksten van de oefenwereld per taal. Namen van spelers en de meeste dorpen zijn overal gelijk.
const TEXT = {
  nl: {spotNote:'Twee graanoases van 50% ernaast.',natar:'Natarenvesting',sitNote:'Bouw eerst de graanschuur in Noordwal.',artBoots:'Laarzen van de titanen',artEyes:'Ogen van de havik',artNote:'Schatkamer niveau 10 staat klaar in Vindobona.',watchNote:'Viel Luna twee keer aan deze week.',sup:'Artefact in Lugdunum',supNote:'Elke dag graan voor de verdedigers rond het artefact.',intelNote:'Muur hersteld na onze laatste aanval.',
    village:'Dorp',player:'Speler',field:'Veldzicht',north:'Noordwal',fort:'Het Fort',valley:'Vallei',tower:'Zwarte Toren',source:'Lokale oefenwereld',
    note:'Graag hulp tot na de derde golf.',help:'450 Druideruiters',op:'Operatie Dageraad',op2:'Operatie Nachtval',op2Note:'Muur is niveau 14 tot 18. Neem katapulten pas vanaf de tweede golf mee.',reason:'Uitbouw ambassade',
    annTitle:'Nachtwacht in het westen',annBody:'Geef vóór vanavond door wie de wacht kan overnemen. Zet ook je sitter in je profiel.',
    task:'Werk je troepenaantallen bij',taskNote:'Eén opgave per dorp.',goal:'Samen naar 25 dorpen',bonus:'Handel · niveau 1',
    event:'Alliantieraad',place:'Alliantiechat',eventNote:'Bespreking van het westfront en nieuwe dorpen.',
    poll:'Waar stichten we de volgende dorpen?',options:['Noordwest','Zuidwest','Rond de hoofdstad'],
    q:'Wie kan er vanavond bij de raad zijn?',a:'Ik ben erbij. Ik zet de laatste aantallen klaar.',lead:'Laten we de verdeling van de nachtwacht afstemmen.'},
  en: {spotNote:'Two 50% crop oases next to it.',natar:'Natar stronghold',sitNote:'Build the granary in Northwall first.',artBoots:'Boots of the titans',artEyes:'Eyes of the hawk',artNote:'Treasury level 10 is ready in Vindobona.',watchNote:'Attacked Luna twice this week.',sup:'Artifact in Lugdunum',supNote:'Crop every day for the defenders around the artifact.',intelNote:'Wall rebuilt after our last attack.',
    village:'Village',player:'Player',field:'Fieldview',north:'Northwall',fort:'The Fort',valley:'Valley',tower:'Black Tower',source:'Local practice world',
    note:'Please help until after the third wave.',help:'450 Druidriders',op:'Operation Dawn',op2:'Operation Nightfall',op2Note:'The wall is level 14 to 18. Only bring catapults from the second wave on.',reason:'Embassy upgrade',
    annTitle:'Night watch in the west',annBody:'Before tonight, tell us who can take over the watch. Also add your sitter to your profile.',
    task:'Update your troop counts',taskNote:'One report per village.',goal:'Together to 25 villages',bonus:'Trade · level 1',
    event:'Alliance council',place:'Alliance chat',eventNote:'Discussing the western front and new villages.',
    poll:'Where do we settle our next villages?',options:['North-west','South-west','Around the capital'],
    q:'Who can make the council tonight?',a:'I’ll be there. I’ll have the latest numbers ready.',lead:'Let’s agree on how we split the night watch.'},
  de: {spotNote:'Zwei Getreideoasen mit 50 % daneben.',natar:'Natarenfeste',sitNote:'Baue zuerst den Kornspeicher in Nordwall aus.',artBoots:'Stiefel der Titanen',artEyes:'Augen des Falken',artNote:'Schatzkammer Stufe 10 steht in Vindobona bereit.',watchNote:'Hat Luna diese Woche zweimal angegriffen.',sup:'Artefakt in Lugdunum',supNote:'Jeden Tag Getreide für die Verteidiger am Artefakt.',intelNote:'Mauer nach unserem letzten Angriff wieder aufgebaut.',
    village:'Dorf',player:'Spieler',field:'Feldblick',north:'Nordwall',fort:'Die Feste',valley:'Tal',tower:'Schwarzer Turm',source:'Lokale Übungswelt',
    note:'Bitte helft bis nach der dritten Welle.',help:'450 Druidenreiter',op:'Operation Morgenrot',op2:'Operation Nachtfall',op2Note:'Der Wall hat Stufe 14 bis 18. Nimm Katapulte erst ab der zweiten Welle mit.',reason:'Ausbau der Botschaft',
    annTitle:'Nachtwache im Westen',annBody:'Sagt bis heute Abend, wer die Wache übernehmen kann. Tragt auch euren Sitter im Profil ein.',
    task:'Aktualisiere deine Truppenzahlen',taskNote:'Eine Meldung pro Dorf.',goal:'Gemeinsam zu 25 Dörfern',bonus:'Handel · Stufe 1',
    event:'Allianzrat',place:'Allianzchat',eventNote:'Besprechung der Westfront und neuer Dörfer.',
    poll:'Wo gründen wir die nächsten Dörfer?',options:['Nordwesten','Südwesten','Rund um die Hauptstadt'],
    q:'Wer kann heute Abend beim Rat sein?',a:'Ich bin dabei. Ich bereite die neuesten Zahlen vor.',lead:'Lasst uns die Einteilung der Nachtwache abstimmen.'},
  it: {spotNote:'Accanto ci sono due oasi di grano al 50%.',natar:'Roccaforte Natar',sitNote:'Costruisci prima il granaio a Muronord.',artBoots:'Stivali dei titani',artEyes:'Occhi del falco',artNote:'Camera del tesoro livello 10 pronta a Vindobona.',watchNote:'Ha attaccato Luna due volte questa settimana.',sup:'Artefatto a Lugdunum',supNote:'Grano ogni giorno per i difensori intorno all’artefatto.',intelNote:'Mura ricostruite dopo il nostro ultimo attacco.',
    village:'Villaggio',player:'Giocatore',field:'Vistacampo',north:'Muronord',fort:'Il Forte',valley:'Valle',tower:'Torre Nera',source:'Mondo di prova locale',
    note:'Aiutateci fino a dopo la terza ondata.',help:'450 Cavalieri druidi',op:'Operazione Aurora',op2:'Operazione Crepuscolo',op2Note:'Il muro è al livello 14-18. Porta le catapulte solo dalla seconda ondata.',reason:'Potenziamento ambasciata',
    annTitle:'Guardia notturna a ovest',annBody:'Entro stasera dite chi può prendere il turno di guardia. Inserite anche il vostro sitter nel profilo.',
    task:'Aggiorna il numero delle tue truppe',taskNote:'Un rapporto per villaggio.',goal:'Insieme a 25 villaggi',bonus:'Commercio · livello 1',
    event:'Consiglio dell’alleanza',place:'Chat dell’alleanza',eventNote:'Discussione sul fronte ovest e sui nuovi villaggi.',
    poll:'Dove fondiamo i prossimi villaggi?',options:['Nord-ovest','Sud-ovest','Intorno alla capitale'],
    q:'Chi può esserci stasera al consiglio?',a:'Ci sono. Preparo gli ultimi numeri.',lead:'Mettiamoci d’accordo sui turni della guardia notturna.'},
  es: {spotNote:'Al lado hay dos oasis de cereal del 50 %.',natar:'Fortaleza natar',sitNote:'Construye primero el granero de Muronorte.',artBoots:'Botas de los titanes',artEyes:'Ojos del halcón',artNote:'El tesoro de nivel 10 está listo en Vindobona.',watchNote:'Atacó a Luna dos veces esta semana.',sup:'Artefacto en Lugdunum',supNote:'Cereal cada día para los defensores del artefacto.',intelNote:'Muralla reconstruida tras nuestro último ataque.',
    village:'Aldea',player:'Jugador',field:'Vistacampo',north:'Muronorte',fort:'El Fuerte',valley:'Valle',tower:'Torre Negra',source:'Mundo de práctica local',
    note:'Ayudad hasta después de la tercera oleada, por favor.',help:'450 Jinetes druidas',op:'Operación Alba',op2:'Operación Ocaso',op2Note:'La muralla está en nivel 14 a 18. Lleva catapultas solo a partir de la segunda oleada.',reason:'Ampliación de la embajada',
    annTitle:'Guardia nocturna en el oeste',annBody:'Antes de esta noche, decid quién puede relevar la guardia. Poned también a vuestro sitter en el perfil.',
    task:'Actualiza tus cifras de tropas',taskNote:'Un parte por aldea.',goal:'Juntos a 25 aldeas',bonus:'Comercio · nivel 1',
    event:'Consejo de la alianza',place:'Chat de la alianza',eventNote:'Repaso del frente oeste y de las aldeas nuevas.',
    poll:'¿Dónde fundamos las próximas aldeas?',options:['Noroeste','Suroeste','Alrededor de la capital'],
    q:'¿Quién puede estar esta noche en el consejo?',a:'Yo estaré. Preparo las últimas cifras.',lead:'Pongámonos de acuerdo en el reparto de la guardia nocturna.'}
};
// Het eindspel in de oefenwereld: een wereldwonderdorp, wie wat doet, een overdracht en een afgeronde operatie.
// Privéberichten in de demo: vraag, antwoord, nieuwe vraag, melding over graan en een bedankje.
const DMS = {
  nl: ['Kan ik morgen een dorp stichten op (9|-5)? Of wil jij die plek?', 'Neem hem maar, ik ga naar het zuiden.', 'Top! Kan iemand tot zondag op mijn verdediging letten?', 'Bij (10|-10) is het graan bijna op. Kun jij iets sturen?', 'Dank je, 5.000 is onderweg.'],
  en: ['Can I settle at (9|-5) tomorrow? Or do you want that spot?', 'Go ahead, I’m heading south.', 'Great! Can someone watch my defence until Sunday?', 'The crop at (10|-10) is almost gone. Can you send some?', 'Thanks, 5,000 is on its way.'],
  de: ['Kann ich morgen bei (9|-5) siedeln? Oder willst du den Platz?', 'Nimm ihn ruhig, ich gehe nach Süden.', 'Super! Kann jemand bis Sonntag auf meine Verteidigung achten?', 'Bei (10|-10) ist das Getreide fast leer. Kannst du etwas schicken?', 'Danke, 5.000 sind unterwegs.'],
  it: ['Posso fondare domani a (9|-5)? O vuoi tu quel posto?', 'Prendilo pure, io vado a sud.', 'Ottimo! Qualcuno può controllare la mia difesa fino a domenica?', 'A (10|-10) il grano è quasi finito. Puoi mandarne un po’?', 'Grazie, 5.000 sono in arrivo.'],
  es: ['¿Puedo fundar mañana en (9|-5)? ¿O quieres tú ese sitio?', 'Quédatelo, yo voy hacia el sur.', '¡Genial! ¿Puede alguien vigilar mi defensa hasta el domingo?', 'En (10|-10) casi no queda cereal. ¿Puedes enviar algo?', 'Gracias, 5.000 van en camino.']
};
const END = {
  nl: {ww:'Ons Wereldwonder',wwNote:'Bouwrollen eerst naar Aurelia.',guard:'Blijft tot het einde.',shift:'Let ook op het wonder.',art:'Sikkel van overvloed',hand:'Torin breekt zaterdag de schatkamer af.',jobs:['Bouwvolgorde en bouwrollen','Verdediging van het wonder','Graanrooster bijhouden','Diensten vullen'],op:'Avondstorm',good:'Alle katapulten landden binnen vier seconden.',better:'Volgende keer de nepaanvallen tien minuten eerder.',coal:['Graan voor het wonder','Verdediging ’s nachts','Contact met RAV']},
  en: {ww:'Our World Wonder',wwNote:'Send building plans to Aurelia first.',guard:'Stays until the end.',shift:'Keep an eye on the Wonder too.',art:'Sickle of plenty',hand:'Torin demolishes the treasury on Saturday.',jobs:['Build order and building plans','Defence of the Wonder','Keep the crop schedule','Fill the shifts'],op:'Evening storm',good:'All catapults landed within four seconds.',better:'Send the fakes ten minutes earlier next time.',coal:['Crop for the Wonder','Defence at night','Contact with RAV']},
  de: {ww:'Unser Weltwunder',wwNote:'Baupläne zuerst an Aurelia.',guard:'Bleibt bis zum Ende.',shift:'Achte auch auf das Wunder.',art:'Sichel des Überflusses',hand:'Torin reißt die Schatzkammer am Samstag ab.',jobs:['Baureihenfolge und Baupläne','Verteidigung des Wunders','Getreideplan pflegen','Schichten besetzen'],op:'Abendsturm',good:'Alle Katapulte trafen innerhalb von vier Sekunden ein.',better:'Die Fakes nächstes Mal zehn Minuten früher.',coal:['Getreide für das Wunder','Verteidigung nachts','Kontakt zu RAV']},
  it: {ww:'La nostra meraviglia',wwNote:'I progetti prima ad Aurelia.',guard:'Resta fino alla fine.',shift:'Controlla anche la meraviglia.',art:'Falce dell’abbondanza',hand:'Torin demolisce la camera del tesoro sabato.',jobs:['Ordine di costruzione e progetti','Difesa della meraviglia','Gestire il calendario del grano','Coprire i turni'],op:'Tempesta serale',good:'Tutte le catapulte sono arrivate entro quattro secondi.',better:'La prossima volta i finti dieci minuti prima.',coal:['Grano per la meraviglia','Difesa notturna','Contatto con RAV']},
  es: {ww:'Nuestra maravilla',wwNote:'Los planos primero a Aurelia.',guard:'Se queda hasta el final.',shift:'Vigila también la maravilla.',art:'Hoz de la abundancia',hand:'Torin derriba la cámara del tesoro el sábado.',jobs:['Orden de construcción y planos','Defensa de la maravilla','Llevar el horario de cereal','Cubrir los turnos'],op:'Tormenta nocturna',good:'Todas las catapultas llegaron en cuatro segundos.',better:'La próxima vez, los falsos diez minutos antes.',coal:['Cereal para la maravilla','Defensa nocturna','Contacto con RAV']}
};
export function seedDemo(put, lang = 'nl') {
  const T = TEXT[lang] || TEXT.nl, E = END[lang] || END.nl;
  const now = Date.now(), min = 60000, hour = 60*min, day = 24*hour;
  const date = delta => new Date(now + day*delta).toISOString().slice(0,10);
  const add = (col,id,data,by='lea',age=hour) => put(col,id,{by,at:now-age,...data});
  const villages = [], growth = {};
  const roster = [
    ['lea','Aurelia','leider',1,12,-7,'Castrum'],
    ['max','Maximus','aanvalsleider',2,14,-4,'Vindobona'],
    ['ida','Iduna','verdedigingsleider',3,10,-10,'Lugdunum'],
    ['finn','Fenna','diplomaat',6,18,-5,'Thebe'],
    ['luna','Luna','lid',3,8,-2,T.field],
    ['cor','Corvus','lid',1,11,0,'Ardea'],
    ['rik','Ragnar','lid',2,21,-11,T.north],
    ['mira','Mira','lid',6,4,-9,'Memphis'],
    ['tor','Torin','lid',7,6,-14,T.fort],
    ['zev','Zephyr','lid',1,15,-9,'Aquila'],
    ['mar','Marit','lid',3,15,-13,T.valley],
    ['ser','Seren','lid',8,9,-6,'Mistra']
  ];
  add('settings','alliance',{name:'Legio Aurea',tag:'LEG',aid:7,embassy:6,founded:true,worldSpeed:1,tzOffset:0,checklist:{emb3:true,name:true,found:true,code:true,rights:true,rules:true}});
  for (const [i,[id,name,role,tribe,x,y,vName]] of roster.entries()) {
    const uid = 200 + i, pop = 876-23*i;
    add('members',id,{name,uid,role,tribe,approved:true,status:i===6?'vakantie':'actief',activeHours:['17–22','07–10, 18–23','07–23'][i%3],lastSeen:now-(i<4?i*min:i*hour),joined:now-(30-i)*day},id,30*day);
    villages.push([x,y,tribe,100+i,vName,uid,name,7,'LEG',pop,1]);
    if (i<8) villages.push([x+1,y+1,tribe,150+i,vName+' II',uid,name,7,'LEG',420-i*35,0]);
    growth[uid] = {d1:i===6?0:45-i,still:i===6?3:0};
    if (i<9) add('troops','tr'+id,{memberId:id,x,y,vName,available:i!==6,...troopFields(tribe,sampleUnits(tribe,i),{crop:4400+i*100})},id,i*7*hour);
  }
  add('members','nieuw',{name:'Octavia',role:'lid',approved:false,joined:now,lastSeen:now,status:'actief'},'nieuw');
  let n = 235;
  const random = () => (n = (n*16807)%2147483647)/2147483647;
  for (let i=0;i<550;i++) {
    const x = Math.floor(random()*95)-35, y = Math.floor(random()*95)-54;
    if (villages.some(v => v[0]===x && v[1]===y) || (x===18 && y===-6)) continue;
    const tag = ['RAV','NOVA','SOL','','',''][i%6];
    villages.push([x,y,PLAYABLE[i%PLAYABLE.length],300+i,T.village+' '+i,1000+i,T.player+' '+i,tag?11+i%6:0,tag,Math.floor(random()*1050),1]);
    // Een deel van de spelers groeit, een deel ligt al dagen stil: zo heeft de doelwittenzoeker iets te tonen.
    if (i%4===0) growth[1000+i]={d1:0,still:3+i%5};
    else if (i%4===1) growth[1000+i]={d1:4+i%25,still:0};
  }
  villages.push([18,-6,2,900,T.tower,900,'Raven',11,'RAV',850,1]);
  // Natarendorpen: daar verschijnen de artefacten.
  for (const [i,[x,y]] of [[25,-3],[-4,-27],[33,-18]].entries()) if (!villages.some(v => v[0]===x && v[1]===y)) villages.push([x,y,5,950+i,T.natar+(i?' '+(i+1):''),1,'Natars',0,'',640-i*40,0]);
  for (const [i,tag] of ['RAV','NOVA','SOL'].entries()) add('diplo','dip'+i,{tag,aid:11+i,status:['vijand','bondgenoot','nap'][i],contact:['Raven','Felix','Helios'][i],since:date(-5),review:date(3+i)},'finn');
  add('defense','alarm',{memberId:'luna',x:8,y:-2,vName:T.field,attacker:'Raven',ax:18,ay:-6,arrival:now+84*min,kind:'echt',waves:3,need:'beide',needDef:120000,vs:'inf',needCrop:6500,status:'open',note:T.note},'luna',8*min);
  add('defense_resp','hulp',{callId:'alarm',memberId:'ida',fx:10,fy:-10,fromName:'Lugdunum',unit:'Druideruiter',speed:16,troops:T.help,units:450,defInf:51750,defCav:24750,crop:0,sent:true,sendAt:now-3*min,eta:now+28*min},'ida',3*min);
  // Nog twee aanvallen tegelijk: een tweede golf op Luna en een op Marit. Zo is er iets te verdelen in de War Room.
  add('defense','alarm2',{memberId:'luna',x:8,y:-2,vName:T.field,attacker:'Raven',ax:18,ay:-6,arrival:now+96*min,kind:'onbekend',waves:1,need:'def',needDef:35000,vs:'inf',status:'open',note:''},'luna',6*min);
  add('defense','dal',{memberId:'mar',x:15,y:-13,vName:T.valley,attacker:'Raven',ax:18,ay:-6,arrival:now+165*min,kind:'onbekend',waves:2,need:'def',needDef:60000,vs:'cav',status:'open',note:''},'mar',5*min);
  const guard = [0,300,0,0,0,0,0,0,0,0], [unit,speed] = units(6)[1], trip = Math.round(travelSec(dist({x:18,y:-5},{x:15,y:-13}),speed)*1000);
  add('orders','vraag',{callId:'dal',memberId:'finn',to:'finn',fromName:'Thebe',fx:18,fy:-5,unit,speed,ts:0,units:300,...defensePoints(6,guard),...Object.fromEntries(guard.map((n,i) => ['u'+(i+1),n])),sendAt:now+165*min-trip-min,eta:now+164*min,note:'',status:'open'},'ida',4*min);
  add('ops','zon',{name:T.op,tx:18,ty:-6,target:T.tower,landing:now+4*hour,kind:'mix',status:'gepland'},'max');
  add('ops_part','golf',{opId:'zon',memberId:'lea',fromName:'Castrum',fx:12,fy:-7,unit:'Vuurkatapult',speed:3,wave:'kata',offset:2,sent:false});
  // Een geheime operatie met twee echte doelen en twee nepdoelen in de dorpen van Raven. Lea moet haar golf nog bevestigen.
  const foes = villages.filter(v => v[8]==='RAV' && !(v[0]===18 && v[1]===-6)).sort((a,b) => dist({x:14,y:-6},{x:a[0],y:a[1]})-dist({x:14,y:-6},{x:b[0],y:b[1]})).slice(0,4);
  const strike = Date.parse(date(1)+'T20:30:00Z');
  const waves = [
    ['nw1',0,'max',7,'opruimen',0,true],['nw2',0,'lea',7,'kata',2,false],['nw3',0,'lea',7,'kata',3,false],
    ['nw4',1,'zev',6,'opruimen',0,true],['nw5',1,'cor',7,'kata',4,false],
    ['nw6',2,'finn',6,'nep',0,true],['nw7',3,'luna',7,'nep',0,false]
  ].map(([id,target,who,slow,wave,offset,ready]) => { const m = roster.find(r => r[0]===who), [unit,speed] = units(m[3])[slow]; return {id,target,who,data:{opId:'nacht'+target,memberId:who,fromName:m[6],fx:m[4],fy:m[5],unit,speed,ts:0,wave,offset,troops:'',sent:false,secret:true,...(ready?{ready:true,readyAt:now-20*min}:{})}}; });
  for (const [i,v] of foes.entries()) add('ops','nacht'+i,{name:T.op2,tx:v[0],ty:v[1],target:v[6]+' – '+v[4],landing:strike,kind:i<2?'echt':'nep',note:T.op2Note,status:'gepland',group:'nachtval',secret:true,
    crew:[...new Set(waves.filter(w => w.target===i).map(w => w.who))].sort(),...(i===1?{out:[{who:'tor',wave:'kata',fx:6,fy:-14,fromName:T.fort,at:now-50*min}]}:{})},'max',2*hour);
  for (const w of waves) add('ops_part',w.id,w.data,'max',90*min);
  add('plans','noord',{name:T.north,x:25,y:-3,landing:now+5*hour,players:['lea','luna'],
    departures:[{who:'max',fx:14,fy:-4,exact:4750,sent:false}]},'max');
  const farms = villages.filter(v => !v[7] && growth[v[5]]?.still >= 3).slice(0,3);
  if (farms.length === 3) {
    const rows = Array.from({length:18},(_,i) => [...farms[i%3].slice(0,2),
      [390,120,0][i%3],400,i%3===2?165:0,now-(i*7+1)*hour,i%3===2?'loss':'win']);
    add('farms','west',{name:'Castrum',rows});
  }
  add('heroes','raven1',{player:'Raven',uid:900,seen:now-4*hour,level:25,xp:32640,equipment:'I'},'luna',4*hour);
  add('heroes','raven2',{player:'Raven',uid:900,seen:now-5*min,level:25,xp:32720,equipment:'II'},'luna',5*min);
  add('resreq','graan',{vName:'Thebe',x:18,y:-5,wood:3000,clay:2000,iron:0,crop:1000,reason:T.reason,deadline:now+8*hour,status:'open'},'finn');
  // Ragnar zoekt nog iemand. Voor Luna heeft Corvus zich opgegeven; Luna moet Corvus nog instellen in Travian.
  add('sitters','vakantie',{memberId:'rik',start:now+3*hour,end:now+75*hour,duties:['watch','build','crop'],note:T.sitNote,status:'open'},'rik',2*hour);
  add('sitters','weekend',{memberId:'luna',start:now+30*hour,end:now+78*hour,duties:['watch','raid'],status:'open',sitter:'cor',takenAt:now-hour,placed:false},'luna',5*hour);
  // Nieuwe dorpen: kolonisten onderweg, twee claims, een verlopen claim en een vrije tip, telkens op een lege plek.
  const empty = (x,y) => { while (villages.some(v => v[0]===x && v[1]===y)) x++; return {x,y}; };
  add('claims','kolmax',{...empty(17,-2),type:'9c',for:'max',until:now+5*day,takenAt:now-2*day,sent:true,eta:now+95*min,fromName:'Vindobona',fx:14,fy:-4},'max',2*day);
  add('claims','kolluna',{...empty(5,-4),type:'15c',for:'luna',until:now+20*hour,takenAt:now-6*day},'luna',6*day);
  add('claims','kolmira',{...empty(3,-12),type:'normaal',for:'mira',until:now+4*day,takenAt:now-3*day},'mira',3*day);
  add('claims','koltor',{...empty(7,-18),type:'9c',for:'tor',until:now-day,takenAt:now-8*day},'tor',8*day);
  add('claims','koltip',{...empty(12,-15),type:'15c',note:T.spotNote,for:''},'ida',5*hour);
  add('respledge','belofte',{reqId:'graan',wood:2000,memberId:'max',sent:true},'max');
  // Inlichtingen over het doel van de operatie, en het leger dat Luna aanviel.
  add('intel','verkenning',{x:18,y:-6,vName:T.tower,player:'Raven',uid:900,tribe:2,kind:'scout',side:'home',seen:now-3*hour,u1:640,u2:1200,u3:0,u4:40,u5:180,u6:0,u7:0,u8:0,u9:0,u10:0,hero:1,extra:300,wall:14,wood:8200,clay:7600,iron:5400,crop:12900,note:T.intelNote},'zev',3*hour);
  add('intel','aanvaller',{x:18,y:-6,vName:T.tower,player:'Raven',uid:900,tribe:2,kind:'battle',side:'army',seen:now-26*hour,u1:2400,u2:0,u3:800,u4:0,u5:0,u6:120,u7:60,u8:0,u9:0,u10:0,hero:1},'luna',26*hour);
  // Vaste bevoorrading van een artefactdorp met handelsroutes.
  add('supply','artefact',{name:T.sup,x:10,y:-10,vName:'Lugdunum',kind:'artifact',status:'actief',wood:0,clay:0,iron:0,crop:150000,note:T.supNote,
    provisionBy:'ida',provision:{at:now-10*min,stock:12400,max:80000,net:-6600,buffer:3000,incoming:[
      {arrival:now+24*min,player:'Maximus',crop:6000},{arrival:now+3*hour,player:'Fenna',crop:4000}]}},'ida',2*day);
  add('supply_route','route1',{supplyId:'artefact',memberId:'max',fromName:'Vindobona',fx:14,fy:-4,wood:0,clay:0,iron:0,crop:6000,hour:6,minute:0,times:2,every:4,mode:'deliver',active:true},'max',day);
  add('supply_route','route2',{supplyId:'artefact',memberId:'finn',fromName:'Thebe',fx:18,fy:-5,wood:0,clay:0,iron:0,crop:4000,hour:8,minute:30,times:1,every:6,mode:'send',active:false},'finn',5*hour);
  // Het Wereldwonder: een krappe graanvoorraad, zodat de simulatie en het rooster iets te zeggen hebben.
  const ww = empty(2,-3), crop = {wood:0,clay:0,iron:0};
  add('supply','wonder',{name:E.ww,...ww,vName:'WW',kind:'ww',status:'actief',...crop,crop:480000,level:34,levelGoal:100,levelAt:now-3*hour,note:E.wwNote,
    provisionBy:'ida',provision:{at:now-25*min,stock:148000,max:400000,net:-17500,buffer:40000,incoming:[{arrival:now+50*min,player:'Seren',crop:15000}]}},'ida',6*day);
  for (const [id,who,from,fx,fy,amount,hour_,minute,every,active] of [['wwroute1','mira','Memphis',4,-9,45000,2,0,8,true],['wwroute2','luna',T.field,8,-2,40000,5,30,12,true],
    ['wwroute3','cor','Ardea',11,0,60000,14,15,24,true],['wwroute4','lea','Castrum',12,-7,50000,21,45,24,false]])
    add('supply_route',id,{supplyId:'wonder',memberId:who,fromName:from,fx,fy,...crop,crop:amount,hour:hour_,minute,times:1,every,mode:'deliver',active},who,2*day);
  add('garrison','wwida',{supplyId:'wonder',memberId:'ida',fromName:'Lugdunum',fx:10,fy:-10,units:4200,u1:4200,crop:4200,defInf:168000,defCav:210000,status:'aanwezig',arrivedAt:now-2*day,note:E.guard},'ida',3*day);
  add('garrison','wwtor',{supplyId:'wonder',memberId:'tor',fromName:T.fort,fx:6,fy:-14,units:1800,crop:1800,defInf:63000,defCav:108000,status:'aanwezig',arrivedAt:now-day},'tor',2*day);
  add('garrison','wwluna',{supplyId:'wonder',memberId:'luna',fromName:T.field,fx:8,fy:-2,units:1500,u1:1500,crop:1500,defInf:60000,defCav:75000,status:'gepland',from:now+5*hour},'luna',4*hour);
  // Nachtwacht: wie nu waakt, de komende nachten en een dienst waar nog niemand voor staat.
  const whole = Math.floor(now/hour)*hour;
  for (const [id,start,length,seats,who] of [['wacht0',whole-hour,3,2,['cor']],['wacht1',whole+2*hour,3,2,['max','luna']],['wacht2',whole+5*hour,3,2,['mira']],['wacht3',whole+8*hour,3,2,[]],['wacht4',whole+26*hour,3,2,['ida']],['wacht5',whole+29*hour,3,2,[]]]) {
    add('shifts',id,{start,end:start+length*hour,seats,...(id==='wacht1'?{note:E.shift}:{})},'ida',2*day);
    for (const m of who) add('shift_in',id+m,{shiftId:id,memberId:m},m,day);
  }
  E.jobs.forEach((title,i) => add('jobs','taak'+i,{title,area:['bouw','verdediging','graan','nachtwacht'][i],memberId:['lea','ida','finn',null][i],backup:['Maximus','Torin','',''][i],note:''},'lea',(5-i)*day));
  add('artefacts','sikkel',{name:E.art,size:'klein',effect:'graan',x:6,y:-14,vName:T.fort,player:'Torin',status:'veroverd',assignee:'tor',note:''},'max',9*day);
  add('handovers','sikkel',{artefactId:'sikkel',memberId:'luna',fromWho:'Torin',x:8,y:-2,landing:now+38*hour,status:'gepland',checks:['treasury','space'],note:E.hand},'max',7*hour);
  add('reviews','storm',{key:'storm',result:'gelukt',good:E.good,better:E.better,lossOwn:1840,lossFoe:5210,facts:{name:E.op,landing:now-6*day,secret:false,kinds:['echt','nep'],targets:[[18,-6,'Raven'],[21,-4,'']],waves:14,sent:13,ready:12,back:1,drilled:8,sharp:7,people:{max:[6,6],zev:[4,4],lea:[4,3]}}},'max',5*day);
  add('announcements','nieuws',{title:T.annTitle,body:T.annBody,pinned:true},'ida',28*min);
  add('tasks','taak',{title:T.task,assignee:'iedereen',due:date(1),note:T.taskNote});
  add('goals','doel',{title:T.goal,metric:'villages',target:25,deadline:date(5)});
  add('goals','bonus',{title:T.bonus,metric:'donation',target:1200000,current:516000,deadline:date(8)});
  add('donations','gift',{memberId:'finn',goalId:'bonus',amount:42000},'finn');
  add('events','raad',{title:T.event,start:now+6*hour,end:now+7*hour,location:T.place,note:T.eventNote});
  add('polls','keuze',{title:T.poll,options:T.options,deadline:now+day},'finn');
  for (const id of ['ida','max','luna','finn']) {
    for (const [topic,targetId,choice] of [['events','raad','yes'],['polls','keuze',id==='ida'?T.options[1]:T.options[0]],['tasks','taak','done'],['announcements','nieuws','read']]) {
      add('responses',topic+id,{topic,targetId,memberId:id,round:1,choice},id,15*min);
    }
  }
  add('messages','vraag',{body:T.q,channel:'alliantie'},'finn',23*min);
  add('messages','antwoord',{body:T.a,channel:'alliantie'},'max',12*min);
  add('messages','leiding',{body:T.lead,channel:'leiding'},'ida',7*min);
  // Privégesprekken: elke demorol heeft er een, en de leider heeft iets ongelezen.
  const say = DMS[lang] || DMS.nl;
  add('dms','dm1',{to:'lea',body:say[0]},'luna',26*hour);
  add('dms','dm2',{to:'luna',body:say[1]},'lea',25.6*hour);
  add('dms','dm3',{to:'lea',body:say[2]},'luna',9*min);
  add('dms','dm4',{to:'lea',body:say[3]},'max',3*hour);
  add('dms','dm5',{to:'max',body:say[4]},'lea',2.8*hour);
  add('dms','dm6',{to:'finn',body:say[4]},'ida',5*hour);
  add('dm_seen','see1',{peer:'luna',upto:now-25*hour},'lea');
  add('dm_seen','see2',{peer:'max',upto:now-2*hour},'lea');
  add('dm_seen','see3',{peer:'lea',upto:now-2*hour},'max');
  add('dm_seen','see4',{peer:'lea',upto:now-9*min},'luna');
  const at = id => villages.find(v => v[3] === id);
  const change = (type,v,old) => ({type,x:v[0],y:v[1],village:v[4],uid:v[5],name:v[6],aid:v[7],tag:v[8],...(old?{otherUid:old[5],otherName:old[6],otherAid:old[7],otherTag:old[8]}:{})});
  const changes = [change('new',at(305)),change('new',at(317)),change('owner',at(324),at(900)),change('alliance',at(330),at(331))];
  for (let x=-30;x<=30;x++) if (!villages.some(v => v[0]===x && v[1]===-20)) { changes.push({type:'gone',x,y:-20,village:T.village+' 999',uid:1999,name:T.player+' 999',aid:0,tag:''}); break; }
  // Volglijst en artefactplanner.
  // Eerdere aanvallen van Raven, meestal in de late avond. De server bewaart ze nadat een oproep is opgeruimd.
  add('foes','raven',{player:'Raven',hits:[[3,22,8,-2],[4,23,8,-2],[6,21,15,-13],[8,22,12,-7],[9,14,8,-2],[11,23,14,-4],[13,0,8,-2],[16,22,15,-13],[18,9,10,-10],[20,21,8,-2]].map(([d,h,x,y],i) => ({t:Date.parse(date(-d)+'T'+String(h).padStart(2,'0')+':'+(10+i*4)+':00Z'),ax:18,ay:-6,x,y,m:'luna',w:1+i%4,k:'echt'}))});
  add('intel','muur',{x:foes[0][0],y:foes[0][1],vName:foes[0][4],player:foes[0][6],uid:foes[0][5],tribe:2,kind:'scout',side:'home',seen:now-6*day,u1:0,u2:2600,u3:120,u4:0,u5:850,u6:0,u7:0,u8:0,u9:0,u10:0,extra:1150,wall:11},'zev',6*day);
  add('watch','wRaven',{kind:'player',uid:900,label:'Raven',note:T.watchNote},'finn',2*day);
  add('watch','wRav',{kind:'ally',aid:11,label:'[RAV]'},'max',day);
  add('artefacts','laarzen',{name:T.artBoots,size:'klein',effect:'snelheid',x:25,y:-3,vName:T.natar,player:'Natars',status:'gepland',assignee:'max',note:T.artNote},'max',5*hour);
  add('artefacts','ogen',{name:T.artEyes,size:'groot',effect:'oog',x:33,y:-18,vName:T.natar+' 3',player:'Natars',status:'open',assignee:'',note:''},'max',3*hour);
  return {fetchedAt:now,day:date(0),source:T.source,villages,growth,historyDays:14,changes,hist:demoHistory(villages,changes,date,at)};
}

// Twee weken wereldgeschiedenis voor de oefenwereld: rustig groeiende totalen, alliantiecijfers van
// gisteren en een week terug, en een handvol veroveringen tussen de allianties.
function demoHistory(villages, changes, date, at) {
  const now = worldTotals(villages);
  const trend = [];
  for (let i = 13; i >= 1; i--) trend.push([date(-i), now.villages - Math.round(i * 2.5), now.players - Math.round(i * 0.6), now.alliances, now.pop - i * 1450 - (i % 3) * 120]);
  const grow = { 7: [210, 1, 1240, 4], 11: [-90, 0, 380, 2], 12: [150, 1, 610, 3], 13: [40, 0, -260, -1] };
  const allyHist = {};
  for (const [aid, a] of Object.entries(now.allies)) {
    const g = grow[aid] || [0, 0, 0, 0];
    allyHist[aid] = [a[0] - g[0], a[1] - g[1], a[0] - g[2], a[1] - g[3]];
  }
  const row = (d, v, by, from) => [date(-d), v[0], v[1], v[4], by[5], by[6], by[7], by[8], from[5], from[6], from[7], from[8]];
  const legs = villages.filter(v => v[8] === 'LEG'), rav = villages.filter(v => v[8] === 'RAV'), nova = villages.filter(v => v[8] === 'NOVA'), sol = villages.filter(v => v[8] === 'SOL');
  const conquests = changes.filter(c => c.type === 'owner').map(c => [date(0), c.x, c.y, c.village, c.uid, c.name, c.aid, c.tag, c.otherUid, c.otherName, c.otherAid, c.otherTag]);
  conquests.push(row(2, nova[3], nova[3], sol[2]), row(3, legs[9], legs[9], rav[4]), row(5, rav[6], rav[6], nova[5]), row(5, rav[7], rav[7], nova[8]), row(9, sol[4], sol[4], rav[9]));
  return { trend, allyHist, weekFrom: date(-7), conquests };
}

// Coalitie in de oefenwereld: Legio Aurea werkt samen met Nova Ordo [NOVA]. Opgebouwd met
// dezelfde regels als online, zodat de demo precies laat zien wat partners zien en kunnen.
const COAL = {
  nl: {name:'Noordfront',prima:'Nova Prima',hill:'Cassiaheuvel',markTower:'Doel van Operatie Dageraad',markRaven:'Raven verzamelt hier katapulten',markSpot:'Voor mijn derde dorp',m1:'Goedemorgen allemaal! We hebben 40.000 verdediging klaar voor het westfront. Roep ons als Raven weer aanvalt.',
    m2:'Top, dank jullie! Ida deelt de aanval op Veldzicht zo meteen.',m3:'Zullen we de NAP met SOL samen verlengen tot het einde van de ronde?',m4:'Goed plan. Ik stuur hun leider vanavond een bericht.',
    note:'Raven stuurt katapulten. De muur staat op niveau 18.',opNote:'Wij ruimen mee op, golf landt gelijk met jullie katapulten.'},
  en: {name:'Northern Front',prima:'Nova Prima',hill:'Cassia Hill',markTower:'Target of Operation Dawn',markRaven:'Raven gathers catapults here',markSpot:'For my third village',m1:'Morning all! We have 40,000 defense ready for the western front. Call us if Raven attacks again.',
    m2:'Great, thank you! Iduna is sharing the attack on Fieldview right now.',m3:'Shall we extend the NAP with SOL together until the end of the round?',m4:'Good plan. I’ll message their leader tonight.',
    note:'Raven is sending catapults. The wall is at level 18.',opNote:'We’ll help clear, our wave lands together with your catapults.'},
  de: {name:'Nordfront',prima:'Nova Prima',hill:'Cassiahügel',markTower:'Ziel von Operation Morgenrot',markRaven:'Raven sammelt hier Katapulte',markSpot:'Für mein drittes Dorf',m1:'Guten Morgen zusammen! Wir haben 40.000 Verteidigung für die Westfront bereit. Ruft uns, wenn Raven wieder angreift.',
    m2:'Super, danke euch! Iduna teilt den Angriff auf Feldblick gleich.',m3:'Verlängern wir den NAP mit SOL gemeinsam bis zum Rundenende?',m4:'Guter Plan. Ich schreibe ihrem Leiter heute Abend.',
    note:'Raven schickt Katapulte. Die Mauer ist auf Stufe 18.',opNote:'Wir räumen mit, unsere Welle landet zusammen mit euren Katapulten.'},
  it: {name:'Fronte Nord',prima:'Nova Prima',hill:'Colle di Cassia',markTower:'Obiettivo dell’Operazione Aurora',markRaven:'Raven raduna qui le catapulte',markSpot:'Per il mio terzo villaggio',m1:'Buongiorno a tutti! Abbiamo 40.000 di difesa pronti per il fronte ovest. Chiamateci se Raven attacca di nuovo.',
    m2:'Ottimo, grazie! Iduna condivide subito l’attacco su Vistacampo.',m3:'Estendiamo insieme il PNA con SOL fino alla fine del round?',m4:'Buona idea. Stasera scrivo al loro capo.',
    note:'Raven manda catapulte. Le mura sono al livello 18.',opNote:'Aiutiamo a sgomberare, la nostra ondata arriva insieme alle vostre catapulte.'},
  es: {name:'Frente Norte',prima:'Nova Prima',hill:'Colina de Cassia',markTower:'Objetivo de la Operación Alba',markRaven:'Raven reúne aquí catapultas',markSpot:'Para mi tercera aldea',m1:'¡Buenos días a todos! Tenemos 40.000 de defensa listos para el frente oeste. Avisadnos si Raven vuelve a atacar.',
    m2:'¡Genial, gracias! Iduna comparte ahora mismo el ataque a Vistacampo.',m3:'¿Prorrogamos juntos el PNA con SOL hasta el final de la ronda?',m4:'Buen plan. Esta noche escribo a su líder.',
    note:'Raven envía catapultas. La muralla está en nivel 18.',opNote:'Ayudamos a limpiar, nuestra oleada llega junto con vuestras catapultas.'}
};
export function seedCoalition(state, world, lang = 'nl') {
  const T = COAL[lang] || COAL.nl;
  const now = Date.now(), min = 60000, hour = 60 * min, day = 24 * hour;
  const leg = { id: 'demo-leg', world: 'demo', state };
  // Twee dorpen van NOVA dicht bij de alliantie krijgen herkenbare namen op de kaart.
  const near = world.villages.filter(v => v[8] === 'NOVA').sort((a, b) => dist({ x: a[0], y: a[1] }, { x: 12, y: -7 }) - dist({ x: b[0], y: b[1] }, { x: 12, y: -7 }));
  const [prima, hill] = near;
  prima[4] = T.prima; prima[6] = 'Felix'; prima[9] = 812;
  hill[4] = T.hill; hill[6] = 'Cassia'; hill[9] = 640;
  const novaState = { rev: 1, auth: {}, secret: {}, docs: {
    settings: { alliance: { v: 1, data: { name: 'Nova Ordo', tag: 'NOVA', aid: 12 } } },
    members: { felix: { v: 1, data: { name: 'Felix', role: 'leider', approved: true, tribe: 1 } }, cassia: { v: 1, data: { name: 'Cassia', role: 'lid', approved: true, tribe: 1 } } },
    defense: { wall: { v: 1, data: { memberId: 'felix', vName: T.prima, x: prima[0], y: prima[1], attacker: 'Raven', ax: 18, ay: -6, arrival: now + 130 * min, kind: 'kata', waves: 2, need: 'def', needDef: 80000, vs: 'cav', status: 'open', note: T.note } } },
    ops: {}
  } };
  const nova = { id: 'demo-nova', world: 'demo', state: novaState };
  const as = (team, id) => viewer(team, { ...team.state.docs.members[id].data, id });
  const c = { id: 'demo-coalition', revision: 7, ...createCoalition(as(leg, 'lea'), T.name, now - 12 * day) };
  const { key } = act(c, as(leg, 'lea'), { action: 'invite' }, now - 9 * day - hour);
  joinCoalition(c, as(nova, 'felix'), key, now - 9 * day);
  act(c, as(leg, 'max'), { action: 'share', kind: 'op', ref: 'zon' }, now - 70 * min);
  act(c, as(nova, 'felix'), { action: 'post', channel: 'all', body: T.m1 }, now - 52 * min);
  act(c, as(nova, 'felix'), { action: 'share', kind: 'defense', ref: 'wall' }, now - 26 * min);
  act(c, as(leg, 'finn'), { action: 'post', channel: 'leads', body: T.m3 }, now - 24 * min);
  act(c, as(nova, 'felix'), { action: 'post', channel: 'leads', body: T.m4 }, now - 19 * min);
  const call = act(c, as(leg, 'ida'), { action: 'share', kind: 'defense', ref: 'alarm' }, now - 16 * min).id;
  act(c, as(leg, 'lea'), { action: 'post', channel: 'all', body: T.m2 }, now - 15 * min);
  const E = (END[lang] || END.nl).coal;
  act(c, as(leg, 'lea'), { action: 'job', area: 'graan', title: E[0], who: 'Fenna', backup: 'Felix', team: 'demo-leg' }, now - 4 * day);
  act(c, as(nova, 'felix'), { action: 'job', area: 'verdediging', title: E[1], who: 'Cassia', team: 'demo-nova' }, now - 3 * day);
  act(c, as(leg, 'finn'), { action: 'job', area: 'diplomatie', title: E[2], team: 'demo-leg' }, now - 2 * day);
  // Cassia stuurt verdediging naar Veldzicht; ze komt ruim op tijd aan.
  const target = state.docs.defense.alarm.data, from = { x: hill[0], y: hill[1] };
  const counts = [0, 900, 0, 0, 0, 120, 0, 0, 0, 0];
  const travel = estimateTrip(dist(from, target), { speed: 5, ts: 0 }, 1) * 1000;
  const eta = target.arrival - 12 * min;
  act(c, as(nova, 'cassia'), { action: 'pledge', alert: call, data: { fromName: T.hill, fx: from.x, fy: from.y, unit: 'Praetoriaan', speed: 5, ts: 0,
    u2: 900, u6: 120, units: 1020, crop: 0, ...defensePoints(1, counts), sendAt: eta - travel, eta, sent: eta - travel <= now } }, now - 9 * min);
  // Gedeelde markeringen: het doel van de operatie, een gevaar bij Raven en een plek van Cassia.
  act(c, as(leg, 'max'), { action: 'mark', x: 18, y: -6, kind: 'doel', label: T.markTower }, now - 65 * min);
  const taken = new Set(world.villages.map(v => v[0] + '|' + v[1]));
  const raven = world.villages.filter(v => v[8] === 'RAV' && !(v[0] === 18 && v[1] === -6)).sort((a, b) => dist({ x: a[0], y: a[1] }, from) - dist({ x: b[0], y: b[1] }, from))[0];
  act(c, as(nova, 'felix'), { action: 'mark', x: raven[0], y: raven[1], kind: 'gevaar', label: T.markRaven }, now - 3 * hour);
  const spot = [[2, 1], [-2, 1], [1, -2], [3, 0], [0, 3]].map(([dx, dy]) => [from.x + dx, from.y + dy]).find(([x, y]) => !taken.has(x + '|' + y));
  if (spot) act(c, as(nova, 'cassia'), { action: 'mark', x: spot[0], y: spot[1], kind: 'plek', label: T.markSpot }, now - 5 * hour);
  const op = Object.entries(c.state.docs.alerts).find(([, a]) => a.kind === 'op')[0];
  act(c, as(nova, 'felix'), { action: 'pledge', alert: op, data: { fromName: T.prima, fx: prima[0], fy: prima[1], unit: 'Equites Imperatoris', speed: 14, ts: 2, wave: 'opruimen', offset: 0, u5: 640, troops: T.opNote, sent: false } }, now - 40 * min);
  return c;
}
