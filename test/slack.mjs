// Alleen lokale mocks: geen bot.js, omgevingsbestand, netwerk of echte verzendadministratie.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { startSlack } from '../slack/bot.mjs';
import { slackStore } from '../slack/store.mjs';
import { slackRoutes } from '../slack/webhook.mjs';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
const hook = n => ['https://hooks.slack.com/services','T'+n.repeat(8),'B'+n.repeat(8),'mock_'+n.repeat(20)].join('/');
const route = (webhook=hook('1'),topics=['defense']) => ({webhook,topics});
const config = {[A]:route(),[B]:route(hook('2'),['ops','resreq'])};
const tomorrow = new Date(Date.now()+86400000).toISOString();
const response = (status=200,headers={}) => new Response(status===200?'ok':hook('1'),{status,headers});

test('uit tenzij expliciet ingesteld; ongeldige invoer lekt geen geheim', async () => {
  assert.equal(await startSlack({}), null);
  assert.equal(await startSlack({SLACK_WEBHOOKS_JSON:'{}'}), null);
  const bad = raw => assert.throws(() => slackRoutes(raw),{message:'Ongeldige SLACK_WEBHOOKS_JSON.'});
  const url = hook('1');
  for (const s of [url.replace('https','http'),url.replace('.com','.com.invalid'),url.replace('.com','.com@localhost'),
    url.replace('.com','.com:444'),url.replace('services','services/../services'),url+'?x',url+'#',url+'\n',url+'/extra']) {
    bad(JSON.stringify({[A]:route(s)}));
  }
  bad('{"'+url+'":');
  for (const v of [[],null,{other:route()},{[A]:{webhook:url}},{[A]:{...route(),enabled:false}},{[A]:route(),[B]:route()},
    ...[[],['troops'],['defense','intel'],['__proto__'],['messages'],'ops'].map(t => ({[A]:route(url,t)}))]) bad(JSON.stringify(v));
});

test('Supabase-adapter vraagt alleen gekozen collecties van de juiste alliantie op', async () => {
  const calls = [];
  const db = createClient('https://mock.invalid','mock',{auth:{persistSession:false,autoRefreshToken:false},
    global:{fetch:async (url,opts) => {
      calls.push({url:new URL(url),method:opts.method});
      return Response.json([{id:A,revision:2}]);
    }}});
  const store = slackStore(db), signal = new AbortController().signal;
  assert.equal((await store.revisions([A,B],signal)).get(A).revision,2);
  assert.equal((await store.load(A,['defense'],signal)).id,A);
  assert.ok(calls.every(c => c.method==='GET' && c.url.pathname==='/rest/v1/alliances'));
  const [revs,docs] = calls.map(c => c.url.searchParams);
  assert.equal(revs.get('id'),`in.(${A},${B})`);
  assert.doesNotMatch(revs.get('select'),/state->|\*/);
  assert.equal(docs.get('id'),'eq.'+A);
  assert.equal(docs.get('select'),revs.get('select')+',defense:state->docs->defense');
});

function mock(t) {
  let bot, clock = Date.now(), saved = '{}';
  const teams = new Map([[A,{id:A,revision:1,trial_until:tomorrow}],[B,{id:B,revision:1,stripe_state:'active',paid_until:tomorrow}]]);
  const calls = [], logs = [], answers = [], loads = [];
  const options = {
    every:3600000, now:() => clock,
    book:{read:async () => JSON.parse(saved),write:async s => { saved=s; }},
    store:{
      revisions:async ids => new Map(ids.map(id => [id,teams.get(id)])),
      async load(id,topics) { loads.push({id,topics}); return structuredClone(teams.get(id)); }
    },
    logger:{log:(...a) => logs.push(a),warn:(...a) => logs.push(a)},
    async send(url,opts) {
      calls.push({url,...opts,payload:JSON.parse(opts.body)});
      const answer = answers.shift();
      if (answer instanceof Error) throw answer;
      return answer || response();
    }
  };
  t.after(async () => {
    await bot?.stop();
    assert.doesNotMatch(JSON.stringify([logs,saved,calls.map(c => c.payload)]),/hooks\.slack|mock_|PRIVÉ|@channel|11111111-|22222222-/);
  });
  return {
    calls,answers,loads,teams,now:() => clock,
    async start(routes=config) {
      await bot?.stop();
      bot = await startSlack({SLACK_WEBHOOKS_JSON:JSON.stringify(routes)},options);
      await bot.tick();
    },
    tick(ms=0) { clock+=ms; return bot.tick(); },
    put(id,topic,key,fields={}) {
      const team = teams.get(id);
      team.revision++;
      const rows = team[topic] ??= {};
      rows[key] = fields === null ? {del:true} : {data:{
        at:clock,arrival:clock+3600000,landing:clock+3600000,by:'PRIVÉ',note:'<!@channel>',name:'PRIVÉ',troops:'PRIVÉ',
        ...rows[key]?.data,...fields
      }};
    }
  };
}

test('stille start, gescheiden onderwerpen, anonieme status en intrekking na herstart', async t => {
  const s = mock(t);
  s.put(A,'defense','oud');
  await s.start();
  assert.equal(s.calls.length,0);
  s.put(A,'defense','PRIVÉ',{status:'open'});
  s.put(A,'ops','andere');
  for (const col of ['intel','troops','messages','ops_part','defense_resp','respledge']) s.put(A,col,'PRIVÉ');
  s.put(B,'ops','operatie',{status:'gepland'});
  s.put(B,'defense','ander');
  await Promise.all([s.tick(),s.tick()]);
  assert.equal(s.calls.length,2);
  const call = s.calls.find(c => c.url===hook('1'));
  assert.match(call.payload.text,/^Allytact · Verdedigingsoproep [a-f0-9]{8}: nieuw\.$/);
  assert.match(s.calls.find(c => c.url===hook('2')).payload.text,/Operatie/);
  assert.equal(call.method,'POST');
  assert.equal(call.redirect,'error');
  assert.ok(call.signal instanceof AbortSignal);
  assert.deepEqual(call.payload,{text:call.payload.text,mrkdwn:false,unfurl_links:false,unfurl_media:false});
  await s.tick();
  assert.equal(s.loads.length,4);
  await s.start();
  s.put(A,'defense','PRIVÉ',{note:'PRIVÉ'});
  s.put(A,'defense','oud',null);
  await s.tick();
  assert.equal(s.calls.length,2);
  s.put(A,'defense','PRIVÉ',{status:'gesloten'});
  s.put(B,'ops','operatie',null);
  await s.tick();
  await s.tick();
  assert.equal(s.calls.length,4);
  assert.equal(s.calls.findLast(c => c.url===hook('1')).payload.text,call.payload.text.replace('nieuw','gesloten'));
  assert.match(s.calls.findLast(c => c.url===hook('2')).payload.text,/ingetrokken/);
  s.put(B,'resreq','verzoek',{deadline:s.now()+5000});
  await s.tick();
  assert.match(s.calls.at(-1).payload.text,/Grondstoffenverzoek.*nieuw/);
  await s.tick(10000);
  assert.match(s.calls.at(-1).payload.text,/verlopen/);
});

test('nieuw kanaal ontvangt geen oude retries of vervolgberichten', async t => {
  const s = mock(t);
  await s.start();
  s.put(A,'defense','aangekondigd');
  await s.tick();
  s.answers.push(response(503));
  s.put(A,'defense','wacht');
  await s.tick();
  await s.start({[A]:route(hook('3'))});
  s.put(A,'defense','aangekondigd',null);
  s.put(A,'defense','gesloten',{status:'gesloten'});
  s.put(A,'defense','voorbij',{arrival:s.now()-1});
  s.put(A,'defense','onbekend',{status:'PRIVÉ'});
  await s.tick(60000);
  assert.equal(s.calls.length,2);
  s.put(A,'defense','nieuw');
  await s.tick();
  assert.equal(s.calls.at(-1).url,hook('3'));
});

test('abonnement vervalt ook zonder revisiewijziging; geen inhaalberichten na verlenging', async t => {
  const s = mock(t);
  await s.start();
  s.answers.push(response(503));
  s.put(B,'ops','eerste');
  await s.tick();
  s.teams.get(B).stripe_state = 'canceled';
  await s.tick(30000);
  s.put(B,'ops','tweede');
  await s.tick();
  s.teams.get(B).stripe_state = 'trialing';
  await s.tick();
  assert.equal(s.calls.length,1);
  s.put(B,'ops','derde');
  await s.tick();
  assert.equal(s.calls.length,2);
});

test('Retry-After, maximaal drie pogingen over herstarts, geen retry op permanente fout of intrekking', async t => {
  const s = mock(t);
  await s.start();
  s.answers.push(response(429,{'Retry-After':'60'}),new Error(hook('1')),response(503),response(403),response(500));
  s.put(A,'defense','een');
  await s.tick();
  await s.start();
  await s.tick(59000);
  assert.equal(s.calls.length,1);
  await s.tick(1000);
  await s.tick(30000);
  await s.tick(120000);
  assert.equal(s.calls.length,3);
  s.put(A,'defense','twee');
  await s.tick();
  await s.tick(60000);
  assert.equal(s.calls.length,4);
  s.put(A,'defense','drie');
  await s.tick();
  s.put(A,'defense','drie',null);
  await s.tick(30000);
  assert.equal(s.calls.length,5);
});
