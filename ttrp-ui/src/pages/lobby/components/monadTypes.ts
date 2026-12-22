import type { ActionMonad } from "./actionMonad";

export type ArgType = "string" | "number" | "boolean" | "json";
export type ArgValue = string | number | boolean | null | object;
/** Inputs, defaults and supplied outputs share one namespace throughout a command. */
export type StepContext = Readonly<Record<string, ActionOutput>>;

/** Keep the value used for calculations alongside the explanation a player can read. */
export interface ActionOutput {
  readonly get: ArgValue;
  readonly description?: string;
}

/** One entry in a step's ordered `args` array. Its name is a context key, not a step ID. */
export interface ArgSpec {
  name: string;
  type: ArgType;
  /** Allow a positional word or a prompt. Otherwise the value must come from context or value. */
  isUserInput: boolean;
  /** Typed literal used only if the context has no entry under this name. */
  value?: ArgValue;
  prompt?: string;
  /** Use the human-readable result instead of its raw value, e.g. for chat. */
  useDescription?: boolean;
}

/** Publish one output for later steps. If missing, try defaultValue before asking via prompt. */
export interface SupplySpec {
  name: string;
  type: ArgType;
  defaultValue?: ArgValue;
  prompt?: string;
}

/** JSON contract: id identifies this occurrence; execute selects a reusable registry handler. */
export interface StepDefinition {
  id: string;
  execute: string;
  args: ArgSpec[];
  supply?: SupplySpec;
}

/** args pauses precede a handler; supply pauses follow it. The UI asks for missingSpecs[0] first. */
export interface PauseState {
  phase: "args" | "supply";
  stepId: string;
  missingSpecs: readonly ArgSpec[];
  error?: string;
}

export type MonadStatus = "idle" | "ready_to_run" | "needs_input" | "step_completed" | "completed" | "failed";

/** Runtime data stays separate from the reusable JSON definition. cursor indexes the next unread arg. */
export interface StepExecutionState {
  readonly definition: StepDefinition;
  readonly cursor: number;
  readonly pendingOutput?: ActionOutput;
}

export interface MonadSnapshot {
  readonly context: StepContext;
  readonly status: MonadStatus;
  readonly steps: readonly StepExecutionState[];
  readonly stepIndex: number;
  readonly error?: string;
  readonly pause?: PauseState;
}

export type ActionFn = (monad: ActionMonad) => ActionMonad | Promise<ActionMonad>;
export type ActionRegistry = Readonly<Record<string, ActionFn>>;
export type ReadResult<T> = { ok: true; value: T } | { ok: false; error: string };
