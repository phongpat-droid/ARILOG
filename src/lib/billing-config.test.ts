import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TRIAL_DAYS,
  checkoutTrialEnd,
  currencyOnSale,
  intervalsOnSale,
  parseBillingConfig,
  parseStripeSubscription,
  stripePriceProblem,
  tierFromSubscription,
  validateBillingInput,
  yearlySavingsPercent,
} from "./billing-config";

const DAY = 24 * 3600 * 1000;
const NOW = Date.UTC(2026, 11, 5);

test("missing or broken settings fall back to a 14-day trial and nothing on sale", () => {
  for (const raw of [null, {}, { trialDays: 0 }, { trialDays: "7" }, { trialDays: 500 }]) {
    const config = parseBillingConfig(raw);
    assert.equal(config.trialDays, DEFAULT_TRIAL_DAYS);
    assert.deepEqual(intervalsOnSale(config, "usd"), []);
  }
  assert.equal(DEFAULT_TRIAL_DAYS, 14);
});

test("a period is on sale only with both an amount and a price ID", () => {
  const config = parseBillingConfig({
    trialDays: 10,
    prices: {
      usd: { month: { amount: 2.99, priceId: "price_abc123" }, year: { amount: 0, priceId: "price_x" } },
      thb: { month: { amount: 99, priceId: "" } },
    },
  });
  assert.equal(config.trialDays, 10);
  assert.deepEqual(intervalsOnSale(config, "usd"), ["month"]);
  assert.deepEqual(intervalsOnSale(config, "thb"), []);
  assert.equal(currencyOnSale(config, "thb"), "usd");
  assert.equal(currencyOnSale(config, "usd"), "usd");
  assert.equal(currencyOnSale(parseBillingConfig(null), "usd"), null);
});

test("the admin input is checked before saving", () => {
  const price = (amount: unknown, priceId: string) => ({ amount, priceId });
  const body = (usdMonth: object, trialDays: unknown = 14) => ({
    trialDays,
    prices: { usd: { month: usdMonth, year: price(null, "") }, thb: { month: price(null, ""), year: price(null, "") } },
  });
  assert.equal(validateBillingInput(body(price(2.99, "price_abc123"))).ok, true);
  assert.equal(validateBillingInput(body(price(null, ""))).ok, true);
  const problem = (b: object) => {
    const r = validateBillingInput(b);
    return r.ok ? null : r.problem;
  };
  assert.equal(problem(body(price(null, ""), 0)), "BAD_TRIAL_DAYS");
  assert.equal(problem(body(price(null, ""), 91)), "BAD_TRIAL_DAYS");
  assert.equal(problem(body(price(2.999, "price_abc123"))), "BAD_AMOUNT");
  assert.equal(problem(body(price(-1, "price_abc123"))), "BAD_AMOUNT");
  assert.equal(problem(body(price(2.99, "prod_abc123"))), "BAD_PRICE_ID");
  assert.equal(problem(body(price(2.99, ""))), "PRICE_INCOMPLETE");
  assert.equal(problem(body(price(null, "price_abc123"))), "PRICE_INCOMPLETE");
});

test("a Stripe price must match the currency, period and amount typed on the admin page", () => {
  const ok = { active: true, currency: "usd", unit_amount: 299, recurring: { interval: "month", interval_count: 1 } };
  assert.equal(stripePriceProblem(ok, "usd", "month", 2.99), null);
  assert.equal(stripePriceProblem({ ...ok, active: false }, "usd", "month", 2.99), "PRICE_INACTIVE");
  assert.equal(stripePriceProblem(ok, "thb", "month", 2.99), "PRICE_CURRENCY");
  assert.equal(stripePriceProblem(ok, "usd", "year", 2.99), "PRICE_INTERVAL");
  assert.equal(stripePriceProblem(ok, "usd", "month", 3.99), "PRICE_AMOUNT");
  assert.equal(stripePriceProblem({ ...ok, recurring: null }, "usd", "month", 2.99), "PRICE_INTERVAL");
});

test("subscription status decides the tier; VIP is never touched", () => {
  const pro = { tier: "pro", trialEndsAtMs: NOW - DAY };
  assert.deepEqual(tierFromSubscription("active", { tier: "trial", trialEndsAtMs: NOW + DAY }, NOW), { change: true, tier: "pro" });
  assert.deepEqual(tierFromSubscription("past_due", pro, NOW), { change: true, tier: "pro" });
  assert.deepEqual(tierFromSubscription("canceled", pro, NOW), { change: true, tier: "free" });
  assert.deepEqual(tierFromSubscription("unpaid", { tier: "pro", trialEndsAtMs: NOW + 3 * DAY }, NOW), { change: true, tier: "trial" });
  assert.deepEqual(tierFromSubscription("incomplete", pro, NOW), { change: false });
  assert.deepEqual(tierFromSubscription("active", { tier: "lifetime_vip", trialEndsAtMs: null }, NOW), { change: false });
  assert.deepEqual(tierFromSubscription("canceled", { tier: "lifetime_vip", trialEndsAtMs: null }, NOW), { change: false });
  // A trial account whose abandoned checkout expired keeps its trial.
  assert.deepEqual(tierFromSubscription("incomplete_expired", { tier: "trial", trialEndsAtMs: NOW + DAY }, NOW), { change: false });
});

test("remaining trial days carry into Checkout only when Stripe accepts them (48 h+)", () => {
  assert.equal(checkoutTrialEnd("trial", NOW + 10 * DAY, NOW), Math.floor((NOW + 10 * DAY) / 1000));
  assert.equal(checkoutTrialEnd("trial", NOW + 2 * DAY, NOW), undefined);
  assert.equal(checkoutTrialEnd("free", NOW + 10 * DAY, NOW), undefined);
  assert.equal(checkoutTrialEnd("trial", null, NOW), undefined);
});

test("stored subscription state is read safely", () => {
  assert.equal(parseStripeSubscription(null), null);
  assert.equal(parseStripeSubscription({ status: "active" }), null);
  assert.deepEqual(
    parseStripeSubscription({ subscription_id: "sub_1", status: "active", interval: "week", current_period_end_ms: 5 }),
    { subscription_id: "sub_1", status: "active", interval: null, cancel_at_period_end: false, current_period_end_ms: 5 }
  );
});

test("yearly savings are worked out from the two prices", () => {
  assert.equal(yearlySavingsPercent(2.99, 24.99), 30);
  assert.equal(yearlySavingsPercent(99, 790), 33);
  assert.equal(yearlySavingsPercent(2.99, 40), 0);
  assert.equal(yearlySavingsPercent(null, 24.99), 0);
});
