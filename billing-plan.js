// The hosted plan and its display wording, built from the plan's own
// amount so the billing card's details line and button follow the server.

const HOSTED_PLAN = Object.freeze({
  name: 'Markdown Mash Hosted',
  amount: 15,
  currency: 'USD',
  interval: 'year'
});

const CURRENCY_SYMBOLS = Object.freeze({ USD: '$' });

function formatAmount(amount) {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

function describePlan(plan) {
  const amount = formatAmount(plan.amount);
  const symbol = CURRENCY_SYMBOLS[plan.currency];
  const price = symbol ? `${symbol}${amount}` : `${amount} ${plan.currency}`;
  return {
    ...plan,
    priceLine: symbol
      ? `${price} ${plan.currency} per ${plan.interval}`
      : `${price} per ${plan.interval}`,
    buttonLabel: `Subscribe for ${price}/${plan.interval}`
  };
}

module.exports = { HOSTED_PLAN, describePlan };
