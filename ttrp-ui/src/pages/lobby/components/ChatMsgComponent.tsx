import React from "react";
import type {ChatMessageTypes, LobbyChatMessage} from "./lobby.types";
import "./ChatMsgComponent.css";



interface ChatMsgComponentProps {
    message: LobbyChatMessage;
    isOwnMessage: boolean;
}

interface MsgFlareConfig {
    modifierClass: string;
    badgeLabel?: string;
    ownershipAlignment: boolean;
}


const FLARE_CONFIG: Record<ChatMessageTypes, MsgFlareConfig> = {
    MESSAGE: {
        modifierClass: "",
        ownershipAlignment: true,
    },
    "DICE-ROLE": {
        modifierClass: "chat-msg--dice",
        badgeLabel: "Dice Roll",
        ownershipAlignment: true,
    },
    SYSTEM: {
        modifierClass: "chat-msg--system",
        ownershipAlignment: false,
    },
};

const DEFAULT_FLARE_CONFIG: MsgFlareConfig = {
    modifierClass: "",
    ownershipAlignment: false,
}

function resolveFlareConfiguration(
    isOwnMessage: boolean,
    message: LobbyChatMessage
): MsgFlareConfig {
    const flare = message.chatFlare ?? "MESSAGE";
    const baseConfig = FLARE_CONFIG[flare] ?? DEFAULT_FLARE_CONFIG;

    if(!baseConfig.ownershipAlignment){
        return baseConfig;
    }

    const ownershipModifier = isOwnMessage ? " chat-msg--own" : " chat-msg--other";
    const combinedModifier = `${baseConfig.modifierClass} ${ownershipModifier}`
        .trim().replace(/\s+/g, " ");
    return {
        ...baseConfig,
        modifierClass: combinedModifier
    }
}


export const ChatMsgComponent: React.FC<ChatMsgComponentProps> = ({ message, isOwnMessage }) => {

    const flare = resolveFlareConfiguration(isOwnMessage, message);
    const isSystem = message.chatFlare === "SYSTEM";


    return (
        <div className={ `chat-msg ${flare.modifierClass}`.trim() }>
            {!isSystem && (
                <span className="chat-msg__meta">
                    <strong>{isOwnMessage ? "You" : message.senderUsername ?? "Unknown"}</strong>
                    {message.timestamp}
                    {flare.badgeLabel && (
                        <span className="chat-msg__flare-tag"> · {flare.badgeLabel}</span>
                    )}
                </span>
            )}
            <div className="chat-msg__body">{message.content}</div>
        </div>
    );
};