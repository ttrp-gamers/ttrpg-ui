import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../components/common/Navbar.jsx";
import { useAuth } from "../pages/auth/AuthContext";
import { Socket } from "../services/Socket";

export default function AppLayout() {
  const { user } = useAuth();

  // One socket for the whole signed-in app: the backend marks you ONLINE while it's open
  // and OFFLINE once it closes (logout, closing the tab).
  useEffect(() => {
    if (!user) return;
    Socket.connect();
    return () => {
      Socket.disconnect();
    };
  }, [user]);

  return (
    <>
      <Navbar/>
        <Outlet />
    </>
  );
}
