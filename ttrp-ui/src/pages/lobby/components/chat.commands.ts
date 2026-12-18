import type { StepDefinition } from "./chat.runner";

/**
 * A chat command as plain data: the steps it runs and the args each step needs.
 * The handlers behind each step's `execute` key live in chat.action.ts.
 */
export interface ChatCommand {
  name: string;
  description: string;
  usage?: string;
  steps: StepDefinition[];
}

const SEND: StepDefinition = {
  id: "send",
  execute: "send",
  args: [{ name: "text", type: "string", isUserInput: false }],
};

export const CHAT_COMMANDS: ChatCommand[] = [
  {
    name: "shrug",
    description: "Appends ¯\\_(ツ)_/¯ to your message",
    usage: "/shrug [message]",
    steps: [
      {
        id: "append",
        execute: "append",
        args: [
          { name: "text", type: "string", isUserInput: false },
          { name: "suffix", type: "string", isUserInput: false, value: "¯\\_(ツ)_/¯" },
        ],
      },
      SEND,
    ],
  },
  {
    name: "roll",
    description: "Rolls dice and posts the result",
    usage: "/roll [dice] [label]",
    steps: [
      {
        id: "roll",
        execute: "rollDice",
        args: [
          { name: "dice", type: "string", isUserInput: true, prompt: "Which dice? e.g. 2d6 or 1d20+3" },
          { name: "text", type: "string", isUserInput: false },
        ],
      },
      SEND,
    ],
  },
];