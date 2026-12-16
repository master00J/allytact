# Allytact-promovideo

Een filmische video van 90 seconden (1920×1080, 30 fps) die laat zien wat Allytact doet: het overzicht, verdediging, aanvallen, de kaart, farmlijsten, groepsplannen, bevoorrading, inlichtingen, duals en de Discord-bot. Er is een Engelse en een Nederlandse versie.

## Maken

Draai deze stappen vanuit deze map, na `npm install`:

1. `npm run capture` bouwt de website. Daarna maakt het schermafbeeldingen van de echte demo in het Engels en het Nederlands en zet het lettertypes en beelden in `public/`.
2. `npm run music` maakt `public/music.wav`. Dit is eigen muziek, volledig in code gemaakt, dus zonder samples en zonder licenties.
3. `npm run studio` opent een voorbeeld in de browser.
4. `npm run render:en` en `npm run render:nl` maken de video's in `out/`.

## Hoe het in elkaar zit

- **Tijdlijn:** `src/timeline.js` bepaalt de scènes in maten van 2 seconden. De muziek leest dezelfde tijdlijn en zet een slag op elke scènewissel. Wijzig je hier een lengte, draai dan opnieuw `npm run music`.
- **Tekst:** alle tekst staat per taal in `src/text.js`. Namen, tijden en bedragen komen uit de demo en uit de echte botteksten (`discord/text.mjs`).
- **Scènes:**
  - `src/scenes-a.jsx`: intro, haak, overzicht, verdediging en aanvallen;
  - `src/scenes-b.jsx`: kaart, commandotools, duals, beloftes en afsluiter;
  - `src/discord.jsx`: de Discord-scène.

## Licentie van Remotion

Remotion is gratis voor particulieren en voor bedrijven met hooguit drie medewerkers. Een groter team heeft een bedrijfslicentie nodig, zie remotion.dev/license.
