
import { useState } from "react";

import {
    BrowserRouter,
    Routes,
    Route,
} from "react-router-dom";

import Sidebar from "./components/Sidebar";
import CreateCommunityModal from "./components/CreateCommunityModal";
import CommunityPage from "./pages/CommunityPage";

export default function App() {
    const [showModal, setShowModal] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);

    const handleCommunitiesChanged = () => {
        setRefreshKey((previous) => previous + 1);
    };

    return (
        <BrowserRouter>
            <div className="app-layout">

                <Sidebar
                    onCreateCommunity={() => setShowModal(true)}
                    refreshKey={refreshKey}
                />

                <main className="main-content">

                    <Routes>

                        <Route
                            path="/"
                            element={<h1>Home Feed</h1>}
                        />

                        <Route
                            path="/popular"
                            element={<h1>Popular Feed</h1>}
                        />

                        <Route
                            path="/r/:name"
                            element={
                                <CommunityPage
                                    onMembershipChanged={
                                        handleCommunitiesChanged
                                    }
                                />
                            }
                        />

                    </Routes>

                </main>

                {showModal && (
                    <CreateCommunityModal
                        onClose={() => setShowModal(false)}
                        onCreated={handleCommunitiesChanged}
                    />
                )}

            </div>
        </BrowserRouter>
    );
}
