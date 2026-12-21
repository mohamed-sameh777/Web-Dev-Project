
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  deletePost,
  getPostById,
  updatePost,
} from "../services/postService";
import {
  MAX_CONTENT_LENGTH,
  MAX_TITLE_LENGTH,
  validatePostFields,
} from "./postFields";
import "./PostForm.css";

export default function EditPostPage({
  currentUser = null,
  onPostsChanged,
}) {
  const { id } = useParams();
  const navigate = useNavigate();

  const [post, setPost] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  // NEW: Store the selected image file and its local preview.
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  // NEW: Access the file input to reset it after removing an image.
  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getPostById(id, controller.signal).then(
      (fetched) => {
        if (controller.signal.aborted) return;

        setPost(fetched);
        setTitle(fetched.title || "");
        setContent(fetched.content || "");
        setImageUrl(fetched.imageUrl || "");
        setLoading(false);
      },
      (err) => {
        if (controller.signal.aborted) return;

        setError(err.response?.data?.message || "Failed to load post.");
        setLoading(false);
      },
    );

    return () => controller.abort();
  }, [id]);

  // NEW: Generate and clean up the local image preview.
  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  // NEW: Handle image selection and validate its type and size.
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
    setImageUrl("");
  };

  // NEW: Remove the selected or existing image and reset the file input.
  const handleRemoveImage = () => {
    setImageFile(null);
    setImageUrl("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const currentUserId = currentUser?._id || currentUser?.id || "";
  const postAuthorId =
    typeof post?.author === "object" ? post.author?._id : post?.author;

  const isAuthor = Boolean(
    currentUserId && postAuthorId && currentUserId === postAuthorId
  );

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");

    if (saving || !isAuthor) return;

    const fields = {
      title: title.trim(),
      content: content.trim(),
      imageUrl: imageUrl.trim(),
    };

    const message = validatePostFields(fields);

    if (message) {
      setError(message);
      return;
    }

    setSaving(true);

    try {
      // NEW: Send FormData when a replacement image is selected.
      if (imageFile) {
        const formData = new FormData();

        formData.append("title", fields.title);
        formData.append("content", fields.content);
        formData.append("image", imageFile);

        await updatePost(id, formData);
      } else {
        // Keep the existing JSON and image URL functionality.
        await updatePost(id, fields);
      }

      onPostsChanged();
      navigate(`/posts/${id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save changes.");
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError("");

    try {
      await deletePost(id);
      onPostsChanged();
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete post.");
      setSaving(false);
      setConfirmDelete(false);
    }
  };

  if (loading) {
    return (
      <section className="post-form-page">
        <div className="post-form-card post-form__status">
          Loading post...
        </div>
      </section>
    );
  }

  if (!post) {
    return (
      <section className="post-form-page">
        <div className="post-form-card post-form__status">
          <p>{error || "Post not found."}</p>
          <Link to="/" className="post-form__btn post-form__btn--secondary">
            Back to posts
          </Link>
        </div>
      </section>
    );
  }

  const communityName =
    typeof post.community === "object" && post.community?.name
      ? post.community.name
      : "general";

  return (
    <section className="post-form-page">
      <div className="post-form-page__header">
        <h1 className="post-form-page__title">Edit post</h1>

        <Link to={`/posts/${id}`} className="post-form-page__back">
          <ArrowLeft size={16} />
          <span>Back to post</span>
        </Link>
      </div>

      <form className="post-form-card" onSubmit={handleSave} noValidate>
        {error && (
          <div className="post-form__error" role="alert">
            {error}
          </div>
        )}

        {!isAuthor && (
          <div className="post-form__error" role="alert">
            Only the post author can edit this post.
          </div>
        )}

        {/* Community is locked after creation. */}
        <div className="post-form__group">
          <span className="post-form__label">Community</span>

          <div className="post-form__locked-community">
            r/{communityName}
          </div>

          <p className="post-form__hint">
            Posts cannot be moved to another community after publishing.
          </p>
        </div>

        {/* Editable Title */}
        <div className="post-form__group">
          <div className="post-form__label-row">
            <label htmlFor="edit-title" className="post-form__label">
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
            id="edit-title"
            type="text"
            className="post-form__input"
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={!isAuthor}
            required
          />
        </div>

        {/* NEW: Custom image upload area matching Create Post. */}
        <div className="post-form__group">
          <label className="post-form__label">
            Add an image
          </label>

          <div className="post-form__upload-box">
            <input
              ref={fileInputRef}
              id="edit-image-file"
              type="file"
              accept="image/*"
              className="post-form__file-input"
              onChange={handleImageChange}
              disabled={!isAuthor || saving}
            />

            <label
              htmlFor="edit-image-file"
              className="post-form__upload-button"
            >
              <Upload size={19} />
              <span>Choose a file</span>
            </label>

            <span className="post-form__upload-hint">
              PNG, JPG or WEBP · Maximum 5 MB
            </span>
          </div>

          {/* NEW: Display selected or existing image in a preview card. */}
          {(imagePreview || imageUrl) && (
            <div className="post-form__image-card">
              <img
                src={imagePreview || imageUrl}
                alt="Post preview"
              />

              <div className="post-form__image-info">
                <span className="post-form__image-name">
                  {imageFile?.name || "Current post image"}
                </span>

                <button
                  type="button"
                  className="post-form__remove-image"
                  onClick={handleRemoveImage}
                  disabled={!isAuthor || saving}
                  aria-label="Remove image"
                  title="Remove image"
                >
                  <X size={17} />
                </button>
              </div>
            </div>
          )}

          {/* NEW: Divider between file upload and image URL. */}
          <div className="post-form__url-divider">
            <span>OR</span>
          </div>

          {/* Keep the existing Image URL functionality. */}
          <label htmlFor="edit-image-url" className="post-form__label">
            Add image URL
          </label>

          <input
            id="edit-image-url"
            type="url"
            className="post-form__input"
            placeholder="https://example.com/photo.png"
            value={imageUrl}
            onChange={(e) => {
              setImageUrl(e.target.value);
              setImageFile(null);

              // NEW: Reset file input when switching to an image URL.
              if (fileInputRef.current) {
                fileInputRef.current.value = "";
              }
            }}
            disabled={!isAuthor || saving || Boolean(imageFile)}
          />
        </div>

        {/* Editable Content */}
        <div className="post-form__group">
          <label htmlFor="edit-content" className="post-form__label">
            Body text
          </label>

          <textarea
            id="edit-content"
            maxLength={MAX_CONTENT_LENGTH}
            className="post-form__textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={!isAuthor}
          />
        </div>

        {/* Footer Actions */}
        <div className="post-form__footer">
          {isAuthor && !confirmDelete && (
            <button
              type="button"
              className="post-form__btn post-form__btn--danger"
              onClick={() => setConfirmDelete(true)}
              disabled={saving}
            >
              <Trash2 size={16} />
              <span>Delete Post</span>
            </button>
          )}

          {isAuthor && confirmDelete && (
            <div className="post-form__delete-confirm">
              <button
                type="button"
                className="post-form__btn post-form__btn--danger"
                onClick={handleDelete}
                disabled={saving}
              >
                {saving ? "Deleting..." : "Yes, Delete"}
              </button>

              <button
                type="button"
                className="post-form__btn post-form__btn--secondary"
                onClick={() => setConfirmDelete(false)}
                disabled={saving}
              >
                Keep
              </button>
            </div>
          )}

          <div className="post-form__footer-right">
            <Link
              to={`/posts/${id}`}
              className="post-form__btn post-form__btn--secondary"
            >
              Cancel
            </Link>

            <button
              type="submit"
              className="post-form__btn post-form__btn--primary"
              disabled={saving || !isAuthor || !title.trim()}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
