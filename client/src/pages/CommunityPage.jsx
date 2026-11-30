import { TEST_USER_ID } from "../services/devIdentity";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
    CalendarDays,
    Users,
    ShieldCheck,
    FileText,
} from "lucide-react";

import {
    getCommunityByName,
    joinCommunity,
    leaveCommunity,
} from "../services/communityApi";

import "./CommunityPage.css";

export default function CommunityPage({
    onMembershipChanged,
}) {
    const { name } = useParams();

    return (
        <CommunityDetails
            key={name}
            name={name}
            onMembershipChanged={onMembershipChanged}
        />
    );
}

function CommunityDetails({
    name,
    onMembershipChanged,
}) {
    const [community, setCommunity] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [updating, setUpdating] = useState(false);

    const userId = TEST_USER_ID;

    // Fetch community details from MongoDB through the API
    useEffect(() => {
        const controller = new AbortController();

        getCommunityByName(name, controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) {
                    setCommunity(data);
                }
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setError(
                        err.response?.data?.message ||
                        "Failed to load community."
                    );
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [name]);

    const members = community?.members || [];
    const moderators = community?.moderators || [];

    // Determine current user's membership
    const isMember =
        Boolean(userId) &&
        members.some(
            (id) => String(id) === String(userId)
        );

    // Determine current user's moderator status
    const isModerator =
        Boolean(userId) &&
        (
            String(community?.creator) === String(userId) ||
            moderators.some(
                (id) => String(id) === String(userId)
            )
        );

    // Handle joining and leaving
    const handleMembership = async () => {
        if (!userId || updating || !community) return;

        // Temporary policy: moderators cannot leave
        // until moderator transfer/removal is implemented.
        if (isMember && isModerator) return;

        setActionError("");
        setUpdating(true);

        try {
            const updatedCommunity = isMember
                ? await leaveCommunity(community.name)
                : await joinCommunity(community.name);

            setCommunity(updatedCommunity);
            onMembershipChanged?.();

        } catch (err) {
            setActionError(
                err.response?.data?.message ||
                "Failed to update membership."
            );
        } finally {
            setUpdating(false);
        }
    };

    if (loading) {
        return (
            <div className="community-page-message">
                Loading community...
            </div>
        );
    }

    if (error || !community) {
        return (
            <div className="community-page-error" role="alert">
                {error || "Community not found."}
            </div>
        );
    }

    const createdDate = community.createdAt
        ? new Date(community.createdAt).toLocaleDateString(
            "en-US",
            {
                year: "numeric",
                month: "short",
                day: "numeric",
            }
        )
        : "Unknown";

    return (
        <div className="community-page">

            {/* Community banner */}
            <div className="community-banner" />

            {/* Community header */}
            <header className="community-header">

                <div className="community-header-avatar">
                    r/
                </div>

                <div className="community-header-name">
                    <h1>r/{community.name}</h1>

                    {isModerator && (
                        <span className="community-moderator-label">
                            <ShieldCheck size={16} />
                            Moderator
                        </span>
                    )}
                </div>

                <button
                    type="button"
                    className={`community-membership-button ${
                        isMember ? "joined" : ""
                    }`}
                    onClick={handleMembership}
                    disabled={
                        updating ||
                        !userId ||
                        (isMember && isModerator)
                    }
                    title={
                        isMember && isModerator
                            ? "Moderators cannot leave yet"
                            : ""
                    }
                >
                    {updating
                        ? "Updating..."
                        : isMember
                            ? isModerator
                                ? "Joined"
                                : "Leave"
                            : "Join"}
                </button>

            </header>

            {import.meta.env.DEV && (
                <p className="community-dev-note">
                    Local development: using a temporary test user.
                </p>
            )}

            {actionError && (
                <p className="community-page-error" role="alert">
                    {actionError}
                </p>
            )}

            <div className="community-content-grid">

                {/* Community feed - Member 4 integration */}
                <section className="community-feed">

                    <div className="community-empty-feed">
                        <FileText size={38} />

                        <h3>Community posts</h3>

                        <p>
                            Community feed integration coming soon.
                        </p>
                    </div>

                </section>

                {/* About community */}
                <aside className="community-about">

                    <h3>r/{community.name}</h3>

                    <p className="community-description">
                        {community.description ||
                            "No description available."}
                    </p>

                    <div className="community-about-row">
                        <CalendarDays size={18} />

                        <span>
                            Created {createdDate}
                        </span>
                    </div>

                    <hr />

                    <div className="community-statistics">

                        <div>
                            <Users size={20} />

                            <strong>
                                {members.length}
                            </strong>

                            <span>Members</span>
                        </div>

                        <div>
                            <ShieldCheck size={20} />

                            <strong>
                                {new Set([
                                    ...moderators.map(String),
                                    String(community.creator),
                                ]).size}
                            </strong>

                            <span>Moderators</span>
                        </div>

                    </div>

                    {isModerator && (
                        <>
                            <hr />

                            <div className="community-mod-info">
                                <ShieldCheck size={18} />

                                You are a moderator of this community.
                            </div>
                        </>
                    )}

                </aside>

            </div>

        </div>
    );
}
