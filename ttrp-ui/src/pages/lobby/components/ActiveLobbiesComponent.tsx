import React, { useCallback, useEffect, useState } from "react";
import {
    LiveConnectionService,
    type LiveConnectionInviteResponse,
    type LiveConnectionResponse,
} from "../../../services/LiveConnectionService";
import { Socket } from "../../../services/Socket";
import "./ActiveLobbiesComponent.css";



interface ActiveLobbiesComponentProps {
    activeLobbyId: number | null;
    onSelectLobby: (lobbyId: number | null) => void;
    refreshTrigger?: number;
}


export const ActiveLobbiesComponent: React.FC<ActiveLobbiesComponentProps> =
    ( {activeLobbyId, onSelectLobby, refreshTrigger = 0,}) => {

    const [lobbies, setLobbies] = useState<LiveConnectionResponse[]>([]);
    const [incoming, setIncoming] = useState<LiveConnectionInviteResponse[]>([]);
    const [outgoing, setOutgoing] = useState<LiveConnectionInviteResponse[]>([]);
    const [loading, setLoading] = useState(false);
    const [deletingLobbyId, setDeletingLobbyId] = useState<number | null>(null);


    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const [lobbyList, inc, out] = await Promise.all([
                LiveConnectionService.list(),
                LiveConnectionService.getIncomingInvites(),
                LiveConnectionService.getOutgoingInvites(),
            ]);
            setLobbies(lobbyList);
            setIncoming(inc);
            setOutgoing(out);
        } finally {
            setLoading(false);
        }
        }, []);


    useEffect(() => {
        loadAll();
    }, [loadAll, refreshTrigger]);


    useEffect(() => {
        const unsubscribe = Socket.onQueueEvent("invites", () => {
            loadAll();
        });
        return () => {
            unsubscribe()
        };
        }, [loadAll]);


    const handleJoinLobby = (lobbyId: number) => {
        if (activeLobbyId !== null && activeLobbyId !== lobbyId){
            Socket.leave(activeLobbyId);
        }
        onSelectLobby(lobbyId);
    }

    const handleLeaveLobby = () => {
        if (activeLobbyId !== null) {
            Socket.leave(activeLobbyId);
            onSelectLobby(null);
        }
    }

    const handleDeleteLobby = (lobbyId: number, lobbyName: string) => {
        /// TODO: Delete Lobby endpoint -> Maybe classic API?
    }

    const handleAccept = async (inviteId: number) => {
        const acceptedInvite = await LiveConnectionService.acceptInvite(inviteId);
        await loadAll();
        handleJoinLobby(acceptedInvite.liveConnection.id);
    }


    const handleDeny = async (inviteId: number) => {
        await LiveConnectionService.denyInvite(inviteId);
        await loadAll();
    }


    const handleCancel = async (inviteId: number) => {
        await LiveConnectionService.cancelInvite(inviteId);
        await loadAll();
    }



    return (
        <div className="active-lobbies">
            <div className="active-lobbies__header">
                <h3 className="active-lobbies__header">Active Lobbies</h3>
                <button className="active-lobbies__btn" type="button" onClick={loadAll} disabled={loading}>
                    {loading ? "Refreshing..." : "Refresh"}
                </button>
            </div>


            <section className="active-lobbies__section">
                {lobbies.length === 0 ? (
                    <p className="active-lobbies__empty">No active lobbies yet.</p>
                ) : (
                    <ul className="active-lobbies__list">
                        {lobbies.map((lobby) => {
                            const isCurrent = lobby.id === activeLobbyId;
                            const isOwner = lobby.role?.toUpperCase() === "OWNER" ||
                                lobby.role?.toUpperCase() === "GAME_MASTER";
                            return (
                                <li
                                    key={lobby.id}
                                    className={`active-lobbies__item ${
                                        isCurrent ? "active-lobbies__item--current" : ""
                                    }`.trim()}
                                >
                                    <div className="active-lobbies__item-info">
                                        <strong>{lobby.name}</strong>
                                        <span className="active-lobbies__meta">({lobby.role})</span>
                                        <span
                                            className={`active-lobbies__status ${
                                                lobby.live
                                                    ? "active-lobbies__status--live"
                                                    : "active-lobbies__status--idle"
                                            }`}
                                        >{lobby.live ? "Live" : "Idle"}</span>
                                    </div>

                                    <div className="active-lobbies__actions">
                                        {isCurrent ? (
                                            <button
                                                type="button"
                                                className="active-lobbies__btn active-lobbies__btn--danger"
                                                onClick={handleLeaveLobby}
                                            >
                                                Leave
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="active-lobbies__btn"
                                                onClick={() => handleJoinLobby(lobby.id)}
                                            >
                                                Join
                                            </button>
                                        )}

                                        {isOwner && (
                                            <button
                                                type="button"
                                                className="active-lobbies__btn active-lobbies__btn--delete"
                                                onClick={() => handleDeleteLobby(lobby.id, lobby.name)}
                                                disabled={deletingLobbyId === lobby.id}
                                            >
                                                {deletingLobbyId === lobby.id ? "Deleting..." : "Delete"}
                                            </button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            <section className="active-lobbies__section">
                <h4 className="active-lobbies__subheader">Lobby Invites</h4>
                {incoming.length === 0 ? (
                    <p className="active-lobbies__empty">No incoming invites.</p>
                ) : (
                    <ul className="active-lobbies__list">
                        {incoming.map((inv) => (
                            <li key={inv.id} className="active-lobbies__item">
                                <div className="active-lobbies__item-info">
                                    <strong>{inv.liveConnection.name}</strong>
                                    <span className="active-lobbies__meta">
                  from {inv.sender.username}
                </span>
                                </div>
                                <div className="active-lobbies__actions">
                                    <button
                                        type="button"
                                        className="active-lobbies__btn"
                                        onClick={() => handleAccept(inv.id)}
                                    >
                                        Accept
                                    </button>
                                    <button
                                        type="button"
                                        className="active-lobbies__btn active-lobbies__btn--danger"
                                        onClick={() => handleDeny(inv.id)}
                                    >
                                        Deny
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>



            <section className="active-lobbies__section">
                <h4 className="active-lobbies__subheader">Outgoing Invites</h4>
                {outgoing.length === 0 ? (
                    <p className="active-lobbies__empty">No outgoing invites.</p>
                ) : (
                    <ul className="active-lobbies__list">
                        {outgoing.map((inv) => (
                            <li key={inv.id} className="active-lobbies__item">
                                <div className="active-lobbies__item-info">
                                    <strong>{inv.liveConnection.name}</strong>
                                    <span className="active-lobbies__meta">
                  to {inv.receiver.username}
                </span>
                                </div>
                                <div className="active-lobbies__actions">
                                    <button
                                        type="button"
                                        className="active-lobbies__btn active-lobbies__btn--danger"
                                        onClick={() => handleCancel(inv.id)}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

        </div>
    );
}


