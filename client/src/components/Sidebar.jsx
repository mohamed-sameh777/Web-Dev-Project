
import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
    House,
    Plus,
    ChevronDown,
    Compass,
    Menu,
    X,
} from "lucide-react";

import { getAllCommunities } from "../services/communityApi";
import "./Sidebar.css";

export default function Sidebar({
    onCreateCommunity,
    refreshKey = 0,
    userId,
    authMode = false,
}) {
    const { pathname } = useLocation();
    const isCommunityRoute = pathname.startsWith("/r/");

    const [authMenuOpen, setAuthMenuOpen] = useState(false);
    const [communities, setCommunities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [expanded, setExpanded] = useState(true);
    const [discoverExpanded, setDiscoverExpanded] = useState(true);
    const [communitiesOpen, setCommunitiesOpen] = useState(() =>
        typeof window === "undefined" ? true : window.innerWidth > 800
    );

    useEffect(() => {
        const controller = new AbortController();

        getAllCommunities(controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) {
                    setCommunities(data);
                    setError("");
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setError("Failed to load communities.");
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [refreshKey]);

    // Check whether the current user belongs to a community
    const isJoined = (community) =>
        Boolean(userId) &&
        (community.members || []).some(
            (id) => String(id) === String(userId)
        );

    // Separate joined and unjoined communities
    const joinedCommunities = communities.filter(isJoined);

    const discoverCommunities = communities.filter(
        (community) => !isJoined(community)
    );

    // Close mobile/auth menus when navigating
    const closeMenus = () => {
        if (typeof window !== "undefined" && window.innerWidth <= 800) {
            setCommunitiesOpen(false);
        }
        setAuthMenuOpen(false);
    };

    // Reusable community link
    const renderCommunity = (community) => (
        <NavLink
            key={community._id}
            to={`/r/${encodeURIComponent(community.name)}`}
            className={({ isActive }) =>
                `sidebar-link sidebar-community-link ${
                    isActive ? "is-selected" : ""
                }`
            }
            title={`r/${community.name}`}
            onClick={closeMenus}
        >
            <span className="community-avatar" aria-hidden="true">
                {community.name[0].toUpperCase()}
            </span>

            <span className="sidebar-community-name">
                r/{community.name}
            </span>
        </NavLink>
    );

    return (
        <aside
            className={`community-sidebar ${
                authMode ? "community-sidebar--auth" : ""
            } ${authMode && authMenuOpen ? "is-open" : ""}`}
            aria-label="Sidebar"
        >
            {/* Toggle button shown on Login and Sign Up pages */}
            {authMode && (
                <button
                    type="button"
                    className="auth-sidebar-toggle"
                    onClick={() =>
                        setAuthMenuOpen((open) => !open)
                    }
                    aria-label={
                        authMenuOpen
                            ? "Close navigation"
                            : "Open navigation"
                    }
                    aria-expanded={authMenuOpen}
                    aria-controls="auth-sidebar-content"
                >
                    {authMenuOpen ? (
                        <X size={23} />
                    ) : (
                        <Menu size={23} />
                    )}
                </button>
            )}

            <div
                className="sidebar-inner"
                id={authMode ? "auth-sidebar-content" : undefined}
            >
                <nav className="sidebar-navigation" aria-label="Feeds">
                    <NavLink
                        to="/"
                        end
                        className={({ isActive }) =>
                            `sidebar-link ${isActive ? "is-selected" : ""}`
                        }
                        onClick={closeMenus}
                    >
                        <House size={19} aria-hidden="true" />
                        <span>Home</span>
                    </NavLink>

                    <button
                        type="button"
                        className={`sidebar-link sidebar-communities-toggle ${
                            isCommunityRoute ? "is-selected" : ""
                        }`}
                        aria-expanded={communitiesOpen}
                        aria-controls="sidebar-community-sections"
                        onClick={() => {
                            setCommunitiesOpen((open) => {
                                const next = !open;
                                if (next && !expanded && !discoverExpanded) {
                                    setExpanded(true);
                                    setDiscoverExpanded(true);
                                }
                                return next;
                            });
                        }}
                    >
                        <Compass size={19} aria-hidden="true" />
                        <span className="sidebar-communities-toggle__label">
                            Communities
                        </span>
                        <ChevronDown
                            size={16}
                            className="sidebar-communities-toggle__chevron"
                            aria-hidden="true"
                        />
                    </button>
                </nav>

                <nav
                    aria-label="Communities"
                    id="sidebar-community-sections"
                    className={`sidebar-community-sections${
                        communitiesOpen ? " is-open" : ""
                    }`}
                >
                    {loading && (
                        <p className="sidebar-message">
                            Loading communities...
                        </p>
                    )}

                    {error && (
                        <p className="sidebar-error" role="alert">
                            {error}
                        </p>
                    )}

                    <section
                        className="sidebar-section"
                        aria-label="Your communities"
                    >
                        <button
                            type="button"
                            className="sidebar-section-title"
                            aria-expanded={expanded}
                            aria-controls="sidebar-joined"
                            onClick={() =>
                                setExpanded((open) => !open)
                            }
                        >
                            <span>Your communities</span>
                            <ChevronDown size={16} aria-hidden="true" />
                        </button>

                        <div
                            id="sidebar-joined"
                            className="sidebar-communities"
                            hidden={!expanded}
                        >
                            {/* Only authenticated users can see this button */}
                            {userId && (
                                <button
                                    type="button"
                                    className="sidebar-link sidebar-create-link"
                                    onClick={onCreateCommunity}
                                    disabled={!onCreateCommunity}
                                >
                                    <Plus size={18} aria-hidden="true" />
                                    <span>Create a community</span>
                                </button>
                            )}

                            {!loading &&
                                !error &&
                                joinedCommunities.length === 0 && (
                                    <p className="sidebar-message">
                                        {userId
                                            ? "You haven't joined any communities yet."
                                            : "Log in to view your communities."}
                                    </p>
                                )}

                            {!error &&
                                joinedCommunities.map(renderCommunity)}
                        </div>
                    </section>

                    <section
                        className="sidebar-section"
                        aria-label="Discover communities"
                    >
                        <button
                            type="button"
                            className="sidebar-section-title"
                            aria-expanded={discoverExpanded}
                            aria-controls="sidebar-discover"
                            onClick={() =>
                                setDiscoverExpanded((open) => !open)
                            }
                        >
                            <span>Discover</span>
                            <ChevronDown size={16} aria-hidden="true" />
                        </button>

                        <div
                            id="sidebar-discover"
                            className="sidebar-communities"
                            hidden={!discoverExpanded}
                        >
                            {!loading &&
                                !error &&
                                discoverCommunities.length === 0 && (
                                    <p className="sidebar-message">
                                        No new communities to discover.
                                    </p>
                                )}

                            {!error &&
                                discoverCommunities.map(renderCommunity)}
                        </div>
                    </section>
                </nav>
            </div>
        </aside>
    );
}
