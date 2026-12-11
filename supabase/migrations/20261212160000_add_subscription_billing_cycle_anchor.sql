-- Store Stripe's billing_cycle_anchor with each subscription.
-- Additive and idempotent; the app also adds the column at start.
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS billing_cycle_anchor TIMESTAMPTZ;
