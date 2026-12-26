import { newId, applyOps, log, requireThat, renewTasks, housekeep, validId } from '../domain.mjs';
import { visible } from '../public/policy.js';

export function emptyState() {
  return { rev:0, docs:{}, activity:[], auth:{}, secret:{} };
}

export function put(db, col, id, data) {
  const table = db.docs[col] ||= {};
  table[id] = {data, rev:++db.rev, v:(table[id]?.v || 0)+1};
}

export function addPlayer(db, userId, playerName, creator=false) {
  requireThat(typeof playerName === 'string' && playerName.trim().length >= 2 && playerName.trim().length <= 40,
    'Kies een spelernaam van 2 tot 40 tekens.');
  const name = playerName.trim();
  const members = Object.values(db.docs.members || {}).filter(m=>!m.del);
  // Een beheerprofiel met deze naam mag: laat de leider deze speler toe, dan krijgt die dat profiel (zie applyOps).
  requireThat(members.every(m=>m.data.name.toLowerCase()!==name.toLowerCase() || m.data.managed && m.data.approved),
    'Deze spelernaam is hier al aangemeld. Log in met het e-mailadres van toen of vraag je leider om hulp.',409);
  requireThat(members.length < 3000, 'De ledenlijst is vol.');
  const id = newId(), now = Date.now();
  put(db,'members',id,{name, role:creator?'leider':'lid', approved:creator,
    status:'actief', joined:now, lastSeen:now, by:id, at:now});
  db.auth[userId] = {memberId:id};
  log(db,name,'members',creator?'opgericht':'aangemeld',name);
  return id;
}

export function member(db,id) {
  const row = validId(id) && db.docs.members?.[id]?.data;
  requireThat(row,'Je hebt geen toegang meer tot deze alliantie.',403);
  return {...row,id};
}

// Kijk bij elk verzoek naar de accountkoppeling, niet alleen naar de speler.
// Een dual van een leider blijft een gewoon lid, ook als de speler promoveert.
export function accountMember(db, userId) {
  const link = db.auth[userId];
  const player = member(db, link?.memberId);
  if (!link.dualId) return player;
  requireThat(player.approved && !player.managed, 'Je hebt geen toegang meer tot deze alliantie.', 403);
  return { ...player, role: 'lid', dual: link.label, dualId: link.dualId };
}

export function syncState(db, me, params, gameHost='') {
  renewTasks(db);
  housekeep(db);
  const scope = [me.id,me.approved,me.role].join('.') + (me.dualId ? '.' + me.dualId : '');
  const since = Number(params.get('since'));
  const reset = !Number.isSafeInteger(since) || since<=0 || since>db.rev || since<(db.purged || 0) || scope!==params.get('scope');
  const changes = [];
  if (reset || since !== db.rev) {
    for (const [col, rows] of Object.entries(db.docs)) {
      for (const [id, row] of Object.entries(rows)) {
        if (!reset && row.rev <= since) continue;
        if (!row.del && visible(me,col,id,row.data)) changes.push({col,id,v:row.v,data:row.data});
        else if (!reset && me.approved && (row.del || ['members','plans','ops','ops_part','reviews'].includes(col))) changes.push({col,id,deleted:true});
      }
    }
  }
  const activity = me.approved && me.role==='leider' && (reset || since!==db.rev) ? db.activity : undefined;
  return {now:Date.now(),rev:db.rev,reset,scope,me:me.id,dual:me.dual,gameHost,changes,activity};
}

export function writeState(db,me,ops,ownerId) {
  const result = applyOps(db,me,ops);
  if (ownerId) {
    const owner = member(db,db.auth[ownerId]?.memberId);
    requireThat(owner.approved && owner.role==='leider','De eigenaar moet actief leider blijven.',403);
  }
  return result;
}
