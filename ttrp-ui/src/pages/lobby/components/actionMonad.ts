import type {
  ActionFn, ActionOutput, ActionRegistry, ArgSpec, ArgType, ArgValue, MonadSnapshot,
  PauseState, ReadResult, StepContext, StepDefinition, StepExecutionState,
} from "./monadTypes";

type Checkpoint = "transition" | "step" | "answer";
/** Each entry points to the state before a change. Branches share the older entries. */
interface History {
  snapshot: MonadSnapshot;
  checkpoint: Checkpoint;
  previous?: History;
  continuations: readonly ActionFn[];
}

// Definitions and values come from JSON. Share immutable data between snapshots.
function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

function matches(type: ArgType, value: ArgValue) {
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  return type === "json" || typeof value === type;
}

function lookup(context: StepContext, name: string): ActionOutput | undefined {
  return Object.prototype.hasOwnProperty.call(context, name) ? context[name] : undefined;
}

function read(context: StepContext, spec: ArgSpec) {
  const output = lookup(context, spec.name);
  return spec.useDescription ? output?.description ?? output?.get : output?.get;
}

/**
 * One command in progress. The executor drives setupAction -> run -> verifiedExecution
 * until the command finishes, fails or needs input. Keep the instance returned by
 * each transition: it carries both the new state and the path back to earlier states.
 * Only argument reads advance a cursor in place, on the handler's own invocation.
 */
export class ActionMonad {
  readonly registry: ActionRegistry;
  private state: MonadSnapshot;
  private readonly history?: History;
  private readonly continuations: readonly ActionFn[];

  private constructor(registry: ActionRegistry, state: MonadSnapshot, history?: History, continuations: readonly ActionFn[] = []) {
    this.registry = registry;
    this.state = freeze(state);
    this.history = history;
    this.continuations = continuations;
  }

  /** Start idle with a private copy of the JSON steps and named inputs, e.g. { bonus: { get: 3 } }. */
  static create(registry: ActionRegistry, steps: StepDefinition[] = [], initialContext: StepContext = {}) {
    return new ActionMonad(registry, {
      status: "idle",
      context: structuredClone(initialContext),
      steps: structuredClone(steps).map((definition) => ({ definition, cursor: 0 })),
      stepIndex: 0,
    });
  }

  get context() { return this.state.context; }
  get status() { return this.state.status; }
  get steps() { return this.state.steps; }
  get stepIndex() { return this.state.stepIndex; }
  get error() { return this.state.error; }
  get pause() { return this.state.pause; }
  get currentStepState(): StepExecutionState | undefined { return this.steps[this.stepIndex]; }
  get currentStep() { return this.currentStepState?.definition; }

  /** Inspect frozen execution data; handlers, deferred callbacks and history live outside this snapshot. */
  takeSnapshot(): MonadSnapshot { return this.state; }

  /** Remember the previous state and clear stale errors/prompts unless this transition supplies new ones. */
  private next(patch: Partial<MonadSnapshot>, checkpoint: Checkpoint = "transition"): ActionMonad {
    const history = {
      snapshot: this.takeSnapshot(), previous: this.history, checkpoint, continuations: this.continuations,
    };
    return new ActionMonad(this.registry, { ...this.state, error: undefined, pause: undefined, ...patch },
      history, this.continuations);
  }

  private findCheckpoint(kind: Checkpoint) {
    let entry = this.history;
    while (entry && kind !== "transition" && entry.checkpoint !== kind) entry = entry.previous;
    return entry;
  }

  canRollback(kind: Checkpoint = "step") { return !!this.findCheckpoint(kind); }

  /**
   * Restore the state before step setup (default), the last accepted answer, or the
   * most recent transition. Returns this instance if no such checkpoint remains.
   * Nothing runs until the caller resumes the prompt or passes the result to runCommand.
   */
  rollback(kind: Checkpoint = "step"): ActionMonad {
    const entry = this.findCheckpoint(kind);
    return entry
      ? new ActionMonad(this.registry, entry.snapshot, entry.previous, entry.continuations)
      : this;
  }

  /** A delivered message cannot be unsent by restoring local command state. */
  sealHistory() {
    return new ActionMonad(this.registry, this.state, undefined, this.continuations);
  }

  private updateStep(patch: Partial<StepExecutionState>) {
    return this.steps.map((step, i) => i === this.stepIndex ? { ...step, ...patch } : step);
  }

  /**
   * Resolve args in declaration order. Existing context wins over a literal default.
   * Collect missing user inputs for the UI, but fail if a required internal value is
   * missing. Either way, the handler cannot run until all inputs are ready.
   */
  setupAction(): ActionMonad {
    if (this.status !== "idle") return this;
    const step = this.currentStep;
    if (!step) return this.next({ status: "completed" });

    const context: Record<string, ActionOutput> = { ...this.context };
    const missingSpecs: ArgSpec[] = [];
    for (const spec of step.args) {
      if (!lookup(context, spec.name) && spec.value !== undefined) {
        Object.defineProperty(context, spec.name, { value: { get: spec.value }, enumerable: true });
      }
      const value = read(context, spec);
      if (value === undefined || (spec.isUserInput && value === "")) {
        if (!spec.isUserInput) return this.fail(`Step "${step.id}" is missing "${spec.name}".`);
        missingSpecs.push(spec);
      } else if (!matches(spec.type, value)) {
        return this.fail(`${spec.name} must be ${spec.type}.`);
      }
    }
    const steps = this.updateStep({ cursor: 0, pendingOutput: undefined });
    return missingSpecs.length
      ? this.next({ context, steps, status: "needs_input", pause: { phase: "args", stepId: step.id, missingSpecs } }, "step")
      : this.next({ context, steps, status: "ready_to_run" }, "step");
  }

  /** Dispatch the ready step by its JSON `execute` key. The handler must leave ready_to_run. */
  async run(): Promise<ActionMonad> {
    if (this.status !== "ready_to_run" || !this.currentStep) return this;
    const { execute, id } = this.currentStep;
    if (!Object.prototype.hasOwnProperty.call(this.registry, execute)) {
      return this.fail(`Unknown action "${execute}" in step "${id}".`);
    }
    // Give each invocation its own consuming cursor, even when branching from the same checkpoint.
    const invocation = new ActionMonad(this.registry, this.state, this.history, this.continuations);
    const result = await invocation.bind(this.registry[execute]);
    return result.status === "ready_to_run" ? result.fail(`Step "${id}" did not return a result.`) : result;
  }

  /**
   * Finish a handler with one raw value and an optional explanation. The step retains
   * the pair; only a declared supply also publishes it under a shared context key.
   * Calling return() without a value leaves supply resolution to verifiedExecution.
   */
  return(get?: ArgValue, description?: string): ActionMonad {
    if (this.status !== "ready_to_run" || !this.currentStep) return this.fail("No action is running.");
    const pendingOutput = get === undefined ? undefined : { get: structuredClone(get), description };
    const { supply } = this.currentStep;
    return this.next({
      status: "step_completed",
      steps: this.updateStep({ pendingOutput }),
      context: supply && pendingOutput ? { ...this.context, [supply.name]: pendingOutput } : this.context,
    });
  }

  /**
   * Check the supplied context entry before advancing. A missing entry or empty
   * string uses defaultValue, then a prompt, then failure. Zero and false are valid.
   * A supply prompt happens after execution, so answering it must not rerun the action.
   */
  verifiedExecution(): ActionMonad {
    if (this.status !== "step_completed" || !this.currentStep) return this;
    const { id, supply } = this.currentStep;
    let { context, steps } = this;
    if (supply) {
      let output = lookup(context, supply.name);
      if (!output || output.get === "") {
        if (supply.defaultValue !== undefined) {
          output = { ...output, get: supply.defaultValue };
          context = { ...context, [supply.name]: output };
        } else if (supply.prompt !== undefined) {
          const spec = { name: supply.name, type: supply.type, prompt: supply.prompt, isUserInput: true };
          return this.next({
            status: "needs_input", pause: { phase: "supply", stepId: id, missingSpecs: [spec] },
          });
        } else {
          return this.fail(`Step "${id}" did not supply "${supply.name}".`);
        }
      }
      if (!matches(supply.type, output.get)) return this.fail(`Step "${id}" must supply ${supply.name} as ${supply.type}.`);
      steps = this.updateStep({ pendingOutput: output });
    }
    const stepIndex = this.stepIndex + 1;
    return this.next({ context, steps, stepIndex, status: stepIndex === steps.length ? "completed" : "idle" });
  }

  /**
   * Accept answers by argument name, including a subset of missingSpecs. Invalid
   * input keeps the prompt open without committing any answers from this call.
   * Pass the returned monad back to runCommand to continue from the interrupted phase.
   */
  resume(answers: Record<string, string>): ActionMonad {
    if (this.status !== "needs_input" || !this.pause) return this;
    let { context } = this;
    const { phase, missingSpecs } = this.pause;
    for (const spec of missingSpecs) {
      if (!Object.prototype.hasOwnProperty.call(answers, spec.name)) continue;
      const parsed = coerce(spec, answers[spec.name]);
      if (parsed.ok === false) {
        return this.next({ pause: { ...this.pause, error: parsed.error }, error: parsed.error });
      }
      const previous = phase === "supply" ? this.currentStepState?.pendingOutput : undefined;
      context = { ...context, [spec.name]: { ...previous, get: parsed.value } };
    }
    if (context === this.context) return this;
    if (phase === "supply") {
      return this.next({ context, status: "step_completed" }, "answer").verifiedExecution();
    }
    const remaining = missingSpecs.filter((spec) => !Object.prototype.hasOwnProperty.call(answers, spec.name));
    return remaining.length
      ? this.next({ context, pause: { ...this.pause, missingSpecs: remaining, error: undefined } }, "answer")
      : this.next({ context, status: "ready_to_run" }, "answer");
  }

  fail(error: string) { return this.next({ status: "failed", error }); }

  /**
   * Skip failures, queue callbacks bound during a pause, otherwise call fn now.
   * Both thrown errors and rejected promises become failed command states.
   */
  async bind(fn: ActionFn): Promise<ActionMonad> {
    if (this.status === "failed") return this;
    if (this.status === "needs_input") {
      return new ActionMonad(this.registry, this.state, this.history, [...this.continuations, fn]);
    }
    try {
      return await fn(this);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
  }

  /** Explicit binds attached while paused run after the remaining declared steps. */
  async finish(): Promise<ActionMonad> {
    if (this.status !== "completed" || !this.continuations.length) return this;
    let result = new ActionMonad(this.registry, this.state, this.history);
    for (const fn of this.continuations) result = await result.bind(fn);
    return result;
  }

  /** Inspect both the raw value and its description without consuming an argument. */
  at(index: number): ActionOutput | undefined {
    const spec = this.currentStep?.args[index];
    return spec && lookup(this.context, spec.name);
  }

  /**
   * Consume up to count positional arguments, respecting useDescription.
   * first() consumes one; all() consumes the remainder. Neither deletes context keys.
   */
  take(count: number): ArgValue[] {
    const step = this.currentStepState;
    if (this.status !== "ready_to_run" || !step || count <= 0) return [];
    const args = step.definition.args.slice(step.cursor, step.cursor + count);
    this.state = freeze({ ...this.state, steps: this.updateStep({ cursor: step.cursor + args.length }) });
    return args.map((spec) => read(this.context, spec)!);
  }

  first() { return this.take(1)[0]; }
  all() { return this.take(this.currentStep?.args.length ?? 0); }

  /** Conversion helpers return undefined on invalid input. Check explicitly so 0 and false survive. */
  asNumber(value?: ArgValue): number | undefined {
    if (typeof value === "string" && value.trim()) value = Number(value);
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  }

  /** Accept an array or its JSON text only if every element converts to a finite number. */
  asNumbers(value?: ArgValue): number[] | undefined {
    if (typeof value === "string") {
      try { value = JSON.parse(value); } catch { return undefined; }
    }
    if (!Array.isArray(value)) return undefined;
    const numbers = value.map((v) => this.asNumber(v));
    return numbers.every((n): n is number => n !== undefined) ? numbers : undefined;
  }

  asString(value?: ArgValue): string | undefined {
    if (value == null) return undefined;
    return typeof value === "object" ? JSON.stringify(value) : String(value);
  }

  asBoolean(value?: ArgValue): boolean | undefined {
    if (typeof value === "boolean") return value;
    if (typeof value !== "string") return undefined;
    return parseBoolean(value.trim());
  }
}

function parseBoolean(text: string) {
  if (["true", "yes", "y", "1"].includes(text.toLowerCase())) return true;
  if (["false", "no", "n", "0"].includes(text.toLowerCase())) return false;
  return undefined;
}

/** Parse both inline command words and prompt answers using the same JSON argument type. */
export function coerce(spec: ArgSpec, raw: string): ReadResult<ArgValue> {
  const text = raw.trim();
  switch (spec.type) {
    case "string":
      return text ? { ok: true, value: text } : { ok: false, error: `${spec.name} is required.` };
    case "number": {
      const n = Number(text);
      return text && Number.isFinite(n)
        ? { ok: true, value: n }
        : { ok: false, error: `${spec.name} must be a number.` };
    }
    case "boolean": {
      const value = parseBoolean(text);
      return value === undefined ? { ok: false, error: `${spec.name} must be yes or no.` } : { ok: true, value };
    }
    case "json":
      try {
        return { ok: true, value: JSON.parse(text) };
      } catch {
        return { ok: false, error: `${spec.name} must be valid JSON.` };
      }
  }
}
