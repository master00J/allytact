// Allytact-bot voor de online versie: één proces voor alle allianties, bijvoorbeeld op een
// Pterodactyl-server. Nodig: DISCORD_TOKEN, SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY, als
// omgevingsvariabelen of in een bestand .env naast dit bestand. Zie SAAS.md voor de installatie.
import { startBot } from './discord/bot.mjs';

try { process.loadEnvFile(new URL('.env',import.meta.url)); } catch {}

let bot;
try {
  bot = await startBot(process.env);
} catch (e) {
  // Toon alleen een foutcode of korte melding, nooit het volledige foutobject.
  console.error('Allytact-bot kon niet starten:', e.status || e.code || e.message);
  process.exit(1);
}
let stopping = false;
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, async () => {
  if (stopping) return;
  stopping = true;
  console.log('Allytact-bot stopt.');
  await bot.stop().catch(() => {});
  process.exit(0);
});
