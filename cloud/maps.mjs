import { gzipSync, gunzipSync } from 'node:zlib';
import { gameDay, mapChanges, nameLinks, rosterPlan } from '../public/insights.js';
import { LEADS } from '../public/policy.js';
import { worldHost, retrieveMap, growth, recordHistory, worldHistory } from '../world.mjs';
import { applyOps, markLeavers, requireThat } from '../domain.mjs';
import { member, accountMember } from './workspace.mjs';
import { result, requireAccess, saveTeam } from './db.mjs';

// De laatst opgehaalde kaart, zonder Travian te bevragen. De bot gebruikt dit; het dashboard ververst.
export async function storedMap(db,host,offset) {
  const cached = await result(db.from('day_maps').select('snapshot').eq('source',host+':'+offset).maybeSingle());
  return cached ? JSON.parse(gunzipSync(Buffer.from(cached.snapshot,'base64')).toString()).world : null;
}

async function dayMap(db,host,offset,force) {
  const source = host+':'+offset;
  const dayAt = (ms=Date.now())=>gameDay(ms,offset);
  const day = dayAt();
  const cached = await result(db.from('day_maps').select('snapshot').eq('source',source).maybeSingle());
  const {world:old,history={days:{}}} = cached
    ? JSON.parse(gunzipSync(Buffer.from(cached.snapshot,'base64')).toString()) : {};
  if (old?.day===day && (!force || Date.now()-old.fetchedAt<600000)) return old;

  let villages;
  try {
    villages = await retrieveMap('https://'+worldHost(host));
  } catch {
    return {...(old || {unavailable:true}),warning:'Dagkaart niet bereikbaar. Controleer je spelwereld of probeer het later opnieuw.'};
  }
  const world = {
    day,source:host,villages,fetchedAt:Date.now(),...growth(history,villages,dayAt),
    compareDay:old?.day===day ? old.compareDay : old?.day,
    changes:old?.day===day ? old.changes : mapChanges(old?.villages,villages)
  };
  history.days[day] = Object.fromEntries(Object.entries(world.growth).map(([id,v])=>[id,v.pop]));
  for (const key of Object.keys(history.days).sort().slice(0,-21)) delete history.days[key];
  recordHistory(history,villages,day,world.changes,old?.day!==day);
  world.hist = worldHistory(history,day,n=>dayAt(Date.now()-n*86400000));
  const snapshot = gzipSync(JSON.stringify({world,history})).toString('base64');
  await result(db.from('day_maps').upsert({source,fetched_at:world.fetchedAt,snapshot}));
  return world;
}

export async function getWorld(db,team,userId,refresh) {
  requireAccess(team);
  const state = team.state, s = state.docs.settings.alliance.data;
  const me = accountMember(state,userId);
  requireThat(me.approved,'Wacht op de goedkeuring van de leider.',403);
  const world = await dayMap(db,team.world,s.tzOffset,refresh && LEADS.includes(me.role));
  if (!world.villages) return world;
  const people = ()=>Object.entries(state.docs.members).filter(([,d])=>!d.del).map(([id,d])=>({...d.data,id,_v:d.v}));
  const leader = member(state,state.auth[team.owner_id].memberId);
  const apply = plan=>{
    if (plan.length) applyOps(state,{...leader,name:'Dagkaart'},plan.map(r=>r.op));
    return plan.length>0;
  };
  // Eerst wie al een account heeft, daarna pas nieuwe beheerprofielen uit de ledenlijst.
  let dirty = apply(nameLinks(world.villages,s,people()));
  if (s.autoRoster && s.aid && state.rosterAt!==world.fetchedAt) {
    apply(rosterPlan(world.villages,s.aid,people()).filter(r=>!state.skipRoster?.[r.uid]));
    state.rosterAt = world.fetchedAt;
    dirty = true;
  }
  if (markLeavers(state,world,leader,leader.id)) dirty = true;
  if (dirty) await saveTeam(db,team);
  // Misschien zag deze kaart net dat dit lid zelf vertrokken is.
  requireThat(member(state,me.id).approved,'Wacht op de goedkeuring van de leider.',403);
  return world;
}
