import { seedDemo } from '../demo.mjs';
import { emptyState,put,member,syncState,writeState } from '../cloud/workspace.mjs';
import { requireThat } from '../domain.mjs';
import { t, getLang } from '../public/i18n.js';

const db = emptyState();
const world = seedDemo((...args)=>put(db,...args), getLang());
const roles = ['lea','max','ida','finn','luna'];
let actor = 'lea';
async function api(path,body) {
  const {pathname,searchParams} = new URL(path,location.origin);
  const me = member(db,actor);
  if (pathname==='/api/demo') {
    actor = roles.includes(body.as) ? body.as : 'lea';
    return {token:actor,memberId:actor};
  }
  if (pathname==='/api/world') return world;
  if (pathname==='/api/sync') return syncState(db,me,searchParams);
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
