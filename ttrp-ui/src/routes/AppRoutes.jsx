import { Routes, Route, Navigate } from "react-router-dom";

import Auth from "../pages/auth/Auth.jsx";
import AuthLayout from "../layouts/AuthLayout.jsx";
import AppLayout from "../layouts/AppLayout.jsx";
import Overview from "../pages/overview/Overview.tsx";
import Character from "../pages/character/Character.jsx";
import Profile from "../pages/profile/Profile.jsx";
import Admin from "../pages/admin/Admin.tsx";
import Map from "../pages/map/Map.jsx";
import Lobby from "../pages/lobby/Lobby.tsx";
import LobbyPlayers from "../pages/lobby/lobbyTabs/LobbyPlayers.jsx";
import LobbyCharacters from "../pages/lobby/lobbyTabs/LobbyCharacters.tsx";

export default function AppRoutes() {
  return (
    <Routes>
      {/* 1. Login Page: NO Navbar rendered */}
      <Route element={<AuthLayout />}>
        <Route path="/" element={<Auth />} />
      </Route>

      {/* 2. All routes inside AppLayout render WITH the Navbar */}
      <Route element={<AppLayout />}>
        <Route path="/admin" element={<Admin />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/overview" element={<Overview />} />
        <Route path="/character" element={<Character />} />
        <Route path="/map" element={<Map />} />

        <Route path="/lobby/:lobbyId" element={<Lobby />}>
          <Route index element={<Navigate to="players" replace />} />
          <Route path="players" element={<LobbyPlayers />} />

          <Route path="characters" element={<LobbyCharacters />} />
          <Route path="map" element={<Map />} />
        </Route>
      </Route>
    </Routes>
  );
}
