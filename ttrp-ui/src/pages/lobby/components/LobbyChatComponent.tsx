import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Socket } from "../../../services/Socket";
import { LiveConnectionService } from "../../../services/LiveConnectionService";
import type { LobbyChatMessage, LiveConnectionEvent } from "./lobby.types";
import { ChatMsgComponent } from "./ChatMsgComponent";
import "./LobbyChatComponent.css";
import { CHAT_COMMANDS, type ChatCommand } from "./chat.commands";
import { CommandSuggestions } from "./CommandSuggestions";
import { createStepRegistry } from "./chat.actions";
import { createCommand, runCommand } from "./monadExecutor";
import type { ActionMonad } from "./actionMonad";

/** A command waiting for the user to answer a prompt. */
interface PendingCommand {
  lobbyId: number;
  command: ChatCommand;
  monad: ActionMonad;
}

interface LobbyChatComponentProps {
  lobbyId: number | null;
  currentUserId?: number;
}

export const LobbyChatComponent: React.FC<LobbyChatComponentProps> = ({ lobbyId, currentUserId }) => {
  const [messages, setMessages] = useState<LobbyChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [connected, setConnected] = useState<boolean>(Socket.isConnected());
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  // userId -> username, from the participants endpoint and chat messages (JOINED / LEFT only carry the id)
  const knownNames = useRef(new Map<number, string>());
  const [pending, setPending] = useState<PendingCommand | null>(null);
  const [running, setRunning] = useState(false);

  // Shown only to this user; nothing is sent to the lobby.
  const addSystemMessage = useCallback(
      (content: string) =>
          setMessages((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${Math.random()}`,
              senderUsername: "System",
              content,
              timestamp: new Date().toLocaleTimeString(),
              chatFlare: "SYSTEM",
            },
          ]),
      [],
  );

  useEffect(() => {
    setConnected(Socket.isConnected());
    const unsubscribe = Socket.onState(setConnected);
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (lobbyId === null) {
      setMessages([]);
      return;
    }

    Socket.watch(lobbyId);

    let ignore = false;
    // fills knownNames with everyone currently in the lobby
    const loadNames = () =>
        LiveConnectionService.getParticipants(lobbyId)
            .then((participants) => {
              participants.forEach((p) => knownNames.current.set(p.userId, p.username));
            })
            .catch((err) => console.error("Failed to load lobby participants", err));

    const nameOf = (userId: number | null) =>
        userId === null ? "A player" : (knownNames.current.get(userId) ?? `Player #${userId}`);

    loadNames();

    const unsubscribe = Socket.onLobbyEvent<LiveConnectionEvent>(lobbyId, (event) => {
      if (!event) return;

      if (event.type === "CHAT" && event.payload) {
        const msg = event.payload;
        if (event.userId !== null) {
          knownNames.current.set(event.userId, msg.sender);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `${msg.sentAt}-${event.userId}`,
            senderId: event.userId ?? undefined,
            senderUsername: msg.sender,
            content: msg.content,
            timestamp: new Date(msg.sentAt).toLocaleTimeString(),
            chatFlare: "MESSAGE",
          },
        ]);
        return;
      }

      // JOINED / LEFT only carry a userId. Someone who just joined isn't in knownNames yet,
      // so reload the participants first; someone who left was already in it.
      if (event.type === "JOINED") {
        loadNames().then(() => {
          if (!ignore) addSystemMessage(`${nameOf(event.userId)} joined the lobby.`);
        });
      } else if (event.type === "LEFT") {
        addSystemMessage(`${nameOf(event.userId)} left the lobby.`);
      } else if (event.type === "ENDED") {
        addSystemMessage("The game master ended the session.");
      }
    });

    return () => {
      ignore = true;
      unsubscribe();
      Socket.unwatch(lobbyId);
    };
  }, [lobbyId, addSystemMessage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Bind external actions to this lobby. JSON only names handlers; it never contains socket calls.
  const registry = useMemo(
      () => createStepRegistry({
        sendMessage: (msg) => {
          if (lobbyId === null || !Socket.isConnected()) throw new Error("Chat disconnected. Please try again.");
          Socket.chat(lobbyId, msg);
        },
      }),
      [lobbyId],
  );

  // A prompt from another lobby doesn't apply here.
  const activePending = pending?.lobbyId === lobbyId ? pending : null;

  /** Start or continue a command. Keep the entire paused instance so answers retain prior rolls and undo history. */
  const execute = async (command: ChatCommand, initial: ActionMonad) => {
    setRunning(true);
    setPending(null);
    try {
      const monad = await runCommand(initial);
      if (monad.status === "needs_input" && lobbyId !== null) {
        setPending({ lobbyId, command, monad });
      } else if (monad.status === "failed") {
        addSystemMessage(`/${command.name}: ${monad.error}`);
      }
    } finally {
      setRunning(false);
    }
  };

  /** Resolve the slash name here; createCommand maps the remaining words to the step arguments. */
  const processCommand = (text: string) => {
    const [first, ...words] = text.slice(1).split(/\s+/);
    const command = CHAT_COMMANDS.find((c) => c.name === first.toLowerCase());
    if (!command) {
      addSystemMessage(`Unknown command: /${first}`);
      return;
    }
    void execute(command, createCommand(command.steps, words, registry));
  };

  // Back reopens the previous accepted prompt, skipping validation retries and internal transitions.
  const undoAnswer = ({ monad, ...rest }: PendingCommand) => {
    setPending({ ...rest, monad: monad.rollback("answer") });
    setDraft("");
    inputRef.current?.focus();
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (lobbyId === null || !text || !connected || running) return;

    if (text.startsWith("/")) {
      processCommand(text);
    } else if (activePending) {
      // A prompt consumes the whole line for one named argument, including any spaces.
      const { monad, command } = activePending;
      const arg = monad.pause!.missingSpecs[0];
      void execute(command, monad.resume({ [arg.name]: text }));
    } else {
      Socket.chat(lobbyId, text);
    }
    setDraft("");
  };

  function handleSelect(cmd: ChatCommand) {
    setDraft("/" + cmd.name + " ");
    inputRef.current?.focus();
  }

  if (lobbyId === null) {
    return <div>Select or join a lobby to open chat.</div>;
  }

  const query = draft.slice(1).toLowerCase();
  const matchingCommands = CHAT_COMMANDS.filter((cmd) => cmd.name.startsWith(query));
  const showCommands = draft.startsWith("/") && !draft.includes(" ") && matchingCommands.length > 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab" && showCommands) {
      e.preventDefault();
      handleSelect(matchingCommands[0]);
    } else if (e.key === "Escape" && activePending) {
      setPending(null);
    }
  };

  return (
      <div className="lobby-chat">
        <h4 className="lobby-chat__header">Lobby #{lobbyId} Chat</h4>
        <div className="lobby-chat__feed">
          {messages.map((msg) => {
            const isOwn =
                currentUserId !== undefined && msg.senderId !== undefined ? msg.senderId === currentUserId : false;
            return <ChatMsgComponent key={msg.id} message={msg} isOwnMessage={isOwn} />;
          })}
          <div ref={bottomRef} className="lobby-chat__bottom-anchor" />
        </div>
        {showCommands && <CommandSuggestions commands={matchingCommands} onSelect={handleSelect} />}
        {activePending && !showCommands && (
            <CommandPrompt pending={activePending} onBack={() => undoAnswer(activePending)} onCancel={() => setPending(null)} />
        )}
        <form onSubmit={handleSend} className="lobby-chat__form">
          <input
              ref={inputRef}
              type="text"
              placeholder={!connected ? "Reconnecting..." : activePending ? "Type your answer..." : "Type a message..."}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!connected}
              className="lobby-chat__input"
          />
          <button type="submit" className="lobby-chat__send-btn" disabled={running || !connected || !draft.trim()}>
            Send
          </button>
        </form>
      </div>
  );
};

interface CommandPromptProps {
  pending: PendingCommand;
  onBack: () => void;
  onCancel: () => void;
}

const CommandPrompt: React.FC<CommandPromptProps> = ({ pending, onBack, onCancel }) => {
  const { command, monad } = pending;
  const arg = monad.pause!.missingSpecs[0];
  return (
      <div className="mt-2 flex shrink-0 items-start gap-2 rounded-md border-2 border-(--lobby-panel-border) bg-(--lobby-sidebar-bg) px-2.5 py-1.5">
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold text-(--lobby-icon-gold)">/{command.name}</span>
          <span className="text-xs text-(--lobby-text)">{arg.prompt ?? `Enter ${arg.name}`}</span>
          {monad.error && <span className="text-xs text-(--lobby-text) opacity-75">{monad.error}</span>}
        </div>
        {monad.canRollback("answer") && (
            <button type="button" className="cursor-pointer text-xs text-(--lobby-icon-gold)" onClick={onBack}>
              Back
            </button>
        )}
        <button
            type="button"
            className="ms-auto cursor-pointer text-xs text-(--lobby-text) opacity-75 hover:opacity-100"
            onClick={onCancel}
        >
          Cancel (Esc)
        </button>
      </div>
  );
};
