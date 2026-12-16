import React from "react";
import type { ChatCommand } from "./chat.commands";

interface CommandSuggestionsProps {
  commands: ChatCommand[];
  onSelect: (command: ChatCommand) => void;
}

export const CommandSuggestions: React.FC<CommandSuggestionsProps> = ({ commands, onSelect }) => {
  return (
    <div className="mt-2 max-h-48 shrink-0 overflow-y-auto rounded-md border-2 border-(--lobby-panel-border) bg-(--lobby-sidebar-bg) py-1">
      {commands.map((cmd) => (
        <button
          key={cmd.name}
          type="button"
          className="flex w-full cursor-pointer flex-col items-start px-2.5 py-1.5 text-left rounded-md! hover:bg-(--lobby-tab-active-bg)"
          onClick={() => onSelect(cmd)}
        >
          <span className="text-sm font-semibold text-(--lobby-icon-gold)">{cmd.usage ?? `/${cmd.name}`}</span>
          <span className="text-xs text-(--lobby-text) opacity-75">{cmd.description}</span>
        </button>
      ))}
    </div>
  );
};
