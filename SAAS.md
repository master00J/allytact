# Allytact.com online zetten

Allytact kost € 2,99 per maand incl. btw voor één alliantie in één spelwereld. De eigenaar krijgt 14 dagen gratis toegang zonder betaalkaart. Het proefabonnement start bij het aanmaken van de alliantie. De rest van de spelers kan kosteloos lid worden. Een account kan één alliantie bezitten en lid zijn van meerdere allianties.

## 1. Lokaal bekijken

Gebruik Node.js 24 en voer vanuit de projectmap de volgende opdrachten uit.

```sh
npm ci
npm run dev
```

Open [de website](http://localhost:3000), [de demo](http://localhost:3000/demo/) of [de accountpagina](http://localhost:3000/account/). Na bronwijzigingen bouw je opnieuw met `npm run build`. De previewserver leest de bestanden uit `dist/`. Na wijzigingen in de servercode of de configuratie start je `npm run dev` opnieuw.

De verkooppagina en demo werken zonder externe accounts. De demo draait in het tabblad van de bezoeker. Verversen zet de oefengegevens terug. Zonder Supabase-configuratie verwijst de accountpagina naar de demo. Zonder Stripe-configuratie blijft betalen uitgeschakeld. Voor de oorspronkelijke Windows-versie blijft `npm start` beschikbaar.

## Talen

De interface bestaat in het Nederlands, Engels, Duits, Italiaans en Spaans. De teksten staan in `public/locales*.js`: één regel per sleutel met alle vijf de talen. De bouwstap maakt daar één los bestand per taal van, zodat de browser alleen de gekozen taal laadt. De verkoopsite wordt per taal kant-en-klaar gebouwd: Engels op `/`, de andere talen op `/nl/`, `/de/`, `/it/` en `/es/`, met `hreflang`-verwijzingen voor zoekmachines. Een eerste bezoek op `/` is Engels. Kiest iemand zelf een taal, dan bewaart het cookie `allytact-lang` die keuze.

De server antwoordt in het Nederlands. Bij een foutmelding haalt de browser de vertaling op uit `public/server-text.js`. Een nieuwe zin in een servermelding moet daar ook in staan; `npm test` controleert dat. De inlogmail staat in `supabase/templates/sign-in.html` en moet na een wijziging opnieuw in Supabase worden ingesteld.

## 2. Supabase

1. Maak voor de test een eigen leeg Supabase-project. Kies een passende regio en bewaar het databasewachtwoord in een wachtwoordmanager.
2. Open **SQL Editor** en voer [de migratie](supabase/migrations/20261214104243_allytact.sql) één keer uit. Gebruik je Discord, voer dan daarna ook [de Discord-migratie](supabase/migrations/20261215120000_discord.sql) uit. Voer als laatste [de coalitiemigratie](supabase/migrations/20261216100000_coalitions.sql) uit. Gebruik een apart project voor productie. Alle tabellen gebruiken Row Level Security en staan geen directe toegang toe vanuit een browser. De API controleert het geverifieerde account, het lidmaatschap, de abonnementsstatus en de spelrol.
3. Schakel in **Authentication → Providers** e-mail en nieuwe registraties in. Gebruik eenmalige codes van 6 tot 10 cijfers. Laat anoniem inloggen uit. Stel bij **URL Configuration** de Site URL in voor deze omgeving.
4. Zet in de e-mailsjablonen **Confirm signup** en **Magic Link** een code. Gebruik het [Allytact-sjabloon](supabase/templates/sign-in.html) voor beide e-mails. Kies als onderwerp **Je inlogcode voor Allytact**. De website verwacht dat de speler de code invoert. De korte HTML hieronder werkt ook.
5. Richt voor externe gebruikers een eigen SMTP-afzender in. Controleer verzendlimieten en test met een adres buiten je projectteam. Stel de geldigheid van een code bijvoorbeeld in op 10 minuten.
6. Kopieer de project-URL en de publishable key naar de configuratie. De secret key of oudere service_role-sleutel hoort alleen op de server. Deze sleutel geeft brede toegang binnen dit databaseproject.

```html
<h2>Inloggen bij Allytact</h2>
<p>Je eenmalige inlogcode is <strong>{{ .Token }}</strong>.</p>
<p>Deel deze code met niemand. Heb je hem niet aangevraagd? Dan kun je deze e-mail negeren.</p>
```

[Documentatie e-mailcodes](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [API-sleutels](https://supabase.com/docs/guides/api/api-keys)

## 3. Stripe

1. Begin in een Stripe-sandbox. Maak een product **Allytact** met één vaste terugkerende prijs van **€ 2,99 per maand incl. btw** voor één eenheid. Gebruik de categorie **Software as a service (SaaS) – personal use** (txcd_10103000) en kies **inclusive** op de prijs. De gratis periode begint in Allytact, dus laat de proefperiode op de prijs leeg.
2. Activeer in de [Customer Portal](https://dashboard.stripe.com/settings/billing/portal) factuurgeschiedenis, beheer van betaalmethoden en opzegging aan het einde van de periode. Laat prijswissels en hoeveelheidswijzigingen uit.
3. Maak een beperkte Stripe-sleutel voor de server. Geef schrijftoegang voor klanten, Checkout-sessies en het klantenportaal. Geef leestoegang voor prijzen, producten, abonnementen, Stripe Tax-instellingen en registraties. Sla de sleutel in Vercel op als `STRIPE_SECRET_KEY` van het type **Secret**. Gebruik voor productie uitsluitend de livesleutel van Allytact en de bijbehorende prijs-ID.
4. Voeg in Stripe Workbench een webhook toe op `/api/webhook` onder de huidige publieke `APP_URL`. Bewaar de ondertekeningssleutel van dit specifieke endpoint als `STRIPE_WEBHOOK_SECRET` van het type **Secret**. Kies de onderstaande gebeurtenissen. Controleer of de webhook bereikbaar is als je Vercel Deployment Protection gebruikt.

```text
checkout.session.completed
checkout.session.async_payment_succeeded
checkout.session.async_payment_failed
customer.subscription.created
customer.subscription.updated
customer.subscription.deleted
customer.subscription.paused
customer.subscription.resumed
invoice.paid
invoice.payment_failed
```

### Btw en internationale verkoop

Checkout vraagt Stripe Tax om belasting te berekenen aan de hand van het factuuradres. De kassa volgt de taal van de browser, verzamelt optioneel een btw-nummer voor zakelijke klanten en past dan de verleggingsregeling toe als Stripe Tax dat voor dat land ondersteunt. Allytact controleert de instellingen en blokkeert nieuwe aankopen als Stripe Tax nog niet klaar is of er geen actieve registratie is. Een actieve registratie in één land garandeert geen dekking in andere landen. Stripe houdt alleen rekening met de locaties waar je actief geregistreerd bent en de lokale regels voor het product.

Controleer met je boekhouder in welke landen je belasting moet innen. Stel in [Stripe Tax](https://dashboard.stripe.com/tax) het vestigingsadres in België en de toepasselijke registraties in. Voor een in België gevestigde ondernemer hoort daar de Belgische btw-registratie bij, en bij verkoop aan particulieren in andere EU-landen boven de drempel van € 10.000 de Unieregeling (OSS) via Intervat in België. Gebruik niet de niet-Unieregeling: die is voor ondernemers buiten de EU. Bekijk de [EU-regels voor Stripe Tax](https://docs.stripe.com/tax/supported-countries/european-union) en de [OSS-toelichting van de FOD Financiën](https://financien.belgium.be/nl/E-services/Intervat/oss). Controleer per land welke totaalprijs je consumenten inclusief belasting moet tonen. Houd rekening met de kosten van Stripe Tax.

Gebruik voor tests een eigen sandbox met een testadres en testregistraties. Controleer het belastingbedrag en de reden voor de berekening op een testfactuur, ook bij verlenging. Instellingen en registraties voor tests staan los van de liveomgeving.

### Lokale webhooks en proefperiode

De API controleert de handtekening ook als de Stripe API-sleutel nog ontbreekt. Een ongeldige handtekening geeft HTTP 400. Als een echte abonnementswijziging nog niet verwerkt kan worden, geeft de API HTTP 503 zodat Stripe later opnieuw probeert. Controleer na herstel in Workbench of de melding succesvol is verwerkt.

Bij een domeinwissel pas je de bestaande webhook, de terugkeer- en privacylinks in het klantenportaal en `APP_URL` aan. Controleer dat de webhook rechtstreeks op het nieuwe adres antwoordt zonder doorverwijzing.

Met de Stripe CLI kun je lokaal testen via `stripe listen --forward-to localhost:3000/api/webhook`. Gebruik dan de ondertekeningssleutel uit die tijdelijke sessie. De API verifieert de oorspronkelijke bytes en leest de actuele abonnementstoestand opnieuw bij Stripe. Een succesvolle terugkeer naar de site is op zichzelf onvoldoende om toegang te krijgen.

Bij vroeg afsluiten neemt Checkout het einde van de gratis periode over. Stripe stelt een minimum aan een exacte eindtijd. In de laatste 49 uur rondt Allytact de resterende tijd naar boven af op hele dagen. Na afloop van de proefperiode start een nieuw abonnement meteen. Een abonnement met status `active` of `trialing` geeft toegang tot het vastgelegde periode-einde. Een verlopen proefperiode leidt zonder actief abonnement naar Mijn account.

## 4. Vercel en domein

Importeer [master00J/allytact](https://github.com/master00J/allytact) in een Vercel-project. Gebruik de branch met de SaaS-code. Controleer voor een productiedeploy welke branch Vercel volgt. De lokale Windows-server op de oorspronkelijke main-branch is ongeschikt voor publieke hosting.

Gebruik de repositoryroot, Framework Preset **Other**, Node.js 24, installatie met `npm ci`, build met `npm run build` en outputmap `dist`. [vercel.json](vercel.json) configureert de build, de API in Frankfurt en de beveiligingsheaders. Kies een Vercel-abonnement dat commercieel gebruik toestaat.

Stel onder **Settings → Environment Variables** per omgeving de waarden hieronder in. Maak alleen voor lokale ontwikkeling een kopie van [.env.example](.env.example) als `.env.local`. Bewaar privécodes nooit in Git of in chatberichten. Gebruik testgegevens voor previews en afzonderlijke productiewaarden voor productie.

| Naam | Waarde |
| --- | --- |
| `APP_URL` | Vaste basis-URL, lokaal `http://localhost:3000`. Tot het eigen domein DNS heeft: `https://allytact.vercel.app`. Daarna `https://allytact.com` |
| `SUPABASE_URL` | HTTPS-project-URL van Supabase |
| `SUPABASE_ANON_KEY` | Publishable key of oudere publieke anon-sleutel |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key of oudere service_role-sleutel, uitsluitend server |
| `STRIPE_SECRET_KEY` | Server-API-sleutel van de juiste Stripe-omgeving |
| `STRIPE_PRICE_ID` | De maandprijs met voorvoegsel `price_` |
| `STRIPE_WEBHOOK_SECRET` | Ondertekeningssleutel met voorvoegsel `whsec_` |
| `DISCORD_APP_ID` | Optioneel: het Application ID van de Allytact-bot. Zonder deze waarde blijft Discord online verborgen. Zie stap 6 |

[vercel.json](vercel.json) zet `NODEJS_HELPERS` op `0` zodat de Node-functie de onbewerkte webhook-body kan lezen. Controleer dat dezelfde waarde in Vercel niet is overschreven. Deploy opnieuw na configuratiewijzigingen. Het standaardbeveiligingsbeleid staat verbindingen toe met `https://*.supabase.co`. Pas `connect-src` aan bij gebruik van een eigen Supabase-domein.

Voeg **allytact.com** en eventueel **www.allytact.com** toe onder **Settings → Domains**. Stel bij de domeinbeheerder de DNS-records in die Vercel voor dit project opgeeft. Behoud bestaande mailrecords. Controleer TLS, de primaire domeinnaam en de doorverwijzing van www. Gebruik de primaire naam ook voor de webhook en `APP_URL`.

## 5. Controle voor verkoop

Voer `npm run check:launch` uit met de configuratie van de bedoelde omgeving. De opdracht controleert de website, de maandprijs, de Supabase-instellingen en tabelrechten, het Stripe-portaal en de webhook. De test stuurt een melding van het type `allytact.check` met een geldige en een ongeldige handtekening. Er worden geen gebruikers aangemaakt, e-mails verstuurd of kosten in rekening gebracht. De uitvoer bevat geen sleutelwaarden.

Voor de externe controles moet de URL bereikbaar zijn. Een afgeschermde Vercel-preview kan hiervoor een fout geven. Bij gebruik van een beperkte Stripe-sleutel hebben de controles ook leestoegang tot de portaalconfiguratie en webhook-endpoints nodig. Houd de productiebeveiliging intact en controleer zo nodig deze onderdelen apart.

- Test alle drie de stappen met een nieuw adres. Controleer de code per e-mail, het aanmaken van de alliantie en de toegang tot de juiste spelwereld.
- Nodig een tweede account uit met de link onder **Leden → Uitnodigen**. Controleer dat `/j/CODE` de accountpagina opent met de juiste alliantie, ook na het inloggen, en dat de leider eerst moet goedkeuren. `GET /api/invite?code=` werkt zonder account en geeft alleen naam, tag, spelwereld, het id en of het abonnement loopt. Koppel een geïmporteerd beheerprofiel met een persoonlijke code uit het spelersprofiel.
- Nodig een partner uit met de link onder **Coalitie → Partner uitnodigen**. Controleer dat `/c/CODE` de accountpagina opent met de naam van de coalitie, en dat een leider of diplomaat daarna op de coalitiepagina uitkomt. De code bestaat uit het id van de coalitie en een geheime sleutel uit `state.invites`; de kolommen `invite_code` en `invite_until` worden niet meer gebruikt. `GET /api/invite?coalition=` werkt zonder account en geeft alleen de naam van de coalitie, de naam en tag van de hoofdalliantie, de spelwereld en of de link al gebruikt is.
- Test in Stripe-sandbox een abonnement, een betaling, een mislukte verlenging en opzegging. Controleer webhooks op HTTP 200, de prijs op de factuur, de einddatum en het klantportaal. Zet pas daarna de productieprijs, live-sleutel en live-webhook in de productieomgeving.
- Vul de juridische informatie aan met de bedrijfsnaam, contactgegevens, toepasselijke verkoopvoorwaarden, bewaartermijnen, privacyrechten en opzeggingsinformatie. [De privacypagina](web/privacy.html) beschrijft de technische gegevensstromen. Controleer btw, toestemmingen en de voorwaarden voor commercieel gebruik van de Travian-naam en kaartgegevens.
- Stel back-ups en monitoring in. Spreek een procedure af voor verwijdering van accounts, eigendomsoverdracht en het bewaren of verwijderen van verlopen allianties. De applicatie verwijdert een werkruimte na de proefperiode niet automatisch.

## 6. Discord-bot

Eén Allytact-bot bedient alle allianties. Vercel houdt geen vaste verbinding met Discord open, dus de bot draait als apart Node.js-proces op een eigen server, bijvoorbeeld een Pterodactyl-server. Hij gebruikt dezelfde Supabase-database als de website. Leiders maken geen eigen bot en zien nooit een token.

### Database

Voer in de SQL Editor [de Discord-migratie](supabase/migrations/20261215120000_discord.sql) één keer uit, na de eerste migratie. De tabel `discord_guilds` legt per alliantie één Discord-server vast en bewaart wat de bot over die server bijhoudt: kanalen, rollen, status en verzonden berichten. Net als de andere tabellen is hij niet bereikbaar vanuit een browser.

### Discord-applicatie

1. Maak in de [Discord Developer Portal](https://discord.com/developers/applications) een applicatie **Allytact**. Gebruik een aparte applicatie voor tests.
2. Open **Bot**. Maak een token via **Reset Token** en bewaar het in een wachtwoordmanager. Laat de drie Privileged Gateway Intents uit. Laat **Public Bot** aan, zodat leiders de bot aan hun eigen server kunnen toevoegen, en **Requires OAuth2 Code Grant** uit.
3. Open **Installation**. Zet **Guild Install** aan; User Install is niet nodig. Laat het veld **Interactions Endpoint URL** onder General Information leeg: de bot ontvangt commando's via de [Discord Gateway](https://docs.discord.com/developers/events/gateway).
4. Kopieer het **Application ID** onder General Information. Zet het in Vercel als `DISCORD_APP_ID` en deploy opnieuw. Daarna verschijnt het tabblad Discord in het online dashboard. Het dashboard maakt zelf de uitnodiging met de rechten Kanalen bekijken, Kanalen beheren, Berichten versturen, Links insluiten, Bijnamen beheren, Rollen beheren en Leden verwijderen.
5. Zet tweestapsverificatie aan op het Discord-account dat eigenaar is van de applicatie. Servers die tweestapsverificatie eisen voor beheer, laten de bot anders [geen kanalen aanmaken](https://docs.discord.com/developers/topics/permissions).

Discord laat een niet-geverifieerde bot op maximaal 100 servers toe. Vraag de verificatie aan in de Developer Portal zodra je richting die grens gaat.

### Bot-server

Gebruik Node.js 24, bij Pterodactyl een Node.js-egg met een Node 24-image. Zet de projectbestanden in de servermap, zonder `node_modules`, `dist`, `data` en `.env`-bestanden. Installeer de bibliotheken met `npm ci --omit=dev` en start met `node bot.js`. Zet de instellingen als omgevingsvariabelen in het panel, of in een bestand `.env` naast `bot.js` volgens [bot.env.example](bot.env.example).

| Naam | Waarde |
| --- | --- |
| `DISCORD_TOKEN` | Het bottoken uit de Developer Portal. `DISCORD_BOT_TOKEN` werkt ook, zoals in veel Pterodactyl-eggs |
| `SUPABASE_URL` | Dezelfde project-URL als in Vercel |
| `SUPABASE_SERVICE_ROLE_KEY` | Dezelfde secret key als in Vercel |
| `ANTHROPIC_API_KEY` | Optioneel, voor het vertalen van berichten. Zie [Berichten vertalen](#berichten-vertalen) |
| `APP_URL` | Optioneel, het adres van de site voor de koppelknop in Discord. Zonder deze waarde is dat `https://www.allytact.com` |

- Laat precies één bot tegelijk met dezelfde database werken. Twee processen kunnen meldingen dubbel versturen. Stop de bot op de server voordat je met dezelfde gegevens op je eigen pc test.
- De secret key geeft volledige toegang tot de database. Beveilig de server, geef panel- en SFTP-toegang alleen aan vertrouwde beheerders en zet de sleutel en het token nooit in Git.
- Na het starten toont de console `Allytact-bot online als … Gekoppelde servers: …`. Het token en de databasesleutel komen niet in de logboeken.
- Bij een update vervang je de bestanden, voer je opnieuw `npm ci --omit=dev` uit en herstart je de bot. De commando’s worden bij elke start op elke server bijgewerkt.

### Berichten vertalen

Een lid klikt in Discord met rechts op een bericht, of houdt het ingedrukt op de telefoon, en kiest **Apps → Vertalen**. De bot antwoordt privé in de taal die dat lid bij de bot koos, of anders in zijn Discord-taal. Dat werkt ook voor kaarten van de bot zelf en voor talen die de bot verder niet spreekt, zoals Pools of Frans.

1. Maak in de [Claude Console](https://platform.claude.com/) een API-sleutel, bij voorkeur in een eigen workspace met een maandlimiet.
2. Zet hem als `ANTHROPIC_API_KEY` in `.env` op de botserver en herstart de bot. De console toont `Vertalen staat aan.` Zonder sleutel staat **Vertalen** niet in Discord en werkt de rest gewoon.

- Discord stuurt alleen het aangewezen bericht mee. De intent Message Content blijft uit. De tekst gaat naar Anthropic en komt niet in de database of de logboeken. De bot onthoudt een vertaling hooguit een uur, zodat hetzelfde bericht maar één keer per taal wordt vertaald.
- Per lid zijn er 20 nieuwe vertalingen per tien minuten en per alliantie 500 per dag. Het model en de grenzen staan bovenaan in [discord/translate.mjs](discord/translate.mjs).
- De leider kan vertalen uitzetten via **Discord → Kanalen instellen**.

### Een alliantie koppelt Discord

De leider kiest in het dashboard **Discord → Bot toevoegen aan Discord** en daarna **Servercode maken**. Iemand met het recht **Server beheren** gebruikt in Discord `/alliantie koppel` (Engels: `/alliance link`) met die code. In het antwoord kiest die persoon de taal van de kanalen en wie ze mag zien; daarna maakt de bot de kanalen aan, en desgewenst ook de rollen. Zolang een server niet gekoppeld is, ziet elk lid de commando’s in de eigen Discord-taal, of in het Engels als de bot die taal niet spreekt. Daarna staan de commando’s en alle antwoorden in de taal van de bot. Een lid kan voor zijn eigen antwoorden een andere taal kiezen onder `/alliantie help`. Een servercode werkt één keer en 30 minuten. De database bewaart alleen een vingerafdruk van servercodes en persoonlijke codes. Een Discord-server hoort bij één alliantie en een alliantie bij één server. Leden maken daarna hun eigen Discord-code, zoals in de [lokale versie](README.md#discord-instellen).

Direct na het koppelen vraagt de bot in Discord welke rol de leiding heeft en wie de kanalen mag zien: een rol of iedereen op de server. Na die laatste keuze maakt hij de kanalen aan, in de taal van de bot, en zet hij de meldingen aan. Heeft de server nog geen rollen, dan maakt de knop **Maak ook de rollen** in één keer de [rollen](#rollen-die-de-bot-maakt) en de kanalen. Alleen wie de server koppelde, kan dit in Discord kiezen, en alleen in het eerste halfuur. In het dashboard kan de leider hetzelfde via **Discord → Kanalen laten aanmaken**, ook voor een deel van de kanalen of voor een kanaal dat later is verwijderd. Wat al een bereikbaar kanaal heeft, blijft zoals het is. Eigen kanalen toewijzen kan nog steeds via **Kanalen instellen**.

### Kanalen op de server

| Categorie | Kanalen | Wie schrijft |
| --- | --- | --- |
| Allytact | Start hier, Prikbord, Agenda, Stemmingen, Dagbericht | De bot |
| Algemeen | Algemene chat, Vragen en hulp, Gevechtsverslagen, Spraakchat | De leden |
| | Sitters | De bot |
| Oorlog | Verdediging, Operaties | De bot |
| | Oorlogschat, Commandokamer (spraak) | De leden |
| Economie | Grondstoffen, Nieuwe dorpen, Groepstaken, Alliantiebonussen | De bot |
| Leiding | Leidingoverleg, Diplomatie | De leiding |
| | Aanmeldingen | De bot |

De indeling staat in `public/discord-options.js`. De Commandokamer en Diplomatie staan eerst uit; vink ze in het dashboard aan als je ze nodig hebt. De categorie Leiding is alleen zichtbaar voor de gekozen leidingrol, ook als de andere kanalen openbaar zijn. Zonder leidingrol zien alleen beheerders van de server ze. In **Start hier** staat één vaste uitleg met knoppen om te koppelen, privéberichten aan te zetten en een aanval te melden.

Een server van voor deze indeling heeft alles in de categorie **Allytact**. Kies dan **Discord → Kanalen toevoegen**. Daar vink je de nieuwe kanalen aan en laat je de bestaande naar de juiste categorie verplaatsen. Hun rechten en berichten blijven zoals ze zijn. Een kanaal met een eigen naam of op een eigen plek verplaatst de bot niet.

De bot geeft de rechten mee bij het aanmaken van een kanaal en wijzigt ze daarna niet. Een server die de bot al had voor deze functie, mist het recht Kanalen beheren. Het dashboard toont dan een link om de uitnodiging opnieuw te openen; de koppeling en de instellingen blijven bestaan. Werk bij een update eerst de bot bij en daarna de website.

### Rollen die de bot maakt

De online bot maakt op verzoek rollen op de Discord-server. Dat kan met de knop direct na het koppelen, bij **Discord → Kanalen laten aanmaken**, of later met **Rollen laten aanmaken** in hetzelfde tabblad.

| Rol | Wie hem krijgt | Extra rechten |
| --- | --- | --- |
| Leden | Vanzelf: elk gekoppeld en toegelaten lid | Nooit |
| Leiding | Vanzelf: leider, diplomaat, aanvalsleider en verdedigingsleider, zolang de rol geen extra rechten heeft | Naar keuze |
| Verdedigers | Een lid kiest hem zelf met een knop in Start hier of bij Verdediging | Nooit |
| Aanvallers | Een lid kiest hem zelf met een knop in Start hier | Nooit |
| Eigen rol | Je geeft hem zelf in Discord | Naar keuze |

- Extra rechten zijn: berichten van anderen verwijderen, leden tijdelijk dempen, bijnamen van anderen wijzigen, leden in spraak dempen en verplaatsen, @everyone en alle rollen vermelden, kanalen beheren en leden van de server verwijderen. Verbannen, rollen beheren, de server beheren en Beheerder biedt Allytact niet aan. Die stel je in Discord zelf in.
- **Een rol met extra rechten deelt de bot nooit uit.** Anders zou iemand met een rol in Allytact op de Discord-server meer kunnen dan de beheerders daar toestaan. Geef zo'n rol in Discord zelf aan de juiste personen. Krijgt een rol later in Discord extra rechten, dan stopt het uitdelen ook.
- De bot kan alleen rechten geven die hij zelf heeft. Mist hij er een, dan toont het dashboard een uitnodiging met precies die rechten erbij.
- Een bestaande rol neemt de bot niet over. Is de naam al in gebruik, dan heet de nieuwe rol bijvoorbeeld **Allytact Leden**. Bij een eigen rol kies je dan een andere naam.
- Mogen alleen Leden de kanalen zien, dan blijft **Start hier** zichtbaar voor iedereen. Daar koppelt een nieuw lid zijn profiel; daarna krijgt het de rol en ziet het de andere kanalen.
- Kanalen die er al zijn, veranderen niet. Geef een nieuwe rol daar in Discord zelf toegang.
- Na het ontkoppelen, of als iemand niet meer bij de leiding hoort, neemt de bot de rol terug. Het vanzelf geven van Leden en Leiding zet de leider uit via **Discord → Kanalen instellen**.
- De rollen heten in de taal van de bot en volgen een andere taal. Een eigen naam blijft staan.

### Travian-namen en volksrollen

Zodra een lid zijn Discord-account koppelt, krijgt het op de server zijn Travian-naam als bijnaam en een rol voor zijn volk. De naam komt van de dagkaart, dus het lid moet in het dashboard ook zijn Travian-account hebben gekozen. Een nieuwe naam of een ander volk volgt vanzelf. Na het ontkoppelen gaat de volksrol weg; de bijnaam blijft staan. De regels staan in `discord/people.mjs`.

- De leider zet namen en rollen los van elkaar aan of uit via **Discord → Kanalen instellen**. Ze staan standaard aan, maar werken pas met de rechten **Bijnamen beheren** en **Rollen beheren**. Een server die de bot al had, mist die rechten. Het dashboard toont dan een link om de uitnodiging opnieuw te openen.
- Discord staat de bot alleen toe leden te wijzigen van wie de hoogste rol onder de rol van de bot staat. Sleep de rol **Allytact** daarom boven de rollen van je leden. De eigenaar van een server kan door geen enkele bot worden hernoemd. Het dashboard noemt bij wie het niet lukte en waarom.
- Volksrollen hebben geen rechten en heten zoals het volk in de taal van de bot. Bestaat er al een rol met die naam zonder extra rechten, dan gebruikt de bot die. Een rol met extra rechten deelt hij nooit uit.
- De bot onthoudt wat hij instelde en wijzigt pas weer iets als de naam of het volk in Travian verandert. Kiest iemand daarna zelf een andere bijnaam, dan blijft die staan.

### Vertrokken leden

Elke dagkaart laat zien wie nog in de alliantie zit. Verlaat een gekoppeld lid haar, dan staat het op de website bij **Leden → Vertrokken leden** en krijgt de leiding één bericht in het kanaal Aanmeldingen, of anders in het leidingkanaal. De regels staan in `leavers` (`public/insights.js`) en `markLeavers` (`domain.mjs`). De website kijkt bij elke geopende dagkaart; de bot vergelijkt ook met de laatst opgehaalde kaart, maar haalt zelf niets op bij Travian.

- **Standaard stopt er niets vanzelf.** De leider zet het aan via **Vertrokken leden → Instellen**, los voor de website en voor Discord. Wie al vertrokken was, staat daar in een lijst met vinkjes.
- Als vertrokken telt alleen wie eerder in de alliantie stond en nu in een andere of in geen alliantie zit. Een speler die nog moet worden uitgenodigd, of die bewust van buiten is toegelaten, valt er dus buiten. Wie helemaal van de kaart verdween, wordt alleen gemeld.
- Vleugels vul je in met hun tag. Wie daarheen gaat, geldt niet als vertrokken.
- Bij twijfel houdt iedereen toegang en beslist de leider: als meer dan een vijfde van de leden (en meer dan drie) tegelijk weg is, als de alliantie niet meer op de kaart staat, of als de eigenaar er zelf niet meer in zit. De eigenaar verliest nooit toegang.
- Het profiel en de gegevens blijven bewaard. **Weer toelaten** draait alles terug; daarna verwijdert dezelfde kaart dit lid niet opnieuw.
- **Discord.** De bot verwijdert alleen leden met een gekoppeld Discord-account. Eerst gaan de rollen van Allytact weg, daarna het lid zelf. Dat vraagt het recht **Leden verwijderen**; een server die de bot al had, mist dat en krijgt op de pagina Discord een link om de uitnodiging opnieuw te openen. De eigenaar van de server en iemand met een rol boven die van de bot kan de bot niet verwijderen; het dashboard noemt hen. Een opdracht die niet lukt, vervalt na dertig dagen of zodra de leider iemand weer toelaat. Verbannen doet de bot nooit.

### Verdedigen en toelaten in Discord

- **Aanval melden.** Een lid klikt op de knop bij Verdediging of Start hier, of gebruikt `/alliantie oproep` zonder opties, en plakt zijn verzamelplaats. De bot leest aankomst, aanvaller en golven met dezelfde regels als het plakvenster op de website en maakt per aanval een oproep. Wat er al stond, komt er niet dubbel in. Een lid meldt alleen eigen dorpen; de leider en verdedigingsleider ook die van anderen. De geplakte tekst wordt niet bewaard. Discord staat 4000 tekens per veld toe, dus bij een lange pagina kopieert het lid alleen de aankomende troepen.
- **Gericht oproepen.** Wie privéberichten aanzette en nog op tijd kan zijn, krijgt een bericht met de uiterste vertrektijd en een knop naar de verzamelplaats. Een troepenopgave van de laatste 48 uur gaat voor; anders rekent de bot met de traagste verdediger van het volk vanaf het dichtstbijzijnde dorp. Hoogstens twaalf leden per oproep en vijf berichten per lid per uur. De eigenaar van het dorp, afwezige leden en wie al hulp toezegde, krijgen niets. De leider zet dit uit via **Kanalen instellen**. De regels staan in `discord/callout.mjs`.
- **Persoonlijke opdrachten.** Een opdracht uit de verdedigingsverdeler gaat als privébericht naar het lid of de ingestelde sitter, nooit naar een kanaal. **Ik stuur dit** noteert de hulp en geeft een knop om het vertrek te bevestigen. Wie de opdracht gaf, krijgt bericht als iemand niet kan of niet antwoordt. Alleen leden die privéberichten aanzetten krijgen zo’n bericht; anderen zien de opdracht op hun startscherm.
- **Leden toelaten.** Een nieuwe aanmelding komt in het kanaal Aanmeldingen en als privébericht bij een leider die dat aanzette, met wat de dagkaart over die naam weet. Alleen de leider kan **Toelaten** of **Weigeren** gebruiken, en weigeren vraagt om een bevestiging. Iedereen kan zich met elke naam aanmelden, dus vraag het na in Travian. Zonder kanaal of privébericht staan de aanmeldingen ook onder `/alliantie overzicht`.

### Een sitter aanvragen

Een lid dat weg is, klikt op **Sitter aanvragen** in het kanaal Sitters of Start hier, of vraagt het aan op de website bij **Leden → Sitters**. Het vult in vanaf wanneer en hoe lang het weg is, wat de sitter moet doen en eventueel uitleg. Ook na `/alliantie status` met weg of vakantie biedt de bot die knop aan.

1. De aanvraag komt in het kanaal Sitters. Elk ander toegelaten lid kan op **Ik neem het over** klikken.
2. Het lid krijgt een privébericht met de speler die het in Travian moet toevoegen, onder Voorkeuren → Sitter, en klikt daarna op **Ingesteld**. Pas dan staat de sitter in het profiel en krijgt die speler bericht.
3. Haakt de sitter af, dan staat de aanvraag weer open. Heeft iemand zes uur voor vertrek nog niemand, of is de sitter nog niet ingesteld, dan volgt één herinnering.

De tool vraagt nooit om een wachtwoord en stelt zelf niets in bij Travian. Een sitter logt in met het eigen account; zie de [uitleg van Travian](https://support.travian.com/en/articles/14-sitters-and-duals). Een lid heeft één open aanvraag van hoogstens 60 dagen, en niemand kan een ander als sitter opgeven. Afgelopen aanvragen verdwijnen na 14 dagen. De regels staan in `domain.mjs` en `discord/sitter.mjs`, de teksten in `discord/text-sitters.mjs`. Een server die de bot al had, krijgt het kanaal via **Discord → Kanalen toevoegen**; tot dan werken de knop in Start hier en de website.

### Een plek voor een nieuw dorp claimen

Een lid klikt op **Dorp claimen** in het kanaal Nieuwe dorpen of Start hier, of doet het op de website bij **Kaart → Nieuwe dorpen**. Het vult de coördinaten in, het soort vallei, hoelang de claim geldt en of de plek voor zichzelf is of een tip voor een ander.

1. De plek komt in het kanaal Nieuwe dorpen. Niemand anders kan een lopende claim overnemen; de leider kan hem wel vrijgeven of op de website aan een ander lid geven. Dat lid krijgt daar bericht van.
2. Zijn de kolonisten weg, dan klikt het lid op **Kolonisten vertrokken**. Allytact schat de aankomst met de looptijd van het volk, of neemt de tijd over die het lid invult.
3. De dagkaart sluit de claim af zodra het dorp er staat. Staat er een andere speler, dan krijgt het lid bericht dat de plek bezet is.
4. Een dag voor de claim verloopt volgt één herinnering. Daarna, of twee dagen na de aankomst zonder nieuw dorp, mag een ander lid de plek overnemen.

Een claim is een afspraak binnen de alliantie: hij houdt geen andere spelers tegen, en de dagkaart loopt hoogstens een dag achter. Privéberichten gaan alleen naar leden die ze aanzetten. Afgelopen claims verdwijnen na 14 dagen, vrije tips blijven staan. De regels staan in `domain.mjs`, `public/settle.js` en `discord/settle.mjs`, de teksten in `public/locales-settle.js` en `discord/text-settle.mjs`. Een server die de bot al had, krijgt het kanaal via **Discord → Kanalen toevoegen**; tot dan werken de knop in Start hier en de website.

### Het commando /oorlog

Discord staat 25 subcommando’s per commando toe en `/alliantie` zit vol. Alles voor een drukke avond staat daarom in een tweede commando, dat net als het eerste de taal van de bot volgt.

| Commando | Wat je ziet |
| --- | --- |
| `/oorlog nu` | Inkomende aanvallen, operaties, wie waakt en open noodoproepen |
| `/oorlog planning` | Jouw vertrekken, opdrachten en diensten op volgorde van tijd |
| `/oorlog versterkingen` | Beschikbare verdediging per regio; aanvoerders zien ook wie |
| `/oorlog nachtwacht` | De diensten, met knoppen om je op te geven of af te melden |
| `/oorlog vijand` | Het profiel van een speler, met suggesties tijdens het typen |
| `/oorlog gereed` | Je aanvalsgolven, met knoppen **Gereed** en **Kan niet** |
| `/oorlog tekorten` | Oproepen, graan en diensten waar nog iets ontbreekt |
| `/oorlog nood` | Een noodoproep versturen |

Een noodoproep gaat als privébericht naar wie op dat moment waakt en naar de aanvoerders die er volgens hun actieve uren zijn. Pakt niemand hem binnen vijf minuten op, dan volgt de rest van de leiding. Alleen leden die privéberichten aanzetten krijgen zo’n bericht; de oproep staat ook op de website. Geheime operaties verschijnen alleen voor wie ze op de website ook ziet. De regels staan in `discord/warroom.mjs`, de teksten in `discord/text-war.mjs`.

### Pushmeldingen

Voor alleen pushmeldingen volstaan `SUPABASE_URL` en `SUPABASE_SERVICE_ROLE_KEY` op de worker. Start `node bot.js` ook als jullie Discord en Slack niet gebruiken. Als één dienst niet kan starten, blijven de andere diensten draaien.

Het botproces (`node bot.js`) verstuurt ook de pushmeldingen. Er is geen extra sleutel, omgevingsvariabele of migratie nodig: elke alliantie krijgt bij de eerste aanmelding een eigen sleutelpaar in het afgeschermde deel van de werkruimte. Back-ups en andere leden zien dat deel niet. Draait de bot niet, dan komen er geen pushmeldingen.

- De inhoud is versleuteld volgens RFC 8291. Alleen adressen van de pushdiensten van Google, Mozilla, Apple en Microsoft worden aanvaard.
- Een lid heeft hoogstens zes apparaten. Een apparaat verdwijnt zodra het lid geen toegang meer heeft of de pushdienst het adres intrekt.
- `data/push.json` onthoudt wat al verstuurd is, zodat een herstart niets dubbel meldt. Houd `data/` daarom schrijfbaar en persistent.
- Van een geheime operatie staat de naam niet in de melding.
- Een privébericht geeft alleen een melding met de naam van de afzender, na twintig seconden en alleen als het nog ongelezen is. Een apparaat dat al meldingen kreeg, zet dit soort zelf aan bij **Meldingen**.
- Werk bij een update de bot en de website kort na elkaar bij. De regels staan in `push/alerts.mjs`, de verzending in `push/sender.mjs`.

### Privéberichten

Er is geen migratie nodig. De berichten staan in de werkruimte van de alliantie, in `dms`, en de leesmarkeringen in `dm_seen`. `visible` in `public/policy.js` bepaalt wie ze krijgt en geldt zowel voor de synchronisatie als voor de back-up. De grenzen staan in `DM` in hetzelfde bestand: 1.000 tekens, 200 berichten per gesprek, 600 per afzender, 6.000 per alliantie, 90 dagen en 20 berichten per minuut. De bot leest de berichten alleen om te bepalen wie een pushmelding krijgt.

### Invullen onder een oproep

Onder een open oproep, een verzoek om grondstoffen en een donatiedoel staan knoppen. Ze openen in Discord een venster waarin een lid invult wat het stuurt: vanuit welk eigen dorp, welke troepen of grondstoffen, hoeveel en eventueel de aankomsttijd. Zonder aankomsttijd schat de bot de looptijd uit afstand, eenheid, toernooiveld en wereldsnelheid. Bij **Ik ga sturen** berekent hij het laatste vertrek. De kaart in het kanaal telt de hulp daarna mee, en het lid kan de invoer meteen ongedaan maken. De vensters en de regels staan in `discord/forms.mjs`, de teksten in `discord/text-forms.mjs`.

Een lid koppelt zijn Discord-account één keer. Wie nog niet gekoppeld is en op zo'n knop klikt, krijgt een persoonlijke knop naar het dashboard. Daar ziet het lid om welk Discord-account het gaat en bevestigt het. De link werkt een kwartier en één keer; de database bewaart alleen een vingerafdruk. Bevestig nooit een link die je van iemand anders kreeg: dan zou die persoon op jouw naam kunnen invullen. Een persoonlijke code met `/alliantie koppel` blijft ook werken. Discord vertelt de bot niet welk Travian-account iemand heeft; daarom is die ene bevestiging nodig.

De commando’s staan per server geregistreerd, niet wereldwijd. De bot vergelijkt elke vijf seconden de ingestelde taal met wat er op de server staat en stuurt alleen een wijziging naar Discord. De interne namen blijven gelijk, zodat rechten die je in Discord per commando instelde blijven staan. Ga je terug naar een oudere versie van de bot die het commando wereldwijd registreert, dan ziet iedereen de commando’s dubbel tot de nieuwe versie weer draait.

De bot kijkt elke vijf seconden welke allianties zijn gewijzigd en verstuurt dan de meldingen. Een testbericht of direct gedeeld onderwerp uit het dashboard komt in een wachtrij die de bot binnen enkele seconden afhandelt. De bot geeft elke minuut een teken van leven. Na 2,5 minuut zonder teken toont het dashboard dat de bot even niet bereikbaar is. Zonder actief abonnement verstuurt de bot niets en verwijst hij naar Mijn account. Met **Koppeling wissen** maakt de leider de server weer vrij; de bot zelf verwijdert hij via Discord.

## Bestaande lokale alliantie overzetten

De import is een beheerdershandeling voor de eigen vertrouwde Windows-database. Gebruik geen door klanten aangeleverde bestanden. Maak een privéback-up en stop de lokale server. Maak online een nieuwe alliantie met exact dezelfde naam, tag en leider op de juiste spelwereld. Bewerk nog niets. Noteer de UUID uit de dashboard-URL achter `?id=`. Stel de Supabase-variabelen in op een vertrouwde beheermachine.

Voer eerst de controle uit en vergelijk de doelomgeving, het aantal spelers en de wereld. Alleen de tweede opdracht schrijft naar Supabase.

```sh
npm run import:local -- data/db.json ALLIANTIE-UUID "Spelernaam"
npm run import:local -- data/db.json ALLIANTIE-UUID "Spelernaam" --apply
```

De import weigert een reeds gewijzigde doelalliantie. De eigenaar behoudt de toegang. Overige goedgekeurde leden worden beheerprofielen en extra leiders krijgen tijdelijk de rol Lid. Verstrek via **Leden → Account koppelen** per persoon een eenmalige code. Controleer de identiteit voor het herstellen van leidersrollen. Oude sessies, aanmeldverzoeken, lokale sleutels, Discord-instellingen, logboek en kaartcache gaan niet mee.

## Techniek en grenzen

- Het online dashboard hergebruikt de spelregels en rechten van de lokale tool. De online API gebruikt per alliantie een JSONB-document met een versienummer. Gelijktijdige wijzigingen kunnen een 409 geven. Het dashboard haalt dan opnieuw de gegevens op. Stripe gebruikt een aparte revisie.
- De werkruimte heeft een technische limiet van 3 MB aan seriële JSON. Afgelopen oproepen, operaties, verzoeken, taken, afspraken, stemmingen en oude chat worden automatisch opgeruimd volgens de termijnen in de README. Controleer de groei van chat, logboek en opgaven voor intensief gebruik. Splits bij grotere volumes de veelgebruikte collecties op in afzonderlijke tabellen. Van oude aanvallen blijft per vijand een korte samenvatting over, de laatste 60 evaluaties blijven bewaard en seizoensarchieven blijven staan tot de leider ze verwijdert.
- De server actualiseert de openbare dagkaart op aanvraag. Met een actief dashboard controleert de browser de kaart ieder halfuur en gewone wijzigingen om de 15 seconden. Herhaaltaken worden bijgewerkt bij synchronisatie. De Discord-bot draait als apart proces buiten Vercel; zie stap 6.
- `npm test` voert de lokale tests, de SaaS-tests en de SQL-migratie in tijdelijk PostgreSQL uit. `npm run test:site` en `npm run test:browser` gebruiken Playwright. Installeer zo nodig Chromium met `npx playwright install chromium` of wijs `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` naar een bestaande Chromium-installatie.

## Optioneel: uitgaande Slack-meldingen

Gebruik één `node bot.js`-worker met de Supabase-instellingen uit stap 6. Discord mag aan of uit; voor alleen Slack zijn geen Discord-token, koppeling of extra migratie nodig. Stel uitsluitend op de worker het geheim `SLACK_WEBHOOKS_JSON` in. Zonder deze variabele staat Slack uit. Vorm met placeholders:

```json
{"<alliantie-UUID>":{"webhook":"<Slack Incoming Webhook-URL>","topics":["defense","ops","resreq"]}}
```

Vraag toestemming van de alliantieleider, controleer de UUID uit `?id=` en maak per alliantie een eigen [Slack Incoming Webhook](https://api.slack.com/messaging/webhooks) voor een besloten ledenkanaal. Alleen HTTPS op `hooks.slack.com` is toegestaan. Kies per alliantie expliciet de onderwerpen: `defense` (verdedigingsoproepen), `ops` (operaties) en/of `resreq` (grondstoffenverzoeken). Ongeldige configuratie schakelt heel Slack uit. Herstart na wijzigingen; verwijder de vermelding en trek de webhook bij Slack in om te stoppen. Zet de URL nooit in de browserconfiguratie, Git of logs.

Slack ontvangt alleen het onderwerp, een korte referentie en de status van activiteit die gewone alliantieleden mogen zien. Ook het tijdstip van een melding kan informatie prijsgeven. Geen spelersnamen, coördinaten, vrije tekst, troepen, rapporten of privéberichten. Sluiten, verlopen en intrekken geven een vervolgbericht; het origineel blijft in Slack staan. Alleen bij een geldig abonnement of proefperiode.

Houd `data/` privé, schrijfbaar en persistent. `data/slack.json` bevat lokale verzendbewijzen zonder webhook of berichttekst (maximaal 512 per alliantie, opvolging tot 14 dagen). De eerste lezing meldt geen bestaande items; activiteit tijdens stilstand kan dus ontbreken. Maximaal drie pogingen per melding, geen garantie tegen dubbele bezorging bij een time-out of crash. Lokale mocktests: `node --test test/slack.mjs`.
