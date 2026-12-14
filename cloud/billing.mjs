import Stripe from 'stripe';
import { requireThat } from '../domain.mjs';
import { plan } from './plan.mjs';
import { result } from './db.mjs';

export const billingReady = env => !!(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID &&
  env.STRIPE_WEBHOOK_SECRET && env.APP_URL);

export const checkoutTax = {
  locale: 'auto',
  automatic_tax: { enabled: true },
  tax_id_collection: { enabled: true },
  customer_update: { address: 'auto', name: 'auto' }
};

export function stripeClient(env) {
  requireThat(billingReady(env),'Betalen is nog niet beschikbaar.',503);
  return new Stripe(env.STRIPE_SECRET_KEY,{maxNetworkRetries:2,timeout:10000});
}

export function checkPrice(price) {
  requireThat(price.active && price.type==='recurring' && price.currency===plan.currency &&
    price.tax_behavior==='exclusive' && !price.recurring?.trial_period_days &&
    price.unit_amount===plan.cents && price.recurring?.interval==='month' &&
    price.recurring.interval_count===1 && price.recurring.usage_type==='licensed' &&
    !price.transform_quantity && price.billing_scheme==='per_unit' && !price.currency_options?.eur?.custom_unit_amount,
    'Het maandbedrag is nog niet correct ingesteld. Er is niets afgeschreven.',503);
}

export function registrationLabel(reg) {
  const option = Object.values(reg.country_options || {})[0];
  const type = option?.type;
  return type ? `${reg.country} (${type})` : reg.country;
}

export async function activeRegistrations(stripe) {
  const [settings, registrations] = await Promise.all([
    stripe.tax.settings.retrieve(),
    stripe.tax.registrations.list({status:'active',limit:100})
  ]);
  const active = registrations.data.filter(r => r.status==='active');
  requireThat(settings.status==='active' && active.length,
    'De belastingberekening is nog niet beschikbaar. Er is niets afgeschreven.',503);
  return active;
}

// Stripe will accept automatic_tax without collecting anything if no location
// is registered. Check before creating a customer, including after setup changes.
export async function checkTax(stripe) {
  await activeRegistrations(stripe);
}

export async function checkProduct(stripe,priceId) {
  const fee=await stripe.prices.retrieve(priceId,{expand:['product']});
  checkPrice(fee);
  requireThat(fee.product?.active && fee.product.tax_code==='txcd_10103000',
    'Het abonnement is nog niet beschikbaar. Er is niets afgeschreven.',503);
  return fee;
}

export async function checkCheckout(stripe,priceId) {
  await Promise.all([checkProduct(stripe,priceId),checkTax(stripe)]);
}

function usableCheckout(session,price) {
  return session.mode==='subscription' && session.metadata?.price===price &&
    session.automatic_tax?.enabled && session.tax_id_collection?.enabled &&
    session.customer_update?.name==='auto' && session.locale==='auto';
}

function activeSubscription(list,priceId) {
  const items = list.data.filter(s=>s.items.data.some(i=>i.price.id===priceId));
  return items.find(s=>['active','trialing'].includes(s.status)) ||
    items.find(s=>!['canceled','incomplete_expired'].includes(s.status)) || items[0];
}

async function current(stripe,customer,priceId) {
  const list = await stripe.subscriptions.list({customer,price:priceId,status:'all',limit:100});
  return activeSubscription(list,priceId);
}

// Re-fetch current Stripe data even on replay or out-of-order delivery. If two
// handlers overlap, the second one retries against a fresh database revision.
export async function reconcile(db,stripe,customer,priceId) {
  for (let attempt=0;attempt<4;attempt++) {
    const team = await result(db.from('alliances').select('id,billing_rev').eq('stripe_customer',customer).maybeSingle());
    if (!team) return;
    const sub = await current(stripe,customer,priceId);
    if (!sub) return;
    const item = sub.items.data.find(i=>i.price.id===priceId);
    const until = item.current_period_end || sub.current_period_end;
    const updated = await result(db.from('alliances').update({
      billing_rev:team.billing_rev+1,stripe_subscription:sub.id,stripe_state:sub.status,
      paid_until:until ? new Date(until*1000).toISOString() : null,
      cancel_at_end:!!(sub.cancel_at_period_end || sub.cancel_at)
    }).eq('id',team.id).eq('billing_rev',team.billing_rev).select('id').maybeSingle());
    if (updated) return;
  }
  requireThat(false,'Probeer de status opnieuw op te halen.',503);
}

export const webhookEvents = ['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted',
    'customer.subscription.paused','customer.subscription.resumed','invoice.paid','invoice.payment_failed',
    'checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed'];

export async function webhook(db,stripe,env,raw,signature) {
  requireThat(env.STRIPE_WEBHOOK_SECRET,'De webhook is nog niet ingesteld.',503);
  let event;
  try { event = Stripe.webhooks.constructEvent(raw,signature,env.STRIPE_WEBHOOK_SECRET); }
  catch { requireThat(false,'Ongeldige Stripe-handtekening.',400); }
  if (webhookEvents.includes(event.type)) {
    const customer = event.data.object.customer;
    if (customer) {
      // Return a retryable error instead of acknowledging a change we cannot verify.
      requireThat(stripe,'De abonnementsstatus is tijdelijk niet beschikbaar.',503);
      await reconcile(db,stripe,customer.id || customer,env.STRIPE_PRICE_ID);
    }
  }
  return {received:true};
}

async function customerFor(db,stripe,team,email) {
  if (team.stripe_customer) return team.stripe_customer;
  const customer = await stripe.customers.create({email,metadata:{alliance_id:team.id}},
    {idempotencyKey:'customer-'+team.id});
  const updated = await result(db.from('alliances').update({stripe_customer:customer.id})
    .eq('id',team.id).is('stripe_customer',null).select('id').maybeSingle());
  requireThat(updated,'De klantgegevens zijn net bijgewerkt. Ververs je account.',409);
  return customer.id;
}

export async function billing(db,stripe,env,user,team,action) {
  requireThat(team.owner_id===user.id,'Alleen de eigenaar beheert het abonnement.',403);
  const base = new URL('/account/',env.APP_URL).href;
  const price = env.STRIPE_PRICE_ID;
  if (action==='portal') {
    requireThat(team.stripe_customer,'Je hebt nog geen factuurgegevens.');
    const {url} = await stripe.billingPortal.sessions.create({customer:team.stripe_customer,return_url:base+'?billing=return'});
    return {url};
  }
  if (action==='refresh') {
    if (team.stripe_customer) await reconcile(db,stripe,team.stripe_customer,price);
    return {ok:true};
  }
  await checkCheckout(stripe,price);
  const customer = await customerFor(db,stripe,team,user.email);
  const sub = await current(stripe,customer,price);
  requireThat(!sub || ['canceled','incomplete_expired'].includes(sub.status),
    'Er is al een abonnement. Beheer je betaling in het Stripe-portaal.',409);
  const sessions = await stripe.checkout.sessions.list({customer,status:'open',limit:10});
  const existing = sessions.data.find(s=>usableCheckout(s,price));
  if (existing) return {url:existing.url};

  // Stripe requires 48 hours for an absolute trial_end. Keep a margin for
  // Checkout, then round shorter remaining trials up to a whole day.
  const end = Math.floor(Date.parse(team.trial_until)/1000);
  const seconds = end - Math.floor(Date.now()/1000);
  const remaining = Math.max(0,Math.ceil(seconds/86400));
  const trial = seconds > 49*3600 ? {trial_end:end} : remaining ? {trial_period_days:remaining} : {};
  const metadata = {alliance_id:team.id,price};
  const {url} = await stripe.checkout.sessions.create({
    mode:'subscription',customer,client_reference_id:team.id,metadata,
    integration_identifier:'allytact_kijmdidg',
    ...checkoutTax,
    line_items:[{price,quantity:1}],
    subscription_data:{metadata,...trial},
    success_url:base+'?billing=success',cancel_url:base+'?billing=cancel'
  },{idempotencyKey:['checkout-vat',team.id,price,sub?.id || 'first',remaining,Math.floor(Date.now()/600000)].join('-')});
  return {url};
}
