import { billingReady, stripeClient, checkProduct } from './billing.mjs';

// Server-only, read-only deployment checks. Never include API errors or responses
// in build logs. Email login and the dashboard can ship while sales are paused.
export async function inspectProductionStripe(env, payments=stripeClient) {
  if (!billingReady(env)) return ['Configuratie ontbreekt'];
  const stripe=payments(env);
  const probes=[
    ['Liveprijs en product', async()=> (await checkProduct(stripe,env.STRIPE_PRICE_ID)).livemode],
    ['Stripe Tax-instellingen', async()=> (await stripe.tax.settings.retrieve()).status==='active'],
    ['Actieve belastingregistratie', async()=>{
      const {data}=await stripe.tax.registrations.list({status:'active',limit:1});
      return data.some(r=>r.status==='active');
    }]
  ];
  return Promise.all(probes.map(async ([name,run])=>{
    try { return name + (await run() ? ' OK' : ' ontbreekt of inactief'); }
    catch (error) {
      if (error.statusCode===401) return name+' ongeldige sleutel';
      if (error.statusCode===403) return name+' geen leestoegang';
      return name+' controle mislukt';
    }
  }));
}
