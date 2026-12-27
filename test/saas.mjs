import { prepareImport } from '../cloud/import-local.mjs';
import { createApi } from '../api/[action].js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { billing, checkPrice, stripeClient, webhook } from '../cloud/billing.mjs';
import { hasAccess, saveTeam } from '../cloud/db.mjs';
import { emptyState, member, addPlayer, put, syncState, writeState } from '../cloud/workspace.mjs';
import { plan } from '../cloud/plan.mjs';
import { dashboard } from '../cloud/teams.mjs';

const env = {APP_URL:'https://allytact.com',STRIPE_SECRET_KEY:'sk_test_example',
  STRIPE_WEBHOOK_SECRET:'whsec_example',STRIPE_PRICE_ID:'price_allytact'};
const fee = {id:env.STRIPE_PRICE_ID,active:true,currency:'eur',unit_amount:299,tax_behavior:'inclusive',
  product:{active:true,tax_code:'txcd_10103000'},
  billing_scheme:'per_unit',type:'recurring',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}};
function taxFixture(status='active',data=[{status:'active',country:'NL',country_options:{nl:{type:'standard'}}}]) {
  return {settings:{retrieve:async()=>({status})},registrations:{list:async params=>{
    assert.deepEqual(params,{status:'active',limit:100});
    return {data};
  }}};
}
const tomorrow = new Date(Date.now()+86400000).toISOString();
const yesterday = new Date(Date.now()-86400000).toISOString();

test('The migration isolates both tables from browser roles and limits creation to one trial per owner', async()=>{
  const pg = new PGlite();
  try {
    await pg.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; create role service_role bypassrls;');
    await pg.exec(await readFile(new URL('../supabase/migrations/20261214104243_allytact.sql',import.meta.url),'utf8'));
    const user = randomUUID();
    await pg.query('insert into auth.users values($1)',[user]);
    const q = `insert into public.alliances(owner_id,accounts,world,name,tag,state,invite_code)
      values($1,array[$1]::uuid[],'example','Legio','LEG','{"docs":{}}',$2) returning id,trial_until-created_at as trial`;
    await pg.exec('set role service_role');
    const {rows:[team]} = await pg.query(q,[user,'a']);
    assert.equal(team.trial,plan.trialDays+' days');
    await assert.rejects(pg.query(q,[user,'b']),{code:'23505'});
    for (const role of ['anon','authenticated']) {
      await pg.exec('set role '+role);
      for (const table of ['alliances','day_maps']) {
        await assert.rejects(pg.query('select * from public.'+table),{code:'42501'});
        await assert.rejects(pg.query('delete from public.'+table),{code:'42501'});
      }
    }
  } finally { await pg.close(); }
});

test('Discord links: one server per alliance, one alliance per server, gone with the alliance and closed to browsers', async()=>{
  const pg = new PGlite();
  try {
    await pg.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; create role service_role bypassrls;');
    for (const file of ['20261214104243_allytact.sql','20261215120000_discord.sql']) {
      await pg.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
    }
    const [a,b] = [randomUUID(),randomUUID()];
    await pg.exec('set role service_role');
    const ids = [];
    for (const [user,code] of [[a,'a'],[b,'b']]) {
      await pg.exec('reset role');
      await pg.query('insert into auth.users values($1)',[user]);
      await pg.exec('set role service_role');
      const {rows:[team]} = await pg.query(`insert into public.alliances(owner_id,accounts,world,name,tag,state,invite_code)
        values($1,array[$1]::uuid[],'example','Legio','LEG','{"docs":{}}',$2) returning id`,[user,code]);
      ids.push(team.id);
    }
    const link = (guild,alliance)=>pg.query('insert into public.discord_guilds(guild_id,alliance_id) values($1,$2)',[guild,alliance]);
    await link('111111111111111111',ids[0]);
    await assert.rejects(link('111111111111111111',ids[1]),{code:'23505'},'one alliance per server');
    await assert.rejects(link('222222222222222222',ids[0]),{code:'23505'},'one server per alliance');
    await assert.rejects(link('discord.gg/abc',ids[1]),{code:'23514'});
    await pg.query('delete from public.alliances where id=$1',[ids[0]]);
    assert.equal((await pg.query('select count(*)::int as n from public.discord_guilds')).rows[0].n,0);
    for (const role of ['anon','authenticated']) {
      await pg.exec('set role '+role);
      await assert.rejects(pg.query('select * from public.discord_guilds'),{code:'42501'});
    }
  } finally { await pg.close(); }
});

test('Pending members see only themselves. Removed members lose access and owners stay leaders',()=>{
  const db=emptyState();
  const leadId=addPlayer(db,'founder','Ada',true);
  const lead=member(db,leadId);
  const pendingId=addPlayer(db,'new','Boris');
  writeState(db,lead,[{op:'set',col:'messages',data:{body:'privé',channel:'leiding'}}],'founder');
  assert.equal(syncState(db,member(db,pendingId),new URLSearchParams()).changes.length,1);
  writeState(db,lead,[{op:'merge',col:'members',id:pendingId,data:{approved:true}}],'founder');
  const visible=syncState(db,member(db,pendingId),new URLSearchParams());
  assert.equal(visible.changes.length,2);
  assert.equal(visible.activity,undefined);
  writeState(db,lead,[{op:'merge',col:'members',id:pendingId,data:{role:'leider'}}],'founder');
  assert.throws(()=>writeState(structuredClone(db),lead,[{op:'merge',col:'members',id:leadId,data:{role:'lid'}}],'founder'),{status:403});
  writeState(db,lead,[{op:'delete',col:'members',id:pendingId}],'founder');
  assert.equal(db.auth.new,undefined);
});

test('Access ends at trial or payment expiry, including after a missed webhook',async()=>{
  const team={trial_until:yesterday,stripe_state:'active',paid_until:yesterday};
  assert.equal(hasAccess(team),false);
  assert.equal(hasAccess({...team,paid_until:tomorrow}),true);
  assert.equal(hasAccess({...team,paid_until:tomorrow,stripe_state:'past_due'}),false);
  assert.equal(hasAccess({...team,trial_until:tomorrow}),true);
  await assert.rejects(dashboard(null,team,'a','sync'),{status:402});
  await assert.rejects(dashboard(null,team,'a','write'),{status:402});
});

function database(row) {
  return {from(){
    let matches=true, patch;
    return {
      select(){return this;},
      update(p){patch=p;return this;},
      eq(k,v){matches &&= row[k]===v;return this;},
      maybeSingle(){
        if (!matches) return {data:null};
        if (patch) Object.assign(row,patch);
        return {data:{...row}};
      }
    };
  }};
}

test('Conflicting saves cannot overwrite a newer revision or change billing',async()=>{
  const state=emptyState();
  put(state,'settings','alliance',{name:'Legio',tag:'LEG'});
  const row={id:'one',revision:4,stripe_state:'active'};
  const db=database(row), edit={id:'one',revision:4,stripe_state:'canceled',state};
  await saveTeam(db,edit);
  assert.equal(row.stripe_state,'active');
  await assert.rejects(saveTeam(db,edit),{status:409});
});

test('Checkout fails before customer creation when tax setup or the tax-inclusive price is missing',async()=>{
  const team={owner_id:'leader',id:'team',trial_until:tomorrow};
  for (const [tax,price] of [
    [taxFixture('pending'),fee],
    [taxFixture('active',[]),fee],
    [taxFixture('active',[{status:'expired'}]),fee],
    [taxFixture(),{...fee,product:{...fee.product,active:false}}],
    [taxFixture(),{...fee,product:{...fee.product,tax_code:null}}],
    [taxFixture(),{...fee,tax_behavior:'exclusive'}],
    [taxFixture(),{...fee,recurring:{...fee.recurring,trial_period_days:14}}]
  ]) {
    const stripe={tax,prices:{retrieve:async()=>price},customers:{create:()=>assert.fail('customer created')}};
    await assert.rejects(billing(null,stripe,env,{id:'leader'},team,'checkout'),{status:503});
  }
});

test('A slow Stripe Tax check must not hide Checkout after the storefront timeout',async()=>{
  const vars={...env,SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_public',SUPABASE_SERVICE_ROLE_KEY:'server-example'};
  const connect=()=>({from:()=>({select:()=>({limit:()=>({data:[]})})})});
  const stripe={
    prices:{retrieve:()=>new Promise(()=>{})},
    tax:taxFixture()
  };
  const handler=createApi({env:vars,connect,payments:()=>stripe});
  let response;
  await handler({url:'/api/config',method:'GET'},{setHeader(){},end(data){response=JSON.parse(data);}});
  assert.equal(response.billing,true);
  assert.equal(response.portal,true);
});

test('A missing registration blocks sales without blocking an owner from opening the customer portal',async()=>{
  const vars={...env,SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_public',SUPABASE_SERVICE_ROLE_KEY:'server-example'};
  const connect=()=>({from:()=>({select:()=>({limit:()=>({data:[]})})})});
  let checks=0,portal;
  const stripe={
    prices:{retrieve:async(id,options)=>{
      checks++;
      assert.equal(id,fee.id);
      assert.deepEqual(options.expand,['product']);
      return fee;
    }},
    tax:taxFixture('active',[]),
    billingPortal:{sessions:{create:async body=>{portal=body;return {url:'stripe'};}}}
  };
  const handler=createApi({env:vars,connect,payments:()=>stripe});
  async function config() {
    let response;
    await handler({url:'/api/config',method:'GET'},{setHeader(){},end(data){response=JSON.parse(data);}});
    return response;
  }
  const results=await Promise.all([config(),config()]);
  assert.equal(checks,1);
  for (const result of results) {
    assert.equal(result.billing,false);
    assert.equal(result.portal,true);
    assert.equal(result.key,vars.SUPABASE_ANON_KEY);
    assert.ok(!JSON.stringify(result).includes(vars.STRIPE_SECRET_KEY));
  }
  await billing(null,stripe,vars,{id:'leader'},{owner_id:'leader',stripe_customer:'cus_example'},'portal');
  assert.deepEqual(portal,{customer:'cus_example',return_url:vars.APP_URL+'/account/?billing=return'});
});

test('Webhook signatures work independently of the API key and real changes wait for reconciliation',async()=>{
  const stripe=stripeClient(env);
  async function deliver(type,invalid=false) {
    const payload=JSON.stringify({type,data:{object:{customer:'cus_example'}}});
    const signature=stripe.webhooks.generateTestHeaderString({payload,secret:env.STRIPE_WEBHOOK_SECRET});
    return webhook(null,null,env,Buffer.from(payload+(invalid?' ':'')),signature);
  }
  await assert.rejects(deliver('invoice.paid',true),{status:400});
  assert.deepEqual(await deliver('allytact.check'),{received:true});
  await assert.rejects(deliver('invoice.paid'),{status:503});
  await assert.rejects(webhook(null,null,{},Buffer.alloc(0),''),{status:503});
});

test('Deployment checks distinguish missing tax registrations from missing key permissions without exposing data',async()=>{
  const {inspectProductionStripe}=await import('../cloud/check-stripe.mjs');
  const stripe={prices:{retrieve:async()=>({...fee,livemode:true})},tax:taxFixture('active',[])};
  const check=()=>inspectProductionStripe(env,()=>stripe);
  assert.deepEqual(await check(),['Liveprijs en product OK','Stripe Tax-instellingen OK','Actieve belastingregistratie ontbreekt of inactief']);
  stripe.tax.registrations.list=async()=>{throw Object.assign(new Error('private data'),{statusCode:403});};
  assert.equal((await check())[2],'Actieve belastingregistratie geen leestoegang');
});

test('Only owners can start the configured EUR monthly price. Checkout retains free time',async()=>{
  const team={owner_id:'leader',id:'team',stripe_customer:'cus_demo',trial_until:tomorrow};
  const user={id:'leader'};
  let captured;
  const stripe={
    tax:taxFixture(),
    subscriptions:{list:async()=>({data:[]})},
    prices:{retrieve:async()=>fee},
    checkout:{sessions:{list:async()=>({data:[]}),create:async body=>{captured=body;return {url:'stripe'};}}}
  };
  assert.throws(()=>checkPrice({...fee,unit_amount:999}),{status:503});
  assert.throws(()=>checkPrice({...fee,currency:'usd'}),{status:503});
  assert.throws(()=>checkPrice({...fee,recurring:{...fee.recurring,interval:'year'}}),{status:503});
  await assert.rejects(billing(null,stripe,env,{id:'member'},team,'checkout'),{status:403});
  await assert.rejects(billing(null,stripe,env,{id:'member'},team,'portal'),{status:403});
  await billing(null,stripe,env,user,team,'checkout');
  stripe.checkout.sessions.list=async()=>({data:[{
    mode:'subscription',metadata:{price:fee.id},automatic_tax:{enabled:true},
    tax_id_collection:{enabled:false},locale:'nl',url:'stale'
  }]});
  let created=false;
  stripe.checkout.sessions.create=async body=>{created=true;captured=body;return {url:'stripe'};};
  await billing(null,stripe,env,user,team,'checkout');
  assert.equal(created,true);
  assert.equal(captured.subscription_data.trial_period_days,1);
  assert.equal(captured.line_items[0].price,fee.id);
  assert.equal(captured.mode,'subscription');
  assert.equal(captured.automatic_tax.enabled,true);
  assert.equal(captured.tax_id_collection.enabled,true);
  assert.equal(captured.locale,'auto');
  assert.deepEqual(captured.customer_update,{address:'auto',name:'auto'});
  assert.equal(captured.customer,team.stripe_customer);
  const trial_until=new Date(Date.now()+14*86400000).toISOString();
  await billing(null,stripe,env,user,{...team,trial_until},'checkout');
  assert.equal(captured.subscription_data.trial_end,Math.floor(Date.parse(trial_until)/1000));
  await billing(null,stripe,env,user,{...team,trial_until:yesterday},'checkout');
  assert.equal(captured.subscription_data.trial_period_days,undefined);
  stripe.subscriptions.list=async()=>({data:[{status:'active',items:{data:[{price:fee}]}}]});
  await assert.rejects(billing(null,stripe,env,user,team,'checkout'),{status:409});
});

test('Stripe signatures are verified and stale events cannot re-enable canceled subscriptions',async()=>{
  const stripe = stripeClient(env);
  const row = {id:'team',stripe_customer:'cus_test',billing_rev:0,trial_until:yesterday};
  const db = database(row);
  const sub = {id:'sub_test',status:'active',items:{data:[{price:fee,current_period_end:Date.parse(tomorrow)/1000}]}};
  stripe.subscriptions.list=async()=>({data:[sub]});
  const payload = JSON.stringify({id:'evt_test',type:'invoice.paid',data:{object:{customer:row.stripe_customer}}});
  const signature = stripe.webhooks.generateTestHeaderString({payload,secret:env.STRIPE_WEBHOOK_SECRET});
  const send=bytes=>webhook(db,stripe,env,Buffer.from(bytes),signature);
  await assert.rejects(send(payload+' '),{status:400});
  await send(payload);
  assert.ok(hasAccess(row));
  sub.status='canceled';
  await send(payload);
  assert.equal(hasAccess(row),false);
  await send(payload);
  assert.equal(row.stripe_state,'canceled');
});

test('Import omits sessions, invitations, pending profiles and Discord settings',()=>{
  const local=emptyState();
  put(local,'settings','alliance',{name:'Legio',tag:'LEG'});
  const ada=addPlayer(local,'old-owner','Ada',true);
  const bob=addPlayer(local,'old-member','Boris',true);
  addPlayer(local,'pending','Celeste');
  local.secret.joinCode='old';
  local.discord={token:'secret'};
  const team={name:'Legio',tag:'LEG',owner_id:'new',revision:0,accounts:['new'],state:emptyState()};
  addPlayer(team.state,'new','Ada',true);
  const state=prepareImport(local,team,'Ada');
  assert.deepEqual(state.auth,{new:{memberId:ada}});
  assert.equal(state.docs.members[bob].data.managed,true);
  assert.equal(state.docs.members[bob].data.role,'lid');
  assert.equal(Object.keys(state.docs.members).length,2);
  assert.deepEqual(state.secret,{});
  assert.equal(state.discord,undefined);
  assert.throws(()=>prepareImport(local,{...team,revision:1},'Ada'));
});

test('Public config never returns the service key and works with the Vercel dynamic route',async()=>{
  for (const key of ['sb_secret_example','sb_publishable_public']) {
    const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:key,SUPABASE_SERVICE_ROLE_KEY:'sb_secret_example'};
    let config;
    const connect=()=>({from:()=>({select:()=>({limit:()=>({data:[]})})})});
    await createApi({env,connect})({url:'/api/[action]?action=config',method:'GET'},{
      setHeader(){},end(data){config=JSON.parse(data);}
    });
    assert.equal(config.key,key==='sb_publishable_public'?key:undefined);
    assert.ok(!JSON.stringify(config).includes(env.SUPABASE_SERVICE_ROLE_KEY));
  }
});

test('Discord appears online only with a bot app ID, and its route needs a login',async()=>{
  const base={SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_public',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_example'};
  const connect=()=>({from:()=>({select:()=>({limit:()=>({data:[]})})}),auth:{getUser:async()=>({data:{user:null},error:{}})}});
  for (const [env,expected] of [[base,false],[{...base,DISCORD_APP_ID:'700000000000000001'},true]]) {
    const res={setHeader(){},end(data){this.body=JSON.parse(data);}};
    await createApi({env,connect})({url:'/api/config',method:'GET',headers:{}},res);
    assert.equal(res.body.discord,expected);
    assert.ok(!JSON.stringify(res.body).includes('DISCORD_TOKEN'));
  }
  const res={setHeader(){},end(data){this.body=JSON.parse(data);}};
  await createApi({env:base,connect})({url:'/api/discord',method:'GET',headers:{}},res);
  assert.equal(res.statusCode,401);
});

test('Every module the Vercel function imports is uploaded, so .vercelignore cannot break the API',async()=>{
  const {readFileSync,existsSync} = await import('node:fs');
  const {dirname,join,relative,normalize} = await import('node:path');
  const root = (await import('node:url')).fileURLToPath(new URL('..',import.meta.url));
  const rules = readFileSync(join(root,'.vercelignore'),'utf8').split(/\r?\n/).map(r=>r.trim()).filter(r=>r && !r.startsWith('#'));
  const glob = r => new RegExp('^'+r.replace(/[.+^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'[^/]*')+(r.endsWith('/')?'':'$'));
  const ignored = file => rules.some(r=>glob(r).test(file) || r.endsWith('/') && file.startsWith(r));
  const seen = new Set(), queue = ['api/[action].js'];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    assert.ok(!ignored(file),file+' is imported by the API but excluded in .vercelignore');
    const source = readFileSync(join(root,file),'utf8');
    for (const [,spec] of source.matchAll(/(?:from|import\()\s*'(\.{1,2}\/[^']+)'/g)) {
      const next = normalize(join(dirname(file),spec)).replaceAll('\\','/');
      assert.ok(existsSync(join(root,next)),next+' does not exist');
      queue.push(next);
    }
  }
  assert.ok(seen.has('cloud/discord.mjs') && seen.has('discord/cards.mjs'));
  assert.ok(ignored('discord/gateway.mjs') && ignored('server.mjs'),'local-only code stays off Vercel');
});

test('A misconfigured server key blocks signup without leaking database errors',async()=>{
  const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_public',SUPABASE_SERVICE_ROLE_KEY:'unusable'};
  const connect=()=>({from:()=>({select:()=>({limit:()=>({error:{message:'unusable'}})})})});
  const res={setHeader(){},end(data){this.body=JSON.parse(data);}};
  await createApi({env,connect})({url:'/api/config',method:'GET'},res);
  assert.equal(res.statusCode,503);
  assert.deepEqual(res.body,{error:'De database is tijdelijk niet bereikbaar.'});
});

test('Launch check exercises actual HTTP routes and raw webhook signatures without charges or email',async()=>{
  const {inspect}=await import('../cloud/check-launch.mjs');
  const {webhookEvents}=await import('../cloud/billing.mjs');
  const {serve}=await import('../web/serve.mjs');
  const missing=await inspect({});
  assert.equal(missing[0].ok,false);
  const vars={...env,SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_public',SUPABASE_SERVICE_ROLE_KEY:'server-example'};
  const connect=({SUPABASE_SERVICE_ROLE_KEY:key})=>({
    from:()=>({select:()=>({limit:n=>{
      assert.equal(n,0);
      return key===vars.SUPABASE_ANON_KEY?{error:{code:'42501'}}:{data:[]};
    }})})
  });
  const stripe=stripeClient(vars);
  stripe.tax=taxFixture();
  stripe.prices.retrieve=async()=>fee;
  stripe.billingPortal.configurations.list=async()=>({data:[{features:{
    invoice_history:{enabled:true},payment_method_update:{enabled:true},subscription_cancel:{enabled:true,mode:'at_period_end'}
  }}]});
  stripe.webhookEndpoints.list=async()=>({data:[{url:vars.APP_URL+'/api/webhook',enabled_events:webhookEvents,status:'enabled'}]});
  const payments=()=>stripe;
  const server=serve(createApi({env:vars,connect,payments}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  vars.APP_URL='http://127.0.0.1:'+server.address().port;
  const send=async(url,params)=>{
    if (url===vars.SUPABASE_URL+'/auth/v1/settings') return Response.json({external:{email:true},disable_signup:false,mailer_autoconfirm:false});
    if (url===vars.APP_URL+'/') return new Response('Allytact € 2,99 per maand incl. VAT');
    assert.equal(new URL(url).origin,vars.APP_URL);
    return fetch(url,params);
  };
  try {
    const results=await inspect(vars,{connect,payments,send});
    assert.equal(results.length,12);
    assert.deepEqual(results.filter(r=>!r.ok),[]);
    assert.equal(results.find(t=>t.label.startsWith('Actieve Stripe Tax-registraties')).label,
      'Actieve Stripe Tax-registraties · NL (standard)');
    const broken=await inspect({...vars,STRIPE_WEBHOOK_SECRET:'other'},{connect,payments,send});
    assert.equal(broken.at(-1).ok,false);
    stripe.tax=taxFixture('active',[]);
    const noTax=await inspect(vars,{connect,payments,send});
    assert.equal(noTax.find(t=>t.label.startsWith('Stripe Tax')).ok,false);
  } finally {server.close();}
});

// ---------- coalities ----------
test('Coalitions are closed to browsers and leave with a deleted alliance', async()=>{
  const pg = new PGlite();
  try {
    await pg.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; create role service_role bypassrls;');
    for (const file of ['20261214104243_allytact.sql','20261215120000_discord.sql','20261216100000_coalitions.sql']) {
      await pg.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
    }
    const ids = [];
    for (const code of ['a','b']) {
      const user = randomUUID();
      await pg.exec('reset role');
      await pg.query('insert into auth.users values($1)',[user]);
      await pg.exec('set role service_role');
      const {rows:[team]} = await pg.query(`insert into public.alliances(owner_id,accounts,world,name,tag,state,invite_code)
        values($1,array[$1]::uuid[],'example','Legio','LEG','{"docs":{}}',$2) returning id`,[user,code]);
      ids.push(team.id);
    }
    const state = JSON.stringify({docs:{},members:{[ids[0]]:{tag:'A'},[ids[1]]:{tag:'B'}}});
    const insert = (alliances,code=null)=>pg.query(`insert into public.coalitions(world,alliances,state,invite_code) values('example',$1::uuid[],$2,$3) returning id`,[alliances,state,code]);
    const {rows:[both]} = await insert(ids);
    const {rows:[alone]} = await insert([ids[0]]);
    await assert.rejects(insert([]),{code:'23514'},'at least one alliance');
    await assert.rejects(insert(ids,'not-a-code'),{code:'23514'},'invitation codes are 24 hex characters');
    await assert.rejects(pg.query(`insert into public.coalitions(world,alliances,state) values('example',$1::uuid[],'{"docs":[]}')`,[ids]),{code:'23514'});
    await pg.query('delete from public.alliances where id=$1',[ids[0]]);
    const {rows} = await pg.query('select id,alliances,state,revision from public.coalitions');
    assert.deepEqual(rows.map(r=>r.id),[both.id],'an empty coalition disappears');
    assert.deepEqual(rows[0].alliances,[ids[1]]);
    assert.deepEqual(Object.keys(rows[0].state.members),[ids[1]]);
    assert.equal(Number(rows[0].revision),1,'open clients reload the coalition');
    assert.ok(alone.id);
    for (const role of ['anon','authenticated']) {
      await pg.exec('set role '+role);
      await assert.rejects(pg.query('select * from public.coalitions'),{code:'42501'});
      await assert.rejects(pg.query('select public.leave_coalitions()'),{code:'42501'});
    }
  } finally { await pg.close(); }
});

// Een kleine database in het geheugen met de Supabase-aanroepen die cloud/coalitions.mjs gebruikt.
function memory() {
  const tables = {coalitions:[]};
  return {tables, from(name) {
    const rows = tables[name];
    const filters = [];
    let op = 'select', payload;
    const run = () => {
      if (op==='insert') {
        const row = {id:randomUUID(),revision:0,invite_code:null,invite_until:null,refs:{},created_at:new Date().toISOString(),...structuredClone(payload)};
        rows.push(row);
        return [structuredClone(row)];
      }
      const hit = rows.filter(r=>filters.every(f=>f(r)));
      if (op==='update') for (const r of hit) Object.assign(r,structuredClone(payload));
      if (op==='delete') for (const r of hit) rows.splice(rows.indexOf(r),1);
      return hit.map(r=>structuredClone(r));
    };
    const q = {
      select(){return q;}, insert(p){op='insert';payload=p;return q;}, update(p){op='update';payload=p;return q;}, delete(){op='delete';return q;},
      eq(k,v){filters.push(r=>r[k]===v);return q;},
      contains(k,v){filters.push(r=>v.every(x=>r[k].includes(x)));return q;},
      maybeSingle(){return Promise.resolve({data:run()[0] ?? null});},
      single(){return Promise.resolve({data:run()[0]});},
      then(ok,fail){return Promise.resolve({data:run()}).then(ok,fail);}
    };
    return q;
  }};
}
function alliance(tag,world='ts5.x1.europe.travian.com') {
  const state = emptyState();
  const users = {lead:tag+'-lead'};
  const leadId = addPlayer(state,users.lead,'Leider '+tag,true);
  put(state,'settings','alliance',{name:'Alliantie '+tag,tag,aid:tag.length*7,tzOffset:0,embassy:0,checklist:{},worldSpeed:1,by:leadId,at:Date.now()});
  for (const role of ['lid','verdedigingsleider','diplomaat','aanvalsleider']) {
    const id = addPlayer(state,tag+'-'+role,role+' '+tag);
    state.docs.members[id].data = {...state.docs.members[id].data,approved:true,role,tribe:1};
    users[role] = tag+'-'+role;
  }
  return {team:{id:randomUUID(),world,state,trial_until:tomorrow,owner_id:users.lead},users};
}

test('The invitation link shows one alliance, and approval hands over an existing profile', async()=>{
  const { createTeam, joinTeam } = await import('../cloud/teams.mjs');
  const vars = {SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_public',SUPABASE_SERVICE_ROLE_KEY:'server-example'};
  const db = memory();
  db.tables.alliances = [];
  const {id} = await createTeam(db,'lead',{name:'Legio',tag:'LEG',playerName:'Ada',world:'ts5.x1.europe.travian.com'});
  const row = () => db.tables.alliances[0];
  row().revision = 0;
  const code = row().invite_code;
  const api = createApi({env:vars,connect:()=>db});
  const ask = async query => {
    const res = {statusCode:200,setHeader(){},end(body){this.body=JSON.parse(body);}};
    await api({url:'/api/invite'+query,method:'GET',headers:{}},res);
    return [res.statusCode,res.body];
  };
  const about = {id,name:'Legio',tag:'LEG',world:'ts5.x1.europe.travian.com',active:true};
  assert.deepEqual(await ask('?code='+code.toLowerCase()),[200,about],'nothing else, also without an account');
  for (const bad of ['','?code=','?code=-','?code='+'A'.repeat(24),'?code='+id]) assert.equal((await ask(bad))[0],404,bad);

  const save = (user,...ops) => { const team = structuredClone(row()); const out = writeState(team.state,member(team.state,team.state.auth[user].memberId),ops,'lead'); Object.assign(row(),team); return out; };
  const people = () => Object.fromEntries(Object.entries(row().state.docs.members).filter(([,m])=>!m.del).map(([k,m])=>[k,m.data]));
  const [{id:own}] = save('lead',{op:'set',col:'members',data:{name:'Boris',uid:77,tribe:3}}).results;
  save('lead',{op:'merge',col:'members',id:own,data:{role:'verdedigingsleider'}});
  save('lead',{op:'set',col:'tasks',data:{title:'Muur',assignee:own}});
  assert.equal((await joinTeam(db,'boris',{code,playerName:' boris '})).id,id);
  const asked = row().state.auth.boris.memberId;
  assert.notEqual(asked,own,'asking gives no access to the profile');
  assert.equal(syncState(row().state,member(row().state,asked),new URLSearchParams()).changes.length,1);
  await assert.rejects(joinTeam(db,'other',{code,playerName:'Boris'}),{status:409},'one request per name');
  await assert.rejects(joinTeam(db,'other',{code,playerName:'Ada'}),{status:409},'a player with an account');
  // Een open aanvraag met dezelfde naam zit de leider en de dagkaart niet in de weg.
  save('lead',{op:'merge',col:'members',id:own,data:{tribe:2}});
  assert.throws(()=>save('lead',{op:'set',col:'members',data:{name:'Boris'}}),{status:409});
  assert.throws(()=>save('boris',{op:'merge',col:'members',id:asked,data:{approved:true}}),{status:403},'nobody admits themselves');
  save('lead',{op:'merge',col:'members',id:asked,data:{approved:true}});
  assert.deepEqual(Object.keys(people()).length,2);
  assert.deepEqual(row().state.auth.boris,{memberId:own});
  const {role,tribe,uid,managed,approved} = people()[own];
  assert.deepEqual({role,tribe,uid,managed,approved},{role:'verdedigingsleider',tribe:2,uid:77,managed:false,approved:true});
  assert.deepEqual(await joinTeam(db,'boris',{code}),{id},'a member who opens the link again just goes in');
  await assert.rejects(joinTeam(db,'other',{code,playerName:'Boris'}),{status:409},'the profile now has an owner');

  // Zonder bestaand profiel blijft het een gewone aanmelding, en weigeren haalt alles weg.
  await joinTeam(db,'cleo',{code,playerName:'Cleo'});
  const cleo = row().state.auth.cleo.memberId;
  save('lead',{op:'merge',col:'members',id:cleo,data:{approved:true}});
  assert.equal(people()[cleo].role,'lid');
  save('lead',{op:'set',col:'members',data:{name:'Dora'}});
  await joinTeam(db,'dora',{code,playerName:'Dora'});
  save('lead',{op:'delete',col:'members',id:row().state.auth.dora.memberId});
  assert.equal(row().state.auth.dora,undefined);
  assert.equal(Object.values(people()).filter(m=>m.name==='Dora' && m.managed).length,1,'the profile itself stays');

  await dashboard(db,structuredClone(row()),'lead','rotate');
  assert.equal((await ask('?code='+code))[0],404,'a new link ends the old one');
  row().trial_until = yesterday;
  assert.equal((await ask('?code='+row().invite_code))[1].active,false);
});

test('Coalitions: one-time invitations, same world, roles and leaders-only access', async()=>{
  const { coalitionApi } = await import('../cloud/coalitions.mjs');
  const db = memory();
  const A = alliance('LEG'), B = alliance('NOVA'), C = alliance('FAR','ts9.x3.asia.travian.com'), D = alliance('SOL');
  const call = (side,who,body,params) => coalitionApi(db,side.team,side.users[who],body,params);
  await assert.rejects(call(A,'lid',{action:'create',name:'Noordfront'}),{status:403});
  await assert.rejects(call(A,'lead',{action:'create',name:'N'}),{status:400});
  const {coalition} = await call(A,'lead',{action:'create',name:'Noordfront'});
  assert.equal(coalition.isHost,true);
  assert.equal(db.tables.coalitions[0].world,A.team.world);
  await assert.rejects(call(A,'lid',{id:coalition.id,action:'invite'}),{status:403},'members do not invite');
  const {code} = await call(A,'lead',{id:coalition.id,action:'invite'});
  assert.equal(code.length,56);assert.ok(code.startsWith(coalition.id.replaceAll('-','')));
  // Twee partners tegelijk uitnodigen kan: de tweede link laat de eerste staan.
  const spare = await call(A,'lead',{id:coalition.id,action:'invite'});
  assert.deepEqual(spare.coalition.invites.map(r=>r.code).sort(),[code,spare.code].sort());
  await assert.rejects(call(B,'lid',{action:'join',code}),{status:403});
  for (const bad of ['','x',code.slice(1),code.slice(0,55)+(code.endsWith('0')?'1':'0'),'0'.repeat(56)]) await assert.rejects(call(B,'lead',{action:'join',code:bad}),{status:400},bad);
  const joined = await call(B,'diplomaat',{action:'join',code:'https://www.allytact.com/c/'+code.toUpperCase()+' '});
  assert.deepEqual(joined.coalition.members.map(m=>m.tag),['LEG','NOVA']);
  await assert.rejects(call(B,'lead',{id:coalition.id,action:'invite'}),{status:403},'only the host alliance invites');
  await assert.rejects(call(D,'lead',{action:'join',code}),{status:400},'a link works for one alliance');
  await assert.rejects(call(C,'lead',{action:'join',code:spare.code}),{status:409},'another game world');
  db.tables.coalitions[0].state.invites[spare.key].until = Date.now()-1000;
  await assert.rejects(call(D,'lead',{action:'join',code:spare.code}),{status:400},'an expired link');
  const pulled = await call(A,'lead',{id:coalition.id,action:'invite'});
  assert.equal(db.tables.coalitions[0].state.invites[spare.key],undefined,'expired links are cleaned up');
  assert.deepEqual((await call(A,'diplomaat',{id:coalition.id,action:'uninvite',target:pulled.key})).coalition.invites,[]);
  await assert.rejects(call(D,'lead',{action:'join',code:pulled.code}),{status:400},'a revoked link');
  for (let i=0;i<8;i++) await call(A,'lead',{id:coalition.id,action:'invite'});
  await assert.rejects(call(A,'lead',{id:coalition.id,action:'invite'}),{status:409},'at most eight open links');
  db.tables.coalitions[0].state.invites = {};

  // Chat: iedereen of alleen de leiding.
  await call(B,'lid',{id:coalition.id,action:'post',channel:'all',body:'  Hallo LEG!  '});
  await assert.rejects(call(B,'lid',{id:coalition.id,action:'post',channel:'leads',body:'Geheim'}),{status:403});
  await call(A,'diplomaat',{id:coalition.id,action:'post',channel:'leads',body:'NAP met SOL verlengen?'});
  let view = (await call(A,'lid')).coalitions[0];
  assert.deepEqual(view.messages.map(m=>[m.tag,m.body]),[['NOVA','Hallo LEG!']],'members see the shared channel only');
  assert.equal(view.log.length,0);
  view = (await call(B,'aanvalsleider')).coalitions[0];
  assert.equal(view.messages.length,2);
  assert.deepEqual(view.invites,[],'only the host sees invitation links');
  const mine = view.messages.find(m=>m.tag==='NOVA');
  await assert.rejects(call(A,'lead',{id:coalition.id,action:'unpost',target:mine.id}),{status:403},'partners cannot delete each other');
  await call(B,'lead',{id:coalition.id,action:'unpost',target:mine.id});

  // NOVA houdt de coalitie voor de leiding: hun leden zien dan alleen de namen.
  await assert.rejects(call(B,'lid',{id:coalition.id,action:'access',access:'leads'}),{status:403});
  await call(B,'diplomaat',{id:coalition.id,action:'access',access:'leads'});
  const hidden = (await call(B,'lid')).coalitions[0];
  assert.equal(hidden.sees,false);
  assert.equal(hidden.messages,undefined);
  await assert.rejects(call(B,'lid',{id:coalition.id,action:'post',channel:'all',body:'Hoi'}),{status:403});
  assert.equal((await call(A,'lid')).coalitions[0].sees,true,'each alliance decides for itself');

  // Een synchronisatie zonder wijziging stuurt niets mee.
  const fresh = await call(A,'lead');
  const again = await call(A,'lead',null,new URLSearchParams({have:fresh.ids[0]+':'+fresh.coalitions[0].rev}));
  assert.deepEqual(again.coalitions,[]);
  assert.deepEqual(again.ids,[coalition.id]);
  assert.equal(await call(A,'lead',{action:'create',name:'Zuidfront'}).then(r=>r.coalition.members.length),1);
});

test('Shared defense calls and operations follow the owner alliance and carry partner help', async()=>{
  const { coalitionApi } = await import('../cloud/coalitions.mjs');
  const db = memory();
  const A = alliance('LEG'), B = alliance('NOVA');
  const call = (side,who,body,params) => coalitionApi(db,side.team,side.users[who],body,params);
  const {coalition:{id}} = await call(A,'lead',{action:'create',name:'Noordfront'});
  const {code} = await call(A,'lead',{id,action:'invite'});
  await call(B,'lead',{action:'join',code});
  const owner = member(A.team.state,A.team.state.auth[A.users.lid].memberId);
  const arrival = Date.now()+3600000;
  const [{id:ref}] = writeState(A.team.state,owner,[{op:'set',col:'defense',data:{memberId:owner.id,vName:'Veldzicht',x:8,y:-2,arrival,attacker:'Raven',kind:'kata',need:'def',needDef:90000,vs:'inf',status:'open'}}]).results;
  await assert.rejects(call(A,'aanvalsleider',{id,action:'share',kind:'defense',ref}),{status:403});
  const shared = await call(A,'lid',{id,action:'share',kind:'defense',ref});
  assert.equal((await call(A,'lid',{id,action:'share',kind:'defense',ref})).id,shared.id,'sharing twice keeps one copy');
  let alert = (await call(B,'lid')).coalitions[0].alerts[0];
  assert.deepEqual([alert.kind,alert.type,alert.vName,alert.owner,alert.tag,alert.needDef],['defense','kata','Veldzicht','lid LEG','LEG',90000]);
  assert.equal(alert.rv,undefined);
  await assert.rejects(call(A,'lead',{id,action:'pledge',alert:shared.id,data:{}}),{status:400},'own alliance helps in its own call');
  const help = {fromName:'Nova Prima',fx:12,fy:-4,unit:'Praetoriaan',speed:5,u2:900,units:900,defInf:58500,defCav:31500,sendAt:Date.now(),eta:arrival-600000,sent:true,memberId:'ignored'};
  await assert.rejects(call(B,'lid',{id,action:'pledge',alert:shared.id,data:{...help,fx:999}}),{status:400});
  await assert.rejects(call(B,'lid',{id,action:'pledge',alert:shared.id,data:{...help,units:0,u2:0}}),{status:400});
  const pledge = await call(B,'lid',{id,action:'pledge',alert:shared.id,data:help});
  let view = (await call(A,'verdedigingsleider')).coalitions[0];
  const seen = view.pledges.find(p=>p.id===pledge.id);
  assert.deepEqual([seen.tag,seen.who,seen.defInf,seen.tribe,seen.memberId],['NOVA','lid NOVA',58500,1,undefined]);
  await assert.rejects(call(B,'verdedigingsleider',{id,action:'sent',target:pledge.id}),{status:403},'only the helper marks it sent');

  // De eigen alliantie past de oproep aan; partners zien bij de volgende synchronisatie de nieuwe tijd.
  const row = A.team.state.docs.defense[ref];
  writeState(A.team.state,owner,[{op:'merge',col:'defense',id:ref,ifV:row.v,data:{arrival:arrival+120000,note:'Derde golf om 22:00'}}]);
  await call(A,'lid');
  alert = (await call(B,'lid')).coalitions[0].alerts[0];
  assert.deepEqual([alert.arrival,alert.note,alert.type],[arrival+120000,'Derde golf om 22:00','kata']);
  // Een naamswijziging van de alliantie werkt ook door.
  const settings = A.team.state.docs.settings.alliance;
  writeState(A.team.state,member(A.team.state,A.team.state.auth[A.users.lead].memberId),[{op:'merge',col:'settings',id:'alliance',ifV:settings.v,data:{tag:'LEGI'}}]);
  await call(A,'lid');
  assert.deepEqual((await call(B,'lid')).coalitions[0].members.map(m=>m.tag),['LEGI','NOVA']);

  // Operatie: partners plannen een golf op dezelfde landingstijd.
  const lead = member(A.team.state,A.team.state.auth[A.users.aanvalsleider].memberId);
  const [{id:op}] = writeState(A.team.state,lead,[{op:'set',col:'ops',data:{name:'Dageraad',tx:18,ty:-6,landing:Date.now()+7200000,kind:'mix',status:'gepland'}}]).results;
  await assert.rejects(call(A,'verdedigingsleider',{id,action:'share',kind:'op',ref:op}),{status:403});
  const opAlert = await call(A,'aanvalsleider',{id,action:'share',kind:'op',ref:op});
  await assert.rejects(call(B,'lid',{id,action:'pledge',alert:opAlert.id,data:{fx:1,fy:1,speed:14,offset:9999}}),{status:400});
  const wave = await call(B,'lid',{id,action:'pledge',alert:opAlert.id,data:{fromName:'Nova Prima',fx:12,fy:-4,unit:'Equites Imperatoris',speed:14,wave:'opruimen',offset:2,u5:600}});
  await call(B,'lid',{id,action:'sent',target:wave.id});
  assert.equal((await call(A,'lid')).coalitions[0].pledges.find(p=>p.id===wave.id).sent,true);
  await call(A,'aanvalsleider',{id,action:'unpledge',target:wave.id});

  // Verwijdert de eigen alliantie de oproep, dan verdwijnt ook de kopie met de hulp van partners.
  const current = A.team.state.docs.defense[ref];
  writeState(A.team.state,owner,[{op:'delete',col:'defense',id:ref,ifV:current.v}]);
  view = (await call(A,'lead')).coalitions[0];
  assert.deepEqual(view.alerts.map(a=>a.kind),['op']);
  assert.equal(view.pledges.length,0);
  // Een gesloten oproep kan niet meer gedeeld worden.
  const [{id:closed}] = writeState(A.team.state,owner,[{op:'set',col:'defense',data:{memberId:owner.id,x:8,y:-2,arrival,status:'gesloten'}}]).results;
  await assert.rejects(call(A,'lead',{id,action:'share',kind:'defense',ref:closed}),{status:400});
});

test('The coalition link shows who invites, and what each of your alliances can do with it', async()=>{
  const { coalitionApi, coalitionInvite, coalitionTeams } = await import('../cloud/coalitions.mjs');
  const vars = {SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_public',SUPABASE_SERVICE_ROLE_KEY:'server-example'};
  const db = memory();
  const A = alliance('LEG'), B = alliance('NOVA'), C = alliance('FAR','ts9.x3.asia.travian.com');
  // Iemand kan in meerdere allianties zitten, met in elke een andere rol.
  const user = randomUUID();
  for (const [side,role] of [[B,'lid'],[C,'lead']]) side.team.state.auth[user] = side.team.state.auth[side.users[role]];
  db.tables.alliances = [A,B,C].map(s=>Object.assign(s.team,{name:'Alliantie',tag:'T',accounts:Object.keys(s.team.state.auth)}));
  const call = (side,who,body,params) => coalitionApi(db,side.team,side.users[who],body,params);
  const {coalition:{id}} = await call(A,'lead',{action:'create',name:'Noordfront'});
  const {code} = await call(A,'lead',{id,action:'invite'});
  const api = createApi({env:vars,connect:()=>db});
  const res = {statusCode:200,setHeader(){},end(body){this.body=JSON.parse(body);}};
  await api({url:'/api/invite?coalition='+code,method:'GET',headers:{}},res);
  const about = {coalition:true,name:'Noordfront',world:A.team.world,tag:'LEG',host:'Alliantie LEG',used:false};
  assert.deepEqual([res.statusCode,res.body],[200,about],'nothing else, also without an account');
  for (const bad of ['-','A'.repeat(24),id,'0'.repeat(56)]) await assert.rejects(coalitionInvite(db,bad),{status:404},bad);
  await assert.rejects(coalitionTeams(db,user,'-'),{status:404});
  assert.deepEqual(await coalitionTeams(db,user,code),{[B.team.id]:'ask',[C.team.id]:'world'});
  assert.deepEqual(await coalitionTeams(db,B.users.diplomaat,code),{[B.team.id]:'join'});
  assert.deepEqual(await coalitionTeams(db,A.users.lid,code),{[A.team.id]:'in'},'members of the host alliance go straight in');
  await call(B,'diplomaat',{action:'join',code});
  // Daarna brengt dezelfde link ook de gewone leden van die alliantie naar hun coalitiepagina.
  assert.equal((await coalitionInvite(db,code)).used,true);
  assert.equal((await coalitionTeams(db,user,code))[B.team.id],'in');
  B.team.state.docs.members[B.team.state.auth[B.users.lid].memberId].data.approved = false;
  assert.equal((await coalitionTeams(db,B.users.lid,code))[B.team.id],'ask','a paused member gets nothing');
});

test('Leaving hands the coalition to the oldest partner and an empty coalition disappears', async()=>{
  const { coalitionApi } = await import('../cloud/coalitions.mjs');
  const db = memory();
  const A = alliance('LEG'), B = alliance('NOVA'), C = alliance('SOL');
  const call = (side,who,body,params) => coalitionApi(db,side.team,side.users[who],body,params);
  const {coalition:{id}} = await call(A,'lead',{action:'create',name:'Noordfront'});
  for (const side of [B,C]) {
    const {code} = await call(A,'lead',{id,action:'invite'});
    await call(side,'diplomaat',{action:'join',code});
  }
  const owner = member(B.team.state,B.team.state.auth[B.users.lid].memberId);
  const [{id:ref}] = writeState(B.team.state,owner,[{op:'set',col:'defense',data:{memberId:owner.id,x:1,y:1,arrival:Date.now()+3600000,status:'open'}}]).results;
  const shared = await call(B,'lid',{id,action:'share',kind:'defense',ref});
  await call(C,'lid',{id,action:'pledge',alert:shared.id,data:{fx:2,fy:2,speed:5,units:10,sendAt:Date.now(),eta:Date.now()+600000}});
  await assert.rejects(call(B,'lead',{id,action:'remove',target:C.team.id}),{status:403},'only the host removes');
  const left = await call(A,'diplomaat',{id,action:'leave'});
  assert.equal(left.gone,true);
  let view = (await call(B,'lead')).coalitions[0];
  assert.equal(view.host,B.team.id);
  assert.equal(view.isHost,true);
  await call(B,'lead',{id,action:'remove',target:C.team.id});
  view = (await call(B,'lead')).coalitions[0];
  assert.deepEqual(view.members.map(m=>m.tag),['NOVA']);
  assert.equal(view.pledges.length,0,'pledges of a removed alliance disappear');
  assert.equal(view.alerts.length,1);
  assert.deepEqual((await call(C,'lead')).ids,[]);
  await assert.rejects(call(C,'lead',{id,action:'post',channel:'all',body:'Hoi'}),{status:403});
  await call(B,'lead',{id,action:'leave'});
  assert.equal(db.tables.coalitions.length,0);
});

test('Coalition jobs: leaders divide the work, only the sides involved change it', async()=>{
  const { coalitionApi } = await import('../cloud/coalitions.mjs');
  const db = memory();
  const A = alliance('LEG'), B = alliance('NOVA');
  const call = (side,who,body,params) => coalitionApi(db,side.team,side.users[who],body,params);
  const {coalition:{id}} = await call(A,'lead',{action:'create',name:'Noordfront'});
  const {code} = await call(A,'lead',{id,action:'invite'});
  await call(B,'lead',{action:'join',code});
  delete db.tables.coalitions[0].state.docs.jobs;
  const [mine,theirs] = (await call(A,'lead')).coalitions[0].members.sort((a,b)=>a.tag==='LEG'?-1:1).map(a=>a.id);
  const job = more => ({id,action:'job',area:'graan',title:' Graan voor het wonder ',who:'Tarik',team:theirs,...more});
  await assert.rejects(call(B,'lid',job()),{status:403});
  await assert.rejects(call(A,'lead',job({area:'iets'})),{status:400});
  await assert.rejects(call(A,'lead',job({title:'  '})),{status:400});
  await assert.rejects(call(A,'lead',job({team:'00000000-0000-4000-8000-000000000000'})),{status:400},'only an alliance in the coalition');
  const made = await call(A,'diplomaat',job());
  await call(A,'lead',job({area:'leiding',title:'Coördinatie',who:'Lead',team:mine}));
  const seen = (await call(B,'lid')).coalitions[0].jobs;
  assert.deepEqual(seen.map(j=>[j.area,j.title,j.who,j.team===theirs]),[['leiding','Coördinatie','Lead',false],['graan','Graan voor het wonder','Tarik',true]],'members see every job, in a fixed order');
  await call(B,'verdedigingsleider',job({target:made.id,who:'Vera',backup:'Bram'}));
  const now = (await call(A,'lid')).coalitions[0].jobs.find(j=>j.id===made.id);
  assert.deepEqual([now.who,now.backup,now.from===mine],['Vera','Bram',true],'the side that does the job may adjust it');
  await assert.rejects(call(B,'lead',{id,action:'unjob',target:seen[0].id}),{status:403},'not a job between others');
  await assert.rejects(call(A,'lid',{id,action:'unjob',target:made.id}),{status:403});
  await call(B,'diplomaat',{id,action:'leave'});
  assert.deepEqual((await call(A,'lid')).coalitions[0].jobs.map(j=>j.area),['leiding'],'jobs leave with their alliance');
});
test('Shared map marks: leaders mark targets, anyone reserves a spot, one mark per tile', async()=>{
  const { coalitionApi } = await import('../cloud/coalitions.mjs');
  const db = memory();
  const A = alliance('LEG'), B = alliance('NOVA');
  const call = (side,who,body,params) => coalitionApi(db,side.team,side.users[who],body,params);
  const {coalition:{id}} = await call(A,'lead',{action:'create',name:'Noordfront'});
  const {code} = await call(A,'lead',{id,action:'invite'});
  await call(B,'lead',{action:'join',code});
  // Coalities van voor de markeringen hebben nog geen lijst.
  delete db.tables.coalitions[0].state.docs.marks;
  assert.deepEqual((await call(B,'lid')).coalitions[0].marks,[]);
  await assert.rejects(call(B,'lid',{id,action:'mark',x:1,y:1,kind:'doel'}),{status:403});
  const spot = await call(B,'lid',{id,action:'mark',x:1,y:1,kind:'plek',label:' Mijn derde dorp '});
  await assert.rejects(call(A,'aanvalsleider',{id,action:'mark',x:1,y:1,kind:'doel'}),{status:409});
  await assert.rejects(call(A,'aanvalsleider',{id,action:'mark',x:999,y:1,kind:'doel'}),{status:400});
  await assert.rejects(call(A,'aanvalsleider',{id,action:'mark',x:2,y:2,kind:'oase'}),{status:400});
  await call(A,'aanvalsleider',{id,action:'mark',x:5,y:5,kind:'doel',label:'Zwarte Toren'});
  const view = (await call(A,'lid')).coalitions[0];
  assert.deepEqual(view.marks.map(m=>[m.tag,m.kind,m.label]).sort(),[['LEG','doel','Zwarte Toren'],['NOVA','plek','Mijn derde dorp']]);
  await assert.rejects(call(A,'lead',{id,action:'unmark',target:spot.id}),{status:403},'partners keep each other’s marks');
  await assert.rejects(call(B,'aanvalsleider',{id,action:'mark',x:6,y:6,kind:'plek'}).then(r=>call(B,'lid',{id,action:'unmark',target:r.id})),{status:403},'a member removes only their own spot');
  await call(B,'verdedigingsleider',{id,action:'unmark',target:spot.id});
  await call(B,'diplomaat',{id,action:'leave'});
  assert.deepEqual((await call(A,'lid')).coalitions[0].marks.map(m=>m.tag),['LEG'],'marks leave with their alliance');
});
