
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Calendar,
  Edit3,
  MessageCircle,
  MessageSquare,
  FileText,
  X,
  Upload,
  UserRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useChat } from "../context/ChatContext";
import {
  getUserProfile,
  updateUserProfile,
} from "../services/userService";
import PostCard from "../components/PostCard";

export default function ProfilePage({ onPostsChanged, postsRevision }) {
  const { username } = useParams();
  const { user: currentUser, updateUser } = useAuth();
  const { openChatWithUser } = useChat();

  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [activeTab, setActiveTab] = useState("posts");
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState("");

  const loading =
    loaded?.username !== username ||
    loaded?.postsRevision !== postsRevision;

  // Edit Profile state
  const [isEditing, setIsEditing] = useState(false);
  const [bioInput, setBioInput] = useState("");
  const [avatarInput, setAvatarInput] = useState("");
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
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

  // Generate and clean up the selected avatar preview.
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(avatarFile);
    setAvatarPreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [avatarFile]);

  const openEditModal = () => {
    setBioInput(profile?.bio || "");
    setAvatarInput(profile?.avatar || "");
    setAvatarFile(null);
    setSaveError("");
    setIsEditing(true);
  };

  // Validate the selected avatar before displaying its preview.
  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setSaveError("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setSaveError("Image size must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setSaveError("");
    setAvatarFile(file);
    setAvatarInput("");
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarInput("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const closeEditModal = () => {
    if (saving) return;

    setIsEditing(false);
    setSaveError("");
    setAvatarFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaveError("");
    setSaving(true);

    try {
      const data = await updateUserProfile({
        bio: bioInput,
        avatar: avatarInput,
        avatarFile,
      });

      setProfile((prev) => ({
        ...prev,
        bio: data.user.bio,
        avatar: data.user.avatar,
      }));

      updateUser(data.user);
      setIsEditing(false);
      setAvatarFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setSaveError(
        err.response?.data?.message || "Failed to update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          maxWidth: 740,
          margin: "40px auto",
          padding: 24,
          textAlign: "center",
          color: "#576f76",
          fontSize: 14,
        }}
      >
        Loading profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div
        style={{
          maxWidth: 740,
          margin: "30px auto",
          padding: "32px 20px",
          background: "#fff",
          border: "1px solid #e5ebee",
          borderRadius: 18,
          textAlign: "center",
        }}
      >
        <h3 style={{ margin: "0 0 8px", color: "#0f1a1c" }}>
          u/{username}
        </h3>
        <p style={{ margin: 0, color: "#b42318", fontSize: 14 }}>
          {error || "User not found."}
        </p>
      </div>
    );
  }

  const cakeDay = new Date(profile.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // The modal preview prioritizes the newly selected file.
  const displayedAvatar = avatarPreview || avatarInput;

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 740,
        margin: "24px auto",
        padding: "0 16px 40px",
        boxSizing: "border-box",
      }}
    >
      {/* Profile Header */}
      <section
        style={{
          background: "#fff",
          border: "1px solid #e5ebee",
          borderRadius: 18,
          padding: 24,
          marginBottom: 18,
          boxShadow: "0 2px 8px rgba(15, 26, 28, 0.03)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              minWidth: 0,
            }}
          >
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt={profile.username}
                style={{
                  width: 82,
                  height: 82,
                  flexShrink: 0,
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "3px solid #f1f3f4",
                  padding: 2,
                }}
              />
            ) : (
              <div
                style={{
                  width: 82,
                  height: 82,
                  flexShrink: 0,
                  borderRadius: "50%",
                  background: "#ff4500",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 30,
                  fontWeight: 700,
                }}
              >
                {profile.username[0].toUpperCase()}
              </div>
            )}

            <div style={{ minWidth: 0 }}>
              <h1
                style={{
                  margin: 0,
                  fontSize: 23,
                  fontWeight: 750,
                  color: "#0f1a1c",
                  overflowWrap: "anywhere",
                }}
              >
                u/{profile.username}
              </h1>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  marginTop: 7,
                  color: "#576f76",
                  fontSize: 13,
                }}
              >
                <Calendar size={14} />
                <span>Joined {cakeDay}</span>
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
                justifyContent: "center",
                gap: 8,
                padding: "10px 18px",
                borderRadius: 999,
                border: "1px solid #c7d2d9",
                background: "#fff",
                color: "#0f1a1c",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                transition: "0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#f6f7f8";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#fff";
              }}
            >
              <Edit3 size={15} />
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
                justifyContent: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 999,
                border: "none",
                background: "#ff4500",
                color: "#fff",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <MessageCircle size={15} />
              Chat
            </button>
          )}
        </div>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: "1px solid #f0f2f3",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: profile.bio ? "#0f1a1c" : "#8b9a9f",
              lineHeight: 1.7,
              overflowWrap: "anywhere",
            }}
          >
            {profile.bio || "No bio yet."}
          </p>
        </div>
      </section>

      {/* Posts and Comments Tabs */}
      <div
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 18,
          padding: 5,
          width: "fit-content",
          maxWidth: "100%",
          borderRadius: 999,
          background: "#eaedef",
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("posts")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            padding: "10px 18px",
            borderRadius: 999,
            border: "none",
            background: activeTab === "posts" ? "#fff" : "transparent",
            color: "#0f1a1c",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow:
              activeTab === "posts"
                ? "0 1px 4px rgba(15, 26, 28, 0.1)"
                : "none",
          }}
        >
          <FileText size={15} />
          Posts ({posts.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("comments")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            padding: "10px 18px",
            borderRadius: 999,
            border: "none",
            background: activeTab === "comments" ? "#fff" : "transparent",
            color: "#0f1a1c",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow:
              activeTab === "comments"
                ? "0 1px 4px rgba(15, 26, 28, 0.1)"
                : "none",
          }}
        >
          <MessageSquare size={15} />
          Comments ({comments.length})
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "posts" ? (
        posts.length === 0 ? (
          <div
            style={{
              background: "#fff",
              border: "1px solid #e5ebee",
              borderRadius: 16,
              padding: "34px 20px",
              textAlign: "center",
              color: "#576f76",
              fontSize: 14,
            }}
          >
            <FileText
              size={30}
              style={{ marginBottom: 10, color: "#a8b5ba" }}
            />
            <p style={{ margin: 0 }}>
              u/{profile.username} hasn&apos;t posted anything yet.
            </p>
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
        <div
          style={{
            background: "#fff",
            border: "1px solid #e5ebee",
            borderRadius: 16,
            padding: "34px 20px",
            textAlign: "center",
            color: "#576f76",
            fontSize: 14,
          }}
        >
          <MessageSquare
            size={30}
            style={{ marginBottom: 10, color: "#a8b5ba" }}
          />
          <p style={{ margin: 0 }}>
            u/{profile.username} hasn&apos;t commented on anything yet.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {comments.map((c) => (
            <div
              key={c._id}
              style={{
                background: "#fff",
                border: "1px solid #e5ebee",
                borderRadius: 14,
                padding: 18,
                transition: "border-color 0.2s ease",
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: "#576f76",
                  marginBottom: 9,
                }}
              >
                Commented on{" "}
                {c.post?._id ? (
                  <Link
                    to={`/posts/${c.post._id}`}
                    style={{
                      color: "#0045ac",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    {c.post.title || "a post"}
                  </Link>
                ) : (
                  <span>a deleted post</span>
                )}{" "}
                • {new Date(c.createdAt).toLocaleDateString()}
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: 14,
                  color: "#0f1a1c",
                  lineHeight: 1.6,
                  overflowWrap: "anywhere",
                }}
              >
                {c.content}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditing && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) closeEditModal();
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 26, 28, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 480,
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#fff",
              borderRadius: 20,
              padding: 24,
              border: "1px solid #e5ebee",
              boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
              boxSizing: "border-box",
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 22,
              }}
            >
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: 20,
                    color: "#0f1a1c",
                    fontWeight: 750,
                  }}
                >
                  Edit Profile
                </h3>
                <p
                  style={{
                    margin: "5px 0 0",
                    fontSize: 12,
                    color: "#8b9a9f",
                  }}
                >
                  Customize how others see you.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEditModal}
                disabled={saving}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  border: "none",
                  background: "#f1f3f4",
                  color: "#576f76",
                  cursor: saving ? "not-allowed" : "pointer",
                }}
              >
                <X size={19} />
              </button>
            </div>

            {saveError && (
              <div
                style={{
                  background: "#fff5f4",
                  border: "1px solid #fecdca",
                  color: "#b42318",
                  borderRadius: 12,
                  padding: "11px 14px",
                  fontSize: 13,
                  marginBottom: 16,
                }}
              >
                {saveError}
              </div>
            )}

            <form
              onSubmit={handleSaveProfile}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 18,
              }}
            >
              {/* Avatar Upload */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                }}
              >
                <label
                  style={{
                    color: "#0f1a1c",
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  Profile Picture
                </label>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    padding: 16,
                    border: "1.5px dashed #c7d2d9",
                    borderRadius: 14,
                    background: "#f8f9fa",
                  }}
                >
                  <div
                    style={{
                      width: 82,
                      height: 82,
                      flexShrink: 0,
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: "50%",
                      border: "2px solid #e5ebee",
                      background: "#ff4500",
                      color: "#fff",
                      fontSize: 28,
                      fontWeight: 700,
                    }}
                  >
                    {displayedAvatar ? (
                      <img
                        src={displayedAvatar}
                        alt="Avatar preview"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    ) : (
                      profile.username[0].toUpperCase()
                    )}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: 8,
                      minWidth: 0,
                      flex: 1,
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarChange}
                      style={{ display: "none" }}
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        padding: "10px 15px",
                        borderRadius: 999,
                        border: "1px solid #ff4500",
                        background: "#fff",
                        color: "#ff4500",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Upload size={15} />
                      Choose Image
                    </button>

                    <span
                      style={{
                        maxWidth: "100%",
                        overflow: "hidden",
                        color: "#576f76",
                        fontSize: 11,
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {avatarFile
                        ? avatarFile.name
                        : "JPG, PNG or WEBP · Max 5 MB"}
                    </span>

                    {(avatarFile || avatarInput) && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        style={{
                          padding: 0,
                          border: "none",
                          background: "transparent",
                          color: "#c0392b",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <X
                          size={12}
                          style={{
                            verticalAlign: "middle",
                            marginRight: 3,
                          }}
                        />
                        Remove picture
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Keep the existing avatar URL option */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  color: "#8b9a9f",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                <span style={{ flex: 1, height: 1, background: "#e5ebee" }} />
                OR USE IMAGE URL
                <span style={{ flex: 1, height: 1, background: "#e5ebee" }} />
              </div>

              <label
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  color: "#0f1a1c",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                Avatar Image URL
                <input
                  type="url"
                  value={avatarInput}
                  onChange={(e) => {
                    setAvatarInput(e.target.value);
                    setAvatarFile(null);

                    if (fileInputRef.current) {
                      fileInputRef.current.value = "";
                    }
                  }}
                  placeholder="https://example.com/avatar.png"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    border: "1px solid #c7d2d9",
                    borderRadius: 12,
                    padding: "12px 14px",
                    fontSize: 13,
                    outline: "none",
                    background: "#fff",
                    color: "#0f1a1c",
                  }}
                />
              </label>

              {/* Bio */}
              <label
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  color: "#0f1a1c",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                About you
                <textarea
                  rows={4}
                  maxLength={200}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder="Tell others a bit about yourself..."
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    border: "1px solid #c7d2d9",
                    borderRadius: 12,
                    padding: "12px 14px",
                    fontSize: 14,
                    lineHeight: 1.5,
                    resize: "vertical",
                    outline: "none",
                    fontFamily: "inherit",
                    color: "#0f1a1c",
                  }}
                />

                <span
                  style={{
                    alignSelf: "flex-end",
                    color: "#8b9a9f",
                    fontSize: 11,
                    fontWeight: 400,
                  }}
                >
                  {bioInput.length}/200 characters
                </span>
              </label>

              {/* Modal Actions */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                  marginTop: 2,
                  paddingTop: 16,
                  borderTop: "1px solid #f0f2f3",
                }}
              >
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={saving}
                  style={{
                    padding: "10px 18px",
                    borderRadius: 999,
                    border: "none",
                    background: "#eaedef",
                    color: "#0f1a1c",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: 125,
                    padding: "10px 18px",
                    borderRadius: 999,
                    border: "none",
                    background: "#ff4500",
                    color: "#fff",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: saving ? "not-allowed" : "pointer",
                    opacity: saving ? 0.7 : 1,
                  }}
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
