// Databasekant van coalities. Elke coalitie is één rij met een eigen revisie: een gelijktijdige
// wijziging van een partner overschrijft nooit iets. De regels staan in cloud/coalition.mjs.
import { requireThat } from '../domain.mjs';
import { accountMember } from './workspace.mjs';
import { result, requireAccess, uuid } from './db.mjs';
import { LIMITS, INVALID, viewer, refsOf, stale, refresh, createCoalition, joinCoalition, splitCode, inviteOf, act, viewFor } from './coalition.mjs';

const COLUMNS = 'id,world,alliances,state,revision,created_at';

const load = (db, id) => result(db.from('coalitions').select(COLUMNS).eq('id', id).maybeSingle());

// Compare-and-swap op de revisie. Een coalitie zonder allianties verdwijnt.
async function store(db, c) {
  if (!c.alliances.length) {
    await result(db.from('coalitions').delete().eq('id', c.id).eq('revision', c.revision).select('id'));
    return null;
  }
  requireThat(Buffer.byteLength(JSON.stringify(c.state)) < 2000000,'De werkruimte is vol. Neem contact op met de beheerder.',413);
  const saved = await result(db.from('coalitions').update({
    alliances: c.alliances, state: c.state, refs: refsOf(c.state), revision: c.revision + 1
  }).eq('id', c.id).eq('revision', c.revision).select('revision').maybeSingle());
  requireThat(saved, 'Iemand heeft net iets gewijzigd. Controleer de nieuwe gegevens en probeer opnieuw.', 409);
  c.revision = saved.revision;
  return c;
}

function known(param) {
  const have = new Map();
  for (const part of String(param || '').split(',').slice(0, LIMITS.perAlliance * 2)) {
    const [id, rev] = part.split(':');
    if (uuid(id) && /^\d{1,15}$/.test(rev || '')) have.set(id, Number(rev));
  }
  return have;
}

// Synchronisatie: één kleine query naar revisies en versies. De volledige rij komt alleen mee als
// er iets veranderde, of als de eigen alliantie een gedeelde oproep sindsdien heeft aangepast.
async function overview(db, team, v, params) {
  const rows = await result(db.from('coalitions').select('id,revision,refs').contains('alliances', [team.id]));
  const have = known(params?.get('have'));
  const coalitions = [];
  for (const row of rows) {
    let c = null;
    if (stale(row.refs, team, v)) {
      c = await load(db, row.id);
      if (c && refresh(c, team, v)) {
        try { await store(db, c); } catch (e) {
          if (e.status !== 409) throw e;
          c = await load(db, row.id);
        }
      }
    }
    if (!c && have.get(row.id) === row.revision) continue;
    c ||= await load(db, row.id);
    if (c && have.get(c.id) !== c.revision) coalitions.push(viewFor(c, v));
  }
  return { ids: rows.map(r => r.id), coalitions: coalitions.filter(Boolean), canManage: v.manage, max: LIMITS.perAlliance, team: team.id };
}

async function count(db, teamId) {
  return (await result(db.from('coalitions').select('id').contains('alliances', [teamId]))).length;
}

async function invited(db, code) {
  const link = splitCode(code), c = link && await load(db, link.id), invite = inviteOf(c, link?.key);
  requireThat(invite, INVALID, 404);
  return { c, invite };
}

// Voor de uitnodigingslink /c/CODE, ook zonder account. Wie de link heeft, ziet alleen welke coalitie en alliantie erachter zitten.
export async function coalitionInvite(db, code) {
  const { c, invite } = await invited(db, code), host = c.state.members[c.state.host] || {};
  return { coalition: true, name: c.state.name, world: c.world, tag: host.tag || '', host: host.name || '', used: !!invite.by };
}

// Wat iemand met zo'n link kan, per eigen alliantie: 'in' (zit er al in), 'join' (mag aansluiten), 'ask' (alleen de leider of
// diplomaat mag dat) of 'world' (een andere spelwereld).
export async function coalitionTeams(db, userId, code) {
  const { c } = await invited(db, code);
  const teams = await result(db.from('alliances').select('id,world,name,tag,state').contains('accounts', [userId]));
  return Object.fromEntries(teams.map(team => {
    let v = null;
    try { v = viewer(team, accountMember(team.state, userId)); } catch (e) { if (!e.status) throw e; }
    return [team.id, !v?.approved ? 'ask' : c.alliances.includes(team.id) ? 'in' : team.world !== c.world ? 'world' : v.manage ? 'join' : 'ask'];
  }));
}

export async function coalitionApi(db, team, userId, body, params) {
  requireAccess(team);
  const v = viewer(team, accountMember(team.state, userId));
  requireThat(v.approved, 'Wacht op de goedkeuring van de leider.', 403);
  if (!body) return overview(db, team, v, params);
  const action = body.action;
  if (action === 'create') {
    requireThat(v.manage, 'Alleen de leider of diplomaat beheert coalities.', 403);
    requireThat(await count(db, team.id) < LIMITS.perAlliance, 'Je alliantie zit al in vijf coalities.', 409);
    const fresh = createCoalition(v, body.name);
    const c = await result(db.from('coalitions').insert(fresh).select(COLUMNS).single());
    return { coalition: viewFor(c, v) };
  }
  if (action === 'join') {
    requireThat(v.manage, 'Alleen de leider of diplomaat beheert coalities.', 403);
    const link = splitCode(body.code);
    requireThat(link, INVALID);
    requireThat(await count(db, team.id) < LIMITS.perAlliance, 'Je alliantie zit al in vijf coalities.', 409);
    for (let attempt = 0; ; attempt++) {
      const c = await load(db, link.id);
      requireThat(inviteOf(c, link.key), INVALID);
      joinCoalition(c, v, link.key);
      try {
        await store(db, c);
        return { coalition: viewFor(c, v) };
      } catch (e) { if (e.status !== 409 || attempt >= 2) throw e; }
    }
  }
  requireThat(uuid(body.id), 'Kies een coalitie.');
  for (let attempt = 0; ; attempt++) {
    const c = await load(db, body.id);
    requireThat(c && c.alliances.includes(team.id), 'Geen toegang tot deze coalitie.', 403);
    const extra = act(c, v, body);
    try {
      const saved = await store(db, c);
      return { ...extra, coalition: saved && saved.alliances.includes(team.id) ? viewFor(saved, v) : null, gone: !saved || !saved.alliances.includes(team.id) };
    } catch (e) { if (e.status !== 409 || attempt >= 2) throw e; }
  }
}
