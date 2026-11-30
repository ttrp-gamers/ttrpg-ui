import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../pages/auth/AuthContext";
import dragonLogo from "../../assets/dragon.png";

import "./Navbar.css"

export default function Navbar() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const isAdmin = user?.role === "ADMIN";

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <>
      <nav className="navbar navbar-expand px-3 ttrp-nav">
        <Link className="navbar-brand" to="/overview">
          TTRP Vault
        </Link>
        <div className="navbar-nav me-auto">
          <Link className="nav-link" to="/overview">
            Overview
          </Link>
          <Link className="nav-link" to="/character">
            Characters
          </Link>
          <Link className="nav-link" to="/map">
            Maps
          </Link>
          <Link className="nav-link" to="/profile">
            Profile
          </Link>
          {isAdmin && (
            <Link className="nav-link" to="/admin">
              Admin
            </Link>
          )}
        </div>
        <div className="d-flex align-items-center gap-3">
          <img
            src={dragonLogo}
            alt="dragon"
            className="rounded-circle border border-secondary"
            width="50"
            height="50"
            style={{ objectFit: "cover" }}
          />
          <button 
          className="btn btn-outline-danger btn-sm" 
          type="button" 
          onClick={handleLogout}
        >
          Logout
        </button>
        </div>
      </nav>
    </>
  );
}
