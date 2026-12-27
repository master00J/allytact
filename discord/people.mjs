// Gekoppelde leden heten op de Discord-server zoals in Travian en krijgen een rol voor hun volk. Wat de bot instelde,
// staat bij de bewijzen van de server (receipts). Hij wijzigt pas weer iets als de naam of het volk verandert, dus wie
// daarna zelf een andere bijnaam kiest, houdt die. Hetzelfde geldt voor de rollen Leden en Leiding, als de bot die aanmaakte.
import { PLAYABLE } from '../public/calc.js';
import { LEADS } from '../public/policy.js';
import { BOT_LANGS,say } from './text.mjs';

const COLORS={1:0xc0504d,2:0x8d99ae,3:0x4f9d69,6:0xd9a441,7:0x9b6fc3,8:0x4a90c2,9:0x4db6ac};
export const who=uid=>'who:'+uid;
export const tribeKey=tribe=>'tribe:'+tribe;
export const tribeRole=(lang,tribe)=>({name:say(lang,'tribe.'+tribe),color:COLORS[tribe],known:BOT_LANGS.map(l=>say(l,'tribe.'+tribe))});

// Speler-ID → naam en volk, één keer per dagkaart opgebouwd.
const books=new WeakMap();
function playersOf(world) {
  if (!world?.villages) return new Map();
  if (!books.has(world)) books.set(world,new Map(world.villages.map(v=>[v[5],{name:String(v[6] || ''),tribe:v[2]}])));
  return books.get(world);
}

// Een rol die de bot aanmaakte en mag uitdelen: hij bestaat nog en geeft geen extra rechten. Anders zou iemand via Allytact
// op de Discord-server meer kunnen dan de beheerders daar toestaan.
export const rankRole=(c,inv,key)=>inv?.canRoles && inv.roles?.find(r=>r.id===c.ranks?.[key]?.id && !r.extra) || null;
// Wat er nog moet gebeuren: [{uid, nick?, tribe?, give?, take?}], {uid, leave:true} voor wie niet meer gekoppeld is en
// {uid, kick:true} voor wie de alliantie verliet en van de server mag (zie tidy). give en take zijn rijen [soort, rol-ID].
export function peoplePlan(state,world,c,receipts,inv) {
  const nicks=c.nicks!==false && inv.canNick,tribes=c.tribes!==false && inv.canRoles,players=playersOf(world),jobs=[];
  const member=l=>{const m=state.docs.members?.[l?.memberId]?.data;return m?.approved?m:null;};
  for (const [uid,l] of Object.entries(c.links || {})) {
    const m=member(l);
    if (!m) continue;
    const old=receipts[who(uid)] || {},p=m.uid?players.get(Number(m.uid)):null,job={uid};
    const nick=[...(p?.name || '').trim()].slice(0,32).join(''),tribe=Number(m.tribe) || p?.tribe;
    // De eigenaar van een server kan door geen enkele bot worden hernoemd.
    if (nicks && nick && nick!==old.nick && uid!==inv.owner) job.nick=nick;
    if (tribes && PLAYABLE.includes(tribe) && tribe!==old.tribe) job.tribe=tribe;
    if (c.handout!==false && inv.canRoles) for (const key of ['member','lead']) {
      const had=old.ranks?.[key],id=rankRole(c,inv,key)?.id,due=key==='member' || LEADS.includes(m.role);
      if (due && id && had!==id) (job.give ||= []).push([key,id]);
      if (!due && had) (job.take ||= []).push([key,had]);
    }
    if (Object.keys(job).length>1) jobs.push(job);
  }
  if (inv.canRoles) for (const [k,r] of Object.entries(receipts)) {
    if (k.startsWith('who:') && !member(c.links?.[k.slice(4)])) jobs.push({uid:k.slice(4),leave:true,roles:[r.role,...Object.values(r.ranks || {})].filter(Boolean)});
  }
  // Eerst de rollen weg: lukt verwijderen niet, dan ziet diegene de kanalen in elk geval niet meer.
  if (inv.canKick) for (const uid of Object.keys(c.kicks || {})) if (uid!==inv.owner) jobs.push({uid,kick:true});
  return jobs;
}
