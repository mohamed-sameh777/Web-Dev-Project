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

export default function SearchResultsPage({ currentUser, onPostsChanged, postsRevision }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get("q") || "").trim();
  const activeTab = TABS.find((tab) => tab.id === searchParams.get("type"))?.id ?? "all";

  const handleTabChange = (tabId) => {
    if (tabId === activeTab) return;
    const next = new URLSearchParams(searchParams);
    if (tabId === "all") next.delete("type");
    else next.set("type", tabId);
    setSearchParams(next);
  };

  return (
    <SearchResults
      query={query}
      activeTab={activeTab}
      postsRevision={postsRevision}
      onTabChange={handleTabChange}
      currentUser={currentUser}
      onPostsChanged={onPostsChanged}
    />
  );
}

function SearchResults({ query, activeTab, postsRevision, onTabChange, currentUser, onPostsChanged }) {
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const requestKey = JSON.stringify([query, activeTab, postsRevision, retry]);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();

    searchReddit({ query, type: activeTab, limit: 25, signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ requestKey, data });
      },
      (error) => {
        if (!controller.signal.aborted) {
          const message = error.response?.data?.message || "Could not complete search.";
          setResult({ requestKey, message });
        }
      },
    );

    return () => controller.abort();
  }, [query, activeTab, requestKey]);

  const currentResult = result?.requestKey === requestKey ? result : null;
  const results = currentResult?.data;
  const error = currentResult?.message;
  const loading = Boolean(query && !currentResult);
  const totalCount =
    (results?.counts.communities ?? 0) +
    (results?.counts.users ?? 0) +
    (results?.counts.posts ?? 0);

  const handleRetry = () => {
    setResult(null);
    setRetry((value) => value + 1);
  };

  const showCommunities = activeTab === "all" || activeTab === "communities";
  const showUsers = activeTab === "all" || activeTab === "users";
  const showPosts = activeTab === "all" || activeTab === "posts";

  return (
    <section className="search-page" aria-labelledby="search-heading">
      <div className="search-page__header">
        <h1 id="search-heading" className="search-page__title">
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
          <div className="search-page__tabs" role="group" aria-label="Search categories">
            {TABS.map((tab) => {
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={activeTab === tab.id}
                  className={`search-page__tab ${
                    activeTab === tab.id ? "search-page__tab--active" : ""
                  }`}
                  onClick={() => onTabChange(tab.id)}
                >
                  <span>{tab.label}</span>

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
          <p>{error}</p>
          <button type="button" onClick={handleRetry}>Retry</button>
        </div>
      )}

      {query && loading && (
        <div className="search-page__empty">Searching for &ldquo;{query}&rdquo;...</div>
      )}

      {results && totalCount === 0 && (
        <div className="search-page__empty">
          <Search size={32} />
          <h2>No matching {activeTab === "all" ? "results" : TABS.find((tab) => tab.id === activeTab).label.toLowerCase()} for &ldquo;{query}&rdquo;</h2>
          <p>Double-check your spelling or try searching for a different keyword.</p>
        </div>
      )}

      {results && totalCount > 0 && (
        <div className="search-page__sections">
          <p className="search-page__hint">Showing up to 25 matches per category.</p>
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
                    onDelete={onPostsChanged}
                  />
                ))}
              </div>
            </section>
          )}

        </div>
      )}
    </section>
  );
}
