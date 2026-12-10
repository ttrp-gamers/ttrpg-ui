import React, { useEffect, useRef, useState } from "react";
import { Socket } from "../../../services/Socket";
import type { LobbyChatMessage, LiveConnectionEvent } from "./lobby.types";
import { ChatMsgComponent } from "./ChatMsgComponent";
import "./LobbyChatComponent.css";

interface LobbyChatComponentProps {
  lobbyId: number | null;
  currentUserId?: number;
}

export const LobbyChatComponent: React.FC<LobbyChatComponentProps> = ({ lobbyId, currentUserId }) => {
  const [messages, setMessages] = useState<LobbyChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [connected, setConnected] = useState<boolean>(Socket.isConnected());
  const bottomRef = useRef<HTMLDivElement | null>(null);
  // userId -> username, learned from chat messages (JOINED / LEFT events only carry the id)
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

      // JOINED / LEFT only carry a userId, so use a name we've seen in chat if we have one
      const actor =
        event.userId === null ? "A player" : (knownNames.current.get(event.userId) ?? `Player #${event.userId}`);
      const content =
        event.type === "JOINED"
          ? `${actor} joined the lobby.`
          : event.type === "LEFT"
            ? `${actor} left the lobby.`
            : "The game master ended the session.";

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
    });

    return () => {
      unsubscribe();
      Socket.unwatch(lobbyId);
    };
  }, [lobbyId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (lobbyId === null || !draft.trim() || !connected) return;
    Socket.chat(lobbyId, draft.trim());
    setDraft("");
  };

  if (lobbyId === null) {
    return <div>Select or join a lobby to open chat.</div>;
  }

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

      <form onSubmit={handleSend} className="lobby-chat__form">
        <input
          type="text"
          placeholder={connected ? "Type a message..." : "Reconnecting..."}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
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
