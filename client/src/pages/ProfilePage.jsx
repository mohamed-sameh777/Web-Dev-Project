import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Calendar, Edit3, MessageCircle, MessageSquare, FileText, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useChat } from "../context/ChatContext";
import { getUserProfile, updateUserProfile } from "../services/userService";
import PostCard from "../components/PostCard";

export default function ProfilePage({ onPostsChanged, postsRevision }) {
  const { username } = useParams();
  const { user: currentUser, updateUser } = useAuth();
  const { openChatWithUser } = useChat();

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [activeTab, setActiveTab] = useState("posts");
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState("");

  const loading = loaded?.username !== username || loaded?.postsRevision !== postsRevision;

  // Edit Profile modal state
  const [isEditing, setIsEditing] = useState(false);
  const [bioInput, setBioInput] = useState("");
  const [avatarInput, setAvatarInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const isOwner =
    currentUser &&
    profile &&
    currentUser.username.toLowerCase() === profile.username.toLowerCase();

  useEffect(() => {
    let isMounted = true;

    getUserProfile(username)
      .then((data) => {
        if (!isMounted) return;
        setProfile(data.user);
        setPosts(data.posts || []);
        setComments(data.comments || []);
        setError("");
      })
      .catch((err) => {
        if (!isMounted) return;
        setProfile(null);
        setError(err.response?.data?.message || "User not found.");
      })
      .finally(() => {
        if (isMounted) setLoaded({ username, postsRevision });
      });

    return () => {
      isMounted = false;
    };
  }, [username, postsRevision]);

  const openEditModal = () => {
    setBioInput(profile?.bio || "");
    setAvatarInput(profile?.avatar || "");
    setSaveError("");
    setIsEditing(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaveError("");
    setSaving(true);
    try {
      const data = await updateUserProfile({ bio: bioInput, avatar: avatarInput });
      setProfile((prev) => ({ ...prev, bio: data.user.bio, avatar: data.user.avatar }));
      updateUser(data.user);
      setIsEditing(false);
    } catch (err) {
      setSaveError(err.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 740, margin: "24px auto", padding: 24, textAlign: "center", color: "#576f76" }}>
        Loading profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div style={{ maxWidth: 740, margin: "24px auto", background: "#fff", border: "1px solid #e5ebee", borderRadius: 16, padding: 28, textAlign: "center" }}>
        <h3 style={{ margin: "0 0 8px", color: "#0f1a1c" }}>u/{username}</h3>
        <p style={{ margin: 0, color: "#b42318", fontSize: 14 }}>{error || "User not found."}</p>
      </div>
    );
  }

  const cakeDay = new Date(profile.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div style={{ maxWidth: 740, margin: "20px auto", padding: "0 16px" }}>
      {/* Profile Header Card */}
      <div style={{ background: "#fff", border: "1px solid #e5ebee", borderRadius: 16, padding: 24, marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt={profile.username}
                style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "2px solid #e5ebee" }}
              />
            ) : (
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: "50%",
                  background: "#ff4500",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 28,
                  fontWeight: 700,
                }}
              >
                {profile.username[0].toUpperCase()}
              </div>
            )}

            <div>
              <h1 style={{ margin: 0, fontSize: 22, color: "#0f1a1c" }}>u/{profile.username}</h1>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, fontSize: 13, color: "#576f76" }}>
                <Calendar size={14} />
                <span>Cake day: {cakeDay}</span>
              </div>
            </div>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={openEditModal}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                borderRadius: 999,
                border: "1px solid #c7d2d9",
                background: "#fff",
                color: "#0f1a1c",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Edit3 size={14} />
              Edit Profile
            </button>
          )}

          {currentUser && !isOwner && (
            <button
              type="button"
              onClick={() => openChatWithUser(profile._id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                borderRadius: 999,
                border: "none",
                background: "#ff4500",
                color: "#fff",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <MessageCircle size={14} />
              Chat
            </button>
          )}
        </div>

        <p style={{ margin: "16px 0 0", fontSize: 14, color: profile.bio ? "#0f1a1c" : "#576f76", lineHeight: 1.5 }}>
          {profile.bio || "No bio yet."}
        </p>
      </div>

      {/* Tabs: Posts vs Comments */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => setActiveTab("posts")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 18px",
            borderRadius: 999,
            border: "none",
            background: activeTab === "posts" ? "#0f1a1c" : "#eaedef",
            color: activeTab === "posts" ? "#fff" : "#0f1a1c",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <FileText size={14} />
          Posts ({posts.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("comments")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 18px",
            borderRadius: 999,
            border: "none",
            background: activeTab === "comments" ? "#0f1a1c" : "#eaedef",
            color: activeTab === "comments" ? "#fff" : "#0f1a1c",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <MessageSquare size={14} />
          Comments ({comments.length})
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "posts" ? (
        posts.length === 0 ? (
          <div style={{ background: "#fff", border: "1px solid #e5ebee", borderRadius: 16, padding: 24, textAlign: "center", color: "#576f76", fontSize: 14 }}>
            u/{profile.username} hasn&apos;t posted anything yet.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {posts.map((post) => (
              <PostCard
                key={post._id}
                post={post}
                currentUser={currentUser}
                onDelete={onPostsChanged}
              />
            ))}
          </div>
        )
      ) : comments.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #e5ebee", borderRadius: 16, padding: 24, textAlign: "center", color: "#576f76", fontSize: 14 }}>
          u/{profile.username} hasn&apos;t commented on anything yet.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {comments.map((c) => (
            <div
              key={c._id}
              style={{ background: "#fff", border: "1px solid #e5ebee", borderRadius: 14, padding: 16 }}
            >
              <div style={{ fontSize: 12, color: "#576f76", marginBottom: 6 }}>
                Commented on{" "}
                {c.post?._id ? (
                  <Link to={`/posts/${c.post._id}`} style={{ color: "#0045ac", fontWeight: 600, textDecoration: "none" }}>
                    {c.post.title || "a post"}
                  </Link>
                ) : (
                  <span>a deleted post</span>
                )}{" "}
                • {new Date(c.createdAt).toLocaleDateString()}
              </div>
              <p style={{ margin: 0, fontSize: 14, color: "#0f1a1c" }}>{c.content}</p>
            </div>
          ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditing && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 26, 28, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div style={{ width: "100%", maxWidth: 440, background: "#fff", borderRadius: 16, padding: 24, border: "1px solid #e5ebee" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 18, color: "#0f1a1c" }}>Edit Profile</h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#576f76" }}
              >
                <X size={20} />
              </button>
            </div>

            {saveError && (
              <div style={{ background: "#fff5f4", border: "1px solid #fecdca", color: "#b42318", borderRadius: 12, padding: "10px 14px", fontSize: 13, marginBottom: 14 }}>
                {saveError}
              </div>
            )}

            <form onSubmit={handleSaveProfile} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 600, color: "#0f1a1c" }}>
                Avatar Image URL
                <input
                  type="url"
                  value={avatarInput}
                  onChange={(e) => setAvatarInput(e.target.value)}
                  placeholder="https://example.com/avatar.png"
                  style={{ border: "1px solid #c7d2d9", borderRadius: 12, padding: "10px 14px", fontSize: 14 }}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 600, color: "#0f1a1c" }}>
                Bio ({bioInput.length}/200)
                <textarea
                  rows={3}
                  maxLength={200}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder="Tell others a bit about yourself..."
                  style={{ border: "1px solid #c7d2d9", borderRadius: 12, padding: "10px 14px", fontSize: 14, resize: "vertical" }}
                />
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  style={{ padding: "9px 16px", borderRadius: 999, border: "none", background: "#eaedef", color: "#0f1a1c", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ padding: "9px 18px", borderRadius: 999, border: "none", background: "#ff4500", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", opacity: saving ? 0.7 : 1 }}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
