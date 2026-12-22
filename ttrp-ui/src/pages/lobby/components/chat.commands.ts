import type { StepDefinition } from "./monadTypes";

/**
 * Use a lowercase name without the slash. description and usage appear in suggestions;
 * the ordered steps and args determine what actually runs. Each execute key names
 * a handler in chat.actions.ts. See examples/chat.commands.json for the expanded JSON.
 */
export interface ChatCommand {
  name: string;
  description: string;
  usage?: string;
  steps: StepDefinition[];
}

// A supply named "result" connects the preceding action to this step by name.
const SEND: StepDefinition = {
  id: "send",
  execute: "send",
  args: [{ name: "result", type: "string", isUserInput: false }],
};

/** The lobby reads this list directly. Keep the standalone JSON example in sync when editing it. */
export const CHAT_COMMANDS: ChatCommand[] = [
  // /shrug [message]: all words become text. Post the appended string, not the "Appended ..." explanation.
  {
    name: "shrug",
    description: "Appends ¯\\_(ツ)_/¯ to your message",
    usage: "/shrug [message]",
    steps: [
      {
        id: "append",
        execute: "append",
        supply: { name: "result", type: "string" },
        args: [
          { name: "text", type: "string", isUserInput: false },
          { name: "suffix", type: "string", isUserInput: false, value: "¯\\_(ツ)_/¯" },
        ],
      },
      SEND,
    ],
  },
  // /roll [dice] [label]: the first word supplies dice; the remaining words form the label in text.
  {
    name: "roll",
    description: "Rolls dice and posts the result",
    usage: "/roll [dice] [label]",
    steps: [
      {
        id: "roll",
        execute: "rollDice",
        supply: { name: "result", type: "number" },
        args: [
          { name: "dice", type: "string", isUserInput: true, prompt: "Which dice? e.g. 2d6 or 1d20+3" },
          { name: "text", type: "string", isUserInput: false },
        ],
      },
      // result.get is a number, so select its string description for the chat message.
      { ...SEND, args: [{ ...SEND.args[0], useDescription: true }] },
    ],
  },
];
