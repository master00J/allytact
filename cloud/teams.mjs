import { randomBytes } from 'node:crypto';
import { log, requireThat, validId } from '../domain.mjs';
import { worldHost } from '../world.mjs';
import { emptyState, put, addPlayer, member, accountMember, writeState, syncState } from './workspace.mjs';
import { acceptDual, dualAccess } from './duals.mjs';
import { visible } from '../public/policy.js';
import { result, hasAccess, requireAccess, saveTeam, uuid } from './db.mjs';
import { plan } from './plan.mjs';

export const invitation = () => randomBytes(12).toString('hex').toUpperCase();

export async function createTeam(db,userId,body) {
  const world = worldHost(body.world);
  const name = typeof body.name==='string' && body.name.trim();
  const tag = typeof body.tag==='string' && body.tag.trim();
  requireThat(name && name.length<=40 && tag && tag.length<=8,'Vul de naam en tag van je alliantie in.');
  const state = emptyState();
  const by = addPlayer(state,userId,body.playerName,true);
  put(state,'settings','alliance',{name,tag,by,at:Date.now(),tzOffset:0,embassy:0,checklist:{},
    worldSpeed:Number(world.match(/\.x(10|1|2|3|5)\./)?.[1]) || 1});
  return result(db.from('alliances').insert({
    name,tag,world,owner_id:userId,accounts:[userId],state,invite_code:invitation(),
    trial_until:new Date(Date.now()+plan.trialDays*86400000).toISOString()
  }).select('id').single());
}

export async function listTeams(db,userId) {
  const teams = await result(db.from('alliances')
    .select('id,owner_id,name,tag,world,trial_until,stripe_customer,stripe_state,paid_until,cancel_at_end')
    .contains('accounts',[userId]));
  return teams.map(t => ({
    id:t.id,name:t.name,tag:t.tag,world:t.world,active:hasAccess(t),owner:t.owner_id===userId,
    ...(t.owner_id===userId ? {trial:t.trial_until,customer:!!t.stripe_customer,
      status:t.stripe_state,until:t.paid_until,ending:t.cancel_at_end} : {})
  }));
}

const invalid = 'De uitnodiging is ongeldig of verlopen.';
const shared = code => /^[A-Fa-f0-9]{24}$/.test(code);

// Voor de uitnodigingslink /j/CODE, ook zonder account. Wie de code heeft, ziet alleen om welke alliantie het gaat.
export async function inviteInfo(db,code) {
  requireThat(shared(code),invalid,404);
  const team = await result(db.from('alliances').select('id,name,tag,world,trial_until,stripe_state,paid_until')
    .eq('invite_code',code.toUpperCase()).maybeSingle());
  requireThat(team,invalid,404);
  return {id:team.id,name:team.name,tag:team.tag,world:team.world,active:hasAccess(team)};
}

export async function joinTeam(db,userId,body) {
  const code = String(body.code || '').trim();
  const parts = code.split('.');
  const personal = parts.length===2 && uuid(parts[0]);
  requireThat(personal || shared(code),invalid);
  const team = await result(db.from('alliances').select('*')
    .eq(personal?'id':'invite_code',personal?parts[0]:code.toUpperCase()).maybeSingle());
  requireThat(team,invalid);
  const state = team.state;
  if (state.auth[userId]) {
    requireThat(!personal, 'Je hebt al een profiel in deze alliantie.', 409);
    return {id:team.id};
  }
  if (personal) {
    const key = parts[1];
    requireThat(/^[A-F0-9]{24}$/.test(key),invalid);
    if (acceptDual(state,userId,key)) {
      requireAccess(team);
      return saveTeam(db,team);
    }
    const link = state.secret.links?.[key];
    requireThat(link && link.until>Date.now(),invalid);
    const target = member(state,link.memberId);
    requireThat(target.managed && target.approved,invalid);
    const row = state.docs.members[target.id];
    put(state,'members',target.id,{...row.data,managed:false,lastSeen:Date.now()});
    state.auth[userId] = {memberId:target.id};
    delete state.secret.links[key];
    log(state,target.name,'members','profiel gekoppeld',target.name);
  } else {
    addPlayer(state,userId,body.playerName);
  }
  requireAccess(team);
  return saveTeam(db,team);
}

export async function dashboard(db,team,userId,action,params,body) {
  requireAccess(team);
  const state = team.state;
  const me = accountMember(state,userId);
  const lead = me.approved && me.role==='leider';
  if (action==='duals') {
    const response = dualAccess(team,me,body);
    if (body.action!=='list') await saveTeam(db,team);
    return response;
  }
  if (action==='sync') {
    const rev = state.rev;
    if (!me.dualId && Date.now()-(me.lastSeen || 0)>300000) {
      const row = state.docs.members[me.id];
      row.data.lastSeen = Date.now();
      row.rev = ++state.rev;
    }
    const response = syncState(state,me,params,team.world);
    const c = state.discord;
    response.discordPending = lead && c?.enabled ? Object.values(c.pending || {}).filter(r=>r.until>Date.now()).length : 0;
    response.discordChat = !!(me.approved && c?.enabled && c.chat);
    response.discordLang = c?.lang || 'nl';
    const changed = rev!==state.rev;
    if (changed) await saveTeam(db,team);
    response.row = team.revision+(changed ? 1 : 0);
    response.now = Date.now();
    return response;
  }
  if (action==='write') {
    requireThat(me.approved,'Wacht op de goedkeuring van de leider.',403);
    const actor = me.dualId ? {...me,name:`${me.name} · dual: ${me.dual}`} : me;
    const response = writeState(state,actor,body.ops,team.owner_id);
    await saveTeam(db,team);
    return response;
  }
  requireThat(lead,'Alleen beschikbaar voor de leider.',403);
  if (action==='joincode') return {joinCode:team.invite_code};
  if (action==='rotate') {
    team.invite_code=invitation();
    await saveTeam(db,team);
    return {joinCode:team.invite_code};
  }
  if (action==='linkcode') {
    const id = body.memberId;
    requireThat(validId(id) && member(state,id).managed,'Kies een beheerprofiel zonder toegang.');
    const links = state.secret.links ||= {};
    for (const [key,link] of Object.entries(links)) {
      if (link.until<=Date.now() || link.memberId===id) delete links[key];
    }
    const key = invitation();
    links[key] = {memberId:id,until:Date.now()+900000};
    await saveTeam(db,team);
    return {code:team.id+'.'+key,minutes:15};
  }
  if (action==='backup') {
    const docs = Object.fromEntries(Object.entries(state.docs).map(([col, rows]) => [
      col, Object.fromEntries(Object.entries(rows).filter(([id,r]) => r.del || visible(me,col,id,r.data)))
    ]));
    return {world:team.world,docs,activity:state.activity};
  }
  requireThat(false,'Onbekende actie.',404);
}
