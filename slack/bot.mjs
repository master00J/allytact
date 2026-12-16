import { createHash } from 'node:crypto';
import { database, hasAccess } from '../cloud/db.mjs';
import { visible } from '../public/policy.js';
import { slackRoutes, topics, post } from './webhook.mjs';
import { slackStore, receipts } from './store.mjs';

const hash = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,32);
const member = {approved:true,role:'lid'};
const maxAge = 14*86400000, maxPending = 15*60000;

// Bewaar zelfs in het geheugen geen namen, vrije tekst, locaties, aantallen of reacties.
function snapshot(team, route, now) {
  const items = new Map();
  for (const topic of route.topics) {
    const rule = topics[topic];
    for (const [id,row] of Object.entries(team[topic] || {})) {
      const d = row?.data;
      if (!d || row.del || !visible(member,topic,id,d) || !Number.isSafeInteger(d.at) || d.at > now) continue;
      if (d.status != null && ![rule.open,rule.closed].includes(d.status)) continue;
      const until = d[rule.time] || (topic === 'resreq' ? Infinity : 0);
      if (until !== Infinity && !Number.isSafeInteger(until)) continue;
      const key = hash(team.id,topic,id,d.at);
      const closed = d.status === rule.closed;
      items.set(key,{until,closed});
      // Eerste succesvolle lezing (ook na herstart of verlenging): geen historische aankondigingen.
      if (route.items && !route.items.has(key) && !route.jobs.has(key) && !closed && until > now &&
          d.at >= route.since && now-d.at < maxPending && route.jobs.size < 512) {
        route.jobs.set(key,{topic,at:d.at,sent:false,tries:0,next:0});
      }
    }
  }
  route.since ??= now;
  route.items = items;
  route.revision = team.revision;
}

export async function startSlack(env, {store, book=receipts, send=globalThis.fetch, now=Date.now, logger=console, every=5000}={}) {
  const routes = slackRoutes(env.SLACK_WEBHOOKS_JSON);
  if (!routes.length) return null;
  store ??= slackStore(database(env));
  const saved = await book.read();
  let last = JSON.stringify(saved), running;
  const controller = new AbortController(), {signal} = controller;
  const readSignal = () => AbortSignal.any([signal,AbortSignal.timeout(15000)]);
  for (const r of routes) {
    r.scope = hash(r.id,r.webhook,r.topics);
    r.jobs = new Map(Object.entries(saved[r.scope]?.jobs || {}).filter(([key,j]) =>
      /^[a-f0-9]{32}$/.test(key) && r.topics.includes(j?.topic) && Number.isSafeInteger(j.at)).slice(0,512));
    r.pause = saved[r.scope]?.pause || 0;
  }

  // Eén bericht per alliantie per ronde. Herlees bij een nieuwe revisie, ook vóór een retry.
  async function pump(r, team) {
    if (signal.aborted || (team && team.id !== r.id)) return;
    if (team && hasAccess(team) && (!r.items || r.revision !== team.revision)) {
      team = await store.load(r.id,r.topics,readSignal());
      if (team?.id !== r.id) return;
      if (hasAccess(team)) snapshot(team,r,now());
    }
    if (!team || !hasAccess(team)) {
      r.items = r.since = null;
      r.jobs.clear();
      return;
    }
    for (const [key,job] of r.jobs) {
      const item = r.items.get(key), rule = topics[job.topic], t = now();
      const status = !item ? 'ingetrokken' : item.closed ? rule.closed : item.until <= t ? 'verlopen' : 'nieuw';
      if (t-job.at >= (job.sent ? maxAge : maxPending) || (!job.sent && status !== 'nieuw')) {
        r.jobs.delete(key);
        continue;
      }
      if ((job.sent && status === 'nieuw') || t < job.next) continue;
      if (signal.aborted || t < r.pause || !hasAccess(team)) return;
      const text = `Allytact · ${rule.label} ${key.slice(0,8)}: ${status}.`;
      const result = await post(r.webhook,text,send,signal);
      if (signal.aborted && !result.ok) return;
      if (result.delay) r.pause = now()+result.delay;
      if (result.ok && !job.sent) Object.assign(job,{sent:true,tries:0,next:0});
      else if (!result.ok && result.retry && ++job.tries < 3) job.next = now()+15000*2**(job.tries-1);
      else {
        r.jobs.delete(key);
        if (!result.ok) logger.warn('Slack: melding kon niet worden bezorgd.');
      }
      return;
    }
  }
  async function run() {
    for (let i=0; i<routes.length && !signal.aborted; i+=10) {
      const batch = routes.slice(i,i+10);
      let teams;
      try { teams = await store.revisions(batch.map(r => r.id),readSignal()); }
      catch { if (!signal.aborted) logger.warn('Slack: revisies niet beschikbaar.'); continue; }
      await Promise.all(batch.map(r => pump(r,teams.get(r.id)).catch(() => logger.warn('Slack: alliantie niet bijgewerkt.'))));
    }
    const json = JSON.stringify(Object.fromEntries(routes.map(r => [r.scope,{jobs:Object.fromEntries(r.jobs),pause:r.pause}])));
    if (json !== last) { await book.write(json); last = json; }
  }
  function tick() {
    if (signal.aborted) return Promise.resolve();
    running ??= run().catch(() => logger.warn('Slack: synchroniseren of bewaren mislukt.')).finally(() => { running=null; });
    return running;
  }
  const timer = setInterval(tick,every);
  tick();
  logger.log('Slack-meldingen actief voor '+routes.length+' alliantie(s).');
  return {tick, async stop() { clearInterval(timer); controller.abort(); await running; }};
}
