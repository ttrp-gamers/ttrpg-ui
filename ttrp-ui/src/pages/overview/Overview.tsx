import "./Overview.css";
import FriendsSidebar from "./components/FriendsSidebar.jsx";
import LiveConnectionPrototype from "./components/LiveConnectionPrototype.jsx";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LobbyCreationComponent } from "./components/LobbyCreationComponent";
import { ActiveLobbiesComponent } from "./components/ActiveLobbiesComponent";
import type { LiveConnectionResponse } from "../../services/LiveConnectionService.ts";

export default function Overview() {
  const navigate = useNavigate();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleLobbyCreated = (_lobby: LiveConnectionResponse) => {
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleSelectLobby = (lobbyId: number | null) => {
    if (lobbyId !== null) {
      navigate(`/lobby/${lobbyId}`);
    }
  };

  return (
    <div className="overview-page d-flex flex-column flex-md-row">
      <main
        className="overview-main flex-grow-1"
        style={{ display: "flex", flexDirection: "column", gap: "1.5rem", padding: "1rem" }}
      >
        <section>
          <LobbyCreationComponent onLobbyCreated={handleLobbyCreated} />
        </section>
        <hr />
        <section>
          <ActiveLobbiesComponent
            activeLobbyId={null}
            onSelectLobby={handleSelectLobby}
            refreshTrigger={refreshTrigger}
          />
        </section>
      </main>
      <FriendsSidebar />
    </div>
  );
}
