import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { result } from '../cloud/db.mjs';

// Alleen de geconfigureerde allianties en collecties. Geen Discord-tabellen, accounts of privéberichten.
const fields = 'id,revision,trial_until,paid_until,stripe_state';
export function slackStore(db) {
  return {
    async revisions(ids, signal) {
      const rows = await result(db.from('alliances').select(fields).in('id',ids).abortSignal(signal));
      return new Map(rows.map(row => [row.id,row]));
    },
    load(id, topics, signal) {
      const docs = topics.map(t => `${t}:state->docs->${t}`);
      return result(db.from('alliances').select([fields,...docs].join(',')).eq('id',id).abortSignal(signal).maybeSingle());
    }
  };
}

// Eén worker, één atomair vervangen bestand buiten de webroot. Nooit URL's of berichtinhoud.
const dir = new URL('../data/',import.meta.url);
const file = new URL('slack.json',dir), temp = new URL('slack.json.tmp',dir);
export const receipts = {
  async read() {
    try { return JSON.parse(await readFile(file,'utf8')); }
    catch (e) { if (e.code === 'ENOENT') return {}; throw e; }
  },
  async write(json) {
    await mkdir(dir,{recursive:true,mode:0o700});
    await writeFile(temp,json,{mode:0o600});
    await rename(temp,file);
  }
};
