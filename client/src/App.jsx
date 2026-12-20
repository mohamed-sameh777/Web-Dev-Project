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
import { getPosts } from "./services/postService";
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

function PostFeed({ postsRevision, popular = false, currentUser, onPostsChanged }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    getPosts({}, controller.signal).then(
      (posts) => {
        if (!controller.signal.aborted) setResult({ postsRevision, attempt, posts });
      },
      (error) => {
        if (!controller.signal.aborted) {
          const message = error.response?.data?.message || "Could not load posts.";
          setResult({ postsRevision, attempt, message });
        }
      },
    );

    return () => controller.abort();
  }, [postsRevision, attempt]);

  if (result?.postsRevision !== postsRevision || result?.attempt !== attempt) {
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

  const posts = popular
    ? [...result.posts].sort((a, b) => (b.voteScore ?? 0) - (a.voteScore ?? 0))
    : result.posts;

  return (
    <div className="feed-shell">
      {posts.length ? (
        <div className="posts-list">
          {posts.map((post) => (
            <PostCard key={post._id} post={post} currentUser={currentUser} onDelete={onPostsChanged} />
          ))}
        </div>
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
