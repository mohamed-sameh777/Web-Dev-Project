import { useCallback, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import PostFeed from "./components/PostFeed";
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
import { ChatProvider } from "./context/ChatContext";
import ChatDrawer from "./components/chat/ChatDrawer";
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
    <ChatProvider>
      <BrowserRouter>
        <Navbar />

      <div className="app-layout">
        <Sidebar
          onCreateCommunity={openCommunityModal}
          refreshKey={communityRefreshKey}
          userId={currentUser?._id ?? currentUser?.id}
        />

        <main className="main-content">
          <Routes>
            <Route path="/" element={<PostFeed key="home" {...feedProps} />} />
            <Route path="/popular" element={<PostFeed key="popular" {...feedProps} initialSort="top" />} />
            <Route
              path="/r/:name"
              element={
                <CommunityPage
                  {...feedProps}
                  token={token}
                  onMembershipChanged={handleCommunitiesChanged}
                />
              }
            />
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

      <ChatDrawer />
      </BrowserRouter>
    </ChatProvider>
  );
}