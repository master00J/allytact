# Allytact Selectiehulp

Optionele, onafhankelijke MV3-extensie voor desktop. Handmatig plakken in Allytact blijft ook zonder extensie werken. De helper voert geen spelacties uit. Controleer zelf welke hulpmiddelen volgens de spelregels zijn toegestaan.

## Lokaal laden

Geen build, pakketinstallatie of koppeling met een account nodig. Gebruik bij voorkeur eerst het demo-HQ en niet-gevoelige voorbeeldtekst.

- **Chrome 127 of nieuwer:** open `chrome://extensions/`, zet Ontwikkelaarsmodus aan en kies **Uitgepakte extensie laden**. Selecteer deze map `extension/`.
- **Firefox 140 of nieuwer:** open `about:debugging#/runtime/this-firefox`, kies **Tijdelijke add-on laden** en selecteer `extension/manifest.json`. Deze lokale installatie verdwijnt bij het herstarten van Firefox.

Gebruik een normaal venster. Sta toegang tot `https://www.allytact.com` toe en vernieuw een al geopende HQ-tab na het laden of bijwerken van de extensie. Zet het extensie-icoon eventueel vast voor de uitleg bij fouten. Verwijderen kan via hetzelfde extensiebeheer; vernieuw daarna het HQ.

## Van selectie naar plakveld

1. Laat in dit browserprofiel precies één HQ open: `https://www.allytact.com/app/` (je gewone alliantie-URL met `?id=…`) óf `https://www.allytact.com/demo/`. Ook HQ-tabs in andere vensters tellen mee.
2. Selecteer op je spelwereld alleen de gewenste zichtbare regels. Kies met de rechtermuisknop of via het toetsenbordmenu **Selectie klaarzetten in Allytact**. Selecteer nooit wachtwoorden, privéberichten, accountgegevens, tokens of persoonlijke links. De helper kan zulke inhoud in jouw selectie niet betrouwbaar herkennen.
3. Ga zelf naar het juiste HQ. Open **Verdediging → Opgaven plakken** voor binnenkomende meldingen, **Aanvallen → Inlichtingen → Rapport plakken** voor een rapport of **Aanvallen → Artefacten → Lijst plakken** voor de schatkamer. Ook de plakvelden voor een heldwaarneming, inkomende handelaren en farmlijsten werken. Gebruik het voorbeeldformaat van het betreffende veld: niet elke selectie uit het spel is direct leesbaar. Beschikbare knoppen hangen af van je rol.
4. Geef het lege plakveld focus en kies **Selectie invoegen** (ook met Tab en Enter of spatie). Bestaande tekst wordt niet overschreven. Met **Selectie wissen** vervalt alleen de wachtende selectie.
5. Controleer de tekst en het voorbeeld in Allytact. Bij rapporten start je zelf het inlezen. Corrigeer of annuleer waar nodig. Alleen de knoppen van de app verwerken of bewaren je gegevens definitief.

Bij geen of meerdere HQ-tabs wordt niets verstuurd. De uitleg staat bij het extensie-icoon op de **speltab** (`!`) als de browser de uitleg niet vanzelf opent. Laat een eerdere selectie eerst invoegen, wissen of verlopen; een tweede vervangt die niet.

## Grenzen en privacy

- Alleen `contextMenus` en hosttoegang tot `https://www.allytact.com/*`. Die toegang is per host nodig om HQ-tabs te herkennen zonder brede `tabs`-toestemming. Het paginascript draait alleen in het hoofddocument van `/app/` en `/demo/`, ook met query of fragment. De extensie opent of bestuurt geen tabs.
- Geen toegang tot de spelwebsite als host, geen spelscript en geen uitlezen van de spelpagina. Het contextmenu levert de selectie en paginagegevens. De extensie controleert lokaal de herkomst en stuurt uitsluitend de platte selectietekst met een vast berichttype naar het HQ-script, geen URL of tabgegevens.
- Ondersteund: HTTPS-spelwerelden met twee tot vijf labels vóór `.travian.com`, bijvoorbeeld `ts1.x1.europe.travian.com`. Alleen `dorf1.php`, `dorf2.php`, `build.php`, `berichte.php`, `karte.php`, `report` en `village/statistics` (de laatste twee ook met subpaden). Geen frames, bewerkbare velden of privévensters. Maximaal 32.768 UTF-16-eenheden. De browser kan opmaak en regeleinden bij de selectie veranderen.
- De extensie doet geen netwerkverzoeken en gebruikt geen klembord, cookies, account-API's, logs of permanente opslag. De selectie blijft in het geheugen van het geïsoleerde HQ-script en staat vóór het invoegen niet in de pagina. Ze vervalt na vijf minuten, bij het verlaten of vernieuwen van de pagina, bij wissen of na eenmalig invoegen. Na het invoegen is de tekst, net als na handmatig plakken, beschikbaar voor de app.

## Testen

Voer vanuit `allytact-saas/` uit: `node --test test/extension.mjs`. De tests draaien de echte scripts met nagebootste browser-API's, DOM, klok en focus. Ze vereisen geen browser of netwerk en installeren niets.

Handmatige controle per browser, zonder gegevens op te slaan:

1. Probeer de menuactie zonder HQ en met twee demo-tabs. Controleer de uitleg en dat geen selectie aankomt. Herhaal daarna met één demo-tab.
2. Controleer dat het HQ alleen een instructie toont en geen dialoog opent. Probeer alle drie de plakvelden, ook met een al geopende dialoog. Controleer toetsenbordfocus, leesbaarheid bij inzoomen en de aankondigingen met een schermlezer. Na invoegen hoort de focus terug in het veld. Kies telkens **Annuleren**.
3. Controleer dat notities, **Troepen → Opgaven plakken**, reeds ingevulde velden en niet-ondersteunde pagina's geen tekst ontvangen. Probeer wissen, vernieuwen, vijf minuten wachten en een tweede selectie.
4. Controleer in de ontwikkelaarshulpmiddelen dat de extensie geen verzoeken verstuurt en op de spelwereld geen script laadt. Gewoon netwerkverkeer van het spel of het HQ zelf staat hier los van.
