// The Checkout endpoint verifies this amount against Stripe before starting any sale.
export const plan = {
  cents: 499,
  currency: 'eur',
  trialDays: 14
};
export const price = '€ ' + (plan.cents / 100).toFixed(2).replace('.', ',');
