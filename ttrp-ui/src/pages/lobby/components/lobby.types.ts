import type { LiveConnectionRole } from "../../../services/LiveConnectionService";
import type { PlayerStatus } from "../../../services/Api";


export type ChatMessageTypes = "MESSAGE" | "DICE-ROLE" | "SYSTEM";

export interface LobbyChatMessage {
    id: string;
    senderId?: number;
    senderUsername?: string;
    content: string;
    timestamp?: string;
    chatFlare?: ChatMessageTypes;
}

export interface LobbyPlayer {
    userId: number;
    username: string;
    role?: LiveConnectionRole;
    status?: PlayerStatus | null;
}


// Mirrors the backend's ChatMessage record (dto/chat/ChatMessage.java)
export interface LiveChatMessage {
    sender: string;
    content: string;
    sentAt: string; // ISO timestamp (Java Instant)
}

// Mirrors the backend's LiveConnectionEvent record (dto/socket/LiveConnectionEvent.java):
// everything broadcast on /topic/live-connection/{id}
export interface LiveConnectionEvent {
    type: "JOINED" | "LEFT" | "ENDED" | "CHAT";
    userId: number | null;           // null for ENDED
    payload: LiveChatMessage | null; // only set for CHAT
}


