import React, { useEffect, useRef, useState } from "react";
import { Socket } from "../../../services/Socket";
import { LiveConnectionService } from "../../../services/LiveConnectionService";
import type { LobbyChatMessage, LiveConnectionEvent } from "./lobby.types";
import { ChatMsgComponent } from "./ChatMsgComponent";
import "./LobbyChatComponent.css";
import { CHAT_COMMANDS, ChatCommand } from "./chat.commands";
import { CommandSuggestions } from "./CommandSuggestions";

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

    const addSystemMessage = (content: string) =>
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          senderUsername: "System",
          content,
          timestamp: new Date().toLocaleTimeString(),
          chatFlare: "SYSTEM",
        },
      ]);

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
  }, [lobbyId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (lobbyId === null || !draft.trim() || !connected) return;

    if (text.startsWith("/")) {
      processCommand(text, lobbyId);
    } else {
      Socket.chat(lobbyId, draft.trim());
    }
    setDraft("");
  };

  const processCommand = (text: string, lobbyId: number) => {
    const [first, ...args] = text.slice(1).split(/\s+/);
    const name = first.toLowerCase();
    const cmd: ChatCommand | undefined = CHAT_COMMANDS.find((c) => c.name === name);
    if (!cmd) {
      console.warn(`Unknown command: /${name}`);
      return;
    }

    cmd.execute(args, {
      sendMessage: (msg) => Socket.chat(lobbyId, msg),
    });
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
      <form onSubmit={handleSend} className="lobby-chat__form">
        <input
          ref={inputRef}
          type="text"
          placeholder={connected ? "Type a message..." : "Reconnecting..."}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!connected}
          className="lobby-chat__input"
        />
        <button type="submit" className="lobby-chat__send-btn" disabled={!connected || !draft.trim()}>
          Send
        </button>
      </form>
    </div>
  );
};
