import { Link, useNavigate } from "react-router-dom";
import { Plus, LogOut, MessageCircle, User as UserIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useChat } from "../context/ChatContext";
import SearchBar from "./SearchBar";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { toggleChat, unreadTotal } = useChat();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link to="/" className="app-header__brand" aria-label="Reddit Clone home">
          <span className="app-header__logo">r/</span>
          <span className="app-header__name">reddit clone</span>
        </Link>

        <SearchBar />

        <div className="app-header__right">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={toggleChat}
                title="Open live chat"
                aria-label="Open live chat"
                style={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  border: "1px solid #e5ebee",
                  background: "#fff",
                  color: "#0f1a1c",
                  cursor: "pointer",
                }}
              >
                <MessageCircle size={18} />
                {unreadTotal > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: -4,
                      right: -4,
                      minWidth: 18,
                      height: 18,
                      padding: "0 4px",
                      borderRadius: 999,
                      background: "#ff4500",
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {unreadTotal > 99 ? "99+" : unreadTotal}
                  </span>
                )}
              </button>

              <Link to="/submit" className="create-post-btn" aria-label="Create Post">
                <Plus size={16} />
                <span className="app-header__action-label">Create Post</span>
              </Link>

              <Link
                to={`/u/${user.username}`}
                aria-label={`Profile of u/${user.username}`}
                title={`u/${user.username}`}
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
                <span className="app-header__username">u/{user.username}</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                aria-label="Log out"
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
                <span className="app-header__action-label">Logout</span>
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
