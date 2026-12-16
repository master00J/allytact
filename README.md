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
| Overzicht en agenda | Open acties, aankomsten en vertrek bekijken, afspraken plannen, aanwezigheid bevestigen en een iCalendar-bestand downloaden. |
| Prikbord en overleg | Aankondigingen publiceren, leesbevestigingen bekijken, taken per speler volgen en dagelijks of wekelijks laten terugkomen. Er zijn een alliantiechat, een kanaal voor de leiding en stemmingen. |
| Verdediging | Zelf binnenkomende aanvallen melden of meerdere regels plakken. Vraag verdedigingspunten tegen infanterie, cavalerie of gemengd. Leden zeggen hulp per eenheid toe en de tool rekent de punten, de traagste eenheid en de aankomst uit. Bekijk wat nog ontbreekt en welke dorpen op tijd kunnen helpen. Via Discord blijft een oproep in aantallen verdedigers mogelijk. |
| Aanvallen | Operaties en golven plannen, ook namens beheerprofielen. Controleer looptijd, toernooiveld en bonussen. Een exacte looptijd uit de verzamelplaats gaat voor op de schatting. Leg per golf optioneel de exacte troepen vast; de traagste eenheid volgt daaruit. **Doelwitten zoeken** toont vijanden, inactieve spelers of dorpen zonder verdrag uit de dagkaart, met de afstand tot het dichtstbijzijnde dorp van de alliantie. Onder **Inlichtingen** plak je een gevechts- of verkenningsrapport (Ctrl+A, Ctrl+C in het rapport). De tool herkent de dorpen uit de dagkaart, de troepenrijen, versterking, grondstoffen, muur en tijd; je controleert het voorbeeld voordat je opslaat. Het laatste rapport verschijnt ook bij de operatie en in de doelwittenlijst. Rapporten ouder dan 45 dagen worden opgeruimd. De **artefactplanner** houdt bij waar artefacten liggen (plakken uit de schatkamer of met de hand), wie van de alliantie het dichtst bij zit en wie de verovering voorbereidt; Natarendorpen in de buurt staan erbij. |
| Troepen | Per dorp een opgave bewaren of een tabel plakken. Elke eenheid heeft per volk een eigen portret met kenmerken en reistijden. Het alliantieleger telt de beschikbare rammen, katapulten, veroveraars en verkenners. De eenhedengids toont de basiswaarden van alle volken. Beschikbare opgaven ouder dan 48 uur tellen niet mee bij voorstellen. De leiding kan opvolgtaken aanmaken. |
| Kaart en diplomatie | Spelers en dorpen zoeken, plekken reserveren, doelen markeren, afspraken en controledatums bijhouden. De kleuren helpen eigen leden, bondgenoten, NAP's en vijanden te herkennen. De kaart is een grasland zoals in het spel: dichtbij zijn dorpen groepjes huizen (groter naarmate er meer inwoners zijn, Natarendorpen als fort) op een veld in de kleur van de relatie, met coördinaatlinialen langs de rand, een X/Y-balk om te springen, een tooltip met naam, inwoners en afstand, en een grote kaart over het hele scherm. Lege velden blijven gras: valleien en oases staan niet in map.sql. |
| Wereld | Statistieken van de hele spelwereld uit de dagkaarten: dorpen, spelers, allianties en inwoners met het verschil sinds gisteren en het verloop, de grootste allianties en spelers met hun groei, en wat er vandaag gebeurde. **Veroveringen** telt per alliantie de gewonnen en verloren dorpen over 1 tot 14 dagen, met een logboek. **Allianties** toont van elke alliantie de leden, groei, volken, het midden van haar gebied en de afstand tot ons. De **volglijst** is van de hele alliantie: per gevolgde speler of alliantie verschijnen nieuwe dorpen, veroveringen, verlies, wisselen van alliantie en stilstand, ook in het overzicht. Op speciale werelden met regio's toont **Regio's** de inwoners, punten en aandelen per regio. |
| Rekenhulp | Reistijden per eenheid tussen twee dorpen met vertrektijden voor een aankomst, een **tegenaanval** die het leger van de aanvaller vlak na thuiskomst raakt (ook vanuit een verdedigingsoproep, en direct als operatie te plannen), wanneer het volgende dorp kan op basis van cultuurpunten, een **graanplanner** die steeds de uitbreiding kiest die zich het snelst terugverdient, en **bouwkosten** van meerdere gebouwen met het NPC-totaal. Speldata van gewone Legends-werelden. |
| Coalitie (online) | Samenwerken met bevriende allianties op dezelfde wereld, zoals een confederatie, wing of NAP-partner. De leider of diplomaat start een coalitie en nodigt een partner uit met een eenmalige code die 24 uur geldig is; maximaal acht allianties per coalitie en vijf coalities per alliantie. Er is een chat voor iedereen en een kanaal voor de leiding van elke alliantie. Deel een verdedigingsoproep of operatie: partners zeggen hulp toe of plannen een golf op dezelfde landingstijd, en die hulp telt mee in de eigen oproep. Wijzigingen aan een gedeelde oproep werken automatisch door. Elke alliantie bepaalt zelf of al haar leden de coalitie zien of alleen de leiding. Met gedeelde kaartmarkeringen wijst de leiding doelen en gevaren aan en reserveren leden plekken voor nieuwe dorpen. Hulpvragen van partners verschijnen ook in het verdedigingskanaal van de eigen Discord-server, tenzij de alliantie de coalitie alleen voor de leiding houdt. Troepenopgaven en interne hulp blijven privé. Op de kaart krijgen partners de kleur van bondgenoten. |
| Leden en werving | Rollen, afwezigheid, sitters en dorpen beheren, kandidaten opvolgen en de ledenlijst naar CSV exporteren. |
| Grondstoffen | Een aanvraag doen, toezeggingen bijhouden, de dichtstbijzijnde vertrekplek voorstellen, vracht en reistijd controleren en ontvangst bevestigen. Bij je eigen toezegging opent **Marktplaats** het verstuurscherm met het doel en je vertrekdorp gekozen. **Vaste bevoorrading** plant handelsroutes (Gold Club) naar een wereldwonder- of artefactdorp: leden kiezen hoeveelheden, tijd en herhaling, de tool telt het totaal per dag en **Route aanmaken in Travian** opent het routeformulier ingevuld. |
| Doelen | Groei volgen, de ruimte in de ambassade bekijken en geregistreerde donaties voor alliantiebonussen optellen. Noteer de in het spel bijgeschreven hoeveelheid. |
| Dagrapport | Kaartveranderingen, groei en ontbrekende opgaven bekijken. Maak een kopieerbaar dagbericht. |
| Discord | De bot en meldingen instellen, spelers aan Discord koppelen en opdrachten raadplegen. |
| Logboek | Als leider de laatste 250 geregistreerde wijzigingen bekijken en een privéback-up maken. |

Bij de eerste dagkaart kan groei ontbreken. Vergelijkingen voor één en drie dagen gebruiken de betreffende eerdere dagkaarten. Een groeicijfer is geen meting van iemands inlogtijd in het spel. Een onbekend veld op de kaart is niet gegarandeerd een vrije vallei. Controleer de plek in Travian.

## Leden en rechten

- **Leider** beheert rollen, toelating, de instellingen, Discord, back-ups en de toegangscode. Er moet altijd minstens één actieve leider met eigen toegang overblijven.
- **Diplomaat** beheert diplomatie en werving. **Aanvalsleider** coördineert operaties. **Verdedigingsleider** beheert verdediging. Deze rollen en de leider kunnen onder meer taken, aankondigingen, afspraken en stemmingen maken.
- **Lid** houdt eigen gegevens bij, meldt aanvallen, zegt hulp toe en reageert op de planning. Een troepenopgave is alleen zichtbaar voor die speler en de leider, aanvalsleider en verdedigingsleider.
- **Beheerprofiel** betekent dat de leiding de speler kan inplannen zonder dat deze al toegang tot het dashboard heeft. Een koppeling met Discord geeft toegang tot de bijbehorende Discord-functies. Voor browsertoegang is een aparte apparaatcode nodig.
- Bij aanmelden met de gedeelde toegangscode keurt de leider de aanvraag eerst goed. Voor een bestaand lid maakt de leider een apparaatcode bij de speler of maakt het lid die zelf in zijn profiel. De code is eenmalig en 15 minuten geldig. Gebruik **Al lid?** op het aanmeldscherm. Een persoonlijke sleutel blijft geldig tot de eigenaar die vervangt of intrekt.
- Automatische import van de dagkaart voegt alleen beheerprofielen toe en koppelt exact overeenkomende namen. Vertrekkers worden gemeld. De leider beslist over toegang en verwijderen. Een bewust verwijderd profiel verschijnt niet automatisch opnieuw.
- Verander de gedeelde toegangscode als die is uitgelekt. Als leider buitengesloten? Start **Herstel leider.cmd** op de server-pc en vul de eenmalige herstelcode binnen 15 minuten in bij **Al lid?**. Bewaar de map en codes privé.

## Discord instellen

1. Maak voor deze alliantie een aparte applicatie in de [Discord Developer Portal](https://discord.com/developers/applications). Gebruik de bot van de applicatie en een server waarop je apps mag installeren. Laat de drie extra Gateway-intents uit en het veld **Interactions Endpoint URL** leeg. De lokale bot ontvangt interacties via de [Discord Gateway](https://docs.discord.com/developers/events/gateway).
2. Kopieer het bottoken op de pagina **Bot**. Schakel in Discord de ontwikkelaarsmodus in onder Geavanceerd. Rechtsklik op je server en kopieer het server-ID.
3. Kies in het dashboard **Discord → Bot verbinden**. Vul het server-ID en bottoken alleen daar in. Op Windows bewaart het programma het token versleuteld onder je eigen Windows-account. Als je in plaats daarvan `DISCORD_TOKEN` instelt, herstart dan de server en laat het tokenveld leeg.
4. Open **Bot uitnodigen** en bevestig op de juiste Discord-server. Geef de bot toegang om de gekozen kanalen te zien, berichten te versturen en links in te sluiten. Beheerdersrechten zijn niet nodig. De bot registreert één servercommando, `/alliantie`, met 25 subcommando’s. Gebruik `/alliantie help` om ze te zien. Discord toont de commando’s in de taal van ieder lid, bijvoorbeeld `/alliance tasks` in het Engels of `/allianz aufgaben` in het Duits.
5. Kies **Kanalen instellen**. Alle onderwerpen staan eerst uit. Wijs alleen gecontroleerde kanalen toe. Iedereen met leestoegang in dat kanaal kan een geplaatst bericht lezen. Controleer ook individuele rollen en kanaalrechten. De optionele vereiste Discord-rol beperkt de commando’s. Er worden geen Discord-rollen uitgedeeld. Maak zo nodig een afzonderlijke vermeldbare rol voor verdedigingsoproepen. Kies hier ook de **taal van de bot in kanalen** (Nederlands, Engels, Duits, Italiaans of Spaans). Privéantwoorden en privéberichten volgen de Discord-taal van elk lid.
6. Stuur desgewenst een **Testbericht** zonder alliantiegegevens. Automatische meldingen gaan over nieuwe items. Via **Bestaand item delen** kun je een bestaand onderwerp bewust publiceren. Het dashboard werkt het oorspronkelijke bericht bij wanneer de stand verandert. Dagberichten en herinneringen hebben eigen momenten.
7. Kies **Maak mijn Discord-code** of **Code voor een lid**. Geef de code privé aan de juiste persoon. In Discord kiest het lid `/alliantie koppel` en vult de code bij de optie **code** in. Een code werkt 15 minuten en één keer. Een Discord-account kan aan één toegelaten profiel gekoppeld zijn. Via `/alliantie meldingen` kiest ieder lid zelf voor privéberichten.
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
