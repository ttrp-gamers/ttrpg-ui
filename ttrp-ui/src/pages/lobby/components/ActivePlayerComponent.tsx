import React from "react";
import type { LobbyPlayer } from "./lobby.types";
import "./ActivePlayerComponent.css"

interface ActivePlayerComponentProps {
    player: LobbyPlayer;
    isCurrentUser: boolean;
}

export const ActivePlayerComponent: React.FC<ActivePlayerComponentProps> = ({ player, isCurrentUser }) => {
    return (
        <li
            className={`active-player ${isCurrentUser ? "active-player--self" : ""}`.trim()}
        >
            <div className="active-player__identity">
                <strong className="active-player__name">{player.username}</strong>
                {isCurrentUser && <span className="active-player__you">(You)</span>}
            </div>

            <div className="active-player__meta">
                {player.role && <span className="active-player__role">{player.role}</span>}
                {player.status && (
                    <span className="active-player__status">{player.status}</span>
                )}
            </div>
        </li>
    );
};