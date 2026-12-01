import { Link, useNavigate } from "react-router-dom";
import { Plus, LogOut, User as UserIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import SearchBar from "./SearchBar";

export default function Navbar({ previewMode, previewRole, onSwitchPreviewRole }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link to="/" className="app-header__brand">
          <span className="app-header__logo">r/</span>
          <span>reddit clone</span>
        </Link>

        <SearchBar />

        <div className="app-header__right">
          {!isAuthenticated && previewMode && onSwitchPreviewRole && ( 
            <div className="role-switcher" title="Preview mode role switcher">
              <button
                type="button"
                className={previewRole === "author" ? "active" : ""}
                onClick={() => onSwitchPreviewRole("author")}
              >
                Author
              </button>
              <button
                type="button"
                className={previewRole === "mod" ? "active" : ""}
                onClick={() => onSwitchPreviewRole("mod")}
              >
                Mod
              </button>
              <button
                type="button"
                className={previewRole === "guest" ? "active" : ""}
                onClick={() => onSwitchPreviewRole("guest")}
              >
                Guest
              </button>
            </div>
          )}

          {isAuthenticated ? (
            <>
              <Link to="/submit" className="create-post-btn">
                <Plus size={16} />
                Create Post
              </Link>

              <Link
                to={`/u/${user.username}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 12px",
                  borderRadius: 999,
                  background: "#eaedef",
                  color: "#0f1a1c",
                  textDecoration: "none",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.username}
                    style={{ width: 22, height: 22, borderRadius: "50%", objectFit: "cover" }}
                  />
                ) : (
                  <UserIcon size={16} />
                )}
                <span>u/{user.username}</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "7px 12px",
                  borderRadius: 999,
                  border: "1px solid #e5ebee",
                  background: "#fff",
                  color: "#576f76",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <LogOut size={15} />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                style={{
                  padding: "7px 14px",
                  borderRadius: 999,
                  background: "#eaedef",
                  color: "#0f1a1c",
                  textDecoration: "none",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                Log In
              </Link>
              <Link
                to="/register"
                style={{
                  padding: "7px 14px",
                  borderRadius: 999,
                  background: "#ff4500",
                  color: "#fff",
                  textDecoration: "none",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}