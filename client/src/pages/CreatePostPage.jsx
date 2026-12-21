
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  Upload,
  X,
} from "lucide-react";
import { createPost } from "../services/postService";
import { getAllCommunities } from "../services/communityApi";
import {
  isHttpImageUrl,
  MAX_CONTENT_LENGTH,
  MAX_TITLE_LENGTH,
  validatePostFields,
} from "./postFields";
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

  const [activeTab, setActiveTab] = useState("text");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  // NEW: Store the selected image file
  const [imageFile, setImageFile] = useState(null);

  // NEW: Store the local image preview URL
  const [imagePreview, setImagePreview] = useState("");

  // NEW: Access the file input to reset it when removing an image
  const fileInputRef = useRef(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // NEW: Create and clean up the local image preview URL
  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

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
          const message =
            err.response?.data?.message ||
            "Could not load communities.";

          setCommunityRequest({ communityRefreshKey, retry, message });
        }
      }
    );

    return () => controller.abort();
  }, [communityRefreshKey, retry]);

  const loadingCommunities =
    communityRequest?.communityRefreshKey !== communityRefreshKey ||
    communityRequest?.retry !== retry;

  const communities = loadingCommunities
    ? []
    : communityRequest.list ?? [];

  const communityError = loadingCommunities
    ? ""
    : communityRequest.message;

  const community = communities.some(
    (item) => item._id === selectedCommunity
  )
    ? selectedCommunity
    : communities[0]?._id ?? "";

  // NEW: Handle selecting an image from the device
  const handleImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setImageFile(file);

    // Clear the URL when a local image is selected
    setImageUrl("");
  };

  // NEW: Remove the selected image and reset the file input
  const removeSelectedImage = () => {
    setImageFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting || !community) return;

    const fields = {
      title: title.trim(),
      content: content.trim(),
      imageUrl:
        activeTab === "image" && !imageFile
          ? imageUrl.trim()
          : "",
    };

    const message = validatePostFields(fields);

    setError(message);

    if (message) return;

    setSubmitting(true);

    try {
      let postData;

      // NEW: Send FormData when a local image is selected
      if (activeTab === "image" && imageFile) {
        postData = new FormData();

        postData.append("title", fields.title);
        postData.append("content", fields.content);
        postData.append("community", community);
        postData.append("image", imageFile);
      } else {
        // Keep the existing JSON request for text and image URL posts
        postData = {
          ...fields,
          community,
        };
      }

      const { post } = await createPost(postData);

      onPostsChanged();
      navigate(`/posts/${post._id}`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not publish post. Please try again."
      );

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

      <form
        className="post-form-card"
        onSubmit={handleSubmit}
        noValidate
      >
        {error && (
          <div className="post-form__error" role="alert">
            {error}
          </div>
        )}

        {/* Community Picker */}
        <div className="post-form__group">
          <label
            htmlFor="community-select"
            className="post-form__label"
          >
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
              <option value="">
                {loadingCommunities
                  ? "Loading communities..."
                  : "No community selected"}
              </option>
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

              <button
                type="button"
                className="post-form__btn post-form__btn--secondary"
                onClick={() => setRetry((value) => value + 1)}
              >
                Retry
              </button>
            </div>
          )}

          {!loadingCommunities && !communityError && !community && (
            <button
              type="button"
              className="post-form__btn post-form__btn--secondary"
              onClick={onCreateCommunity}
            >
              Create a community
            </button>
          )}
        </div>

        {/* Composer Tabs */}
        <div className="post-form__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "text"}
            className={`post-form__tab ${
              activeTab === "text"
                ? "post-form__tab--active"
                : ""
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
              activeTab === "image"
                ? "post-form__tab--active"
                : ""
            }`}
            onClick={() => setActiveTab("image")}
          >
            <ImageIcon size={16} />
            <span>Image</span>
          </button>
        </div>

        {/* Title */}
        <div className="post-form__group">
          <div className="post-form__label-row">
            <label
              htmlFor="post-title"
              className="post-form__label"
            >
              Title *
            </label>

            <span
              className={`post-form__counter ${
                title.length >= MAX_TITLE_LENGTH
                  ? "post-form__counter--limit"
                  : ""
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

        {/* NEW: Custom image upload and preview UI */}
        {activeTab === "image" && (
          <div className="post-form__group">
            <label className="post-form__label">
              Add an image
            </label>

            {/* NEW: Custom upload area instead of the default file input */}
            <div className="post-form__upload-box">
              <input
                ref={fileInputRef}
                id="post-image-file"
                type="file"
                accept="image/*"
                className="post-form__file-input"
                onChange={handleImageChange}
                disabled={submitting}
              />

              <label
                htmlFor="post-image-file"
                className="post-form__upload-button"
              >
                <Upload size={19} />
                <span>Choose a file</span>
              </label>

              <span className="post-form__upload-hint">
                PNG, JPG or WEBP · Maximum 5 MB
              </span>
            </div>

            {/* NEW: Cleaner preview card with a small remove icon */}
            {imagePreview && (
              <div className="post-form__image-card">
                <img
                  src={imagePreview}
                  alt="Selected post"
                />

                <div className="post-form__image-info">
                  <span className="post-form__image-name">
                    {imageFile?.name}
                  </span>

                  <button
                    type="button"
                    className="post-form__remove-image"
                    onClick={removeSelectedImage}
                    disabled={submitting}
                    aria-label="Remove image"
                    title="Remove image"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>
            )}

            {/* NEW: Divider between file upload and image URL */}
            <div className="post-form__url-divider">
              <span>OR</span>
            </div>

            <label
              htmlFor="post-image-url"
              className="post-form__label"
            >
              Add image URL
            </label>

            <input
              id="post-image-url"
              type="url"
              className="post-form__input"
              placeholder="https://example.com/photo.png"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setImageFile(null);

                // NEW: Reset file input when switching to an image URL
                if (fileInputRef.current) {
                  fileInputRef.current.value = "";
                }
              }}
              disabled={submitting || Boolean(imageFile)}
            />

            {!imageFile && isHttpImageUrl(imageUrl.trim()) && (
              <div className="post-form__image-card">
                <img
                  src={imageUrl.trim()}
                  alt="Post preview"
                />
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="post-form__group">
          <label
            htmlFor="post-content"
            className="post-form__label"
          >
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

        {/* Actions */}
        <div className="post-form__footer">
          <div className="post-form__footer-right">
            <Link
              to="/"
              className="post-form__btn post-form__btn--secondary"
            >
              Cancel
            </Link>

            <button
              type="submit"
              className="post-form__btn post-form__btn--primary"
              disabled={
                submitting || !community || !title.trim()
              }
            >
              {submitting ? "Posting..." : "Post"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
