import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getFeedPage } from "../services/postService";
import PostCard from "./PostCard";

const PAGE_LIMIT = 10;

export default function PostFeed({
  initialSort = "new",
  community,
  postsRevision,
  currentUser,
  onPostsChanged,
}) {
  const [sort, setSort] = useState(initialSort);

  return (
    <div className="feed-layout">
      <section className="feed-shell">
        <FeedPages
          key={`${community ?? ""}:${sort}:${postsRevision}`}
          community={community}
          sort={sort}
          setSort={setSort}
          currentUser={currentUser}
          onPostsChanged={onPostsChanged}
        />
      </section>

      <aside className="home-right-sidebar">
        <section className="right-sidebar-card">
          <div className="right-sidebar-banner" />

          <div className="right-sidebar-content">
            <div className="right-sidebar-logo">r/</div>
            <h2>Home</h2>
            <p>
              Your personal Reddit-style feed. Discover posts,
              join communities, and share what interests you.
            </p>

            <Link to="/submit" className="right-sidebar-primary-btn">
              Create a post
            </Link>
          </div>
        </section>

        <section className="right-sidebar-card right-sidebar-about">
          <h3>About this community</h3>
          <p>
            A place to discover discussions and connect with
            people who share your interests.
          </p>
          <Link to="/popular" className="right-sidebar-text-link">
            Explore popular posts
          </Link>
        </section>

        <footer className="right-sidebar-footer">
          <span>About</span>
          <span>Community Guidelines</span>
          <span>Privacy Policy</span>
          <p>© 2026 Reddit Clone</p>
        </footer>
      </aside>
    </div>
  );
}

function FeedPages({
  community,
  sort,
  setSort,
  currentUser,
  onPostsChanged,
}) {
  const [request, setRequest] = useState({ page: 1 });
  const [result, setResult] = useState({ posts: [] });
  const loading = result.request !== request;

  useEffect(() => {
    const controller = new AbortController();
    const params = { community, sort, limit: PAGE_LIMIT, ...request };

    getFeedPage(params, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;

        setResult((previous) => {
          const posts = new Map(
            previous.posts.map((post) => [post._id, post])
          );

          for (const post of data.posts) {
            posts.set(post._id, post);
          }

          return {
            ...data,
            posts: [...posts.values()],
            request,
          };
        });
      },
      (error) => {
        if (controller.signal.aborted) return;

        const message =
          error.response?.data?.message || "Could not load posts.";

        setResult((previous) => ({
          ...previous,
          request,
          message,
        }));
      }
    );

    return () => controller.abort();
  }, [community, sort, request]);

  return (
    <>
      <div className="feed-toolbar">
        <div
          className="feed-sort-tabs"
          role="group"
          aria-label="Sort posts"
        >
          {["new", "top"].map((option) => (
            <button
              key={option}
              type="button"
              className={`feed-sort-btn ${
                sort === option ? "is-active" : ""
              }`}
              aria-pressed={sort === option}
              onClick={() => setSort(option)}
            >
              {option === "new" ? "New" : "Top"}
            </button>
          ))}
        </div>

        {result.total != null && (
          <span className="feed-count">
            {result.total} {result.total === 1 ? "post" : "posts"}
          </span>
        )}
      </div>

      <div className="posts-list" aria-busy={loading}>
        {result.posts.map((post) => (
          <PostCard
            key={post._id}
            post={post}
            currentUser={currentUser}
            onDelete={onPostsChanged}
          />
        ))}
      </div>

      {loading && request.page === 1 ? (
        <div className="empty-state" role="status">
          Loading posts...
        </div>
      ) : !loading && result.message ? (
        <div className="empty-state">
          <p role="alert">{result.message}</p>
          <button
            type="button"
            onClick={() => setRequest({ ...request })}
          >
            Retry
          </button>
        </div>
      ) : result.hasMore ? (
        <div className="feed-load-more">
          <button
            type="button"
            className="feed-load-more-btn"
            disabled={loading}
            onClick={() =>
              setRequest({
                page: result.page + 1,
                cursor: result.nextCursor,
              })
            }
          >
            {loading ? "Loading..." : "Load More"}
          </button>
        </div>
      ) : (
        !result.posts.length && (
          <div className="empty-state">
            No posts yet. Be the first to create one!
          </div>
        )
      )}
    </>
  );
}
