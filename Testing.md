# Testing

## Overview

Tests live in `tests/engine.test.ts` and run with [Vitest](https://vitest.dev/). The suite has **38 tests** across three `describe` blocks, covering every operator, both condition group combinators, and all engine behaviours including error paths.

```bash
npm test          # run once
npm run test:watch  # watch mode during development
```

Expected output:

```
 ✓ tests/engine.test.ts (38 tests)

 Test Files  1 passed (1)
 Tests       38 passed (38)
```

---

## Test structure

### `evaluateCondition` — 22 tests

Tests each operator in isolation by calling `evaluateCondition` directly with a condition and a flat property map. No engine, no rules — purely unit testing the predicate logic.

| Operator | Cases covered |
|----------|---------------|
| `eq` | true (equal), false (different) |
| `neq` | true (different), false (equal) |
| `gt` | true (actual > value), false (actual === value) |
| `gte` | true (equal), true (greater), false (less) |
| `lt` | true (actual < value) |
| `lte` | true (equal) |
| `contains` | true (string substring), true (array includes), false (array miss) |
| `in` | true (value in array), false (value not in array), false (non-array value) |
| `exists` | true (defined), false (undefined field), false (null field) |
| **coercion** | `gte` with string `"10"` satisfies threshold `7` |
| **error** | `gt` with non-numeric string throws `TypeError` |

### `evaluateGroup` — 6 tests

Tests the AND/OR combinator directly via `evaluateGroup`.

| Case | Expected |
|------|----------|
| AND — all conditions pass | `true` |
| AND — one condition fails | `false` |
| OR — one condition passes | `true` |
| OR — all conditions fail | `false` |
| AND — empty conditions | `true` (vacuous truth) |
| OR — empty conditions | `false` |

The empty-group cases are important edge cases: an AND rule with no conditions should not block execution (it matches everything), while an OR rule with no conditions should never fire (nothing is satisfied).

### `WorkflowEngine` — 10 tests

Integration-level tests that exercise the full `emit` pipeline. A `makeRule` factory helper constructs minimal valid rules with sensible defaults, keeping each test focused on what it is actually asserting.

| Test | What it verifies |
|------|-----------------|
| `addRule` returns `this` | Fluent API chaining works |
| `registerAction` returns `this` | Fluent API chaining works |
| No rules match event type | `emit` returns `[]` |
| Conditions not met | `emit` returns `[]` even when event type matches |
| Action called with correct params + event | Handler receives `params` and the original `Event` object |
| Success result shape | `ActionResult` has correct `ruleName`, `actionType`, `status: 'success'` |
| Unregistered action type | `ActionResult` has `status: 'error'` with message containing the type name |
| Handler throws | Error is recorded; the next action in the same rule still executes |
| Multi-event `when` array | Rule fires for both `event_a` and `event_b` |
| Insertion-order rule execution | Two rules fire in the order they were added |
| Async handler | `emit` awaits the handler; event reference is preserved |

---

## Testing approach

### Pure functions first

`evaluateCondition` and `evaluateGroup` have no dependencies and no side effects. Testing them directly (not through the engine) means:
- Failures are immediately localised to the evaluator, not the engine
- Each operator is exercised by a dedicated test case
- No setup overhead — just call the function and assert the return value

### Vitest `vi.fn()` for action handlers

Where the test cares about *what was called*, not *what it did*, a mock function captures the invocation:

```typescript
const handler = vi.fn();
engine.registerAction('my_action', handler);
await engine.emit(event);
expect(handler).toHaveBeenCalledWith({ foo: 'bar' }, event);
```

Where the test cares about side effects (call order, error recovery), a plain inline function is used instead to keep the test readable.

### Error isolation is explicitly tested

The throw-and-continue test verifies one of the most important engine behaviours:

```typescript
engine.registerAction('fail', () => { throw new Error('handler failure'); });
engine.registerAction('succeed', () => {});
engine.addRule(makeRule({
  actions: [{ type: 'fail' }, { type: 'succeed' }],
}));

const results = await engine.emit({ type: 'test_event', properties: {} });

expect(results[0].status).toBe('error');
expect(results[0].error).toBe('handler failure');
expect(results[1].status).toBe('success');   // execution continued
```

This asserts that a single bad handler cannot corrupt the processing of subsequent actions.

### Reference equality for the event object

The async handler test uses `toBe` (reference equality), not `toEqual` (deep equality):

```typescript
expect(receivedEvent).toBe(emittedEvent);
```

This confirms the engine passes the original `Event` object through — not a copy — which matters if handlers need to attach metadata to the event object.

---

## Running a single test

Use Vitest's `--reporter` and filtering flags during development:

```bash
npx vitest run --reporter=verbose tests/engine.test.ts
```

To run only tests matching a name pattern:

```bash
npx vitest run -t "gte"
```

---

## Typecheck

The test file is included in `tsconfig.json` and typechecked alongside the source:

```bash
npm run typecheck
```

TypeScript validates that mock handlers satisfy the `ActionHandler` signature, that `ActionResult` shape assertions match the interface, and that `makeRule` overrides are type-safe.

---

## What is not tested

| Area | Reason |
|------|--------|
| `logAction` / `sendEmailAction` output | Console output; covered by the example, not unit tests |
| `registerBuiltinActions` | Thin wrapper over `registerAction`, which is already tested |
| `src/index.ts` re-exports | No logic; verified implicitly by every test that imports from `../src/index.js` |
