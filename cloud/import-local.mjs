// Run only on a trusted operator machine. No endpoint accepts uploaded databases.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { requireThat,validId } from '../domain.mjs';
import { LABELS } from '../public/policy.js';
import { emptyState,put } from './workspace.mjs';
import { database,result,saveTeam,uuid } from './db.mjs';
import { invitation } from './teams.mjs';
import { worldHost } from '../world.mjs';

export function prepareImport(local,team,player) {
  const members = Object.entries(local.docs?.members || {}).filter(([,m])=>m.data?.approved && !m.del);
  const leader = members.find(([,m])=>m.data.name===player && m.data.role==='leider' && !m.data.managed);
  const settings = local.docs?.settings?.alliance?.data;
  requireThat(leader && settings,'Gebruik de exacte spelernaam van een actieve lokale leider.');
  requireThat(!local.worldHost || worldHost(local.worldHost)===team.world,'De spelwerelden verschillen.');
  requireThat(team.revision===0 && team.accounts.length===1 && team.accounts[0]===team.owner_id &&
    team.state.docs.members[team.state.auth[team.owner_id].memberId]?.data?.name===player &&
    team.name===settings.name && team.tag===(settings.tag || ''),
    'Gebruik een geheel nieuwe alliantie met dezelfde naam, tag en leider.');
  const state = emptyState();
  for (const [col,rows] of Object.entries(local.docs)) {
    if (!Object.hasOwn(LABELS,col)) continue;
    for (const [id,row] of Object.entries(rows)) {
      if (row.del || !row.data || !validId(id)) continue;
      const data = structuredClone(row.data);
      if (col==='members') {
        if (!data.approved) continue;
        data.lastSeen = 0;
        data.managed = id!==leader[0];
        if (data.managed && data.role==='leider') data.role='lid';
      }
      put(state,col,id,data);
    }
  }
  state.auth[team.owner_id] = {memberId:leader[0]};
  return state;
}

async function main() {
  const [file,id,player,flag] = process.argv.slice(2);
  requireThat(file && uuid(id) && player && (!flag || flag==='--apply'),
    'Gebruik npm run import:local -- pad/naar/db.json alliantie-uuid "Spelernaam" [--apply]');
  const db = database(process.env);
  const team = await result(db.from('alliances').select('*').eq('id',id).single());
  const local = JSON.parse(await readFile(file,'utf8'));
  const state = prepareImport(local,team,player);
  console.log(team.name,'·',team.world,'·',Object.keys(state.docs.members).length,'spelers ·',state.rev,'documenten');
  if (flag!=='--apply') {
    console.log('Controle voltooid. Er is niets opgeslagen.');
    return;
  }
  await saveTeam(db,{...team,state,invite_code:invitation()});
  console.log('Import voltooid. Koppel elk beheerprofiel met een eigen eenmalige code.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error=>{
    console.error(error.status ? error.message : 'Controleer het lokale bestand en de databaseverbinding.');
    process.exitCode=1;
  });
}
