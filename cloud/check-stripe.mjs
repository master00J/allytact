import { billingReady, stripeClient, checkProduct, activeRegistrations, registrationLabel } from './billing.mjs';

// Server-only, read-only deployment checks. Never include API errors or responses
// in build logs. Email login and the dashboard can ship while sales are paused.
export async function inspectProductionStripe(env, payments=stripeClient) {
  if (!billingReady(env)) return ['Configuratie ontbreekt'];
  const stripe=payments(env);
  const probes=[
    ['Liveprijs en product', async()=> (await checkProduct(stripe,env.STRIPE_PRICE_ID)).livemode],
    ['Stripe Tax-instellingen', async()=> (await stripe.tax.settings.retrieve()).status==='active'],
    ['Actieve belastingregistratie', async()=>{
      const regs=await activeRegistrations(stripe);
      return regs.map(registrationLabel).join(', ') || false;
    }]
  ];
  return Promise.all(probes.map(async ([name,run])=>{
    try {
      const result=await run();
      if (result===true) return name+' OK';
      if (result) return name+' OK · '+result;
      return name+' ontbreekt of inactief';
    }
    catch (error) {
      if (error.statusCode===401) return name+' ongeldige sleutel';
      if (error.statusCode===403) return name+' geen leestoegang';
      if (error.status===503) return name+' ontbreekt of inactief';
      return name+' controle mislukt';
    }
  }));
}
