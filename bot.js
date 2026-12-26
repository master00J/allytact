// Allytact-bot voor de online versie: één proces voor alle allianties, bijvoorbeeld op een
// Pterodactyl-server. Push werkt ook zonder Discord en Slack. Zie SAAS.md voor de installatie.
import { pathToFileURL } from 'node:url';
import { startBot } from './discord/bot.mjs';
import { startSlack } from './slack/bot.mjs';
import { startPush } from './push/sender.mjs';

export async function startServices(env, { push = startPush, discord = startBot, slack = startSlack, logger = console } = {}) {
  const services = [];
  async function start(fn, error) {
    try {
      const service = await fn(env);
      if (service) services.push(service);
    } catch { logger.error(error); }
  }
  await Promise.all([
    start(push, 'Pushmeldingen niet gestart. Controleer SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY.'),
    start(slack, 'Slack niet gestart. Controleer SLACK_WEBHOOKS_JSON, Supabase en data/slack.json.'),
    (env.DISCORD_TOKEN || env.DISCORD_BOT_TOKEN || '').trim() &&
      start(discord, 'Discord niet gestart. Controleer DISCORD_TOKEN, SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY.')
  ]);
  if (!services.length) return null;
  return { stop: () => Promise.allSettled(services.map(async service => service.stop())) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { process.loadEnvFile(new URL('.env',import.meta.url)); } catch {}
  const services = await startServices(process.env);
  if (!services) process.exit(1);
  let stopping = false;
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    console.log('Allytact-bot stopt.');
    await services.stop();
    process.exit(0);
  });
}
