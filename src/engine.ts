import { evaluateGroup } from './evaluator.js';
import type {
  ActionDefinition,
  ActionHandler,
  ActionResult,
  Event,
  Rule,
} from './types.js';

export class WorkflowEngine {
  private readonly rules: Rule[] = [];
  private readonly handlers: Map<string, ActionHandler> = new Map();

  /**
   * Adds a rule to the engine. Rules are evaluated in insertion order.
   * Returns `this` for fluent chaining.
   */
  addRule(rule: Rule): this {
    this.rules.push(rule);
    return this;
  }

  /**
   * Registers an action handler for a given type string.
   * Replaces any existing handler for the same type.
   * Returns `this` for fluent chaining.
   */
  registerAction(type: string, handler: ActionHandler): this {
    this.handlers.set(type, handler);
    return this;
  }

  /**
   * Emits an event into the engine.
   *
   * Processing steps:
   * 1. Filter rules whose `when` includes the event type.
   * 2. Evaluate each matching rule's conditionGroup against event.properties.
   * 3. For rules where conditions pass, execute actions in order.
   * 4. Collect and return ActionResult[] for every action attempted.
   *
   * Actions are awaited sequentially within a rule (order is deterministic).
   * Errors in individual handlers are caught and recorded — they do NOT halt
   * subsequent actions or rules.
   */
  async emit(event: Event): Promise<ActionResult[]> {
    const results: ActionResult[] = [];

    const matchingRules = this.rules.filter((rule) =>
      this.matchesEvent(rule, event)
    );

    for (const rule of matchingRules) {
      const conditionsPassed = evaluateGroup(
        rule.conditionGroup,
        event.properties
      );

      if (!conditionsPassed) continue;

      for (const action of rule.actions) {
        const result = await this.executeAction(action, event, rule.name);
        results.push(result);
      }
    }

    return results;
  }

  // ── Private helpers ──────────────────────────────────────────────────────────

  private matchesEvent(rule: Rule, event: Event): boolean {
    const whenTypes = Array.isArray(rule.when) ? rule.when : [rule.when];
    return whenTypes.includes(event.type);
  }

  private async executeAction(
    action: ActionDefinition,
    event: Event,
    ruleName: string
  ): Promise<ActionResult> {
    const handler = this.handlers.get(action.type);

    if (!handler) {
      return {
        ruleName,
        actionType: action.type,
        status: 'error',
        error: `No handler registered for action type: "${action.type}"`,
      };
    }

    try {
      await handler(action.params, event);
      return { ruleName, actionType: action.type, status: 'success' };
    } catch (err) {
      return {
        ruleName,
        actionType: action.type,
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
