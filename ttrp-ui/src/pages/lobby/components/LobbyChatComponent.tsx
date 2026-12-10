import React, {useEffect, useRef, useState} from "react";
import { Socket } from "../../../services/Socket";
import type {
    LobbyChatMessage,
    LobbyMessagePayload,
    ChatMessageTypes
} from "./lobby.types";
import { ChatMsgComponent } from "./ChatMsgComponent";
import "./LobbyChatComponent.css"

interface LobbyChatComponentProps {
    lobbyId: number | null;
    currentUserId?: number;
}

const getMessageFlare = (flare?: ChatMessageTypes): ChatMessageTypes => {
    if (flare) {
        return flare;
    }
    return "MESSAGE";
}

export const LobbyChatComponent: React.FC<LobbyChatComponentProps> = (
    { lobbyId, currentUserId }
) => {

    const [messages, setMessages] = useState<LobbyChatMessage[]>([]);
    const [draft, setDraft] = useState("");
    const [connected, setConnected] = useState<boolean>(Socket.isConnected());
    const bottomRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        setConnected(Socket.isConnected());
        const unsubscribe = Socket.onState(setConnected);
        return () => { unsubscribe(); }
    }, []);


    useEffect(() => {
        if (lobbyId === null) {
            setMessages([]);
            return;
        }

        Socket.watch(lobbyId);

        const unsubscribe = Socket.onLobbyEvent<LobbyMessagePayload>(lobbyId, (payload) => {
            if (!payload) return;

            /*
            // Optional initial chat history from roster/state broadcast
            if (Array.isArray(payload.chatHistory) && payload.chatHistory.length > 0) {
                setMessages((prev) => {
                    const seen = new Set(prev.map((m) => m.id));
                    const incoming = payload.chatHistory!.filter((m) => !seen.has(m.id));
                    return [...prev, ...incoming];
                });
            }
            */

            if (payload.type === "JOIN" || payload.type === "LEAVE") {
                const actor = payload.senderUsername ?? payload.username ?? "A player";
                setMessages((prev) => [
                    ...prev,
                    {
                        id: `${Date.now()}-${Math.random()}`,
                        senderUsername: "System",
                        content:
                            payload.type === "JOIN" ? `${actor} joined the lobby.` : `${actor} left the lobby.`,
                        timestamp: new Date().toLocaleTimeString(),
                        chatFlare: "SYSTEM",
                    },
                ]);
                return;
            }

            if (typeof payload.content === "string") {
                setMessages((prev) => [
                    ...prev,
                    {
                        id: String(payload.id ?? `${Date.now()}-${Math.random()}`),
                        senderId: payload.senderId ?? payload.userId,
                        senderUsername: payload.senderUsername ?? payload.username ?? "Unknown",
                        content: payload.content!,
                        timestamp: payload.timestamp ?? new Date().toLocaleTimeString(),
                        chatFlare: getMessageFlare(payload.chatFlare),
                    },
                ]);
            }
        });

        return () => {
            unsubscribe();
            Socket.unwatch(lobbyId);
        };
    }, [lobbyId]);


    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages.length])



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
            <h4 className="lobby-chat__header"
            >Lobby #{lobbyId} Chat</h4>
            <div className="lobby-chat__feed">
                {messages.map((msg) => {
                    const isOwn =
                        currentUserId !== undefined && msg.senderId !== undefined
                            ? msg.senderId === currentUserId
                            : false;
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
                <button
                    type="submit"
                    className="lobby-chat__send-btn"
                    disabled={!connected || !draft.trim()}
                >
                    Send
                </button>
            </form>
        </div>
    );
};