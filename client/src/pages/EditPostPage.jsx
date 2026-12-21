import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2 } from "lucide-react";
import {
  deletePost,
  getPostById,
  updatePost,
} from "../services/postService";
import { MAX_CONTENT_LENGTH, MAX_TITLE_LENGTH, validatePostFields } from "./postFields";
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

    const fields = { title: title.trim(), content: content.trim(), imageUrl: imageUrl.trim() };
    const message = validatePostFields(fields);
    if (message) {
      setError(message);
      return;
    }

    setSaving(true);
    try {
      await updatePost(id, fields);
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
        <div className="post-form-card post-form__status">Loading post...</div>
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

        {/* Community is locked after creation, just like real Reddit */}
        <div className="post-form__group">
          <span className="post-form__label">Community</span>
          <div className="post-form__locked-community">r/{communityName}</div>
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
                title.length >= MAX_TITLE_LENGTH ? "post-form__counter--limit" : ""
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

        {/* Editable Image URL */}
        <div className="post-form__group">
          <label htmlFor="edit-image" className="post-form__label">
            Image URL (optional)
          </label>
          <input
            id="edit-image"
            type="url"
            className="post-form__input"
            placeholder="https://example.com/photo.png"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            disabled={!isAuthor}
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
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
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
