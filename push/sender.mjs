// Verstuurt de pushmeldingen, ook als niemand het dashboard open heeft. Draait mee in het botproces (bot.js).
// Kijkt elke tien seconden naar de revisie van allianties met een aangemeld apparaat; de inhoud wordt alleen herlezen na
// een wijziging. Wat al verstuurd is, staat in data/push.json, zodat een herstart niets dubbel meldt.
import { readFile, rename, writeFile, mkdir } from 'node:fs/promises';
import { database, hasAccess, result, saveTeam } from '../cloud/db.mjs';

import { viewOf } from '../discord/cards.mjs';
import { alerts } from './alerts.mjs';
import { devicesOf } from './api.mjs';
import { sendPush } from './webpush.mjs';

const MIN = 60000;
export function pushStore(db) {
  const cols = 'id,revision,billing_rev';
  return {
    // Welke allianties een sleutel voor pushmeldingen hebben.
    find: () => result(db.from('alliances').select(cols).not('state->secret->push', 'is', null)),
    revisions: ids => ids.length ? result(db.from('alliances').select(cols).in('id', ids)) : [],
    load: id => result(db.from('alliances').select('*').eq('id', id).maybeSingle()),
    save: team => saveTeam(db, team)
  };
}
const FILE = new URL('../data/push.json', import.meta.url);
export const pushBook = {
  async read() { try { return JSON.parse(await readFile(FILE, 'utf8')); } catch { return {}; } },
  async write(book) {
    const next = new URL('./push.json.new', FILE);
    await mkdir(new URL('./', FILE), { recursive: true });
    await writeFile(next, JSON.stringify(book)); await rename(next, FILE);
  }
};

export async function startPush(env, { store, book = pushBook, send = sendPush, now = Date.now, logger = console, every = 10000, search = 2 * MIN } = {}) {
  store ??= pushStore(database(env));
  const sent = await book.read(), teams = new Map();
  let found = -Infinity, ids = [], running = null, stopped = false, dirty = false;

  async function pump(team) {
    const t = now(), { state } = team, devices = devicesOf(state), keys = state.secret.push, gone = [];
    if (!devices.length || !hasAccess(team)) return;
    const base = viewOf(state, null, t, team.world, 'nl');
    for (const d of devices) {
      // Alleen wat dit lid ook in het dashboard ziet.
      const v = base.as(d.lang);
      if (d.pause > t) continue;
      for (const a of alerts(v, d.member, d.on, d.at)) {
        const key = d.id + ' ' + a.key;
        if (stopped || sent[key] || a.until <= t) continue;
        let r;
        try { r = await send(d, keys, { title: a.title, body: a.body, tag: a.tag || a.key, url: '/app/?id=' + team.id + a.url, ...(a.urgent ? { stay: true } : {}) }, { ttl: Math.min(24 * 3600, (a.until - t) / 1000), urgent: !!a.urgent, now: t }); }
        catch { r = { wait: true }; }
        if (r.gone) { gone.push(d.id); break; }
        if (r.wait) { d.pause = t + MIN; break; }
        if (!r.ok) logger.warn('Pushmelding geweigerd:', r.status);
        sent[key] = Math.max(a.until, t) + 60 * MIN; dirty = true;
      }
    }
    if (gone.length) {
      const latest = await store.load(team.id), box = latest?.state.secret?.push;
      if (box) { box.devices = box.devices.filter(d => !gone.includes(d.id)); await store.save(latest).catch(() => {}); }
      teams.delete(team.id);
    }
  }
  async function run() {
    const t = now();
    let rows;
    if (t - found >= search) { rows = await store.find(); found = t; ids = rows.map(r => r.id); } else rows = await store.revisions(ids);
    for (const id of teams.keys()) if (!ids.includes(id)) teams.delete(id);
    for (const row of rows) {
      if (stopped) break;
      const rev = row.revision + ':' + row.billing_rev;
      if (teams.get(row.id)?.rev !== rev) { const team = await store.load(row.id); if (team?.state.secret?.push) teams.set(row.id, { rev, team }); else { teams.delete(row.id); continue; } }
      await pump(teams.get(row.id).team).catch(e => logger.warn('Pushmeldingen: alliantie overgeslagen.', e?.name));
    }
    for (const [k, until] of Object.entries(sent)) if (until < t) { delete sent[k]; dirty = true; }
    if (dirty) { await book.write(sent); dirty = false; }
  }
  const tick = () => stopped ? Promise.resolve() : running ??= run().catch(e => logger.warn('Pushmeldingen: ronde mislukt.', e?.name || '')).finally(() => { running = null; });
  const timer = every ? setInterval(tick, every) : null;
  if (every) tick();
  return { tick, async stop() { stopped = true; clearInterval(timer); await running; } };
}
