# Allytact.com

Allytact is een online hoofdkwartier voor Travian Legends. De eigenaar start een gratis proefperiode van 14 dagen zonder betaalkaart. Daarna kost één alliantie € 2,99 per maand incl. btw. Leden betalen niets extra.

## Website en SaaS

[Installatie, Supabase, Stripe, Vercel en import van een bestaande alliantie](SAAS.md)

Gebruik Node.js 24 vanuit de hoofdmap.

```sh
npm ci
npm run dev
```

Open [de verkoopsite](http://localhost:3000), [de interactieve demo](http://localhost:3000/demo/) of [Mijn account](http://localhost:3000/account/). De demo heeft geen sleutels nodig. Configureer Supabase voor e-mailcodes en de gedeelde alliantiegegevens. Stripe Checkout en het klantportaal worden actief na het instellen van de prijs, webhook en API-sleutel. De online versie gebruikt één centrale Discord-bot die als apart proces draait, bijvoorbeeld op een Pterodactyl-server.

### Plannen en analyseren

- **Groepsplannen**: kies een doel en aankomst. Laat de deelnemers leeg voor een eigen plan of selecteer maximaal 60 andere leden met toegang. Elke speler beheert één vertrek per plan, met een berekening of exacte looptijd. Vertrekken komen in de agenda en lokale herinneringen. Vanaf het eerste vertrek liggen doel en aankomst vast. Met **Groep hergebruiken** start je een apart plan. Plannen verdwijnen 14 dagen na de landing.
- **Aanvallen**: bekijk dubbele inzet van helden of dorpen, tekorten ten opzichte van recente opgaven en het vertrek binnen/buiten de opgegeven uren (bijvoorbeeld `07–10, 18:30–01`). **Vertrekken bundelen** vergelijkt toernooiveldniveaus en bouwkosten voor je komende golven. Het advies past niets aan. Een operatiesjabloon neemt geen toezeggingen over. Importeer maximaal 100 nieuwe artefacten tegelijk en filter op status of eigen toewijzing.
- **Verdediging**: sorteer de oproepen op prioriteit of tijd. Open de details voor ontbrekende hulp, samenhangende golven, rapporten van het herkomstdorp en wijzigingen in heldniveau, ervaring of uitrusting. Voeg zelf waarnemingen toe, bijvoorbeeld `Speler: Raven; XP: 34800; Niveau: 25`. Er is geen live detectie: een wijziging bewijst niet dat een aanval echt is.
- **Inlichtingen**: zoek in rapporten en orden ze in mappen. Vink **Privé** aan voor een persoonlijk rapport. De eigenaar kan dit later blijvend delen met de alliantie, inclusief map en notitie. Rapporten en heldwaarnemingen worden na 45 dagen opgeruimd.
- **Farmlijsten**: plak één doel per regel (`18|-6`) of een rapport (`18|-6 860 1000 0 2026-01-02 15:30 win` = coördinaten, buit, capaciteit, verlieskosten, servertijd, uitslag). Controleer de voorvertoning. Vergelijk nettobuit, bezetting en verliezen per doel, lijst, dag en uur. Maximaal 12 lijsten, 240 regels per lijst en 960 per profiel. Bij **Doelwitten zoeken** kun je bestaande doelen uitsluiten en een dorp of speler op dit apparaat verbergen.
- **Grondstoffen**: noteer voorraad, capaciteit, netto graan per uur en buffer. Plak tot 64 vrachten zoals `23:30 2500 ; Luna` of `2026-12-19 01:15 100 0 50 2500 ; Max`. Zonder datum geldt het eerstvolgende tijdstip na de meting. Bekijk leegloop, tekort en overloop. Test een extra levering zonder op te slaan. Meldingen en geplande leveringen worden niet dubbel geteld.
- **Operaties met meerdere doelen**: kies bij **Aanvallen → Meerdere doelen** de echte en neppe doelwitten en één landingstijd. De verdeler vult de golven met wie op tijd kan zijn, en in de tijdlijn versleep je een golf met de muis of de pijltjestoetsen. Bij een geheime operatie ziet een lid alleen de eigen doelen. Ieder lid meldt zich **Gereed** of **Kan niet**. Met **Repetitie plannen** oefent iedereen het vertrek op de seconde, zonder iets te versturen.
- **Vijanden**: onder **Aanvallen → Vijanden** staat per speler een profiel met dorpen, rol per dorp, laatst geziene troepen, aanvalstijden en veranderingen op de dagkaart. **Bevestigd** komt uit een rapport, een **schatting** volgt uit aanvallen op jullie. Persoonlijke rapporten tellen nergens mee.
- **Eindspel**: bij **Wereldwonder** staan niveau, graanvoorraad, routes en vaste verdediging bij elkaar. De simulatie toont wanneer het graan op is, ook als leveringen uitvallen, en **Rooster voorstellen** verdeelt het tekort over de dag. Verder: wie wat doet (ook in de coalitie), artefacten overdragen met een controlelijst, evaluaties van operaties en een **seizoensarchief** dat je als bestand kunt downloaden. Aanvallen en verloren troepen zitten niet in de simulatie.
- **Nachtwacht en noodoproepen**: een aanvoerder maakt bij **Leden → Nachtwacht** diensten en leden geven zich op. Een **Noodoproep** staat bij iedereen bovenaan. Wie waakt en de aanvoerders krijgen hem ook als privébericht of pushmelding, als ze dat aanzetten.
- **Leden**: vergelijk inzet bij operaties, verdediging en grondstoffen voor de gekozen periode. De telling gebruikt nog aanwezige registraties en is geen volledige spelgeschiedenis. Gedetailleerde troepenstatistieken volgen de bestaande rollen. De CSV-knoppen op de verschillende schermen exporteren ook buiten de actieve filters.

### Pushmeldingen

Kies je profiel → **Meldingen** en zet **Pushmeldingen op dit apparaat** aan. Je krijgt dan ook bericht als Allytact dicht is, bijvoorbeeld bij een aanval op je dorpen, een noodoproep, vlak voor je vertrek of als het graan bijna op is. Je kiest per apparaat waarvoor, op hoogstens zes apparaten. Op een iPhone of iPad werkt het pas als je de site aan je beginscherm toevoegt en vandaar opent. Meldingen komen van het botproces en kunnen door je telefoon of browser vertraagd worden; vertrouw bij een vertrek op de seconde op de klok in het dashboard.

### Privéberichten

De tekstballon in de kopbalk opent je privéberichten. Kies een lid en het gesprek opent onderaan het scherm. Je kunt drie gesprekken naast elkaar openhouden terwijl je verder werkt. Op een telefoon vult een gesprek het scherm. Je begint ook een gesprek vanuit het ledenprofiel. Enter verstuurt, Shift+Enter begint een nieuwe regel. Coördinaten zoals (12|-7) openen de kaart.

- Alleen de afzender en de ontvanger zien een bericht. De leider, andere leden, duals, het logboek, het seizoensarchief, de cloudback-up en Discord krijgen het niet.
- De berichten zijn niet end-to-end versleuteld. Wie de database of de server-pc beheert, kan er technisch bij. Deel dus geen wachtwoorden.
- Een bericht heeft hoogstens 1.000 tekens en blijft 90 dagen bewaard. Per gesprek blijven de laatste 200 berichten staan. De afzender kan een eigen bericht voor allebei verwijderen, maar niet aanpassen.
- Je kunt niet schrijven naar een beheerprofiel, want daar leest niemand mee. Verwijdert de leider een lid, dan verdwijnen de gesprekken met dat lid.
- Een pushmelding noemt alleen wie je iets stuurde, nooit de tekst.

### Toegang en koppelingen

Via je profiel → **Medespelers (duals)** kun je online vijf medespelers uitnodigen. De ontvanger logt met een eigen e-mailadres in en kiest **Lid worden** met de eenmalige code (15 minuten). Per alliantie kan een account maar één profiel hebben. Een dual kan plannen als lid van dat profiel, maar krijgt geen leidersrechten, profielbeheer, eigen Discord-koppeling op dat profiel, privérapporten of farmlijsten. De speler en de leider kunnen een koppeling intrekken. Pauzeren of verwijderen van de speler trekt ook de dualtoegang in.

De cloudback-up respecteert de toegang van de leider; lokale databasebestanden en volledige Windows-back-ups bevatten ook persoonlijke gegevens. Bewaar ze privé. De [selectiehulp voor Chrome en Firefox](extension/README.md) en [uitgaande Slack-meldingen](SAAS.md#optioneel-uitgaande-slack-meldingen) zijn optioneel en staan niet automatisch aan.

| Onderdeel | Locatie |
| --- | --- |
| Website, demo, accounts en build | [web](web) |
| Vercel-functie | [api](api) |
| Toegang, spelwerelden, import en betalingen | [cloud](cloud) |
| Supabase-database | [Migratie](supabase/migrations/20261214104243_allytact.sql), [Discord-migratie](supabase/migrations/20261215120000_discord.sql) en [coalitiemigratie](supabase/migrations/20261216100000_coalitions.sql) |
| Discord-bot voor alle allianties | [bot.js](bot.js) en [discord](discord); installatie in [SAAS.md](SAAS.md#6-discord-bot) |
| Gedeelde planning en rollen | [domain.mjs](domain.mjs) en [public](public) |

## Lokale Windows-versie

De rest van deze handleiding geldt voor de afzonderlijke lokale installatie met Discord. De online omgeving heeft eigen accounts en opslag. De Windows-installatie blijft beschikbaar via de bestaande starters of `npm start`.

Een lokaal hoofdkwartier voor leden, afspraken, hulp en operatieplanning. Het dashboard stuurt geen spelacties naar Travian. Voor de openbare dagkaart is geen spelaccount nodig. Discord is apart en standaard uitgeschakeld.

## Eerste start op Windows

1. Dubbelklik op **Start alliantie.cmd** of gebruik de bestaande **START_ALLIANTIE.bat**. De launcher start de server als dat nodig is en opent [het dashboard](http://127.0.0.1:38951/). Verken de [oefenwereld](http://127.0.0.1:38951/demo/) zonder je echte alliantie in te richten.
2. Controleer de spelwereld onder de spelernaam. Standaard wordt de bestaande TS8-wereld gebruikt. Kies eventueel **Wereld wijzigen** en vul alleen de hostnaam in. Na de eerste inrichting blijft deze wereld gekoppeld.
3. Vul de naam en tag van je alliantie en je eigen spelernaam in. Kies een nieuwe toegangscode die je met leden kunt delen. Gebruik geen spelwachtwoord. Het eerste profiel wordt leider.
4. Maak via je profiel een persoonlijke inlogsleutel en bewaar die privé. Stel bij **Instellingen** het verschil met UTC, de wereldsnelheid en het ambassadeniveau in. Tijden in het dashboard zijn servertijden. Discord toont tijdstempels in de tijdzone van de lezer.
5. Ga naar **Leden → Van kaart overnemen**. Controleer de tag, het nummer en de geselecteerde spelers. De optie voor toekomstige leden staat aanvankelijk uit. Je kunt ook handmatig spelers en dorpen toevoegen.
6. Laat de server draaien voor de dagkaart, terugkerende taken en Discord. Lokale browsermeldingen werken zolang het dashboard openstaat. Je kunt een extra bureaubladmelding toestaan via **Dagrapport → Meldingen**. Bij slaapstand of netwerkuitval kunnen waarschuwingen te laat zijn.
7. Stop de lokale server via **Stop alliantie.cmd**. Bij starten vanuit een opdrachtvenster kan dat ook met Ctrl+C.

De bijgewerkte versie gebruikt poort 38951. Een oudere sessie op 38950 kan een andere datamap gebruiken. Ze wordt niet automatisch gestopt of overgenomen. Controleer altijd de naam van de alliantie en de bron van je back-up.

Standaard luistert de server alleen op deze pc. Andere spelers kunnen na koppeling via hun eigen Discord opdrachten geven zolang de lokale server draait. Het adres 127.0.0.1 opent op hun apparaat hun eigen computer. Geef je lokale HTTP-server geen publieke toegang.

## Dagelijks gebruik

| Onderdeel | Wat je kunt doen |
| --- | --- |
| Plakken uit Travian | Eén knop bovenaan voor alles wat je uit het spel kopieert. Zie [Plakken uit Travian](#plakken-uit-travian). |
| Overzicht en agenda | Open acties, aankomsten en vertrek bekijken, afspraken plannen, aanwezigheid bevestigen en een iCalendar-bestand downloaden. |
| Prikbord en overleg | Aankondigingen publiceren, leesbevestigingen bekijken, taken per speler volgen en dagelijks of wekelijks laten terugkomen. Er zijn een alliantiechat, een kanaal voor de leiding en stemmingen. |
| Verdediging | Zelf binnenkomende aanvallen melden of meerdere regels plakken. Vraag verdedigingspunten tegen infanterie, cavalerie of gemengd. Leden zeggen hulp per eenheid toe en de tool rekent de punten, de traagste eenheid en de aankomst uit. Bekijk wat nog ontbreekt en welke dorpen op tijd kunnen helpen. De samenvatting sorteert op prioriteit of tijd en koppelt rapporten en heldwijzigingen aan de herkomst. Via Discord blijft een oproep in aantallen verdedigers mogelijk. |
| War Room | Voor de leider, aanvalsleider en verdedigingsleider: alle aanvallen per dorp op één kaart, met de ontbrekende verdediging, hulp die onderweg of gepland is, vrije verdediging, graantekorten en een tijdlijn van 3, 12 of 24 uur. Tijdens een aanval werkt het scherm zich elke vijf seconden bij; **Volledig scherm** verbergt het menu. |
| Verdediging verdelen | De leider en verdedigingsleider krijgen in de War Room een voorstel voor wie wat naar welk dorp stuurt, over meerdere aanvallen tegelijk. Het rekent met troepenopgaven van de laatste 48 uur, reistijd, actieve uren, eerdere toezeggingen, geplande aanvallen, wat thuisblijft en ingestelde sitters. Na goedkeuring krijgt elk lid een persoonlijke opdracht. Die telt pas als hulp nadat het lid **Ik stuur dit** kiest. |
| Aanvallen | Vijf tabbladen: Operaties, Groepsplannen, Inlichtingen, Doelwitten en Artefacten. Operaties en golven plannen, ook namens beheerprofielen. Controleer looptijd, toernooiveld en bonussen. Een exacte looptijd uit de verzamelplaats gaat voor op de schatting. Leg per golf optioneel de exacte troepen vast; de traagste eenheid volgt daaruit. **Doelwitten zoeken** toont vijanden, inactieve spelers of dorpen zonder verdrag uit de dagkaart, met de afstand tot het dichtstbijzijnde dorp van de alliantie en filters op farmlijst, volk of groei. Onder **Inlichtingen** plak je een gevechts- of verkenningsrapport (Ctrl+A, Ctrl+C in het rapport), orden je mappen en kun je een rapport privé houden. De **artefactplanner** houdt bij waar artefacten liggen; Natarendorpen in de buurt staan erbij. |
| Troepen | Per dorp een opgave bewaren of een tabel plakken. Elke eenheid heeft per volk een eigen portret met kenmerken en reistijden. Het alliantieleger telt de beschikbare rammen, katapulten, veroveraars en verkenners. De eenhedengids toont de basiswaarden van alle volken. Beschikbare opgaven ouder dan 48 uur tellen niet mee bij voorstellen. De leiding kan opvolgtaken aanmaken. |
| Nieuwe dorpen | Bij **Kaart → Nieuwe dorpen** claimt een lid een lege vallei voordat de kolonisten vertrekken, voor zichzelf of als vrije tip voor een ander. Iedereen ziet wie waarheen gaat, tot wanneer de claim geldt en wanneer de kolonisten aankomen, ook op de kaart. Een claim geldt standaard 7 en hoogstens 30 dagen; daarna mag een ander lid de plek overnemen. Staat er volgens de dagkaart een dorp, dan is de claim afgerond of ziet het lid dat de plek bezet is. |
| Kaart en diplomatie | Spelers en dorpen zoeken, doelen markeren, afspraken en controledatums bijhouden. Dichtbij heeft elk volk een eigen bouwstijl en bepaalt het inwonertal de dorpsgrootte. De vlag en de omranding volgen de kleurmodus. Kies **Volk** en klik in de legenda op een volk om zijn dorpen te markeren; klik opnieuw om de markering te wissen. Uitgezoomd zie je compacte kleurvlakjes. Spring naar coördinaten met de X/Y-balk, bekijk naam, volk, inwoners en afstand in de tooltip of sla de kaart op als PNG. Lege velden blijven gras: valleien en oases staan niet in map.sql. |
| Wereld | Statistieken van de hele spelwereld uit de dagkaarten: dorpen, spelers, allianties en inwoners met het verschil sinds gisteren en het verloop, de grootste allianties en spelers met hun groei, en wat er vandaag gebeurde. **Veroveringen** telt per alliantie de gewonnen en verloren dorpen over 1 tot 14 dagen, met een logboek. **Allianties** toont van elke alliantie de leden, groei, volken, het midden van haar gebied en de afstand tot ons. De **volglijst** is van de hele alliantie: per gevolgde speler of alliantie verschijnen nieuwe dorpen, veroveringen, verlies, wisselen van alliantie en stilstand, ook in het overzicht. Op speciale werelden met regio's toont **Regio's** de inwoners, punten en aandelen per regio. |
| Rekenhulp | Reistijden per eenheid tussen twee dorpen met vertrektijden voor een aankomst, een **tegenaanval** die het leger van de aanvaller vlak na thuiskomst raakt (ook vanuit een verdedigingsoproep, en direct als operatie te plannen), een **oasehulp** die uit de geplakte dieren en je eigen troepen berekent of een aanval loont, met welke groep, wat je verliest en tot hoeveel dieren een vaste groep uit je farmlijst het aankan, een **rainbowhulp** voor kleine gemengde groepen (één van elke soort ruiter) die laat zien tot hoeveel dieren niemand sterft, hoe vaak je langs moet komen en hoeveel groepen dat vraagt, wanneer het volgende dorp kan op basis van cultuurpunten, een **graanplanner** die steeds de uitbreiding kiest die zich het snelst terugverdient, en **bouwkosten** van meerdere gebouwen met het NPC-totaal. Speldata van gewone Legends-werelden. |
| Coalitie (online) | Samenwerken met bevriende allianties op dezelfde wereld, zoals een confederatie, wing of NAP-partner. De leider of diplomaat start een coalitie en stuurt een partner een link die een week geldig is en voor één alliantie werkt. Na het inloggen sluit hun leider of diplomaat aan en opent de coalitiepagina; daarna brengt dezelfde link ook hun leden daarheen. Maximaal acht allianties per coalitie en vijf coalities per alliantie. Er is een chat voor iedereen en een kanaal voor de leiding van elke alliantie. Deel een verdedigingsoproep of operatie: partners zeggen hulp toe of plannen een golf op dezelfde landingstijd, en die hulp telt mee in de eigen oproep. Wijzigingen aan een gedeelde oproep werken automatisch door. Elke alliantie bepaalt zelf of al haar leden de coalitie zien of alleen de leiding. Met gedeelde kaartmarkeringen wijst de leiding doelen en gevaren aan en reserveren leden plekken voor nieuwe dorpen. Hulpvragen van partners verschijnen ook in het verdedigingskanaal van de eigen Discord-server, tenzij de alliantie de coalitie alleen voor de leiding houdt. Troepenopgaven en interne hulp blijven privé. Op de kaart krijgen partners de kleur van bondgenoten. |
| Aan de slag | Een korte rondleiding; online opent ze bij het eerste bezoek vanzelf. Je kiest je Travian-account en dorpen, plakt je troepen, koppelt Discord en leest hoe de website en de bot samenwerken. Het account is verplicht; de rest kan later. De leider ziet bij Leden wie nog bezig is. |
| Leden en werving | Vier tabbladen: Ledenlijst, Sitters, Deelname en Werving. Vraag een sitter aan met een periode, wat er moet gebeuren en uitleg; een ander lid neemt het over en jij stelt die speler in bij Travian. Er komt nooit een wachtwoord in de tool. Verlaat iemand de alliantie in Travian, dan ziet de leider dat bij **Vertrokken leden**; de toegang kan ook vanzelf stoppen, en online kan de bot zo iemand van de Discord-server verwijderen. Rollen, afwezigheid, sitters en dorpen beheren, kandidaten opvolgen, ledenstatistieken bekijken en de ledenlijst naar CSV exporteren. Online: tot vijf medespelers (duals) per profiel uitnodigen. |
| Grondstoffen | Een aanvraag doen, toezeggingen bijhouden, de dichtstbijzijnde vertrekplek voorstellen, vracht en reistijd controleren en ontvangst bevestigen. Bij je eigen toezegging opent **Marktplaats** het verstuurscherm met het doel en je vertrekdorp gekozen. **Vaste bevoorrading** plant handelsroutes (Gold Club) naar een wereldwonder- of artefactdorp. Bij een meting van voorraad, netto en inkomende handelaren zie je leegloop, tekort en overloop zonder automatisch verkeer naar het spel. |
| Doelen | Groei volgen, de ruimte in de ambassade bekijken en geregistreerde donaties voor alliantiebonussen optellen. Noteer de in het spel bijgeschreven hoeveelheid. |
| Dagrapport (onder Wereld) | Kaartveranderingen, groei en ontbrekende opgaven bekijken. Maak een kopieerbaar dagbericht. |
| Discord | De bot en meldingen instellen, spelers aan Discord koppelen en opdrachten raadplegen. |

### Plakken uit Travian

Kopieer een scherm in het spel en plak het in één venster. Op een computer is dat Ctrl+A en Ctrl+C. Op een telefoon houd je de tekst ingedrukt en kies je **Alles selecteren** en **Kopiëren**. Allytact herkent het scherm en toont wat het heeft gelezen. Pas na jouw bevestiging wordt er iets opgeslagen.

| Scherm in Travian | Wat Allytact ermee doet |
| --- | --- |
| Verzamelplaats | Een verdedigingsoproep per binnenkomende aanval. Golven van hetzelfde dorp die binnen vijf seconden na elkaar landen, vormen samen één oproep. Een aanval die al bekend is, komt er niet dubbel in. Eigen troepen die terugkeren of onderweg zijn, geven geen oproep. Daarna staat de troepenopgave van dat dorp klaar: thuis, onderweg en terugkerend samen, zonder versterking van anderen. |
| Marktplaats | Binnenkomende handelaren bij een bevoorrading of grondstoffenverzoek, met de voorraad uit de balk bovenaan. |
| Farmlijst | Een lijst met dezelfde naam. Bestaande lijsten worden aangevuld; er verdwijnt niets. Een doel zonder herkenbare coördinaat wordt genoemd en overgeslagen. |
| Held, tabblad Eigenschappen | Niveau, ervaring en uitrusting in het heldenoverzicht. |
| Troepenoverzicht, gevechts- of verkenningsrapport | Hetzelfde als plakken bij Troepen en Inlichtingen. |

Herkend worden schermen in het Nederlands, Engels, Duits, Italiaans, Spaans, Frans, Turks en Grieks. De verzamelplaats zonder vijandelijke aanval, de farmlijst en de held zijn getest met een echte kopie. De regel van een vijandelijke aanval en de marktplaats met handelaren onderweg nog niet; controleer daar het voorbeeld extra goed. De geplakte tekst zelf wordt niet bewaard en Allytact haalt niets uit het spel op.
| Logboek | Als leider de laatste 250 geregistreerde wijzigingen bekijken en een privéback-up maken. |

Bij de eerste dagkaart kan groei ontbreken. Vergelijkingen voor één en drie dagen gebruiken de betreffende eerdere dagkaarten. Een groeicijfer is geen meting van iemands inlogtijd in het spel. Een onbekend veld op de kaart is niet gegarandeerd een vrije vallei. Controleer de plek in Travian.

## Leden en rechten

- **Leider** beheert rollen, toelating, de instellingen, Discord, back-ups en de toegangscode. Er moet altijd minstens één actieve leider met eigen toegang overblijven.
- **Diplomaat** beheert diplomatie en werving. **Aanvalsleider** coördineert operaties. **Verdedigingsleider** beheert verdediging. Deze rollen en de leider kunnen onder meer taken, aankondigingen, afspraken en stemmingen maken.
- **Lid** houdt eigen gegevens bij, meldt aanvallen, zegt hulp toe en reageert op de planning. Een troepenopgave is alleen zichtbaar voor die speler en de leider, aanvalsleider en verdedigingsleider.
- **Beheerprofiel** betekent dat de leiding de speler kan inplannen zonder dat deze al toegang tot het dashboard heeft. Een koppeling met Discord geeft toegang tot de bijbehorende Discord-functies. Voor browsertoegang is een aparte apparaatcode nodig.
- Online nodigt de leider leden uit via **Leden → Uitnodigen**. Daar staan een link (`/j/CODE`) en een bericht dat je in Travian kunt plakken, met de link als `[url=…]…[/url]`. Wie de link opent, ziet de naam en spelwereld van de alliantie, logt in met een e-mailadres en vult alleen een spelernaam in. Daarna laat de leider de speler toe. Bestaat er al een beheerprofiel met dezelfde naam, dan krijgt de speler bij toelating dat profiel, met rol, dorpen en planning. De lijst **Wachten op toelating** zegt dat er vooraf bij. Met **Nieuwe link maken** vervallen de oude link en code.
- Bij aanmelden met de gedeelde toegangscode keurt de leider de aanvraag eerst goed. Voor een bestaand lid maakt de leider een apparaatcode bij de speler of maakt het lid die zelf in zijn profiel. De code is eenmalig en 15 minuten geldig. Gebruik **Al lid?** op het aanmeldscherm. Een persoonlijke sleutel blijft geldig tot de eigenaar die vervangt of intrekt.
- Automatische import van de dagkaart voegt alleen beheerprofielen toe en koppelt exact overeenkomende namen. Vertrekkers worden gemeld. De toegang stopt alleen vanzelf als de leider dat aanzet, en een profiel verwijderen doet altijd de leider. Een bewust verwijderd profiel verschijnt niet automatisch opnieuw.
- Een lid zonder kaartkoppeling krijgt op het overzicht **Koppel je Travian-account**. Zoeken kan op spelersnaam of op de coördinaten van een eigen dorp. Heet een lid precies zoals een speler van de eigen alliantie, dan gebeurt het online vanzelf. Staat het dorp nog niet op de dagkaart, dan vul je dorp en volk zelf in.
- Verander de gedeelde toegangscode als die is uitgelekt. Als leider buitengesloten? Start **Herstel leider.cmd** op de server-pc en vul de eenmalige herstelcode binnen 15 minuten in bij **Al lid?**. Bewaar de map en codes privé.

## Discord instellen

1. Maak voor deze alliantie een aparte applicatie in de [Discord Developer Portal](https://discord.com/developers/applications). Gebruik de bot van de applicatie en een server waarop je apps mag installeren. Laat de drie extra Gateway-intents uit en het veld **Interactions Endpoint URL** leeg. De lokale bot ontvangt interacties via de [Discord Gateway](https://docs.discord.com/developers/events/gateway).
2. Kopieer het bottoken op de pagina **Bot**. Schakel in Discord de ontwikkelaarsmodus in onder Geavanceerd. Rechtsklik op je server en kopieer het server-ID.
3. Kies in het dashboard **Discord → Bot verbinden**. Vul het server-ID en bottoken alleen daar in. Op Windows bewaart het programma het token versleuteld onder je eigen Windows-account. Als je in plaats daarvan `DISCORD_TOKEN` instelt, herstart dan de server en laat het tokenveld leeg.
4. Open **Bot uitnodigen** en bevestig op de juiste Discord-server. Geef de bot toegang om kanalen te zien en te beheren, berichten te versturen en links in te sluiten. Kanalen beheren gebruikt de bot alleen om op verzoek van de leider kanalen aan te maken of te hernoemen. Beheerdersrechten zijn niet nodig. De bot registreert twee servercommando’s: `/alliantie` met 25 subcommando’s en [`/oorlog`](SAAS.md#het-commando-oorlog) met 8. Gebruik `/alliantie help` om ze te zien. De commando’s staan voor iedereen in de taal van de bot, bijvoorbeeld `/alliance tasks` in het Engels of `/allianz aufgaben` in het Duits. Deze uitleg gebruikt de Nederlandse namen.
5. Kies **Kanalen laten aanmaken** en geef aan welke rol de kanalen mag zien en welke rol de leiding heeft. De bot maakt vijf categorieën met de kanalen die je aanvinkt en zet de meldingen aan; de [indeling staat in SAAS.md](SAAS.md#kanalen-op-de-server). In de kanalen met meldingen schrijft alleen de bot, in de chatkanalen schrijven de leden. Wil je bestaande kanalen gebruiken of iets aanpassen, kies dan **Kanalen instellen**. Alle onderwerpen staan eerst uit. Wijs alleen gecontroleerde kanalen toe. Iedereen met leestoegang in dat kanaal kan een geplaatst bericht lezen. Controleer ook individuele rollen en kanaalrechten. De optionele vereiste Discord-rol beperkt de commando’s. De lokale bot maakt en geeft geen Discord-rollen. De online bot kan [rollen met gekozen rechten aanmaken](SAAS.md#rollen-die-de-bot-maakt) en geeft gekoppelde leden een [rol voor hun volk](SAAS.md#travian-namen-en-volksrollen). Maak zo nodig een afzonderlijke vermeldbare rol voor verdedigingsoproepen. De **taal van de bot** kies je bij het aanmaken en later met de knop naast die regel: Nederlands, Engels, Duits, Italiaans, Spaans, Turks of Grieks. Na een wijziging krijgen de commando’s en de kanalen met hun automatische naam de naam in de nieuwe taal; een eigen naam blijft staan. Ook alle antwoorden en privéberichten volgen die taal. Wil een lid liever een andere taal, dan kiest het die voor zichzelf in de lijst onder `/alliantie help` of direct na het koppelen; de commando’s houden hun naam.
6. Stuur desgewenst een **Testbericht** zonder alliantiegegevens. Automatische meldingen gaan over nieuwe items. Via **Bestaand item delen** kun je een bestaand onderwerp bewust publiceren. Het dashboard werkt het oorspronkelijke bericht bij wanneer de stand verandert. Dagberichten en herinneringen hebben eigen momenten.
7. Kies **Maak mijn Discord-code** of **Code voor een lid**. Geef de code privé aan de juiste persoon. In Discord kiest het lid `/alliantie koppel` en vult de code bij de optie **code** in. Een code werkt 15 minuten en één keer. Een Discord-account kan aan één toegelaten profiel gekoppeld zijn. Via `/alliantie meldingen` of de knop **Waarschuw mij** kiest ieder lid zelf voor privéberichten.
   Gekoppelde leden vullen daarna onder een oproep, een verzoek om grondstoffen of een donatiedoel met een knop in wat ze sturen. De bot kent hun dorpen en volk van de dagkaart en schat de looptijd als de aankomsttijd leeg blijft. Met **Aanval melden** plakt een lid zijn verzamelplaats, en leden die nog op tijd kunnen zijn krijgen een privébericht; zie [verdedigen en toelaten in Discord](SAAS.md#verdedigen-en-toelaten-in-discord).
8. Optioneel kun je onder **Kanalen instellen** koppelaanvragen toelaten. Een speler gebruikt dan `/alliantie koppel` met alleen de spelernaam. Controleer het Discord-ID via een vertrouwd kanaal voordat je goedkeurt. Alleen een ongekoppeld, gelijknamig beheerprofiel met de rol Lid komt in aanmerking. Aanvragen vervallen na zeven dagen.
9. Test bijvoorbeeld `/alliantie agenda`, `/alliantie taken`, `/alliantie overzicht` en `/alliantie status`. Reacties komen terug in het dashboard. Gebruik `/alliantie operaties` zonder opties voor je planning. Geef een operatiecode, eigen dorp en exacte looptijd mee om een golf in te plannen. Gebruik bij een commando met een kloktijd de servertijd. Een kloktijd zonder datum die al voorbij is, geldt voor morgen. Gebruik bij twijfel een volledige datum en tijd, zoals `2027-01-03 21:30`.

Je kunt de verbinding pauzeren of wissen. Eerder gepubliceerde berichten op Discord blijven daar staan. Verwijder deze desgewenst in Discord. Bij verlies van het token maak je in de Developer Portal een nieuw token en vervang je het in het dashboard. Met de aparte toestemming voor `/alliantie overleg` kunnen gekoppelde leden de laatste acht berichten uit de algemene dashboardchat opvragen en er zelf een bericht plaatsen. De bot leest geen Discord-chatgeschiedenis en geeft nooit toegang tot de leidingchat. De gegevens die je zelf via Discord invoert of publiceert, worden door Discord verwerkt.

## Grenzen van de spelkoppeling

De server leest de [openbare map.sql](https://support.travian.com/en/articles/156-what-is-mapsql) van de gekozen wereld. Bij het starten wordt een actuele cache hergebruikt. Een nieuwe dagkaart wordt vanaf 00.01 uur servertijd opgehaald. Bij netwerkproblemen blijft de laatste geldige kaart beschikbaar. Verversen levert geen live zicht op het spel.

[Gewone spelkoppelingen](https://support.travian.com/en/articles/157-in-game-links-you-can-use) openen na een klik een veld, marktplaats of verzamelplaats met coördinaten. **Openen in Travian** bij je eigen hulp of golf gebruikt de link uit hetzelfde artikel: de verzamelplaats opent met doel, soort beweging (versterking of aanval) en de vastgelegde troepen ingevuld. Anders dan in het artikel opent de tool de verzamelplaats via het gebouwtype (`gid=16`) in plaats van het bouwplaatsnummer (`id=39`), omdat een echte wereld die laatste vorm doorstuurde naar het grondstoffenoverzicht. Staat het vertrekdorp op de dagkaart op jouw naam, dan kiest de link ook dat dorp. Een vertrekherinnering via Discord bevat dezelfde knop. **Route aanmaken in Travian** gebruikt de Gold Club-link uit hetzelfde artikel voor een nieuwe handelsroute. Travian staat routes alleen toe naar eigen dorpen en naar [wereldwonder- en artefactdorpen van de alliantie of confederatie](https://support.travian.com/en/articles/60-trade-routes). Je controleert alles en drukt zelf op Versturen. Bezoek het spel zelf om gegevens te controleren en acties uit te voeren. Er is geen koppeling met een spelbot. De tool leest geen spelsessie, onderschept geen verkeer en klikt of verstuurt niets namens de speler. Gebruik bij twijfel de [officiële toelichting over bots en scripts](https://support.travian.com/en/articles/122-how-can-i-remove-a-bot-script-from-my-browser).

## Opslag en herstel

Alle echte gegevens staan lokaal onder `data`. Bewaar die map privé en neem haar niet op in een broncodearchief of Git-repository.

- `db.json` bevat de alliantie, leden, sessies, instellingen en Discord-koppelingen. Bewaar het bestand en de back-ups als vertrouwelijke gegevens.
- `world.json` en `world-hist.json` bevatten de dagkaart en maximaal 21 dagen aan bevolkingsstanden.
- `discord.token` staat afzonderlijk. Dit bestand staat buiten de databaseback-ups. Op andere besturingssystemen dan Windows gebruikt het bestand beperkte bestandsrechten. Gebruik bij voorkeur de omgevingsvariabele op een server.
- Voor de eerste wijziging van een bestaande database per UTC-dag maakt het programma een `backup-JJJJ-MM-DD.json`. Via **Logboek** kun je op elk moment een `kopie-….json` maken.
- Herstellen gaat met een gestopte server. Bewaar eerst een kopie van de hele datamap. Kopieer vervolgens de gewenste back-up als `data/db.json`. Houd er rekening mee dat ook oude sessies en Discord-instellingen kunnen terugkomen. Controleer die voor je de verbinding hervat. Met `OFFLINE=1` kun je eerst zonder externe verbindingen starten.
- Afgelopen onderdelen worden automatisch opgeruimd: aanvalsoproepen 7 dagen na de aankomst, operaties 14 dagen na de landing, afgeronde grondstofverzoeken na 14 dagen en eenmalige taken, afspraken en stemmingen na 30 dagen. Per chatkanaal blijven de nieuwste 500 berichten staan. Herhaaltaken, aankondigingen, troepen, diplomatie, doelen en bijdragen blijven bewaard. Het logboek toont hoeveel er is opgeruimd. Maak een back-up als je een oude operatie wilt bewaren.
- De demo draait in het geheugen. Alle demospelers van dezelfde lokale server delen de oefenwereld. Stop en herstart de server voor een nieuwe demo.

## Technisch

Getest op Windows met Node.js 22.16. Voor een nieuwe kopie installeer je de vastgelegde Discord-bibliotheek via `npm ci --ignore-scripts`. De dashboardfuncties zonder Discord werken met alleen Node.js.

```powershell
npm start
npm test
npm stop
```

| Variabele | Standaard | Gebruik |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Lokale binding, de Windows-launcher kiest altijd deze pc. |
| `PORT` | `38951` | Poort voor de tool. |
| `DATA_DIR` | `./data` | Gebruik een eigen map per wereld en per werkruimte. |
| `WORLD_URL` | `https://ts8.x1.international.travian.com` | Overschrijft een opgeslagen wereldkeuze en zet de wereldkiezer uit. |
| `OFFLINE` | `0` | Met `1` staan externe kaartdownload, spelkoppelingen en Discord uit. |
| `DISCORD_TOKEN` | Leeg | Alternatief voor lokaal bewaren van het token. De leider activeert de verbinding. |

`npm test` gebruikt afzonderlijke tijdelijke bestanden en nagebootste diensten. De extra browserproef draait met `npm run test:browser` als Playwright en Chromium beschikbaar zijn. Met `PLAYWRIGHT_MODULE` en `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` kan een bestaande installatie worden gebruikt. De tests versturen geen echte berichten.
