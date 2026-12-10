import React, { useEffect, useState } from "react";
import { Socket } from "../../../services/Socket";
import { LiveConnectionService } from "../../../services/LiveConnectionService";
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

        // The backend is the source of truth for who's in the lobby: load it once, then
        // reload whenever someone joins or leaves (the events only carry a userId).
        let ignore = false;
        let latestRequest = 0;
        const loadParticipants = () => {
            const request = ++latestRequest;
            LiveConnectionService.getParticipants(lobbyId)
                .then((participants) => {
                    // drop stale responses when two reloads overlap
                    if (ignore || request !== latestRequest) return;
                    const next = new Map<number, LobbyPlayer>();
                    participants.forEach((p) =>
                        next.set(p.userId, { userId: p.userId, username: p.username, role: p.role, status: "IN_GAME" }),
                    );
                    setPlayers(next);
                })
                .catch((err) => console.error("Failed to load lobby participants", err));
        };

        loadParticipants();

        const unsubscribe = Socket.onLobbyEvent<LiveConnectionEvent>(lobbyId, (event) => {
            if (!event) return;

            if (event.type === "ENDED") {
                setPlayers(new Map());
            } else if (event.type === "JOINED" || event.type === "LEFT") {
                loadParticipants();
            }
        });

        // after a reconnect we may have missed JOINED / LEFT events
        const unsubscribeState = Socket.onState((connected) => {
            if (connected) loadParticipants();
        });

        return () => {
            ignore = true;
            unsubscribe();
            unsubscribeState();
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