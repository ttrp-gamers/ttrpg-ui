import type { StepRegistry } from "./chat.runner";

/** What step handlers may do outside the runner. */
export interface ChatCommandContext {
    sendMessage: (msg: string) => void;
}

// 2d6, d20, 1d20+3, 4d8-1
const DICE = /^(\d*)d(\d+)([+-]\d+)?$/i;

/** The handlers that a step's `execute` key points to. */
export const createStepRegistry = (ctx: ChatCommandContext): StepRegistry => ({
    append: ({ text, suffix }) => ({
        status: "completed",
        output: { text: text ? `${text} ${suffix}` : String(suffix) },
    }),

    rollDice: ({ dice, text }) => {
        const match = DICE.exec(String(dice));
        if (!match) {
            return { status: "failed", error: `"${dice}" isn't dice notation. Try 2d6 or 1d20+3.` };
        }
        const count = match[1] ? Number(match[1]) : 1;
        const sides = Number(match[2]);
        const modifier = match[3] ?? "";
        if (count < 1 || count > 100 || sides < 2 || sides > 1000) {
            return { status: "failed", error: "Roll 1 to 100 dice with 2 to 1000 sides." };
        }

        const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
        const total = rolls.reduce((sum, r) => sum + r, 0) + Number(modifier || 0);
        const label = text ? ` for ${text}` : "";
        return {
            status: "completed",
            output: { text: `rolled ${count}d${sides}${modifier}${label}: [${rolls.join(", ")}]${modifier} = ${total}` },
        };
    },

    send: ({ text }) => {
        ctx.sendMessage(String(text));
        return { status: "completed" };
    },
});