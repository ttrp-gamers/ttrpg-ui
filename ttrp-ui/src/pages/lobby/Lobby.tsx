import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import type { CharacterResponse } from "../../services/CharacterService";
import { Socket } from "../../services/Socket";
import { LobbyChatComponent } from "./components/LobbyChatComponent";
import "./Lobby.css";

interface LobbyPageProps {
    currentUserId?: number;
}

export default function LobbyPage({ currentUserId }: LobbyPageProps) {
    const { lobbyId: rawLobbyId } = useParams<{ lobbyId: string }>();
    const navigate = useNavigate();
    const [lastViewedCharacter, setLastViewedCharacter] = useState<CharacterResponse | null>(null);

    const parsedId = rawLobbyId ? Number(rawLobbyId) : NaN;
    const lobbyId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

    useEffect(() => {
        setLastViewedCharacter(null);
    }, [lobbyId]);

    useEffect(() => {
        if (lobbyId === null) return;

        // the socket itself is opened by AppLayout
        Socket.watch(lobbyId);

        let hasJoined = false;
        const tryJoin = () => {
            if (Socket.isConnected() && !hasJoined) {
                Socket.join(lobbyId);
                hasJoined = true;
            }
        };

        tryJoin();
        const unsubscribeState = Socket.onState((connected) => {
            if (connected) {
                tryJoin();
            } else {
                hasJoined = false;
            }
        });

        return () => {
            unsubscribeState();
            Socket.unwatch(lobbyId);
        };
    }, [lobbyId]);




    const handleExitLobby = () => {
        if (lobbyId !== null) {
            Socket.leave(lobbyId);
        }
        navigate("/overview");
    };

    if (lobbyId === null) {
        return (
            <div style={{ padding: "1.5rem" }}>
                <p>Invalid lobby ID.</p>
                <button type="button" onClick={() => navigate("/dashboard")}>
                    Back to Dashboard
                </button>
            </div>
        );
    }

    return (
        <div className="lobby-shell">
            {/* Left-bound vertical tab bar + Lobby Action-Buttons */}
            <aside className="lobby-rail">
                <nav className="lobby-nav">
                    <NavLink
                        to={`/lobby/${lobbyId}/players`}
                        title="Players"
                        aria-label="Players"
                        className={({ isActive }) =>
                            `lobby-icon-btn ${isActive ? "is-active" : ""}`}
                    >
                        <svg viewBox="0 0 24 24" strokeWidth="2">
                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                    </NavLink>

                    <NavLink
                        to={`/lobby/${lobbyId}/characters`}
                        title="Characters"
                        aria-label="Characters"
                        className={({ isActive }) =>
                            `lobby-icon-btn ${isActive ? "is-active" : ""}`}
                    >
                        <svg viewBox="0 0 24 24" strokeWidth="2">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                    </NavLink>

                    <NavLink
                        to={`/lobby/${lobbyId}/map`}
                        title="Map"
                        aria-label="Map"
                        className={({ isActive }) =>
                            `lobby-icon-btn ${isActive ? "is-active" : ""}`}
                    >
                        <svg viewBox="0 0 24 24" strokeWidth="2">
                            <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                            <line x1="8" y1="2" x2="8" y2="18" />
                            <line x1="16" y1="6" x2="16" y2="22" />
                        </svg>
                    </NavLink>
                </nav>

                <div className="lobby-actions">
                    <button
                        type="button"
                        onClick={handleExitLobby}
                        title="Exit Lobby"
                        aria-label="Exit Lobby"
                        className="lobby-icon-btn"
                    >
                        <svg viewBox="0 0 24 24" strokeWidth="2">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <polyline points="16 17 21 12 16 7" />
                            <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                    </button>
                </div>
            </aside>

            {/* Sub-page outlet for the active tab */}
            <main className="lobby-main">
                <Outlet context={{
                    lobbyId,
                    currentUserId,
                    lastViewedCharacter,
                    setLastViewedCharacter,
                }} />
            </main>

            {/* Persistent right-hand chat */}
            <aside className="lobby-chat-pane">
                <LobbyChatComponent lobbyId={lobbyId} currentUserId={currentUserId} />
            </aside>
        </div>
    );
}