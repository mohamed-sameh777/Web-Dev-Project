import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes, useParams } from "react-router-dom";
import { Plus, ArrowLeft } from "lucide-react";
import PostCard from "./components/PostCard";
import SearchBar from "./components/SearchBar";
import CreatePostPage from "./pages/CreatePostPage";
import EditPostPage from "./pages/EditPostPage";
import SearchResultsPage from "./pages/SearchResultsPage";
import { getPostById, getPosts } from "./services/postService";
import "./App.css";

// Sample users for testing Edit (Author only) and Delete (Author or Community Mod)
// before Member 1 finishes Login / AuthContext.
const DEMO_USERS = {
  author: { _id: "65f000000000000000000001", username: "student_m3" },
  moderator: { _id: "65f000000000000000000002", username: "mod_loay" },
  guest: null,
};

// Starter posts shown only when MongoDB isn't connected yet so you can test
// PostCard, Create, Edit, and Delete immediately in your browser.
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

// Temporary detail view so clicking a PostCard title works before Member 6 merges Post Detail + Comments
function TemporaryPostDetail({ currentUser, previewMode, findLocalPost, onDelete }) {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const fetched = previewMode ? findLocalPost(id) : await getPostById(id);
        if (!cancelled) {
          setPost(fetched || null);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setPost(null);
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, previewMode, findLocalPost]);

  return (
    <main className="feed-shell">
      <div style={{ marginBottom: "12px" }}>
        <Link to="/" className="post-form-page__back">
          <ArrowLeft size={16} />
          <span>Back to posts</span>
        </Link>
      </div>

      {loading && <div className="empty-state">Loading post...</div>}
      {!loading && !post && <div className="empty-state">Post not found.</div>}
      {!loading && post && (
        <>
          <PostCard
            post={post}
            currentUser={currentUser}
            onDelete={onDelete}
            isDetail
            useLocalDelete={previewMode}
          />
          <div className="detail-placeholder">
            <strong>Comments & AI Summary slot (Member 6):</strong> Nested
            comment threads and the Generative AI Summary button will mount right
            below this PostCard.
          </div>
        </>
      )}
    </main>
  );
}

export default function App() {
  const [role, setRole] = useState("author");
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);

  const currentUser = DEMO_USERS[role];

  // Try loading live posts from Express + MongoDB; fall back cleanly to
  // interactive preview data while MongoDB .env isn't connected yet.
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

  return (
    <BrowserRouter>
      {/* Temporary Member 3 header — Member 1 will replace this with <Navbar /> */}
      <header className="app-header">
        <div className="app-header__inner">
          <Link to="/" className="app-header__brand">
            <span className="app-header__logo">r/</span>
            <span>reddit clone</span>
          </Link>

          <SearchBar />

          <div className="app-header__right">
            {previewMode && (
              <div className="role-switcher" aria-label="Preview user role">
                {["author", "moderator", "guest"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`role-switcher__btn ${
                      role === key ? "role-switcher__btn--active" : ""
                    }`}
                    onClick={() => setRole(key)}
                  >
                    {key === "author"
                      ? "Author (u/student_m3)"
                      : key === "moderator"
                      ? "Mod (u/mod_loay)"
                      : "Guest"}
                  </button>
                ))}
              </div>
            )}

            <Link to="/submit" className="create-post-btn">
              <Plus size={16} />
              <span>Create Post</span>
            </Link>
          </div>
        </div>
      </header>

      <Routes>
        <Route
          path="/"
          element={
            <main className="feed-shell">
              {previewMode && (
                <div className="preview-banner">
                  <strong>Interactive Preview Mode:</strong> MongoDB isn&apos;t
                  connected yet, so you&apos;re testing Member 3&apos;s UI with
                  local sample posts. Once your team adds <code>server/.env</code>{" "}
                  and connects MongoDB, this page automatically switches to live
                  database data.
                </div>
              )}

              {loading ? (
                <div className="empty-state">Loading posts...</div>
              ) : posts.length === 0 ? (
                <div className="empty-state">
                  <p>No posts yet. Be the first to create one!</p>
                </div>
              ) : (
                <div className="posts-list">
                  {posts.map((post) => (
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
            </main>
          }
        />

        <Route
          path="/submit"
          element={
            <CreatePostPage
              currentUser={currentUser}
              previewMode={previewMode}
              onLocalCreate={handleLocalCreate}
            />
          }
        />

        <Route
          path="/posts/:id/edit"
          element={
            <EditPostPage
              currentUser={currentUser}
              previewMode={previewMode}
              findLocalPost={findLocalPost}
              onLocalUpdate={handleLocalUpdate}
              onLocalDelete={handleDelete}
            />
          }
        />

        <Route
          path="/posts/:id"
          element={
            <TemporaryPostDetail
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
      </Routes>
    </BrowserRouter>
  );
}
