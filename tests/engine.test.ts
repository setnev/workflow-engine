import { describe, it, expect, vi } from 'vitest';
import {
  evaluateCondition,
  evaluateGroup,
  WorkflowEngine,
} from '../src/index.js';
import type {
  ActionResult,
  ConditionGroup,
  Event,
  Rule,
} from '../src/index.js';

// ── evaluateCondition ─────────────────────────────────────────────────────────

describe('evaluateCondition', () => {
  it('eq: true when values are strictly equal', () => {
    expect(evaluateCondition({ field: 'plan', op: 'eq', value: 'trial' }, { plan: 'trial' })).toBe(true);
  });

  it('eq: false when values differ', () => {
    expect(evaluateCondition({ field: 'plan', op: 'eq', value: 'trial' }, { plan: 'premium' })).toBe(false);
  });

  it('neq: true when values differ', () => {
    expect(evaluateCondition({ field: 'plan', op: 'neq', value: 'trial' }, { plan: 'premium' })).toBe(true);
  });

  it('neq: false when values are equal', () => {
    expect(evaluateCondition({ field: 'plan', op: 'neq', value: 'trial' }, { plan: 'trial' })).toBe(false);
  });

  it('gt: true when actual > value', () => {
    expect(evaluateCondition({ field: 'score', op: 'gt', value: 5 }, { score: 10 })).toBe(true);
  });

  it('gt: false when actual === value', () => {
    expect(evaluateCondition({ field: 'score', op: 'gt', value: 5 }, { score: 5 })).toBe(false);
  });

  it('gte: true when actual === value', () => {
    expect(evaluateCondition({ field: 'days', op: 'gte', value: 7 }, { days: 7 })).toBe(true);
  });

  it('gte: true when actual > value', () => {
    expect(evaluateCondition({ field: 'days', op: 'gte', value: 7 }, { days: 10 })).toBe(true);
  });

  it('gte: false when actual < value', () => {
    expect(evaluateCondition({ field: 'days', op: 'gte', value: 7 }, { days: 3 })).toBe(false);
  });

  it('lt: true when actual < value', () => {
    expect(evaluateCondition({ field: 'count', op: 'lt', value: 5 }, { count: 2 })).toBe(true);
  });

  it('lte: true when actual === value', () => {
    expect(evaluateCondition({ field: 'count', op: 'lte', value: 5 }, { count: 5 })).toBe(true);
  });

  it('contains: true for string substring match', () => {
    expect(evaluateCondition({ field: 'email', op: 'contains', value: '@example' }, { email: 'user@example.com' })).toBe(true);
  });

  it('contains: true when array includes value', () => {
    expect(evaluateCondition({ field: 'tags', op: 'contains', value: 'vip' }, { tags: ['vip', 'beta'] })).toBe(true);
  });

  it('contains: false when array does not include value', () => {
    expect(evaluateCondition({ field: 'tags', op: 'contains', value: 'vip' }, { tags: ['trial'] })).toBe(false);
  });

  it('in: true when actual is in the provided array', () => {
    expect(evaluateCondition({ field: 'plan', op: 'in', value: ['trial', 'premium'] }, { plan: 'trial' })).toBe(true);
  });

  it('in: false when actual is not in the provided array', () => {
    expect(evaluateCondition({ field: 'plan', op: 'in', value: ['trial', 'premium'] }, { plan: 'free' })).toBe(false);
  });

  it('in: false when value is not an array', () => {
    expect(evaluateCondition({ field: 'plan', op: 'in', value: 'trial' }, { plan: 'trial' })).toBe(false);
  });

  it('exists: true when field is defined and non-null', () => {
    expect(evaluateCondition({ field: 'email', op: 'exists' }, { email: 'x@y.com' })).toBe(true);
  });

  it('exists: false when field is undefined', () => {
    expect(evaluateCondition({ field: 'email', op: 'exists' }, {})).toBe(false);
  });

  it('exists: false when field is null', () => {
    expect(evaluateCondition({ field: 'email', op: 'exists' }, { email: null })).toBe(false);
  });

  it('gte: coerces string-encoded number correctly', () => {
    expect(evaluateCondition({ field: 'days', op: 'gte', value: 7 }, { days: '10' })).toBe(true);
  });

  it('gt: throws TypeError for non-numeric field value', () => {
    expect(() =>
      evaluateCondition({ field: 'name', op: 'gt', value: 5 }, { name: 'alice' })
    ).toThrow(TypeError);
  });
});

// ── evaluateGroup ─────────────────────────────────────────────────────────────

describe('evaluateGroup', () => {
  it('AND: true when all conditions pass', () => {
    const group: ConditionGroup = {
      logic: 'AND',
      conditions: [
        { field: 'plan', op: 'eq', value: 'trial' },
        { field: 'days', op: 'gte', value: 7 },
      ],
    };
    expect(evaluateGroup(group, { plan: 'trial', days: 8 })).toBe(true);
  });

  it('AND: false when one condition fails', () => {
    const group: ConditionGroup = {
      logic: 'AND',
      conditions: [
        { field: 'plan', op: 'eq', value: 'trial' },
        { field: 'days', op: 'gte', value: 7 },
      ],
    };
    expect(evaluateGroup(group, { plan: 'trial', days: 3 })).toBe(false);
  });

  it('OR: true when at least one condition passes', () => {
    const group: ConditionGroup = {
      logic: 'OR',
      conditions: [
        { field: 'plan', op: 'eq', value: 'trial' },
        { field: 'plan', op: 'eq', value: 'premium' },
      ],
    };
    expect(evaluateGroup(group, { plan: 'premium' })).toBe(true);
  });

  it('OR: false when all conditions fail', () => {
    const group: ConditionGroup = {
      logic: 'OR',
      conditions: [
        { field: 'plan', op: 'eq', value: 'trial' },
        { field: 'plan', op: 'eq', value: 'premium' },
      ],
    };
    expect(evaluateGroup(group, { plan: 'free' })).toBe(false);
  });

  it('AND with empty conditions returns true (vacuous truth)', () => {
    expect(evaluateGroup({ logic: 'AND', conditions: [] }, {})).toBe(true);
  });

  it('OR with empty conditions returns false', () => {
    expect(evaluateGroup({ logic: 'OR', conditions: [] }, {})).toBe(false);
  });
});

// ── WorkflowEngine ────────────────────────────────────────────────────────────

describe('WorkflowEngine', () => {
  function makeRule(overrides: Partial<Rule> = {}): Rule {
    return {
      name: 'test-rule',
      when: 'test_event',
      conditionGroup: { logic: 'AND', conditions: [] },
      actions: [],
      ...overrides,
    };
  }

  it('addRule returns the engine for chaining', () => {
    const engine = new WorkflowEngine();
    expect(engine.addRule(makeRule())).toBe(engine);
  });

  it('registerAction returns the engine for chaining', () => {
    const engine = new WorkflowEngine();
    expect(engine.registerAction('noop', () => {})).toBe(engine);
  });

  it('emit returns empty array when no rules match the event type', async () => {
    const engine = new WorkflowEngine();
    engine.addRule(makeRule({ when: 'other_event' }));
    const results = await engine.emit({ type: 'test_event', properties: {} });
    expect(results).toEqual([]);
  });

  it('emit returns empty array when conditions are not met', async () => {
    const engine = new WorkflowEngine();
    engine.registerAction('log', () => {});
    engine.addRule(makeRule({
      conditionGroup: {
        logic: 'AND',
        conditions: [{ field: 'plan', op: 'eq', value: 'trial' }],
      },
      actions: [{ type: 'log' }],
    }));
    const results = await engine.emit({
      type: 'test_event',
      properties: { plan: 'premium' },
    });
    expect(results).toEqual([]);
  });

  it('emit calls handler with params and event, returns success result', async () => {
    const engine = new WorkflowEngine();
    const handler = vi.fn();
    engine.registerAction('my_action', handler);
    engine.addRule(makeRule({
      actions: [{ type: 'my_action', params: { foo: 'bar' } }],
    }));

    const event: Event = { type: 'test_event', properties: {} };
    const results = await engine.emit(event);

    expect(handler).toHaveBeenCalledWith({ foo: 'bar' }, event);
    expect(results).toHaveLength(1);
    expect(results[0]).toEqual<ActionResult>({
      ruleName: 'test-rule',
      actionType: 'my_action',
      status: 'success',
    });
  });

  it('emit returns error result for unregistered action type', async () => {
    const engine = new WorkflowEngine();
    engine.addRule(makeRule({ actions: [{ type: 'unknown_action' }] }));
    const results = await engine.emit({ type: 'test_event', properties: {} });

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('error');
    expect(results[0].error).toContain('unknown_action');
  });

  it('emit records error and continues when action handler throws', async () => {
    const engine = new WorkflowEngine();
    engine.registerAction('fail', () => { throw new Error('handler failure'); });
    engine.registerAction('succeed', () => {});
    engine.addRule(makeRule({
      actions: [{ type: 'fail' }, { type: 'succeed' }],
    }));

    const results = await engine.emit({ type: 'test_event', properties: {} });

    expect(results).toHaveLength(2);
    expect(results[0].status).toBe('error');
    expect(results[0].error).toBe('handler failure');
    expect(results[1].status).toBe('success');
  });

  it('emit matches rule with multi-event when array', async () => {
    const engine = new WorkflowEngine();
    const handler = vi.fn();
    engine.registerAction('track', handler);
    engine.addRule(makeRule({
      when: ['event_a', 'event_b'],
      actions: [{ type: 'track' }],
    }));

    await engine.emit({ type: 'event_a', properties: {} });
    await engine.emit({ type: 'event_b', properties: {} });

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('emit processes multiple matching rules in insertion order', async () => {
    const calls: string[] = [];
    const engine = new WorkflowEngine();
    engine.registerAction('track', (params) => { calls.push(params?.id as string); });
    engine.addRule(makeRule({ name: 'rule-1', actions: [{ type: 'track', params: { id: 'first' } }] }));
    engine.addRule(makeRule({ name: 'rule-2', actions: [{ type: 'track', params: { id: 'second' } }] }));

    await engine.emit({ type: 'test_event', properties: {} });
    expect(calls).toEqual(['first', 'second']);
  });

  it('emit passes the original event object to async handlers', async () => {
    const engine = new WorkflowEngine();
    let receivedEvent: Event | null = null;

    engine.registerAction('async_action', async (_params, event) => {
      await Promise.resolve();
      receivedEvent = event;
    });
    engine.addRule(makeRule({ actions: [{ type: 'async_action' }] }));

    const emittedEvent: Event = { type: 'test_event', properties: { foo: 42 } };
    await engine.emit(emittedEvent);

    expect(receivedEvent).toBe(emittedEvent);
  });
});
