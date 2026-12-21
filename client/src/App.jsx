import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import PostCard from "./components/PostCard";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import CreateCommunityModal from "./components/CreateCommunityModal";
import CreatePostPage from "./pages/CreatePostPage";
import EditPostPage from "./pages/EditPostPage";
import PostDetail from "./pages/PostDetail";
import CommunityPage from "./pages/CommunityPage";
import SearchResultsPage from "./pages/SearchResultsPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ProfilePage from "./pages/ProfilePage";
import { useAuth } from "./context/AuthContext";
import { getFeedPage } from "./services/postService"; // added: badal getPosts 34an el sorting w el pagination
import "./App.css";

function RequirePostSession({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const { pathname } = useLocation();

  if (loading) return <div className="empty-state" role="status">Checking your session...</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ returnTo: pathname }} />;
  return children;
}

function PostRoute({ component: Component, ...props }) {
  const { id } = useParams();
  return <Component key={id} {...props} />;
}

const PAGE_LIMIT = 10; // added: kam post fel page el wahda

function PostFeed({ postsRevision, popular = false, currentUser, onPostsChanged }) {
  const [sort, setSort] = useState(popular ? "top" : "new"); // added: state lel sort tab (new aw top)
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false); // added: true w ehna bngeeb page 2+
  const [loadMoreError, setLoadMoreError] = useState(""); // added: error law load more fashal mn 8eir ma nkhfy el posts

  // added: law etna2alna ben "/" w "/popular" yghayar el sort tab automatically
  useEffect(() => {
    setSort(popular ? "top" : "new");
  }, [popular]); //ka2enaha guard condition 34an mayzharsh el sort tab "New" law kont fel "/popular" w 3mlt refresh

  useEffect(() => {
    const controller = new AbortController();

    // added di badal getPosts 34an el sorting w el pagination
    getFeedPage({ sort, page: 1, limit: PAGE_LIMIT }, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setLoadMoreError(""); // added: nemsa7 ay error qadeem
          setResult({
            sort, // added: zawedt sort 3l result 34an n3raf el data di bta3et anhy tab
            postsRevision,
            attempt,
            posts: data.posts,
            page: data.page, // added
            hasMore: data.hasMore, // added
            total: data.total, // added
          });
        }
      },
      (error) => {
        if (!controller.signal.aborted) {
          const message = error.response?.data?.message || "Could not load posts.";
          setResult({ sort, postsRevision, attempt, message }); // zawedt bs sort 3l result
        }
      },
    );

    return () => controller.abort();
  }, [sort, postsRevision, attempt]); // added sort hena 34an ye-fetch mn el awel lamma ndoos New aw Top

  // added: function btegeeb el page elly ba3daha w tzawedha taht el posts el mawgooda
  const handleLoadMore = async () => {
    if (loadingMore || !result?.hasMore) return;
    setLoadingMore(true);
    setLoadMoreError("");
    try {
      const nextPage = result.page + 1;
      const data = await getFeedPage({
        sort,
        page: nextPage,
        limit: PAGE_LIMIT,
      });
      setResult((prev) => {
        if (!prev || prev.sort !== sort || prev.postsRevision !== postsRevision) {
          return prev;
        }
        // Set 34an mayezharsh post metkarrar law had nazzel post gdeed w ehna bn-load more
        const existingIds = new Set(prev.posts.map((item) => item._id));
        const uniqueNew = data.posts.filter((item) => !existingIds.has(item._id));
        return {
          ...prev,
          posts: [...prev.posts, ...uniqueNew],
          page: data.page,
          hasMore: data.hasMore,
          total: data.total,
        };
      });
    } catch (error) {
      setLoadMoreError(
        error.response?.data?.message || "Could not load more posts.",
      );
    } finally {
      setLoadingMore(false);
    }
  };

  // zawedt result?.sort !== sort 34an yezhar "Loading posts..." lamma nbaddel ben New w Top
  if (
    result?.sort !== sort ||
    result?.postsRevision !== postsRevision ||
    result?.attempt !== attempt
  ) {
    return <div className="feed-shell"><div className="empty-state" role="status">Loading posts...</div></div>;
  }

  if (result.message) {
    return (
      <div className="feed-shell">
        <div className="empty-state">
          <p role="alert">{result.message}</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry</button>
        </div>
      </div>
    );
  }

  // 4elt el client-side .sort() hena 34an el backend (MongoDB) howa elly by-sort delwa2ty

  return (
    <div className="feed-shell">
      {/* added: toolbar fiha zorarain New / Top + 3adad el posts */}
      <div className="feed-toolbar">
        <div className="feed-sort-tabs" role="tablist" aria-label="Sort posts">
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
              <PostCard key={post._id} post={post} currentUser={currentUser} onDelete={onPostsChanged} />
            ))}
          </div>

          {/* added: error message law load more fashal */}
          {loadMoreError && (
            <p className="empty-state" role="alert">{loadMoreError}</p>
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
        <div className="empty-state">No posts yet. Be the first to create one!</div>
      )}
    </div>
  );
}

export default function App() {
  const { user, token, isAuthenticated } = useAuth();
  const currentUser = isAuthenticated ? user : null;
  const [postsRevision, setPostsRevision] = useState(0);
  const [showCommunityModal, setShowCommunityModal] = useState(false);
  const [communityRefreshKey, setCommunityRefreshKey] = useState(0);

  const handleCommunitiesChanged = useCallback(() => {
    setCommunityRefreshKey((previous) => previous + 1);
  }, []);

  const handlePostsChanged = useCallback(() => {
    setPostsRevision((previous) => previous + 1);
  }, []);

  const openCommunityModal = () => setShowCommunityModal(true);
  const postProps = { currentUser, onPostsChanged: handlePostsChanged };
  const feedProps = { ...postProps, postsRevision };

  return (
    <BrowserRouter>
      <Navbar />

      <div className="app-layout">
        <Sidebar onCreateCommunity={openCommunityModal} refreshKey={communityRefreshKey} />

        <main className="main-content">
          <Routes>
            <Route path="/" element={<PostFeed {...feedProps} />} />
            <Route path="/popular" element={<PostFeed {...feedProps} popular />} />
            <Route path="/r/:name" element={<CommunityPage onMembershipChanged={handleCommunitiesChanged} />} />
            <Route
              path="/submit"
              element={
                <RequirePostSession>
                  <CreatePostPage
                    onPostsChanged={handlePostsChanged}
                    communityRefreshKey={communityRefreshKey}
                    onCreateCommunity={openCommunityModal}
                  />
                </RequirePostSession>
              }
            />
            <Route
              path="/posts/:id/edit"
              element={
                <RequirePostSession>
                  <PostRoute component={EditPostPage} {...postProps} />
                </RequirePostSession>
              }
            />
            <Route
              path="/posts/:id"
              element={<PostRoute component={PostDetail} currentUser={currentUser} onDelete={handlePostsChanged} />}
            />
            <Route path="/search" element={<SearchResultsPage {...feedProps} />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/u/:username" element={<ProfilePage onPostsChanged={handlePostsChanged} postsRevision={postsRevision} />} />
          </Routes>
        </main>
      </div>

      {showCommunityModal && (
        <CreateCommunityModal
          onClose={() => setShowCommunityModal(false)}
          onCreated={handleCommunitiesChanged}
          token={token}
        />
      )}
    </BrowserRouter>
  );
}