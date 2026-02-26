import { WorkflowEngine, registerBuiltinActions } from '../src/index.js';
import type { Rule } from '../src/index.js';

// ── Rule definitions ──────────────────────────────────────────────────────────

const newTrialCustomerRule: Rule = {
  name: 'onboard-trial-customer',
  when: 'new_customer',
  conditionGroup: {
    logic: 'AND',
    conditions: [
      { field: 'plan', op: 'eq', value: 'trial' },
    ],
  },
  actions: [
    {
      type: 'log',
      params: { message: 'New trial customer detected — sending onboarding message.' },
    },
    {
      type: 'send_email',
      params: {
        to: 'customer@example.com',
        subject: 'Welcome to your trial!',
        body: 'Hi! Your trial has started. Explore all features for free.',
      },
    },
  ],
};

const inactiveTrialReminderRule: Rule = {
  name: 'inactive-trial-reminder',
  when: 'customer_check',
  conditionGroup: {
    logic: 'AND',
    conditions: [
      { field: 'plan', op: 'eq', value: 'trial' },
      { field: 'days_inactive', op: 'gte', value: 7 },
    ],
  },
  actions: [
    {
      type: 'log',
      params: { message: 'Trial customer inactive 7+ days — sending reminder.' },
    },
    {
      type: 'send_email',
      params: {
        to: 'customer@example.com',
        subject: 'We miss you!',
        body: "It's been a while. Come back and see what's new!",
      },
    },
  ],
};

// This rule fires on two different event types (new_customer OR upgrade)
const premiumCustomerRule: Rule = {
  name: 'premium-customer-welcome',
  when: ['new_customer', 'upgrade'],
  conditionGroup: {
    logic: 'AND',
    conditions: [
      { field: 'plan', op: 'eq', value: 'premium' },
    ],
  },
  actions: [
    {
      type: 'log',
      params: { message: 'Premium customer event — scheduling onboarding call.' },
    },
    {
      type: 'send_email',
      params: {
        to: 'customer@example.com',
        subject: 'Welcome to Premium!',
        body: 'You have full premium access. Your dedicated onboarding call is being scheduled.',
      },
    },
  ],
};

// ── Engine setup ──────────────────────────────────────────────────────────────

const engine = new WorkflowEngine();
registerBuiltinActions(engine);

engine
  .addRule(newTrialCustomerRule)
  .addRule(inactiveTrialReminderRule)
  .addRule(premiumCustomerRule);

// ── Demo ──────────────────────────────────────────────────────────────────────

async function runDemo(): Promise<void> {
  console.log('=== Scenario 1: New trial customer ===');
  const results1 = await engine.emit({
    type: 'new_customer',
    properties: { plan: 'trial', email: 'alice@example.com' },
  });
  console.log('Results:', results1);

  console.log('\n=== Scenario 2: Trial customer inactive 7 days ===');
  const results2 = await engine.emit({
    type: 'customer_check',
    properties: { plan: 'trial', days_inactive: 7, email: 'alice@example.com' },
  });
  console.log('Results:', results2);

  console.log('\n=== Scenario 3: Trial customer inactive only 3 days (no match) ===');
  const results3 = await engine.emit({
    type: 'customer_check',
    properties: { plan: 'trial', days_inactive: 3 },
  });
  console.log('Results (expect empty):', results3);

  console.log('\n=== Scenario 4: Premium customer upgrade event ===');
  const results4 = await engine.emit({
    type: 'upgrade',
    properties: { plan: 'premium', email: 'bob@example.com' },
  });
  console.log('Results:', results4);
}

runDemo().catch(console.error);
