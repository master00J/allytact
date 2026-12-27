import { gzipSync } from 'node:zlib';
import { requireThat } from '../domain.mjs';
import { database, loadTeam, unchanged, uuid } from '../cloud/db.mjs';
import { createTeam, inviteInfo, joinTeam, listTeams, dashboard } from '../cloud/teams.mjs';
import { billingReady, stripeClient, billing, webhook, checkCheckout } from '../cloud/billing.mjs';
import { getWorld } from '../cloud/maps.mjs';
import { discordApi } from '../cloud/discord.mjs';
import { coalitionApi, coalitionInvite, coalitionTeams } from '../cloud/coalitions.mjs';
import { pushApi } from '../push/api.mjs';

const gets = ['config','invite','teams','sync','world','joincode','discord','coalition','push'];
const posts = ['create','join','write','rotate','linkcode','duals','backup','checkout','portal','refresh','webhook','discord','coalition','push'];

// Fail closed if a privileged key was entered in the public configuration slot.
function publicKey(env) {
  const key = env.SUPABASE_ANON_KEY;
  if (!key || key===env.SUPABASE_SERVICE_ROLE_KEY) return false;
  if (key.startsWith('sb_publishable_')) return true;
  try {
    return JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon';
  } catch { return false; }
}

async function rawBody(req,limit) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    requireThat(length<=limit,'Verzoek te groot.',413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function parseBody(req) {
  requireThat(req.headers['content-type']?.split(';')[0]==='application/json','Verwacht JSON.',415);
  const bytes = await rawBody(req,200000);
  let body;
  try { body = JSON.parse(bytes.toString('utf8')); } catch {}
  requireThat(body && typeof body === 'object' && !Array.isArray(body),'Ongeldige invoer.');
  return body;
}

export function createApi({env=process.env,connect=database,payments=stripeClient}={}) {
  let checkedUntil = 0;
  // Share the storefront check across concurrent logins. A purchase always
  // rechecks the price and tax settings, even if the cached result is positive.
  let nextCheckoutCheck = 0, checkoutStatus, lastSell = true;
  function canSell() {
    if (!billingReady(env)) return false;
    if (Date.now() >= nextCheckoutCheck) {
      nextCheckoutCheck = Date.now()+60000;
      // A slow payments provider must not block email login or the dashboard.
      // Timeouts keep the last known result instead of hiding Checkout.
      const check = Promise.resolve().then(()=>checkCheckout(payments(env),env.STRIPE_PRICE_ID))
        .then(()=>{ lastSell=true; return true; },()=>{ lastSell=false; return false; });
      let timeout;
      const deadline = new Promise(resolve=>{timeout=setTimeout(()=>resolve(lastSell),2500);});
      checkoutStatus = Promise.race([check,deadline]).finally(()=>clearTimeout(timeout));
    }
    return checkoutStatus;
  }
  async function route(req) {
    const {pathname,searchParams} = new URL(req.url,'http://localhost');
    const endpoint = pathname.split('/').filter(Boolean).at(-1);
    const action = ['[action]','%5Baction%5D'].includes(endpoint) ? searchParams.get('action') : endpoint;
    requireThat((req.method==='POST' ? posts : req.method==='GET' ? gets : []).includes(action),'Onbekende route.',404);
    if (action==='config') {
      const ready = !!(env.SUPABASE_URL && publicKey(env) && env.SUPABASE_SERVICE_ROLE_KEY);
      if (!ready) return {available:false};
      // Check both grants before inviting someone to register. Read no customer rows.
      if (Date.now() >= checkedUntil) {
        const db = connect(env);
        const checks = await Promise.all([
          db.from('alliances').select('id,revision,billing_rev').limit(0),
          db.from('day_maps').select('source').limit(0)
        ]);
        requireThat(checks.every(r=>!r.error),'De database is tijdelijk niet bereikbaar.',503);
        checkedUntil = Date.now()+60000;
      }
      return {url:env.SUPABASE_URL,key:env.SUPABASE_ANON_KEY,billing:await canSell(),portal:billingReady(env),discord:!!env.DISCORD_APP_ID};
    }
    const db = connect(env);
    if (action==='webhook') {
      // Stripe must receive the original bytes. Do not access req.body.
      return webhook(db,billingReady(env)?payments(env):null,env,await rawBody(req,1000000),req.headers['stripe-signature']);
    }
    // Uitnodigingslinks: /j/CODE voor een alliantie, /c/CODE voor een coalitie.
    const partner = searchParams.get('coalition');
    if (action==='invite') return partner ? coalitionInvite(db,partner) : inviteInfo(db,searchParams.get('code') || '');
    const bearer = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
    requireThat(bearer,'Log opnieuw in.',401);
    const {data:{user},error} = await db.auth.getUser(bearer[1]);
    requireThat(!error && uuid(user?.id) && user.email_confirmed_at && !user.is_anonymous,'Log opnieuw in.',401);
    const body = req.method==='POST' ? await parseBody(req) : {};
    if (action==='teams') {
      const teams = await listTeams(db,user.id), can = partner && await coalitionTeams(db,user.id,partner);
      return can ? teams.map(t=>({...t,coalition:can[t.id]})) : teams;
    }
    if (action==='create') return createTeam(db,user.id,body);
    if (action==='join') return joinTeam(db,user.id,body);

    const same = action==='sync' && await unchanged(db,req.headers['x-alliance-id'],user.id,searchParams.get('row'));
    if (same) return same;
    const team = await loadTeam(db,req.headers['x-alliance-id'],user.id);
    if (['checkout','portal','refresh'].includes(action)) return billing(db,payments(env),env,user,team,action);
    if (action==='world') return getWorld(db,team,user.id,searchParams.get('refresh')==='1');
    if (action==='discord') return discordApi(db,team,user.id,req.method==='POST'?body:null,env);
    if (action==='coalition') return coalitionApi(db,team,user.id,req.method==='POST'?body:null,searchParams);
    if (action==='push') return pushApi(db,team,user.id,req.method==='POST'?body:null);
    return dashboard(db,team,user.id,action,searchParams,body);
  }

  return async function handler(req,res) {
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    try {
      const json = Buffer.from(JSON.stringify(await route(req)));
      if (json.length>50000 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
        res.setHeader('Content-Encoding','gzip');
        res.end(gzipSync(json));
      } else res.end(json);
    } catch (e) {
      const known = Number.isInteger(e.status) && e.status>=400 && e.status<600;
      if (!known) console.error('Allytact API error',e.name,e.code);
      res.statusCode = known ? e.status : 500;
      res.end(JSON.stringify({error:known ? e.message : 'Er ging iets mis. Probeer het later opnieuw.'}));
    }
  };
}
export default createApi();
