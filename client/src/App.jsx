import { useCallback, useState } from "react";
import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    useLocation,
    useParams,
} from "react-router-dom";

import PostFeed from "./components/PostFeed";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import CreateCommunityModal from "./components/CreateCommunityModal";
import ChatDrawer from "./components/chat/ChatDrawer";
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
import "./App.css";

// Protect routes that require authentication
function RequirePostSession({ children }) {
    const { isAuthenticated, loading } = useAuth();
    const { pathname } = useLocation();

    if (loading) {
        return (
            <div className="empty-state" role="status">
                Checking your session...
            </div>
        );
    }

    if (!isAuthenticated) {
        return (
            <Navigate
                to="/login"
                replace
                state={{ returnTo: pathname }}
            />
        );
    }

    return children;
}

// Handle post routes using the post ID
function PostRoute({ component: Component, ...props }) {
    const { id } = useParams();

    return <Component key={id} {...props} />;
}

// Controls Navbar and Sidebar visibility
function AppLayout({
    children,
    onCreateCommunity,
    refreshKey,
    userId,
}) {
    const { pathname } = useLocation();

    const isAuthPage =
        pathname === "/login" || pathname === "/register";

    return (
        <>
            {/* Hide the full Navbar on Login and Register */}
            {!isAuthPage && <Navbar />}

            <div
                className={`app-layout ${
                    isAuthPage ? "app-layout--auth" : ""
                }`}
            >
                {/* Sidebar stays available on every page */}
                <Sidebar
                    onCreateCommunity={onCreateCommunity}
                    refreshKey={refreshKey}
                    userId={userId}
                    authMode={isAuthPage}
                />

                <main
                    className={`main-content ${
                        isAuthPage ? "main-content--auth" : ""
                    }`}
                >
                    {children}
                </main>
            </div>
        </>
    );
}

// Main application content
function AppContent() {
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

    // Guests cannot open the Create Community modal
    const openCommunityModal = () => {
        if (!isAuthenticated) return;

        setShowCommunityModal(true);
    };

    const postProps = {
        currentUser,
        onPostsChanged: handlePostsChanged,
    };

    const feedProps = {
        ...postProps,
        postsRevision,
    };

    return (
        <>
            <AppLayout
                onCreateCommunity={openCommunityModal}
                refreshKey={communityRefreshKey}
                userId={currentUser?._id ?? currentUser?.id}
            >
                <Routes>
                    {/* Global feeds */}
                    <Route
                        path="/"
                        element={<PostFeed {...feedProps} />}
                    />
                    <Route
                        path="/popular"
                        element={<PostFeed {...feedProps} globalSort="top" />}
                    />

                    {/* Community */}
                    <Route
                        path="/r/:name"
                        element={
                            <CommunityPage
                                {...feedProps}
                                token={token}
                                onMembershipChanged={
                                    handleCommunitiesChanged
                                }
                            />
                        }
                    />

                    {/* Create Post */}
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

                    {/* Edit Post */}
                    <Route
                        path="/posts/:id/edit"
                        element={
                            <RequirePostSession>
                                <PostRoute
                                    component={EditPostPage}
                                    {...postProps}
                                />
                            </RequirePostSession>
                        }
                    />

                    {/* Post Details */}
                    <Route
                        path="/posts/:id"
                        element={
                            <PostRoute
                                component={PostDetail}
                                currentUser={currentUser}
                                onDelete={handlePostsChanged}
                            />
                        }
                    />

                    {/* Search */}
                    <Route
                        path="/search"
                        element={
                            <SearchResultsPage {...feedProps} />
                        }
                    />

                    {/* Authentication */}
                    <Route
                        path="/login"
                        element={<LoginPage />}
                    />

                    <Route
                        path="/register"
                        element={<RegisterPage />}
                    />

                    {/* Profile */}
                    <Route
                        path="/u/:username"
                        element={
                            <ProfilePage
                                onPostsChanged={handlePostsChanged}
                                postsRevision={postsRevision}
                            />
                        }
                    />
                </Routes>
            </AppLayout>

            {/* Create Community Modal - authenticated users only */}
            {isAuthenticated && showCommunityModal && (
                <CreateCommunityModal
                    onClose={() => setShowCommunityModal(false)}
                    onCreated={handleCommunitiesChanged}
                    token={token}
                />
            )}

            {/* Global floating Live Chat Drawer — keyed by authenticated user so drafts/UI fully reset across accounts */}
            <ChatDrawer key={currentUser?._id || currentUser?.id || "guest"} />
        </>
    );
}

// App entry point
export default function App() {
    return (
        <ChatProvider>
            <BrowserRouter>
                <AppContent />
            </BrowserRouter>
        </ChatProvider>
    );
}
