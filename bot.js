// Allytact-bot voor de online versie: één proces voor alle allianties, bijvoorbeeld op een
// Pterodactyl-server. Supabase met Discord, Slack of beide. Zie SAAS.md voor de installatie.
import { startBot } from './discord/bot.mjs';
import { startSlack } from './slack/bot.mjs';

try { process.loadEnvFile(new URL('.env',import.meta.url)); } catch {}

let bot, slack;
try { slack = await startSlack(process.env); }
catch { console.error('Slack niet gestart. Controleer SLACK_WEBHOOKS_JSON, Supabase en data/slack.json.'); }
try {
  if (!slack || (process.env.DISCORD_TOKEN || process.env.DISCORD_BOT_TOKEN || '').trim()) {
    bot = await startBot(process.env);
  }
} catch {
  console.error('Discord niet gestart. Controleer DISCORD_TOKEN, SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY.');
  if (!slack) process.exit(1);
}
let stopping = false;
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, async () => {
  if (stopping) return;
  stopping = true;
  console.log('Allytact-bot stopt.');
  await Promise.allSettled([bot?.stop(),slack?.stop()]);
  process.exit(0);
});
