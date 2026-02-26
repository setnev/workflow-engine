export { WorkflowEngine } from './engine.js';
export { evaluateCondition, evaluateGroup } from './evaluator.js';
export { logAction, sendEmailAction, registerBuiltinActions } from './actions.js';
export type {
  Event,
  Operator,
  Condition,
  ConditionGroup,
  ActionDefinition,
  ActionHandler,
  ActionResult,
  Rule,
} from './types.js';
