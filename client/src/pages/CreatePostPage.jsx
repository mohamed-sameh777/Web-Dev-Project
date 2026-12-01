import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Image as ImageIcon } from "lucide-react";
import { createPost, getCommunities } from "../services/postService";
import "./PostForm.css";

const MAX_TITLE_LENGTH = 300;

// Fallback communities shown while Member 2's Community API returns stub data
const FALLBACK_COMMUNITIES = [
  { _id: "webdev", name: "webdev" },
  { _id: "reactjs", name: "reactjs" },
  { _id: "javascript", name: "javascript" },
];

export default function CreatePostPage({
  currentUser = null,
  previewMode = false,
  onLocalCreate = null,
  onPostCreated = null,
}) {
  const navigate = useNavigate();

  const [communities, setCommunities] = useState(FALLBACK_COMMUNITIES);
  const [selectedCommunity, setSelectedCommunity] = useState(
    FALLBACK_COMMUNITIES[0].name
  );
  const [activeTab, setActiveTab] = useState("text"); // "text" | "image"
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Load real communities from Member 2's GET /api/communities endpoint
  useEffect(() => {
    let cancelled = false;

    async function loadCommunities() {
      try {
        const list = await getCommunities();
        if (!cancelled && list.length > 0) {
          setCommunities(list);
          setSelectedCommunity(list[0]._id || list[0].name);
        }
      } catch {
        // Keep fallback options if backend/DB isn't running yet
      }
    }

    loadCommunities();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    const trimmedImageUrl = activeTab === "image" ? imageUrl.trim() : "";

    if (!currentUser) {
      setError("Please log in (or switch from Guest role) before creating a post.");
      return;
    }
    if (!selectedCommunity) {
      setError("Please choose a community.");
      return;
    }
    if (!trimmedTitle) {
      setError("Post title is required.");
      return;
    }
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      setError(`Title cannot exceed ${MAX_TITLE_LENGTH} characters.`);
      return;
    }
    if (
      trimmedImageUrl &&
      !trimmedImageUrl.startsWith("http://") &&
      !trimmedImageUrl.startsWith("https://")
    ) {
      setError("Image URL must start with http:// or https://");
      return;
    }

    setSubmitting(true);
    try {
      if (previewMode && onLocalCreate) {
        const chosen = communities.find(
          (c) => c._id === selectedCommunity || c.name === selectedCommunity
        );
        onLocalCreate({
          title: trimmedTitle,
          content: trimmedContent,
          imageUrl: trimmedImageUrl,
          communityName: chosen?.name || selectedCommunity,
        });
        navigate("/");
        return;
      }

      const result = await createPost({
        title: trimmedTitle,
        content: trimmedContent,
        imageUrl: trimmedImageUrl,
        community: selectedCommunity,
      });
      if (result?.post && onPostCreated) {
        onPostCreated(result.post);
      }

      const createdId = result?.post?._id;
      navigate(createdId ? `/posts/${createdId}` : "/");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not publish post. Make sure the backend and MongoDB are running."
      );
      setSubmitting(false);
    }
  };

  return (
    <main className="post-form-page">
      <div className="post-form-page__header">
        <h1 className="post-form-page__title">Create post</h1>
        <Link to="/" className="post-form-page__back">
          <ArrowLeft size={16} />
          <span>Back to posts</span>
        </Link>
      </div>

      <form className="post-form-card" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="post-form__error" role="alert">
            {error}
          </div>
        )}

        {/* Community Picker */}
        <div className="post-form__group">
          <label htmlFor="community-select" className="post-form__label">
            Choose a community
          </label>
          <select
            id="community-select"
            className="post-form__select"
            value={selectedCommunity}
            onChange={(e) => setSelectedCommunity(e.target.value)}
          >
            {communities.map((comm) => (
              <option key={comm._id || comm.name} value={comm._id || comm.name}>
                r/{comm.name}
              </option>
            ))}
          </select>
        </div>

        {/* Reddit-style Composer Tabs */}
        <div className="post-form__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "text"}
            className={`post-form__tab ${
              activeTab === "text" ? "post-form__tab--active" : ""
            }`}
            onClick={() => setActiveTab("text")}
          >
            <FileText size={16} />
            <span>Text</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "image"}
            className={`post-form__tab ${
              activeTab === "image" ? "post-form__tab--active" : ""
            }`}
            onClick={() => setActiveTab("image")}
          >
            <ImageIcon size={16} />
            <span>Image URL</span>
          </button>
        </div>

        {/* Title Input with Live Character Counter */}
        <div className="post-form__group">
          <div className="post-form__label-row">
            <label htmlFor="post-title" className="post-form__label">
              Title *
            </label>
            <span
              className={`post-form__counter ${
                title.length >= MAX_TITLE_LENGTH ? "post-form__counter--limit" : ""
              }`}
            >
              {title.length}/{MAX_TITLE_LENGTH}
            </span>
          </div>
          <input
            id="post-title"
            type="text"
            className="post-form__input"
            placeholder="An interesting title..."
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        {/* Optional Image URL Field */}
        {activeTab === "image" && (
          <div className="post-form__group">
            <label htmlFor="post-image" className="post-form__label">
              Image URL
            </label>
            <input
              id="post-image"
              type="url"
              className="post-form__input"
              placeholder="https://example.com/photo.png"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            {imageUrl.trim().startsWith("http") && (
              <div className="post-form__preview">
                <img src={imageUrl.trim()} alt="Post preview" />
              </div>
            )}
          </div>
        )}

        {/* Body Textarea */}
        <div className="post-form__group">
          <label htmlFor="post-content" className="post-form__label">
            Body text (optional)
          </label>
          <textarea
            id="post-content"
            className="post-form__textarea"
            placeholder="Share details, code snippets, or questions..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>

        {/* Submit & Cancel Actions */}
        <div className="post-form__footer">
          <div className="post-form__footer-right">
            <Link to="/" className="post-form__btn post-form__btn--secondary">
              Cancel
            </Link>
            <button
              type="submit"
              className="post-form__btn post-form__btn--primary"
              disabled={submitting || !title.trim()}
            >
              {submitting ? "Posting..." : "Post"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
