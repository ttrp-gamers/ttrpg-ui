import { useOutletContext } from "react-router-dom";
import { ActivePlayersComponent } from "../components/ActivePlayersComponent";

export interface LobbyOutletContext {
    lobbyId: number;
    currentUserId?: number;
}

export default function LobbyPlayers() {
    const { lobbyId, currentUserId } = useOutletContext<LobbyOutletContext>();
    return <ActivePlayersComponent lobbyId={lobbyId} currentUserId={currentUserId} />;
}