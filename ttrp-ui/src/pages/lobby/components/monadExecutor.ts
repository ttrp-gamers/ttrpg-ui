import { ActionMonad, coerce } from "./actionMonad.ts";
import type { ActionOutput, ActionRegistry, StepDefinition } from "./monadTypes";

/**
 * `words` excludes the slash command itself. Each distinct user-input name takes
 * one word in step/argument order; leftover words become `text` unless already set.
 * For `/roll 2d6 stealth check`, dice gets "2d6" and text gets "stealth check".
 * Parse supplied words before any action runs; missing inputs can be prompted later.
 */
export function createCommand(steps: StepDefinition[], words: string[], registry: ActionRegistry): ActionMonad {
  const initial: Record<string, ActionOutput> = Object.create(null);
  let cursor = 0;
  for (const step of steps) {
    for (const spec of step.args) {
      if (!spec.isUserInput || initial[spec.name] || cursor >= words.length) continue;
      const parsed = coerce(spec, words[cursor++]);
      if (parsed.ok === false) return ActionMonad.create(registry, steps, initial).fail(parsed.error);
      initial[spec.name] = { get: parsed.value };
    }
  }
  initial.text ??= { get: words.slice(cursor).join(" ") };
  return ActionMonad.create(registry, steps, initial);
}

/**
 * Drive at most one declared step. The phase guards also let us enter midway
 * through a cycle after resume or rollback, without repeating a completed handler.
 */
export async function runStepCycle(monad: ActionMonad): Promise<ActionMonad> {
  if (monad.status === "needs_input" || monad.status === "completed" || monad.status === "failed") return monad;
  return monad.bind(async (m) => {
    const prepared = m.setupAction();
    const executed = prepared.status === "ready_to_run" ? await prepared.run() : prepared;
    return executed.verifiedExecution();
  });
}

/**
 * Run until the UI must intervene or the command ends. Keep the returned monad
 * on needs_input and call runCommand(monad.resume(answers)) when input arrives.
 * finish() runs queued binds only after all declared steps have completed.
 */
export async function runCommand(monad: ActionMonad): Promise<ActionMonad> {
  let current = monad;
  while (current.status === "idle" || current.status === "ready_to_run" || current.status === "step_completed") {
    current = await runStepCycle(current);
  }
  return current.finish();
}
