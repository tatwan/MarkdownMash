const assert = require('node:assert/strict');
const { HOSTED_PLAN, describePlan } = require('./billing-plan');

assert.deepEqual(HOSTED_PLAN, {
  name: 'Markdown Mash Hosted',
  amount: 15,
  currency: 'USD',
  interval: 'year'
});
assert.ok(Object.isFrozen(HOSTED_PLAN), 'the plan is one shared, read-only object');

const described = describePlan(HOSTED_PLAN);
assert.equal(described.priceLine, '$15 USD per year');
assert.equal(described.buttonLabel, 'Subscribe for $15/year');
assert.equal(described.name, 'Markdown Mash Hosted');
assert.equal(described.amount, 15);
assert.equal(described.currency, 'USD');
assert.equal(described.interval, 'year');

const fractional = describePlan({ ...HOSTED_PLAN, amount: 15.5 });
assert.equal(fractional.priceLine, '$15.50 USD per year');
assert.equal(fractional.buttonLabel, 'Subscribe for $15.50/year');

const euro = describePlan({ ...HOSTED_PLAN, currency: 'EUR' });
assert.equal(euro.priceLine, '15 EUR per year');
assert.equal(euro.buttonLabel, 'Subscribe for 15 EUR/year');

const monthly = describePlan({ ...HOSTED_PLAN, interval: 'month' });
assert.equal(monthly.priceLine, '$15 USD per month');
assert.equal(monthly.buttonLabel, 'Subscribe for $15/month');

const input = { ...HOSTED_PLAN };
describePlan(input);
assert.deepEqual(input, { ...HOSTED_PLAN }, 'describePlan does not change its input');

console.log('Billing plan wording tests passed');
