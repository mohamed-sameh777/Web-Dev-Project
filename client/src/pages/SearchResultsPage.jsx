import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, Users, User as UserIcon, FileText } from "lucide-react";
import PostCard from "../components/PostCard";
import { searchReddit } from "../services/searchService";
import "./SearchResultsPage.css";

const TABS = [
  { id: "all", label: "All" },
  { id: "communities", label: "Communities" },
  { id: "users", label: "People" },
  { id: "posts", label: "Posts" },
];

export default function SearchResultsPage({
  currentUser = null,
  onDeletePost = null,
  previewMode = false,
  localPosts = [],
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get("q") || "").trim();
  const activeTab = TABS.some((t) => t.id === searchParams.get("type"))
    ? searchParams.get("type")
    : "all";

  const [results, setResults] = useState({
    communities: [],
    users: [],
    posts: [],
    counts: { communities: 0, users: 0, posts: 0 },
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!query) return undefined;

    let cancelled = false;

    async function runSearch() {
      setLoading(true);
      setError("");

      try {
        const data = await searchReddit({ query, type: "all", limit: 25 });
        if (!cancelled) {
          setResults({
            communities: data.communities || [],
            users: data.users || [],
            posts: data.posts || [],
            counts: data.counts || {
              communities: data.communities?.length || 0,
              users: data.users?.length || 0,
              posts: data.posts?.length || 0,
            },
          });
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          // If backend/DB isn't reachable in local preview mode, search local demo posts
          if (previewMode) {
            const lower = query.toLowerCase();
            const matchedPosts = localPosts.filter(
              (p) =>
                p.title.toLowerCase().includes(lower) ||
                (p.content || "").toLowerCase().includes(lower)
            );
            const seenComms = new Map();
            const seenUsers = new Map();
            localPosts.forEach((p) => {
              if (
                p.community?.name &&
                p.community.name.toLowerCase().includes(lower)
              ) {
                seenComms.set(p.community.name, {
                  _id: p.community._id,
                  name: p.community.name,
                  description: "Preview community",
                  memberCount: 1,
                });
              }
              if (
                p.author?.username &&
                p.author.username.toLowerCase().includes(lower)
              ) {
                seenUsers.set(p.author.username, {
                  _id: p.author._id,
                  username: p.author.username,
                  bio: "Preview member",
                });
              }
            });
            const comms = Array.from(seenComms.values());
            const usrs = Array.from(seenUsers.values());
            setResults({
              communities: comms,
              users: usrs,
              posts: matchedPosts,
              counts: {
                communities: comms.length,
                users: usrs.length,
                posts: matchedPosts.length,
              },
            });
            setLoading(false);
            return;
          }

          setError(
            err.response?.data?.message ||
              "Could not complete search. Make sure the backend server is running."
          );
          setLoading(false);
        }
      }
    }

    runSearch();
    return () => {
      cancelled = true;
    };
  }, [query, previewMode, localPosts]);

  const handleTabChange = (tabId) => {
    const next = new URLSearchParams(searchParams);
    if (tabId === "all") {
      next.delete("type");
    } else {
      next.set("type", tabId);
    }
    setSearchParams(next);
  };

  const handlePostDeleted = (postId) => {
    setResults((prev) => ({
      ...prev,
      posts: prev.posts.filter((p) => p._id !== postId),
      counts: {
        ...prev.counts,
        posts: Math.max(0, (prev.counts.posts || 0) - 1),
      },
    }));
    if (onDeletePost) onDeletePost(postId);
  };

  const totalCount =
    (results.counts.communities || 0) +
    (results.counts.users || 0) +
    (results.counts.posts || 0);

  const showCommunities = activeTab === "all" || activeTab === "communities";
  const showUsers = activeTab === "all" || activeTab === "users";
  const showPosts = activeTab === "all" || activeTab === "posts";

  return (
    <main className="search-page">
      <div className="search-page__header">
        <h1 className="search-page__title">
          {query ? (
            <>
              Search results for{" "}
              <span className="search-page__query">&ldquo;{query}&rdquo;</span>
            </>
          ) : (
            "Search Reddit Clone"
          )}
        </h1>

        {query && (
          <div className="search-page__tabs" role="tablist">
            {TABS.map((tab) => {
              const count =
                tab.id === "all" ? totalCount : results.counts[tab.id] || 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`search-page__tab ${
                    activeTab === tab.id ? "search-page__tab--active" : ""
                  }`}
                  onClick={() => handleTabChange(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span className="search-page__count">{count}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!query && (
        <div className="search-page__empty">
          <Search size={32} />
          <p>Type a community name, username, or topic in the search bar above.</p>
        </div>
      )}

      {query && error && (
        <div className="search-page__error" role="alert">
          {error}
        </div>
      )}

      {query && loading && (
        <div className="search-page__empty">Searching for &ldquo;{query}&rdquo;...</div>
      )}

      {query && !loading && !error && totalCount === 0 && (
        <div className="search-page__empty">
          <Search size={32} />
          <h2>Hmm... we couldn&apos;t find any results for &ldquo;{query}&rdquo;</h2>
          <p>Double-check your spelling or try searching for a different keyword.</p>
        </div>
      )}

      {query && !loading && !error && totalCount > 0 && (
        <div className="search-page__sections">
          {/* Communities Section */}
          {showCommunities && results.communities.length > 0 && (
            <section className="search-section">
              <h2 className="search-section__heading">
                <Users size={18} />
                <span>Communities</span>
              </h2>
              <div className="search-card-list">
                {results.communities.map((comm) => (
                  <Link
                    key={comm._id}
                    to={`/r/${comm.name}`}
                    className="search-entity-card"
                  >
                    <span className="search-entity-card__avatar search-entity-card__avatar--comm">
                      r/
                    </span>
                    <div className="search-entity-card__body">
                      <div className="search-entity-card__top">
                        <span className="search-entity-card__name">
                          r/{comm.name}
                        </span>
                        <span className="search-entity-card__meta">
                          • {comm.memberCount ?? 0}{" "}
                          {comm.memberCount === 1 ? "member" : "members"}
                        </span>
                      </div>
                      {comm.description && (
                        <p className="search-entity-card__desc">
                          {comm.description}
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Users Section */}
          {showUsers && results.users.length > 0 && (
            <section className="search-section">
              <h2 className="search-section__heading">
                <UserIcon size={18} />
                <span>People</span>
              </h2>
              <div className="search-card-list">
                {results.users.map((user) => (
                  <Link
                    key={user._id}
                    to={`/u/${user.username}`}
                    className="search-entity-card"
                  >
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.username}
                        className="search-entity-card__img"
                      />
                    ) : (
                      <span className="search-entity-card__avatar search-entity-card__avatar--user">
                        {user.username?.charAt(0).toUpperCase() || "U"}
                      </span>
                    )}
                    <div className="search-entity-card__body">
                      <div className="search-entity-card__top">
                        <span className="search-entity-card__name">
                          u/{user.username}
                        </span>
                      </div>
                      {user.bio && (
                        <p className="search-entity-card__desc">{user.bio}</p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Posts Section */}
          {showPosts && results.posts.length > 0 && (
            <section className="search-section">
              <h2 className="search-section__heading">
                <FileText size={18} />
                <span>Posts</span>
              </h2>
              <div className="search-posts-list">
                {results.posts.map((post) => (
                  <PostCard
                    key={post._id}
                    post={post}
                    currentUser={currentUser}
                    onDelete={handlePostDeleted}
                    useLocalDelete={previewMode}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Empty state for a specific filtered tab */}
          {activeTab !== "all" && results[activeTab]?.length === 0 && (
            <div className="search-page__empty">
              No matching {activeTab} found for &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>
      )}
    </main>
  );
}
