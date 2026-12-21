import { useAuth } from "../context/AuthContext";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
    CalendarDays,
    Users,
    ShieldCheck,
} from "lucide-react";

import {
    getCommunityByName,
    joinCommunity,
    leaveCommunity,
} from "../services/communityApi";
import { getFeedPage } from "../services/postService"; // added: 34an el community feed sorting & pagination
import PostCard from "../components/PostCard"; // added: 34an n-render el posts gowa el community

import "./CommunityPage.css";

const PAGE_LIMIT = 10; // added: kam post fel page el wahda

export default function CommunityPage({
    onMembershipChanged,
}) {
    const { name } = useParams();

    return (
        <CommunityDetails
            key={name}
            name={name}
            onMembershipChanged={onMembershipChanged}
        />
    );
}

// added: component lel community feed b nafs pattern posts w pagination mn App.jsx
function CommunityFeed({ communityName, currentUser }) {
    const [sort, setSort] = useState("new"); // added: new aw top
    const [attempt, setAttempt] = useState(0);
    const [postsRevision, setPostsRevision] = useState(0); // added: 34an law post et-delete n-refresh
    const [result, setResult] = useState(null);
    const [loadingMore, setLoadingMore] = useState(false); // added: true w ehna bn-load page 2+
    const [loadMoreError, setLoadMoreError] = useState(""); // added: error law load more fa4al

    useEffect(() => {
        const controller = new AbortController();

        getFeedPage(
            { community: communityName, sort, page: 1, limit: PAGE_LIMIT },
            controller.signal
        ).then(
            (data) => {
                if (!controller.signal.aborted) {
                    setLoadMoreError("");
                    setResult({
                        communityName,
                        sort,
                        postsRevision,
                        attempt,
                        posts: data.posts,
                        page: data.page,
                        hasMore: data.hasMore,
                        total: data.total,
                    });
                }
            },
            (err) => {
                if (!controller.signal.aborted) {
                    const message =
                        err.response?.data?.message ||
                        "Could not load community posts.";
                    setResult({
                        communityName,
                        sort,
                        postsRevision,
                        attempt,
                        message,
                    });
                }
            }
        );

        return () => controller.abort();
    }, [communityName, sort, postsRevision, attempt]);

    // added: btegeeb el page elly ba3daha w tzawedha taht el posts el mawgooda
    const handleLoadMore = async () => {
        if (loadingMore || !result?.hasMore) return;
        setLoadingMore(true);
        setLoadMoreError("");
        try {
            const nextPage = result.page + 1;
            const data = await getFeedPage({
                community: communityName,
                sort,
                page: nextPage,
                limit: PAGE_LIMIT,
            });
            setResult((prev) => {
                if (
                    !prev ||
                    prev.communityName !== communityName ||
                    prev.sort !== sort ||
                    prev.postsRevision !== postsRevision
                ) {
                    return prev;
                }
                // Set 34an mayezharsh post metkarrar
                const existingIds = new Set(prev.posts.map((item) => item._id));
                const uniqueNew = data.posts.filter(
                    (item) => !existingIds.has(item._id)
                );
                return {
                    ...prev,
                    posts: [...prev.posts, ...uniqueNew],
                    page: data.page,
                    hasMore: data.hasMore,
                    total: data.total,
                };
            });
        } catch (err) {
            setLoadMoreError(
                err.response?.data?.message || "Could not load more posts."
            );
        } finally {
            setLoadingMore(false);
        }
    };

    if (
        result?.communityName !== communityName ||
        result?.sort !== sort ||
        result?.postsRevision !== postsRevision ||
        result?.attempt !== attempt
    ) {
        return (
            <div className="empty-state" role="status">
                Loading posts...
            </div>
        );
    }

    if (result.message) {
        return (
            <div className="empty-state">
                <p role="alert">{result.message}</p>
                <button
                    type="button"
                    onClick={() => setAttempt((value) => value + 1)}
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="feed-shell">
            {/* added: New / Top tabs + 3adad el posts */}
            <div className="feed-toolbar">
                <div
                    className="feed-sort-tabs"
                    role="tablist"
                    aria-label="Sort community posts"
                >
                    <button
                        type="button"
                        className={`feed-sort-btn ${sort === "new" ? "is-active" : ""}`}
                        onClick={() => setSort("new")}
                    >
                        New
                    </button>
                    <button
                        type="button"
                        className={`feed-sort-btn ${sort === "top" ? "is-active" : ""}`}
                        onClick={() => setSort("top")}
                    >
                        Top
                    </button>
                </div>
                <span className="feed-count">{result.total} posts</span>
            </div>

            {result.posts.length ? (
                <>
                    <div className="posts-list">
                        {result.posts.map((post) => (
                            <PostCard
                                key={post._id}
                                post={post}
                                currentUser={currentUser}
                                onDelete={() => setPostsRevision((v) => v + 1)}
                            />
                        ))}
                    </div>

                    {loadMoreError && (
                        <p className="empty-state" role="alert">
                            {loadMoreError}
                        </p>
                    )}

                    {/* added: zorar Load More yezhar bas law hasMore === true */}
                    {result.hasMore && (
                        <div className="feed-load-more">
                            <button
                                type="button"
                                className="feed-load-more-btn"
                                onClick={handleLoadMore}
                                disabled={loadingMore}
                            >
                                {loadingMore ? "Loading..." : "Load More"}
                            </button>
                        </div>
                    )}
                </>
            ) : (
                <div className="empty-state">
                    No posts in r/{communityName} yet.
                </div>
            )}
        </div>
    );
}

function CommunityDetails({
    name,
    onMembershipChanged,
}) {
    const { user, isAuthenticated } = useAuth(); // added: fix userId crash men el AuthContext
    const currentUser = isAuthenticated ? user : null; // added
    const userId = currentUser?._id || currentUser?.id || null; // added

    const [community, setCommunity] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [updating, setUpdating] = useState(false);

    // Fetch community details from MongoDB through the API
    useEffect(() => {
        const controller = new AbortController();

        getCommunityByName(name, controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) {
                    setCommunity(data);
                }
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setError(
                        err.response?.data?.message ||
                        "Failed to load community."
                    );
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [name]);

    const members = community?.members || [];
    const moderators = community?.moderators || [];

    // Determine current user's membership
    const isMember =
        Boolean(userId) &&
        members.some(
            (id) => String(id) === String(userId)
        );

    // Determine current user's moderator status
    const isModerator =
        Boolean(userId) &&
        (
            String(community?.creator) === String(userId) ||
            moderators.some(
                (id) => String(id) === String(userId)
            )
        );

    // Handle joining and leaving
    const handleMembership = async () => {
        if (!userId || updating || !community) return;

        // Temporary policy: moderators cannot leave
        // until moderator transfer/removal is implemented.
        if (isMember && isModerator) return;

        setActionError("");
        setUpdating(true);

        try {
            const updatedCommunity = isMember
                ? await leaveCommunity(community.name)
                : await joinCommunity(community.name);

            setCommunity(updatedCommunity);
            onMembershipChanged?.();

        } catch (err) {
            setActionError(
                err.response?.data?.message ||
                "Failed to update membership."
            );
        } finally {
            setUpdating(false);
        }
    };

    if (loading) {
        return (
            <div className="community-page-message">
                Loading community...
            </div>
        );
    }

    if (error || !community) {
        return (
            <div className="community-page-error" role="alert">
                {error || "Community not found."}
            </div>
        );
    }

    const createdDate = community.createdAt
        ? new Date(community.createdAt).toLocaleDateString(
            "en-US",
            {
                year: "numeric",
                month: "short",
                day: "numeric",
            }
        )
        : "Unknown";

    return (
        <div className="community-page">

            {/* Community banner */}
            <div className="community-banner" />

            {/* Community header */}
            <header className="community-header">

                <div className="community-header-avatar">
                    r/
                </div>

                <div className="community-header-name">
                    <h1>r/{community.name}</h1>

                    {isModerator && (
                        <span className="community-moderator-label">
                            <ShieldCheck size={16} />
                            Moderator
                        </span>
                    )}
                </div>

                <button
                    type="button"
                    className={`community-membership-button ${
                        isMember ? "joined" : ""
                    }`}
                    onClick={handleMembership}
                    disabled={
                        updating ||
                        !userId ||
                        (isMember && isModerator)
                    }
                    title={
                        isMember && isModerator
                            ? "Moderators cannot leave yet"
                            : ""
                    }
                >
                    {updating
                        ? "Updating..."
                        : isMember
                            ? isModerator
                                ? "Joined"
                                : "Leave"
                            : "Join"}
                </button>

            </header>

            {actionError && (
                <p className="community-page-error" role="alert">
                    {actionError}
                </p>
            )}

            <div className="community-content-grid">

                {/* Community feed - Member 4 integration */}
                <section className="community-feed">
                    {/* edited: badal el placeholder b el CommunityFeed el ha2ee2y */}
                    <CommunityFeed
                        communityName={community.name}
                        currentUser={currentUser}
                    />
                </section>

                {/* About community */}
                <aside className="community-about">

                    <h3>r/{community.name}</h3>

                    <p className="community-description">
                        {community.description ||
                            "No description available."}
                    </p>

                    <div className="community-about-row">
                        <CalendarDays size={18} />

                        <span>
                            Created {createdDate}
                        </span>
                    </div>

                    <hr />

                    <div className="community-statistics">

                        <div>
                            <Users size={20} />

                            <strong>
                                {members.length}
                            </strong>

                            <span>Members</span>
                        </div>

                        <div>
                            <ShieldCheck size={20} />

                            <strong>
                                {new Set([
                                    ...moderators.map(String),
                                    String(community.creator),
                                ]).size}
                            </strong>

                            <span>Moderators</span>
                        </div>

                    </div>

                    {isModerator && (
                        <>
                            <hr />

                            <div className="community-mod-info">
                                <ShieldCheck size={18} />

                                You are a moderator of this community.
                            </div>
                        </>
                    )}

                </aside>

            </div>

        </div>
    );
}