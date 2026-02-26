import type { Condition, ConditionGroup } from './types.js';

/**
 * Evaluates a single condition against a flat property map.
 *
 * Type coercion strategy:
 * - Numeric operators (gt, gte, lt, lte) coerce values to Number before
 *   comparing, so "7" and 7 both satisfy gte(7).
 * - contains: works on strings (substring check) and arrays (element check).
 * - in: condition.value must be an array; checks if the field value is in it.
 * - exists: returns true if field is defined and not null.
 */
export function evaluateCondition(
  condition: Condition,
  props: Record<string, unknown>
): boolean {
  const { field, op, value } = condition;
  const actual = props[field];

  switch (op) {
    case 'eq':
      return actual === value;

    case 'neq':
      return actual !== value;

    case 'gt':
      return toNumber(actual) > toNumber(value);

    case 'gte':
      return toNumber(actual) >= toNumber(value);

    case 'lt':
      return toNumber(actual) < toNumber(value);

    case 'lte':
      return toNumber(actual) <= toNumber(value);

    case 'contains': {
      if (typeof actual === 'string' && typeof value === 'string') {
        return actual.includes(value);
      }
      if (Array.isArray(actual)) {
        return actual.includes(value);
      }
      return false;
    }

    case 'in': {
      if (!Array.isArray(value)) return false;
      return value.includes(actual);
    }

    case 'exists':
      return actual !== undefined && actual !== null;

    default: {
      // Exhaustiveness check — if a new Operator is added to types.ts
      // without updating this switch, TypeScript will error here.
      const _exhaustive: never = op;
      throw new Error(`Unknown operator: ${String(_exhaustive)}`);
    }
  }
}

/**
 * Evaluates a ConditionGroup (AND/OR) against a property map.
 *
 * AND: all conditions must pass (short-circuits on first false).
 * OR:  at least one condition must pass (short-circuits on first true).
 *
 * Empty conditions:
 * - AND with zero conditions returns true  (vacuous truth — nothing violated)
 * - OR  with zero conditions returns false (nothing satisfied)
 */
export function evaluateGroup(
  group: ConditionGroup,
  props: Record<string, unknown>
): boolean {
  const { logic, conditions } = group;

  if (conditions.length === 0) {
    return logic === 'AND';
  }

  if (logic === 'AND') {
    return conditions.every((c) => evaluateCondition(c, props));
  }

  return conditions.some((c) => evaluateCondition(c, props));
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function toNumber(val: unknown): number {
  const n = Number(val);
  if (isNaN(n)) {
    throw new TypeError(
      `Numeric comparison requires a number-like value, got: ${JSON.stringify(val)}`
    );
  }
  return n;
}
