export type ArgType = "string" | "number" | "boolean" | "json";
export type ArgValue = string | number | boolean | null | object;
export type StepContext = Record<string, ArgValue>;

export interface ArgSpec {
    name: string;
    type: ArgType;
    /** When the value is missing, ask the user instead of failing the command. */
    isUserInput: boolean;
    /** Used when the context has no value for this arg. */
    value?: ArgValue;
    /** Shown when asking the user for this arg. */
    prompt?: string;
}

export interface StepDefinition {
    id: string;
    /** Key of the handler in the step registry. */
    execute: string;
    args: ArgSpec[];
}

/** What a handler returns: values to add to the context, or an error. */
export type StepResult = { status: "completed"; output?: StepContext } | { status: "failed"; error: string };

export type StepHandler = (args: StepContext, context: StepContext) => StepResult | Promise<StepResult>;
export type StepRegistry = Record<string, StepHandler>;

export interface NeedsInput {
    status: "needs_input";
    stepId: string;
    missingArgs: ArgSpec[];
    context: StepContext;
    /** The steps still to run, starting with the one that paused. */
    remainingSteps: StepDefinition[];
    /** Set when the last answer could not be used, e.g. "abc" for a number. */
    error?: string;
}

export type ExecutionOutcome =
    | { status: "completed"; context: StepContext }
    | { status: "failed"; stepId: string; error: string; context: StepContext }
    | NeedsInput;

/**
 * Starts a command from the words typed after its name. The words fill the user-input args
 * in order (`/roll 2d6 stealth` → dice = "2d6"); the words left over become `text`.
 */
export async function startCommand(
    steps: StepDefinition[],
    words: string[],
    registry: StepRegistry,
): Promise<ExecutionOutcome> {
    const context: StepContext = {};
    const rest = [...words];

    for (const step of steps) {
        for (const spec of step.args) {
            if (!spec.isUserInput || spec.name in context || rest.length === 0) continue;
            const parsed = coerce(spec, rest.shift());
            if (parsed.status === "invalid") return { status: "failed", stepId: step.id, error: parsed.error, context };
            context[spec.name] = parsed.value;
        }
    }
    if (context.text === undefined) context.text = rest.join(" ");

    return runSteps(steps, context, registry);
}

/**
 * Carries on a paused command. `answers` maps arg names to what the user typed. They go into
 * the context once, so a later step that replaces a value is not overridden by the raw answer.
 */
export async function resumeCommand(
    paused: NeedsInput,
    answers: Record<string, string>,
    registry: StepRegistry,
): Promise<ExecutionOutcome> {
    const context: StepContext = { ...paused.context };

    for (const spec of paused.missingArgs) {
        const raw = answers[spec.name];
        if (raw === undefined) continue;
        const parsed = coerce(spec, raw);
        // Stay paused on the same step and say what was wrong.
        if (parsed.status === "invalid") return { ...paused, error: parsed.error };
        context[spec.name] = parsed.value;
    }

    return runSteps(paused.remainingSteps, context, registry);
}

/**
 * The "bind" of the outcome type: runs `next` only if the previous outcome completed, and
 * passes any failed or paused outcome through untouched. This is what makes the step loop
 * stop at the first step that fails or needs input.
 */
async function andThen(
    outcome: ExecutionOutcome,
    next: (context: StepContext) => Promise<ExecutionOutcome>,
): Promise<ExecutionOutcome> {
    return outcome.status === "completed" ? next(outcome.context) : outcome;
}

async function runSteps(
    steps: StepDefinition[],
    context: StepContext,
    registry: StepRegistry,
): Promise<ExecutionOutcome> {
    let outcome: ExecutionOutcome = { status: "completed", context };
    for (let i = 0; i < steps.length; i++) {
        outcome = await andThen(outcome, (ctx) => runStep(steps[i], steps.slice(i + 1), ctx, registry));
    }
    return outcome;
}

async function runStep(
    step: StepDefinition,
    remaining: StepDefinition[],
    context: StepContext,
    registry: StepRegistry,
): Promise<ExecutionOutcome> {
    const args: StepContext = {};
    const missingArgs: ArgSpec[] = [];

    for (const spec of step.args) {
        const value = context[spec.name] !== undefined ? context[spec.name] : spec.value;
        if (value === undefined || (spec.isUserInput && value === "")) {
            if (!spec.isUserInput) {
                return { status: "failed", stepId: step.id, error: `Step "${step.id}" is missing "${spec.name}".`, context };
            }
            missingArgs.push(spec);
        } else {
            args[spec.name] = value;
        }
    }

    // Pause before the handler runs, so resuming never runs a handler twice.
    if (missingArgs.length > 0) {
        return { status: "needs_input", stepId: step.id, missingArgs, context, remainingSteps: [step, ...remaining] };
    }

    const handler = registry[step.execute];
    if (!handler) {
        return { status: "failed", stepId: step.id, error: `Unknown step handler "${step.execute}".`, context };
    }

    try {
        const result = await handler(args, context);
        if (result.status === "failed") {
            return { status: "failed", stepId: step.id, error: result.error, context };
        }
        return { status: "completed", context: { ...context, ...result.output } };
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { status: "failed", stepId: step.id, error: message, context };
    }
}

type Coerced = { status: "ok"; value: ArgValue } | { status: "invalid"; error: string };

/** Turns typed text into the arg's declared type. */
function coerce(spec: ArgSpec, raw: string): Coerced {
    const text = raw.trim();
    switch (spec.type) {
        case "string":
            return { status: "ok", value: text };
        case "number": {
            const n = Number(text);
            return text !== "" && Number.isFinite(n)
                ? { status: "ok", value: n }
                : { status: "invalid", error: `${spec.name} must be a number.` };
        }
        case "boolean": {
            const lower = text.toLowerCase();
            if (["true", "yes", "y", "1"].includes(lower)) return { status: "ok", value: true };
            if (["false", "no", "n", "0"].includes(lower)) return { status: "ok", value: false };
            return { status: "invalid", error: `${spec.name} must be yes or no.` };
        }
        case "json":
            try {
                return { status: "ok", value: JSON.parse(text) };
            } catch {
                return { status: "invalid", error: `${spec.name} must be valid JSON.` };
            }
    }
}