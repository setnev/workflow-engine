/**
 * An event emitted into the engine.
 * `type` is matched against Rule.when.
 * `properties` are evaluated against Rule.conditionGroup.
 */
export interface Event {
  type: string;
  properties: Record<string, unknown>;
}

/**
 * All supported comparison operators for conditions.
 * - eq / neq: strict equality / inequality
 * - gt / gte / lt / lte: numeric comparisons
 * - contains: string substring or array element check
 * - in: value is in a provided array
 * - exists: field is defined and non-null (value param ignored)
 */
export type Operator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'in'
  | 'exists';

/**
 * A single condition to evaluate against event properties.
 * `value` is optional because `exists` does not need a comparison value.
 */
export interface Condition {
  field: string;
  op: Operator;
  value?: unknown;
}

/**
 * A group of conditions combined with AND or OR logic.
 * Empty AND = true (vacuous truth). Empty OR = false.
 */
export interface ConditionGroup {
  logic: 'AND' | 'OR';
  conditions: Condition[];
}

/**
 * Describes an action to execute: a named type plus optional params.
 * params are passed directly to the registered ActionHandler.
 */
export interface ActionDefinition {
  type: string;
  params?: Record<string, unknown>;
}

/**
 * A rule wires one or more event types to conditions and actions.
 * - when: string or string[] of event types that trigger this rule
 * - conditionGroup: the condition set that must be satisfied
 * - actions: ordered list of actions to execute if conditions pass
 */
export interface Rule {
  name: string;
  when: string | string[];
  conditionGroup: ConditionGroup;
  actions: ActionDefinition[];
}

/**
 * A registered action handler function.
 * Receives the params from the ActionDefinition plus the original event.
 * Can be sync or async.
 */
export type ActionHandler = (
  params: Record<string, unknown> | undefined,
  event: Event
) => void | Promise<void>;

/**
 * The result of executing a single action within a rule.
 * Returned as an array from engine.emit().
 */
export interface ActionResult {
  ruleName: string;
  actionType: string;
  status: 'success' | 'error';
  error?: string;
}
