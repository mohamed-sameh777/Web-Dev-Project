import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, } from "react-router-dom";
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

// Sample users for preview mode before Member 1 finishes Login / AuthContext UI
const DEMO_USERS = {
  author: { _id: "65f000000000000000000001", username: "student_m3" },
  moderator: { _id: "65f000000000000000000002", username: "mod_loay" },
  guest: null,
};

const INITIAL_DEMO_POSTS = [
  {
    _id: "demo-post-1",
    title: "Welcome to our CSE343 Reddit Clone — Member 3 Posts Preview!",
    content:
      "Try switching roles in the top bar (Author / Mod / Guest) to watch how the Edit and Delete buttons follow our backend permission rules. Only the Author can Edit, while both Author and Community Moderator can Delete.",
    imageUrl: "",
    author: DEMO_USERS.author,
    community: {
      _id: "comm-1",
      name: "webdev",
      creator: DEMO_USERS.moderator._id,
    },
    voteScore: 42,
    commentCount: 5,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    _id: "demo-post-2",
    title: "What's the cleanest way to structure a MERN project for 6 teammates?",
    content:
      "We split into Models, Controllers, Routes on the Express backend and Services, Components, Pages on the React frontend so everyone stays out of each other's files.",
    imageUrl: "",
    author: DEMO_USERS.moderator,
    community: {
      _id: "comm-2",
      name: "reactjs",
      creator: DEMO_USERS.moderator._id,
    },
    voteScore: 19,
    commentCount: 2,
    createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
  },
];



function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div>Checking authentication...</div>;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  return children;
}


export default function App() {
  const [role, setRole] = useState("author");
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);
  const [showCommunityModal, setShowCommunityModal] = useState(false);
  const [communityRefreshKey, setCommunityRefreshKey] = useState(0);

 /* const storedUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();

  const currentUser = previewMode
    ? DEMO_USERS[role]
    : storedUser || DEMO_USERS[role];*/

  const { user: authUser, token } = useAuth();
  const communityUserId = token ? authUser?._id ?? authUser?.id : null;
  const currentUser = previewMode ? DEMO_USERS[role] : authUser;

  const handleCommunitiesChanged = useCallback(() => {
    setCommunityRefreshKey((previous) => previous + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadPosts() {
      try {
        const livePosts = await getPosts();
        if (!cancelled) {
          setPosts(livePosts);
          setPreviewMode(false);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setPosts(INITIAL_DEMO_POSTS);
          setPreviewMode(true);
          setLoading(false);
        }
      }
    }

    loadPosts();
    return () => {
      cancelled = true;
    };
  }, []);

  const findLocalPost = useCallback(
    (postId) => posts.find((item) => item._id === postId) || null,
    [posts]
  );

  const handleLocalCreate = useCallback(
    ({ title, content, imageUrl, communityName }) => {
      const nowIso = new Date().toISOString();
      const newPost = {
        _id: `demo-post-${Date.now()}`,
        title,
        content,
        imageUrl,
        author: currentUser,
        community: {
          _id: `comm-${communityName}`,
          name: communityName,
          creator: DEMO_USERS.moderator._id,
        },
        voteScore: 1,
        commentCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setPosts((prev) => [newPost, ...prev]);
    },
    [currentUser]
  );

  const handleLocalUpdate = useCallback((postId, updates) => {
    const nowIso = new Date().toISOString();
    setPosts((prev) =>
      prev.map((item) =>
        item._id === postId ? { ...item, ...updates, updatedAt: nowIso } : item
      )
    );
  }, []);

  const handleDelete = useCallback((postId) => {
    setPosts((prev) => prev.filter((item) => item._id !== postId));
  }, []);
  const handlePostCreated = useCallback((createdPost) => {
    if (!createdPost?._id) return;
    setPosts((prev) => [createdPost, ...prev]);
  }, []);
  

  const renderFeed = (postList) => (
    <div className="feed-shell">
      {previewMode && (
        <div className="preview-banner">
          <strong>Interactive Preview Mode:</strong> MongoDB isn&apos;t
          connected yet, so you&apos;re testing with local sample posts. Once
          MongoDB is connected, this page automatically switches to live
          database data.
        </div>
      )}

      {loading ? (
        <div className="empty-state">Loading posts...</div>
      ) : postList.length === 0 ? (
        <div className="empty-state">
          <p>No posts yet. Be the first to create one!</p>
        </div>
      ) : (
        <div className="posts-list">
          {postList.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              currentUser={currentUser}
              onDelete={handleDelete}
              useLocalDelete={previewMode}
            />
          ))}
        </div>
      )}
    </div>
  );

  const popularPosts = [...posts].sort(
    (a, b) => (b.voteScore || 0) - (a.voteScore || 0)
  );

  return (
    <BrowserRouter>

      <Navbar
        previewMode={previewMode}
        previewRole={role}
        onSwitchPreviewRole={setRole}
      />

      <div className="app-layout">
        <Sidebar
          onCreateCommunity={() => setShowCommunityModal(true)}
          refreshKey={communityRefreshKey}
          userId={communityUserId}
        />

        <main className="main-content">
          <Routes>
            <Route path="/" element={renderFeed(posts)} />
            <Route path="/popular" element={renderFeed(popularPosts)} />
            <Route
              path="/r/:name"
              element={
                <CommunityPage
                  userId={communityUserId}
                  token={token}
                  onMembershipChanged={handleCommunitiesChanged}
                />
              }
            />
           <Route
              path="/submit"
              element={
              <ProtectedRoute>
              <CreatePostPage
                 currentUser={currentUser}
                 previewMode={previewMode}
                 onLocalCreate={handleLocalCreate}
                onPostCreated={handlePostCreated}
               />
             </ProtectedRoute>
            }
         />
            <Route
            path="/posts/:id/edit"
            element={
             <ProtectedRoute>
             <EditPostPage
                 currentUser={currentUser}
                 previewMode={previewMode}
                 findLocalPost={findLocalPost}
                 onLocalUpdate={handleLocalUpdate}
                 onLocalDelete={handleDelete}
               />
            </ProtectedRoute>
            }
         />
            <Route
              path="/posts/:id"
              element={
                <PostDetail
                  currentUser={currentUser}
                  previewMode={previewMode}
                  findLocalPost={findLocalPost}
                  onDelete={handleDelete}
                />
              }
            />
            <Route
              path="/search"
              element={
                <SearchResultsPage
                  currentUser={currentUser}
                  onDeletePost={handleDelete}
                  previewMode={previewMode}
                  localPosts={posts}
                />
              }
            />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/u/:username" element={<ProfilePage />} />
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
