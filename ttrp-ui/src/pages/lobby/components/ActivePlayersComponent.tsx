import React, { useEffect, useState } from "react";
import { Socket } from "../../../services/Socket";
import type { LobbyPlayer, LiveConnectionEvent } from "./lobby.types";
import { ActivePlayerComponent } from "./ActivePlayerComponent";
import "./ActivePlayersComponent.css"

interface ActivePlayersComponentProps {
    lobbyId: number | null;
    currentUserId?: number;
}

export const ActivePlayersComponent: React.FC<ActivePlayersComponentProps> = ({ lobbyId, currentUserId }) => {

    const [players, setPlayers] = useState(new Map<number, LobbyPlayer>());

    useEffect(() => {
        if (lobbyId === null) {
            setPlayers(new Map());
            return;
        }

        Socket.watch(lobbyId);

        const unsubscribe = Socket.onLobbyEvent<LiveConnectionEvent>(lobbyId, (event) => {
            if (!event) return;

            if (event.type === "ENDED") {
                setPlayers(new Map());
                return;
            }

            const userId = event.userId;
            if (userId === null) return;

            if (event.type === "JOINED") {
                setPlayers((prev) => {
                    const next = new Map(prev);
                    next.set(userId, {
                        userId,
                        // JOINED only carries the id; keep a name we already know, otherwise a placeholder
                        username: prev.get(userId)?.username ?? `Player #${userId}`,
                        status: "IN_GAME",
                    });
                    return next;
                });
            } else if (event.type === "LEFT") {
                setPlayers((prev) => {
                    const next = new Map(prev);
                    next.delete(userId);
                    return next;
                });
            } else if (event.type === "CHAT" && event.payload) {
                // a chat message tells us the sender's real name
                const sender = event.payload.sender;
                setPlayers((prev) => {
                    const next = new Map(prev);
                    next.set(userId, {
                        userId,
                        ...prev.get(userId),
                        username: sender,
                        status: "IN_GAME",
                    });
                    return next;
                });
            }
        });

        return () => {
            unsubscribe();
            Socket.unwatch(lobbyId);
        };
    }, [lobbyId]);

    if (lobbyId === null) {
        return <div>No active lobby selected.</div>;
    }

    const playerList = Array.from(players.values());

    return (
        <div className="active-players">
            <h4 className="active-players__title">Active Players ({playerList.length})</h4>
            {playerList.length === 0 ? (
                <p className="active-players__empty">No players currently in this lobby.</p>
            ) : (
                <ul className="active-players__list">
                    {playerList.map((player: LobbyPlayer) => (
                        <ActivePlayerComponent
                            key={player.userId}
                            player={player}
                            isCurrentUser={currentUserId !== undefined && player.userId === currentUserId}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
};