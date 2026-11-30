import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2 } from "lucide-react";
import {
  deletePost,
  getPostById,
  updatePost,
} from "../services/postService";
import "./PostForm.css";

const MAX_TITLE_LENGTH = 300;

export default function EditPostPage({
  currentUser = null,
  previewMode = false,
  findLocalPost = null,
  onLocalUpdate = null,
  onLocalDelete = null,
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
    let cancelled = false;

    async function loadPost() {
      try {
        let fetched = null;
        if (previewMode && findLocalPost) {
          fetched = findLocalPost(id);
        } else {
          fetched = await getPostById(id);
        }

        if (!cancelled) {
          if (!fetched) {
            setError("Post not found.");
          } else {
            setPost(fetched);
            setTitle(fetched.title || "");
            setContent(fetched.content || "");
            setImageUrl(fetched.imageUrl || "");
          }
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Failed to load post.");
          setLoading(false);
        }
      }
    }

    loadPost();
    return () => {
      cancelled = true;
    };
  }, [id, previewMode, findLocalPost]);

  const currentUserId = currentUser?._id || currentUser?.id || "";
  const postAuthorId =
    typeof post?.author === "object" ? post.author?._id : post?.author;
  const isAuthor = Boolean(
    currentUserId && postAuthorId && currentUserId === postAuthorId
  );

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    const trimmedImageUrl = imageUrl.trim();

    if (!isAuthor) {
      setError("Only the post author can edit this post.");
      return;
    }
    if (!trimmedTitle) {
      setError("Post title cannot be empty.");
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

    setSaving(true);
    try {
      if (previewMode && onLocalUpdate) {
        onLocalUpdate(id, {
          title: trimmedTitle,
          content: trimmedContent,
          imageUrl: trimmedImageUrl,
        });
        navigate(`/posts/${id}`);
        return;
      }

      await updatePost(id, {
        title: trimmedTitle,
        content: trimmedContent,
        imageUrl: trimmedImageUrl,
      });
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
      if (previewMode && onLocalDelete) {
        onLocalDelete(id);
        navigate("/");
        return;
      }

      await deletePost(id);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete post.");
      setSaving(false);
      setConfirmDelete(false);
    }
  };

  if (loading) {
    return (
      <main className="post-form-page">
        <div className="post-form-card post-form__status">Loading post...</div>
      </main>
    );
  }

  if (!post) {
    return (
      <main className="post-form-page">
        <div className="post-form-card post-form__status">
          <p>{error || "Post not found."}</p>
          <Link to="/" className="post-form__btn post-form__btn--secondary">
            Back to posts
          </Link>
        </div>
      </main>
    );
  }

  const communityName =
    typeof post.community === "object" && post.community?.name
      ? post.community.name
      : "general";

  return (
    <main className="post-form-page">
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
            You are not the author of this post. Switch to the Author role (or log in
            as the author) to edit it.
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
    </main>
  );
}
