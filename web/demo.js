import { seedDemo, seedCoalition } from '../demo.mjs';
import { emptyState,put,member,syncState,writeState } from '../cloud/workspace.mjs';
import { viewer, refsOf, stale, refresh, act, viewFor, LIMITS } from '../cloud/coalition.mjs';
import { requireThat } from '../domain.mjs';
import { t, getLang } from '../public/i18n.js';

const db = emptyState();
const world = seedDemo((...args)=>put(db,...args), getLang());
const team = {id:'demo-leg',world:'demo',state:db};
// Eén voorbeeldcoalitie met de partneralliantie NOVA, met dezelfde regels als online.
const coalition = seedCoalition(db, world, getLang());
const roles = ['lea','max','ida','finn','luna'];
let actor = 'lea';
function coalitionApi(me,body,searchParams) {
  const v = viewer(team,me);
  if (!body) {
    if (stale(refsOf(coalition.state),team,v) && refresh(coalition,team,v)) coalition.revision++;
    const known = String(searchParams.get('have') || '').split(',').includes(coalition.id+':'+coalition.revision);
    return {ids:[coalition.id],coalitions:known?[]:[viewFor(coalition,v)],canManage:v.manage,max:LIMITS.perAlliance,team:team.id};
  }
  requireThat(!['create','join'].includes(body.action) && body.id===coalition.id,t('demo.coalOne'),403);
  requireThat(!['leave','remove'].includes(body.action),t('demo.coalKeep'),403);
  // Werk op een kopie: een geweigerde handeling laat de coalitie ongemoeid.
  const draft = structuredClone({...coalition,state:coalition.state});
  const extra = act(draft,v,body);
  Object.assign(coalition,draft,{revision:coalition.revision+1});
  return {...extra,coalition:viewFor(coalition,v)};
}
async function api(path,input) {
  // Zoals over het netwerk: lege velden vallen weg en niets blijft gedeeld met het scherm.
  const body = input && JSON.parse(JSON.stringify(input));
  const {pathname,searchParams} = new URL(path,location.origin);
  const me = member(db,actor);
  if (pathname==='/api/demo') {
    actor = roles.includes(body.as) ? body.as : 'lea';
    return {token:actor,memberId:actor};
  }
  if (pathname==='/api/world') return world;
  if (pathname==='/api/sync') return syncState(db,me,searchParams);
  if (pathname==='/api/coalition') return coalitionApi(me,body,searchParams);
  if (pathname==='/api/write') {
    requireThat(!body.ops.some(op=>op.col==='members' && roles.includes(op.id) &&
      (op.op==='delete' || op.data?.role || op.data?.approved!==undefined)),
      t('demo.keepRoles'),403);
    return writeState(db,me,body.ops);
  }
  throw new Error(t('demo.ownOnly'));
}
globalThis.allytact = {api,demo:true,prefix:'allytact.demo.'};
await import('../public/app.js');
