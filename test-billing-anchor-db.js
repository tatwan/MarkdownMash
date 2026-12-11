const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const { Pool } = require('pg');
const db = require('./db');
const { createOpaqueToken } = require('./security-utils');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required for the billing anchor database integration test');
}

const inspectionPool = new Pool({ connectionString: process.env.DATABASE_URL });

async function waitForSchema() {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const column = await inspectionPool.query(
        `SELECT 1 FROM information_schema.columns
         WHERE table_name = 'subscriptions' AND column_name = 'billing_cycle_anchor'`
      );
      await db.listHostedInstructors();
      if (column.rowCount === 1) return;
    } catch (error) {
      // Schema is still being created.
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Timed out waiting for subscriptions.billing_cycle_anchor');
}

async function storedAnchor(accountId) {
  const result = await inspectionPool.query(
    'SELECT billing_cycle_anchor FROM subscriptions WHERE account_id = $1',
    [accountId]
  );
  const value = result.rows[0]?.billing_cycle_anchor;
  return value ? value.toISOString() : null;
}

async function run() {
  await waitForSchema();

  const columnType = await inspectionPool.query(
    `SELECT data_type FROM information_schema.columns
     WHERE table_name = 'subscriptions' AND column_name = 'billing_cycle_anchor'`
  );
  assert.equal(columnType.rows[0].data_type, 'timestamp with time zone');

  const suffix = createOpaqueToken(8).toLowerCase();
  const account = await db.createAdmin({
    username: `anchor_${suffix}`,
    passwordHash: await bcrypt.hash('anchor integration password', 4),
    email: `anchor-${suffix}@example.com`,
    emailVerifiedAt: new Date(),
    displayName: 'Anchor Instructor',
    role: 'admin',
    authSource: 'hosted',
    provisioningSource: 'self_service'
  });
  const customerId = `cus_anchor_${suffix}`;
  const subscriptionId = `sub_anchor_${suffix}`;
  await db.upsertStripeCustomer(account.id, customerId);

  const anchorA = new Date('2030-01-15T10:00:00.000Z');
  const anchorB = new Date('2031-03-01T08:30:00.000Z');
  const subscription = anchor => ({
    accountId: account.id,
    accountStatus: 'active',
    billingCycleAnchor: anchor,
    cancelAtPeriodEnd: false,
    currentPeriodEnd: new Date('2031-01-15T10:00:00.000Z'),
    priceId: 'price_anchor_test',
    provider: 'stripe',
    providerCustomerId: customerId,
    providerSubscriptionId: subscriptionId,
    status: 'active'
  });
  const baseCreated = Math.floor(Date.now() / 1000) - 3600;

  await db.applyStripeBillingEvent({
    eventId: `evt_anchor_a_${suffix}`,
    eventType: 'customer.subscription.created',
    eventCreatedAt: baseCreated,
    payloadDigest: 'a'.repeat(64),
    subscription: subscription(anchorA)
  });
  assert.equal(await storedAnchor(account.id), anchorA.toISOString(), 'a webhook stores the anchor');

  await db.applyStripeBillingEvent({
    eventId: `evt_anchor_none_${suffix}`,
    eventType: 'customer.subscription.updated',
    eventCreatedAt: baseCreated + 60,
    payloadDigest: 'b'.repeat(64),
    subscription: subscription(null)
  });
  assert.equal(
    await storedAnchor(account.id),
    anchorA.toISOString(),
    'a later webhook without an anchor keeps the stored one'
  );

  await db.syncStripeSubscription(subscription(anchorB));
  assert.equal(await storedAnchor(account.id), anchorB.toISOString(), 'a refresh stores a new anchor');

  await db.syncStripeSubscription(subscription(undefined));
  assert.equal(
    await storedAnchor(account.id),
    anchorB.toISOString(),
    'a refresh without an anchor keeps the stored one'
  );

  console.log('Billing anchor database integration tests passed');
}

run()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await inspectionPool.end();
    await db.close();
  });
