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
