import type { ActionHandler } from './types.js';
import type { WorkflowEngine } from './engine.js';

/**
 * Built-in action: logs a formatted message to stdout.
 *
 * Expected params:
 *   message: string             (required)
 *   level?:  'info'|'warn'|'error'  (optional, defaults to 'info')
 */
export const logAction: ActionHandler = (params, event) => {
  const message = params?.message ?? '(no message provided)';
  const level = (params?.level as string) ?? 'info';
  console.log(`[${level.toUpperCase()}] [event:${event.type}] ${String(message)}`);
};

/**
 * Built-in action: simulates sending an email.
 *
 * Expected params:
 *   to:      string  (required)
 *   subject: string  (required)
 *   body?:   string  (optional)
 *
 * In a real system this would call an email SDK.
 */
export const sendEmailAction: ActionHandler = (params, event) => {
  const to = params?.to ?? 'unknown@example.com';
  const subject = params?.subject ?? '(no subject)';
  const body = params?.body ?? '';
  console.log(
    `[EMAIL] To: ${String(to)} | Subject: ${String(subject)} | Body: ${String(body)} | Triggered by: ${event.type}`
  );
};

/**
 * Registers all built-in action handlers on a WorkflowEngine instance.
 * Call once after creating the engine.
 *
 * Registered types:
 *   'log'        -> logAction
 *   'send_email' -> sendEmailAction
 */
export function registerBuiltinActions(engine: WorkflowEngine): void {
  engine
    .registerAction('log', logAction)
    .registerAction('send_email', sendEmailAction);
}
