import React, { useEffect, useState } from "react";
import { Socket } from "../../../services/Socket";
import type { LobbyPlayer, LobbyMessagePayload } from "./lobby.types";
import { ActivePlayerComponent } from "./ActivePlayerComponent";
import "./ActivePlayersComponent.css"

interface ActivePlayersComponentProps {
    lobbyId: number | null;
    currentUserId?: number;
}

export const ActivePlayersComponent: React.FC<ActivePlayersComponentProps> = ({ lobbyId, currentUserId }) => {

    const [players, setPlayers] = useState(new Map());

    useEffect(() => {
        if (lobbyId === null) {
            setPlayers(new Map());
            return;
        }

        Socket.watch(lobbyId);

        const unsubscribe = Socket.onLobbyEvent<LobbyMessagePayload>(lobbyId, (payload) => {
            if (!payload) return;

            if (Array.isArray(payload.players)) {
                const next = new Map<number, LobbyPlayer>();
                payload.players.forEach((p) => next.set(p.userId, p));
                setPlayers(next);
                return;
            }

            const userId = payload.userId ?? payload.senderId;
            const username = payload.username ?? payload.senderUsername;
            if (userId === undefined) return;

            if (payload.type === "JOIN") {
                setPlayers((prev) => {
                    const next = new Map(prev);
                    next.set(userId, {
                        userId,
                        username: username ?? `User #${userId}`,
                        role: payload.role,
                        status: payload.status ?? "ONLINE",
                    });
                    return next;
                });
            } else if (payload.type === "LEAVE") {
                setPlayers((prev) => {
                    const next = new Map(prev);
                    next.delete(userId);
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