// Checkout controleert dit bedrag bij Stripe. De getoonde prijs is inclusief btw.
export const plan = {
  cents: 299,
  currency: 'eur',
  trialDays: 14
};
export const price = '€ ' + (plan.cents / 100).toFixed(2).replace('.', ',');
