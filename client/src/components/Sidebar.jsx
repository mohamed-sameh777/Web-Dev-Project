
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import {
    Home,
    TrendingUp,
    Plus,
    ChevronDown,
    ChevronRight,
} from "lucide-react";

import { getAllCommunities } from "../services/communityApi";
import { useAuth } from "../context/AuthContext";
import "./Sidebar.css";

export default function Sidebar({
    onCreateCommunity,
    refreshKey = 0,
}) {
      const { user } = useAuth();
    const userId = user?._id || user?.id || null;

    const [communities, setCommunities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [expanded, setExpanded] = useState(true);
    const [discoverExpanded, setDiscoverExpanded] = useState(true);

  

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

    // Reusable community link
    const renderCommunity = (community) => (
        <NavLink
            key={community._id}
            to={`/r/${encodeURIComponent(community.name)}`}
            className="sidebar-link"
        >
            <span className="community-avatar">r/</span>

            <span>r/{community.name}</span>
        </NavLink>
    );

    return (
        <aside className="community-sidebar">

            <nav className="sidebar-navigation">
                <NavLink to="/" end className="sidebar-link">
                    <Home size={20} />
                    <span>Home</span>
                </NavLink>

                <NavLink
                    to="/popular"
                    className="sidebar-link"
                >
                    <TrendingUp size={20} />
                    <span>Popular</span>
                </NavLink>
            </nav>

            <hr className="sidebar-divider" />

            {/* Joined communities */}

            <button
                type="button"
                className="sidebar-section-title"
                onClick={() => setExpanded(!expanded)}
                aria-expanded={expanded}
            >
                <span>YOUR COMMUNITIES</span>

                {expanded ? (
                    <ChevronDown size={18} />
                ) : (
                    <ChevronRight size={18} />
                )}
            </button>

            {expanded && (
                <div className="sidebar-communities">

                    <button
                        type="button"
                        className="sidebar-link"
                        onClick={onCreateCommunity}
                        disabled={!onCreateCommunity}
                    >
                        <Plus size={20} />
                        <span>Create a community</span>
                    </button>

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
            )}

            <hr className="sidebar-divider" />

            {/* Discover communities */}

            <button
                type="button"
                className="sidebar-section-title"
                onClick={() =>
                    setDiscoverExpanded(!discoverExpanded)
                }
                aria-expanded={discoverExpanded}
            >
                <span>DISCOVER COMMUNITIES</span>

                {discoverExpanded ? (
                    <ChevronDown size={18} />
                ) : (
                    <ChevronRight size={18} />
                )}
            </button>

            {discoverExpanded && (
                <div className="sidebar-communities">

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
            )}

            <hr className="sidebar-divider" />

        </aside>
    );
}
