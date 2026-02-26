# Plan

## Purpose

A minimal, in-memory rules engine that evaluates events against declarative rules and executes registered action handlers. Designed as a clean, portfolio-quality TypeScript project (~500 lines) demonstrating data modeling, abstraction, extensibility, and system-level thinking.

---

## Problem statement

Many real-world systems need to react to events with business logic:

- A new customer signs up → send a welcome email
- A trial user goes inactive for 7 days → send a re-engagement reminder
- A user upgrades to premium → trigger an onboarding call workflow

Hard-coding these reactions couples business logic to application code. A rules engine separates *what triggers an action* from *what the action does*, making both independently configurable and testable.

---

## Architecture

Three layers with a strict dependency direction — no circular imports.

```
                  Caller
                    │
                    ▼
              engine.ts            orchestration
             /         \
    evaluator.ts     actions.ts    processing
             \         /
              types.ts             type contracts
```

### Layer 1 — Type contracts (`src/types.ts`)

All interfaces live here. Every other module imports from this file. No logic, no dependencies.

| Type | Role |
|------|------|
| `Event` | Input to the engine: `{ type, properties }` |
| `Operator` | Union of all supported condition operators |
| `Condition` | Single predicate: `{ field, op, value? }` |
| `ConditionGroup` | Conditions + `AND`/`OR` combinator |
| `ActionDefinition` | Action reference: `{ type, params? }` |
| `Rule` | Wires event types → conditions → actions |
| `ActionHandler` | Function that executes an action |
| `ActionResult` | Output per action: rule name, type, status, optional error |

### Layer 2 — Processing

**`src/evaluator.ts`** — pure functions, no side effects, no class.

- `evaluateCondition(condition, props)` evaluates a single predicate using a `switch` over `Operator`. A TypeScript `never` check in the `default` branch provides compile-time exhaustiveness: adding a new operator to `types.ts` without handling it here is a type error.
- `evaluateGroup(group, props)` combines conditions with `Array.every` (AND) or `Array.some` (OR). Empty-group behavior is defined explicitly: AND = `true` (vacuous truth), OR = `false`.

**`src/actions.ts`** — built-in side effects.

- `logAction` — formatted console output.
- `sendEmailAction` — simulated email (console output; swap for an SDK call in production).
- `registerBuiltinActions(engine)` — convenience helper to register both handlers at once.

### Layer 3 — Orchestration (`src/engine.ts`)

`WorkflowEngine` holds two private collections:

- `rules: Rule[]` — in insertion order
- `handlers: Map<string, ActionHandler>` — keyed by action type string

**`emit(event)`** processing pipeline:

```
1. Filter rules where Rule.when includes event.type
2. For each matching rule:
   a. evaluateGroup(rule.conditionGroup, event.properties)
   b. If false → skip
   c. If true  → execute Rule.actions in order
      - await handler(action.params, event)
      - catch errors per-action, record in ActionResult
3. Return ActionResult[]
```

Error isolation is intentional: a failing handler records `status: 'error'` but does not halt subsequent actions or rules. The caller receives a complete result set and can inspect failures.

---

## Key design decisions

### Operator-based conditions, not lambdas

Conditions are plain data objects (`{ field, op, value }`), not functions. This makes rules:
- Serializable to JSON (storable in a database or config file)
- Introspectable (a UI could render them as form fields)
- Testable in isolation without mocking

### `when: string | string[]`

A rule can respond to multiple event types without needing a separate `whenAny` concept. Internally, `matchesEvent` normalises both forms to an array before calling `.includes()`.

### Fluent API

`addRule` and `registerAction` both return `this`. This enables readable setup:

```typescript
engine
  .addRule(ruleA)
  .addRule(ruleB)
  .registerAction('log', logAction)
  .registerAction('send_email', sendEmailAction);
```

### Sequential action execution

Actions within a rule execute with `for...of` + `await`, guaranteeing insertion order. This matters when action B depends on side effects from action A (e.g., write a record, then notify).

### `ActionResult[]` return from `emit`

The engine never throws. Every outcome — success or failure — is represented in the returned array. Callers can filter by `status === 'error'` to build dashboards, retry queues, or alerting.

---

## Numeric coercion in comparisons

`gt`, `gte`, `lt`, `lte` pass both operands through `Number()`. This allows string-encoded numbers (`"10"`) to satisfy numeric conditions. Non-numeric strings (e.g., `"alice"`) cause `toNumber` to throw a `TypeError` with a clear message, surfacing misconfigured rules immediately.

---

## File structure

```
workflow-engine/
├── src/
│   ├── types.ts          Core interfaces
│   ├── evaluator.ts      Condition evaluation (pure functions)
│   ├── engine.ts         WorkflowEngine class
│   ├── actions.ts        Built-in handlers + registration helper
│   └── index.ts          Public API re-exports
├── examples/
│   └── onboarding.ts     Runnable 4-scenario demo
├── tests/
│   └── engine.test.ts    38 unit tests
├── package.json
├── tsconfig.json
└── .gitignore
```

---

## Extension points

The engine is designed to be extended without modifying core files:

**Custom action handlers**

```typescript
engine.registerAction('slack_notify', async (params, event) => {
  await slackClient.post(params.channel as string, params.message as string);
});
```

**Custom operators** — add to the `Operator` union in `types.ts` and add a `case` in `evaluator.ts`. TypeScript's exhaustiveness check will flag any case you miss.

**Persistent rule storage** — rules are plain objects conforming to the `Rule` interface. They can be loaded from a database or JSON file and passed directly to `addRule`.

**Nested condition groups** — the current `ConditionGroup` holds flat `Condition[]`. Nesting could be added by making `conditions` accept `Condition | ConditionGroup` and updating `evaluateGroup` to recurse. The type system makes this change localised.
