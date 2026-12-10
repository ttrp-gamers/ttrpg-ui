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


export interface LobbyMessagePayload {
    type?: "JOIN" | "LEAVE" | "CHAT" | "ROSTER" | string;
    id?: string;
    senderId?: number;
    senderUsername?: string;
    userId?: number;
    username?: string;
    role?: LiveConnectionRole;
    status?: PlayerStatus | null;
    content?: string;
    timestamp?: string;
    chatFlare?: ChatMessageTypes
    players?: LobbyPlayer[];
    chatHistory?: LobbyChatMessage[];
}


