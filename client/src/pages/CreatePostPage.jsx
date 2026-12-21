import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Image as ImageIcon } from "lucide-react";
import { createPost } from "../services/postService";
import { getAllCommunities } from "../services/communityApi";
import { isHttpImageUrl, MAX_CONTENT_LENGTH, MAX_TITLE_LENGTH, validatePostFields } from "./postFields";
import "./PostForm.css";

export default function CreatePostPage({
  onPostsChanged,
  communityRefreshKey,
  onCreateCommunity,
}) {
  const navigate = useNavigate();
  const [communityRequest, setCommunityRequest] = useState(null);
  const [retry, setRetry] = useState(0);
  const [selectedCommunity, setSelectedCommunity] = useState("");
  const [activeTab, setActiveTab] = useState("text"); // "text" | "image"
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getAllCommunities(controller.signal).then(
      (list) => {
        if (!controller.signal.aborted) {
          setCommunityRequest({ communityRefreshKey, retry, list });
        }
      },
      (err) => {
        if (!controller.signal.aborted) {
          const message = err.response?.data?.message || "Could not load communities.";
          setCommunityRequest({ communityRefreshKey, retry, message });
        }
      },
    );

    return () => controller.abort();
  }, [communityRefreshKey, retry]);

  const loadingCommunities = communityRequest?.communityRefreshKey !== communityRefreshKey ||
    communityRequest?.retry !== retry;
  const communities = loadingCommunities ? [] : communityRequest.list ?? [];
  const communityError = loadingCommunities ? "" : communityRequest.message;
  const community = communities.some((item) => item._id === selectedCommunity)
    ? selectedCommunity
    : communities[0]?._id ?? "";

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || !community) return;

    const fields = {
      title: title.trim(),
      content: content.trim(),
      imageUrl: activeTab === "image" ? imageUrl.trim() : "",
    };
    const message = validatePostFields(fields);
    setError(message);
    if (message) return;

    setSubmitting(true);
    try {
      const { post } = await createPost({ ...fields, community });
      onPostsChanged();
      navigate(`/posts/${post._id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not publish post. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <section className="post-form-page">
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
            value={community}
            disabled={!community || submitting}
            onChange={(e) => setSelectedCommunity(e.target.value)}
          >
            {!community && (
              <option value="">{loadingCommunities ? "Loading communities..." : "No community selected"}</option>
            )}
            {communities.map((comm) => (
              <option key={comm._id} value={comm._id}>
                r/{comm.name}
              </option>
            ))}
          </select>
          {communityError && (
            <div className="post-form__error" role="alert">
              <p>{communityError}</p>
              <button type="button" className="post-form__btn post-form__btn--secondary"
                onClick={() => setRetry((value) => value + 1)}>
                Retry
              </button>
            </div>
          )}
          {!loadingCommunities && !communityError && !community && (
            <button type="button" className="post-form__btn post-form__btn--secondary" onClick={onCreateCommunity}>
              Create a community
            </button>
          )}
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
            {isHttpImageUrl(imageUrl.trim()) && (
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
            maxLength={MAX_CONTENT_LENGTH}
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
              disabled={submitting || !community || !title.trim()}
            >
              {submitting ? "Posting..." : "Post"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
