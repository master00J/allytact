import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { accountMember, emptyState, addPlayer, put, writeState, syncState } from '../cloud/workspace.mjs';
import { dashboard, joinTeam } from '../cloud/teams.mjs';
import { discordApi } from '../cloud/discord.mjs';
import { coalitionApi } from '../cloud/coalitions.mjs';
import { housekeep } from '../domain.mjs';
import { availableAt, optimizeDepartures } from '../public/coordination.js';
import { travelSec } from '../public/calc.js';
import { resSum, upgradeCost } from '../public/tools.js';

test('Availability uses declared server hours, understands midnight, and leaves ambiguous values unknown',()=>{
  const time = Date.UTC(2026,11,12,22,45);
  assert.equal(availableAt('07–08 en 23:30–01',time,60),true);
  assert.equal(availableAt('07–08, 23:30–01',time,120),true);
  assert.equal(availableAt('23:30-01',time,135),false);
  assert.equal(availableAt('22:00-24:00',time,0),true);
  for (const s of ['','?', '18:99-20','19–07, on demand','24-01']) assert.equal(availableAt(s,time,0),null);
});

test('Tournament advice matches exhaustive upgrades across villages and never shifts exact timings',()=>{
  const now = Date.now(), landing = now+86400000*2;
  const ops = [{id:'a1',tx:0,ty:0,landing},{id:'b2',tx:0,ty:0,landing:landing+1234000}];
  const wave = (fx,opId='a1',more={}) => ({memberId:'me',fx,fy:0,opId,speed:6,ts:0,...more});
  for (let x=24;x<=90;x+=3) {
    const parts = [wave(x),wave(x,'b2',{offset:9}),wave(42),wave(15,'a1',{exact:14700}),
      wave(80,'a1',{sent:true}),wave(190,'a1',{memberId:'other'})];
    const r = optimizeDepartures(ops,parts,'me',1,5,now);
    assert.equal(r.rows.length,4);
    assert.equal(r.rows.find(row=>row.from==='15|0').proposed,landing-14700000);
    const variants=[];
    for (let a=0;a<=5;a++) for (let b=0;b<=5;b++) {
      if (x===42 && a!==b) continue;
      const first=landing-travelSec(x,6,a)*1000;
      const times=[first,first+1243000,landing-travelSec(42,6,b)*1000,landing-14700000];
      const cost=resSum(upgradeCost('tournament',0,a))+(x===42 ? 0 : resSum(upgradeCost('tournament',0,b)));
      variants.push([Math.max(...times)-Math.min(...times),cost]);
    }
    assert.deepEqual([r.optimized,r.cost],variants.sort(([s,a],[t,b])=>s-t||a-b)[0]);
  }
  assert.equal(optimizeDepartures(ops,[],'me',1,1,now),null);
});

function fixture() {
  const state = emptyState();
  put(state,'settings','alliance',{name:'A',tag:'A'});
  const leadId = addPlayer(state,'owner','Aurelia',true);
  const playerId = addPlayer(state,'member','Luna');
  const otherId = addPlayer(state,'other','Maximus');
  const team = {state, id:randomUUID(), owner_id:'owner', revision:0, trial_until:new Date(Date.now()+86400000).toISOString()};
  const db = {from:() => {
    let patch, matches = true;
    return {
      select(){return this;}, eq(k,v){matches &&= team[k]===v;return this;},
      update(data){patch=data;return this;},
      maybeSingle(){
        if (!matches) return {data:null};
        if (patch) Object.assign(team,patch);
        return {data:patch ? {id:team.id} : team};
      }
    };
  }};
  const actor = uid => accountMember(state,uid);
  const save = (uid, ...ops) => writeState(state,actor(uid),ops,team.owner_id);
  const screen = (uid, previous) => syncState(state,actor(uid),new URLSearchParams(previous ? {since:previous.rev,scope:previous.scope} : {}));
  const call = (uid,action,body={}) => dashboard(db,team,uid,action,new URLSearchParams(),body);
  const dual = (uid,action,args={}) => call(uid,'duals',{action,...args});
  save('owner', ...[playerId,otherId].map(id=>({op:'merge',col:'members',id,data:{approved:true}})));
  return {team,db,state,actor,save,screen,call,dual,leadId,playerId,otherId};
}
const putRow = (col,id,data) => ({op:'set',col,id,data});
const edit = (col,id,data) => ({op:'merge',col,id,data});
const personal = () => ({kind:'manual',side:'home',x:0,y:4,seen:Date.now(),personal:true,note:'private-123'});
const plan = players => ({players,name:'private-456',x:12,y:-5,landing:Date.now()+7200000});

test('A dual of a leader can coordinate as that player, never as a leader or as the account owner', async () => {
  const {team,db,save,call,dual,actor,leadId,playerId} = fixture();
  save('owner',putRow('messages','staff',{body:'secret',channel:'leiding'}),
    putRow('farms','mine',{name:'Castrum',rows:[[0,1]]}),putRow('intel','only',personal()));
  put(team.state,'troops','friends',{memberId:playerId});
  const invite = await dual('owner','invite',{label:'Night'});
  assert.equal(invite.slots.length,1);
  assert.ok(!JSON.stringify(team.state).includes(invite.code.split('.')[1]));
  await assert.rejects(joinTeam(db,'member',invite),{status:409});
  await joinTeam(db,'d1',invite);
  await assert.rejects(joinTeam(db,'d2',invite),{status:400});
  assert.ok(team.accounts.includes('d1'));
  assert.equal(actor('d1').id,leadId);
  assert.equal(actor('d1').role,'lid');
  const view = await call('d1','sync');
  assert.equal(view.dual,'Night');
  assert.equal(view.activity,undefined);
  assert.ok(!view.changes.some(c => ['staff','mine','only','friends'].includes(c.id)));
  for (const action of ['linkcode','joincode','rotate','backup','duals']) {
    await assert.rejects(call('d1',action),{status:403});
  }
  assert.throws(()=>save('d1',edit('members',leadId,{name:'Night'})),{status:403});
  assert.throws(()=>save('d1',{op:'delete',col:'members',id:leadId}),{status:403});
  assert.throws(()=>save('d1',putRow('intel','mine2',personal())),{status:403});
  assert.throws(()=>save('d1',putRow('ops','privileged',{name:'bad'})),{status:403});
  await assert.rejects(discordApi(db,team,'d1',{action:'code'},{DISCORD_APP_ID:'test'},{store:{}}),{status:403});
  await assert.rejects(coalitionApi(db,team,'d1',{action:'create'}),{status:403});
  await call('d1','write',{ops:[putRow('resreq','push',{crop:800,x:1,y:1})]});
  assert.equal(team.state.docs.resreq.push.data.memberId,leadId);
  assert.match(team.state.activity[0].who,/dual: Night/);
  const {slots} = await dual('owner','list');
  assert.ok(!slots[0].until && slots[0].since);
  await dual('owner','revoke',{dualId:slots[0].dualId});
  assert.ok(!team.accounts.includes('d1'));
  await assert.rejects(call('d1','sync'),{status:403});
});

test('Dual slots include pending invites, expire, and are revoked when a member is suspended',async()=>{
  const {dual,db,save,playerId,state} = fixture();
  const codes = [];
  for (let n=0;n<5;n++) codes.push(await dual('member','invite',{label:`name${n}`}));
  await assert.rejects(dual('member','invite',{label:'six'}),{status:409});
  await assert.rejects(dual('other','list',{memberId:playerId}),{status:403});
  await assert.rejects(dual('owner','invite',{memberId:playerId,label:'X'}),{status:403});
  Object.values(state.secret.duals)[0].until=1;
  await assert.rejects(joinTeam(db,'d1',codes[0]),{status:400});
  await joinTeam(db,'d2',codes[1]);
  assert.equal((await dual('owner','list',{memberId:playerId})).slots.length,4);
  save('owner',edit('members',playerId,{approved:false}));
  assert.equal(state.auth.d2,undefined);
  assert.ok(state.auth.member);
  assert.deepEqual(state.secret.duals,{});
  save('owner',edit('members',playerId,{approved:true}));
  await assert.rejects(joinTeam(db,'d3',codes[2]),{status:400});
});

test('Private reports and plans stay out of logs, other profiles, leadership sync and cloud backups',async()=>{
  const {save,screen,call,state,otherId,playerId} = fixture();
  save('member',putRow('plans','circle',plan([otherId])),putRow('intel','report',personal()),
    putRow('farms','myList',{name:'private-789',rows:[[12,-5]]}));
  assert.doesNotMatch(JSON.stringify(state.activity),/private-/);
  assert.doesNotMatch(JSON.stringify(await call('owner','backup')),/private-/);
  assert.doesNotMatch(JSON.stringify(screen('owner')),/private-/);
  assert.throws(()=>save('owner',edit('intel','report',{personal:false})),{status:403});
  assert.throws(()=>save('owner',edit('plans','circle',{note:'changed'})),{status:403});
  const invited = screen('other');
  assert.match(JSON.stringify(invited),/private-456/);
  assert.doesNotMatch(JSON.stringify(invited),/private-123|private-789/);
  const commitment = {fx:0,fy:1,exact:100,sent:false,who:playerId};
  assert.throws(()=>save('other',edit('plans','circle',{commitment,players:[]})),{status:403});
  assert.throws(()=>save('other',edit('plans','circle',{commitment:{...commitment,exact:-1}})),{status:400});
  save('other',edit('plans','circle',{commitment}));
  assert.equal(state.docs.plans.circle.data.departures[0].who,otherId);
  assert.throws(()=>save('member',edit('plans','circle',{x:22})),{status:409});
  save('member',edit('plans','circle',{players:[]}));
  assert.deepEqual(state.docs.plans.circle.data.departures,[]);
  assert.ok(screen('other',invited).changes.some(c=>c.id==='circle' && c.deleted));
  assert.throws(()=>save('other',edit('plans','circle',{commitment})),{status:403});
  save('member',edit('intel','report',{personal:false}));
  assert.match(JSON.stringify(screen('other')),/private-123/);
  assert.throws(()=>save('member',edit('intel','report',{personal:true})),{status:403});
  housekeep(state,Date.now()+16*86400000);
  assert.equal(state.docs.plans.circle.del,true);
});

test('Leaving a group removes departures and deleting the author clears private records',()=>{
  const {save,state,playerId,otherId} = fixture();
  save('member',putRow('plans','circle',plan([otherId])),putRow('intel','report',personal()));
  save('other',edit('plans','circle',{commitment:{fx:0,fy:1,exact:80,sent:true}}));
  save('owner',{op:'delete',col:'members',id:otherId});
  assert.deepEqual(state.docs.plans.circle.data.players,[]);
  assert.deepEqual(state.docs.plans.circle.data.departures,[]);
  save('owner',{op:'delete',col:'members',id:playerId});
  assert.ok(state.docs.plans.circle.del && state.docs.intel.report.del);
});
