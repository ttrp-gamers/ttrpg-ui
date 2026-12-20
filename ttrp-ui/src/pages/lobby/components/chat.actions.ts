import type { ActionFn, ActionOutput, ActionRegistry } from "./monadTypes";

/** Inject lobby services here so the same actions can run with test doubles or another transport. */
export interface ChatCommandContext {
  sendMessage: (msg: string) => void | Promise<void>;
  rng?: () => number;
  getUserData?: (key: string) => Promise<ActionOutput>;
}

// 2d6, d20, 1d20+3, 4d8-1
const DICE = /^(\d*)d(\d+)([+-]\d+)?$/i;

/** Parse [count]d<sides>[+/-modifier] and keep each die for the explanation. rng must return [0, 1). */
export function rollDiceByNotation(notation: string, rng = Math.random) {
  const match = DICE.exec(notation.trim());
  if (!match) {
    return { success: false, error: `"${notation}" isn't dice notation. Try 2d6 or 1d20+3.` } as const;
  }
  const count = match[1] ? Number(match[1]) : 1;
  const sides = Number(match[2]);
  const modifier = Number(match[3] ?? 0);
  if (count < 1 || count > 100 || sides < 2 || sides > 1000) {
    return { success: false, error: "Roll 1 to 100 dice with 2 to 1000 sides." } as const;
  }
  if (!Number.isSafeInteger(modifier) || !Number.isSafeInteger(modifier + count * sides)) {
    return { success: false, error: "Dice modifier is too large." } as const;
  }
  const rolls = Array.from({ length: count }, () => 1 + Math.floor(rng() * sides));
  const total = rolls.reduce((sum, r) => sum + r, 0) + modifier;
  return { success: true, count, sides, modifier, rolls, total } as const;
}

/** Adapt a variadic calculation to an action. Flatten numeric arrays and describe the actual operands. */
function numericAction(name: string, operation: (values: number[]) => number): ActionFn {
  return (monad) => {
    const values: number[] = [];
    for (const raw of monad.all()) {
      const scalar = monad.asNumber(raw);
      const numbers = scalar === undefined ? monad.asNumbers(raw) : [scalar];
      if (!numbers) return monad.fail(`${name} requires numeric arguments.`);
      values.push(...numbers);
    }
    if (!values.length) return monad.fail(`${name} requires at least one number.`);
    const result = operation(values);
    if (!Number.isFinite(result)) return monad.fail("Invalid numeric result.");
    const expression = values.join(name === "Sum" ? " + " : ", ");
    return monad.return(result, `${name}(${expression}) = ${result}`);
  };
}

/** A fixed-arity example: consume two arguments in order and reject any extras. */
const subtract: ActionFn = (monad) => {
  const a = monad.asNumber(monad.first());
  const b = monad.asNumber(monad.first());
  if (a === undefined || b === undefined || monad.all().length) return monad.fail("Subtraction requires two numbers.");
  if (!Number.isFinite(a - b)) return monad.fail("Invalid numeric result.");
  return monad.return(a - b, `${a} - ${b} = ${a - b}`);
};

/**
 * Register an action by adding a property whose key exactly matches JSON `execute`.
 * Read the declared args in order with first()/take()/all(), or inspect at(i) for
 * the original { get, description }. Validate inputs and return monad.fail(message)
 * or monad.return(value, description); the command's supply chooses the output key.
 * Async handlers should await external effects before returning. See examples/README.md
 * for a complete handler, its command JSON and the argument order of each action.
 */
export const createStepRegistry = (ctx: ChatCommandContext): ActionRegistry => ({
  // The number feeds later calculations. A send step can select the breakdown via useDescription.
  rollDice: (monad) => {
    const rolled = rollDiceByNotation(monad.asString(monad.first()) ?? "", ctx.rng);
    if (rolled.success === false) return monad.fail(rolled.error);
    const { count, sides, modifier, rolls, total } = rolled;
    const mod = modifier > 0 ? `+${modifier}` : modifier < 0 ? String(modifier) : "";
    const label = monad.asString(monad.first());
    return monad.return(
      total,
      `rolled ${count}d${sides}${mod}${label ? ` for ${label}` : ""}: [${rolls.join(", ")}]${mod} = ${total}`,
    );
  },

  summation: numericAction("Sum", (values) => values.reduce((sum, n) => sum + n, 0)),
  subtraction: subtract,
  substraction: subtract, // Original command definitions use this spelling.
  greatestOf: numericAction("Max", (values) => Math.max(...values)),
  smallestOf: numericAction("Min", (values) => Math.min(...values)),
  // Optional lookup: the caller must provide getUserData and match the supply type to its result.
  getData: async (monad) => {
    const key = monad.asString(monad.first());
    if (!key || !ctx.getUserData) return monad.fail("User data is unavailable.");
    const output = await ctx.getUserData(key);
    return monad.return(output.get, output.description ?? `Loaded ${key}`);
  },
  concat: (monad) => {
    const parts = monad.all().map((value) => monad.asString(value) ?? "");
    return monad.return(parts.join(""), `Concatenated ${parts.length} part(s)`);
  },
  append: (monad) => {
    const base = monad.asString(monad.first()) ?? "";
    const suffix = monad.asString(monad.first()) ?? "";
    return monad.return(base ? `${base} ${suffix}` : suffix, `Appended "${suffix}"`);
  },
  // Seal undo history only after sendMessage succeeds; replaying this step would post twice.
  send: async (monad) => {
    const text = monad.asString(monad.first());
    if (!text) return monad.fail("Cannot send an empty message.");
    await ctx.sendMessage(text);
    return monad.return(text, "Sent chat message").sealHistory();
  },
});
