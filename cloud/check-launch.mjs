// Run from a trusted release environment. No credentials or response bodies are printed.
import { pathToFileURL } from 'node:url';
import { database } from './db.mjs';
import { stripeClient, checkProduct, activeRegistrations, registrationLabel, webhookEvents } from './billing.mjs';
import { price } from './plan.mjs';

const settings = ['APP_URL','SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY',
  'STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_PRICE_ID'];

function origin(value) {
  const url = new URL(value);
  if ((url.protocol!=='https:' && !(url.protocol==='http:' && ['localhost','127.0.0.1'].includes(url.hostname)))
    || url.username || url.password || url.pathname!=='/' || url.search || url.hash) throw new Error();
  return url.origin;
}

export async function inspect(env, {connect=database,payments=stripeClient,send=fetch}={}) {
  const missing = settings.filter(k=>!env[k]?.trim());
  if (missing.length) return [{ok:false,label:'Ontbrekende instellingen · '+missing.join(', ')}];
  const base = origin(env.APP_URL);
  const api = origin(env.SUPABASE_URL);
  const db = connect(env);
  const publicDb = connect({...env,SUPABASE_SERVICE_ROLE_KEY:env.SUPABASE_ANON_KEY});
  const stripe = payments(env);
  const checks = [];
  const probe = async (label,fn) => {
    let ok=false;
    try { ok=Boolean(await fn()); } catch { /* Never log upstream errors with account data. */ }
    checks.push({ok,label});
  };
  const request = (path,options={})=>send(base+path,{redirect:'error',signal:AbortSignal.timeout(15000),...options});
  await probe('Website en maandprijs',async()=>{
    const page=await request('/');
    const html=await page.text();
    return page.ok && html.includes('Allytact') && html.includes(price) && html.includes('incl. VAT');
  });
  await probe('Actieve configuratie van de website',async()=>{
    const config=await (await request('/api/config')).json();
    return config.billing && config.key===env.SUPABASE_ANON_KEY && config.key!==env.SUPABASE_SERVICE_ROLE_KEY
      && config.url===env.SUPABASE_URL;
  });
  await probe('Accountgegevens alleen na aanmelding',async()=> (await request('/api/teams')).status===401);
  await probe('Supabase e-mailregistratie',async()=>{
    const r=await send(api+'/auth/v1/settings',{headers:{apikey:env.SUPABASE_ANON_KEY},redirect:'error',signal:AbortSignal.timeout(15000)});
    const data=await r.json();
    return r.ok && data.external?.email && !data.disable_signup && !data.mailer_autoconfirm;
  });
  for (const [table,cols] of [['alliances','id,accounts,state,revision,trial_until,billing_rev'],['day_maps','source,snapshot']]) {
    await probe('Databasetoegang voor '+table,async()=>{
      const admin=await db.from(table).select(cols).limit(0);
      const anon=await publicDb.from(table).select(cols).limit(0);
      return !admin.error && anon.error?.code==='42501';
    });
  }
  await probe('Stripe-prijs van '+price+' per maand incl. btw voor online software',async()=>{
    await checkProduct(stripe,env.STRIPE_PRICE_ID);
    return true;
  });
  let taxCoverage='';
  await probe('Stripe Tax is ingesteld met ten minste één actieve registratie',async()=>{
    taxCoverage=(await activeRegistrations(stripe)).map(registrationLabel).join(', ');
    return true;
  });
  if (taxCoverage) checks.push({ok:true,label:'Actieve Stripe Tax-registraties · '+taxCoverage});
  await probe('Stripe-portaal met facturen en opzegging',async()=>{
    const {data}=await stripe.billingPortal.configurations.list({is_default:true,active:true,limit:1});
    const options=data[0]?.features;
    return options?.invoice_history?.enabled && options.payment_method_update.enabled &&
      options.subscription_cancel.enabled && options.subscription_cancel.mode==='at_period_end';
  });
  await probe('Webhookadres en gebeurtenissen bij Stripe',async()=>{
    const {data}=await stripe.webhookEndpoints.list({limit:100});
    return data.some(e=>e.url===base+'/api/webhook' && e.status==='enabled' &&
      (e.enabled_events.includes('*') || webhookEvents.every(event=>e.enabled_events.includes(event))));
  });
  await probe('Webhook weigert ongeldige en accepteert geldige handtekening',async()=>{
    // This inert type is never dispatched to subscription reconciliation.
    const body=JSON.stringify({id:'evt_allytact_check',type:'allytact.check',data:{object:{}}});
    const signature=stripe.webhooks.generateTestHeaderString({payload:body,secret:env.STRIPE_WEBHOOK_SECRET});
    const post=payload=>request('/api/webhook',{method:'POST',headers:{'content-type':'application/json','stripe-signature':signature},body:payload});
    const invalid=await post(body+' ');
    const valid=await post(body);
    return invalid.status===400 && valid.ok && (await valid.json()).received;
  });
  return checks;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const results=await inspect(process.env);
    for (const {ok,label} of results) console.log(ok?'OK ':'CONTROLEER ',label);
    if (!results.every(r=>r.ok)) process.exitCode=1;
  } catch {
    console.error('Controleer de basis-URL, project-URL en serverconfiguratie.');
    process.exitCode=1;
  }
}
