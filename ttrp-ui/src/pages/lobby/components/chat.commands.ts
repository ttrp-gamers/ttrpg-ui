export interface ChatCommandContext {
  sendMessage: (msg: string) => void;
}

export interface ChatCommand {
  name: string;
  description: string;
  usage?: string;
  execute: (args: string[], ctx: ChatCommandContext) => void;
}

export const CHAT_COMMANDS: ChatCommand[] = [
  {
    name: "shrug",
    description: "Appends ¯\\_(ツ)_/¯ to your message",
    usage: "/shrug [message]",
    execute: (args, ctx) => {
      const shrug = "¯\\_(ツ)_/¯";
      const text = args.join(" ");
      ctx.sendMessage(text ? `${text} ${shrug}` : shrug);
    },
  },
];
