import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowBigUp,
  ArrowBigDown,
  MessageSquare,
  Share2,
  Pencil,
  Trash2,
  Shield,
  Check,
} from "lucide-react";
import { deletePost } from "../services/postService";
import "./PostCard.css";

// Safely extract an ID whether a field is a populated object ({ _id }) or a string
function getId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value._id || value.id || "";
}

// Format timestamps like real Reddit ("Just now", "15m ago", "3h ago", "2d ago")
function formatTimeAgo(dateString, nowMs) {
  if (!dateString) return "";
  const createdMs = new Date(dateString).getTime();
  if (Number.isNaN(createdMs)) return "";

  const diffSeconds = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(createdMs).toLocaleDateString();
}

/**
 * Reusable Reddit-style PostCard component (Member 3).
 * Used by:
 * - Member 4 (Global Feed & Community Feed)
 * - Member 2 (Community Page)
 * - Member 1 (User Profile Post History)
 * - Member 5 (Plugs `<VoteButtons />` into `renderVoteButtons` prop)
 */
export default function PostCard({
  post,
  currentUser = null,
  onDelete = null,
  renderVoteButtons = null,
  isDetail = false,
  useLocalDelete = false,
}) {
  const [nowMs] = useState(() => Date.now());
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [copied, setCopied] = useState(false);

  const currentUserId = getId(currentUser);
  const authorId = getId(post.author);
  const communityCreatorId = getId(post.community?.creator);
  const communityModerators = Array.isArray(post.community?.moderators)
    ? post.community.moderators.map((mod) => getId(mod))
    : [];

  const communityName =
    typeof post.community === "object" && post.community?.name
      ? post.community.name
      : "general";
  const authorUsername =
    typeof post.author === "object" && post.author?.username
      ? post.author.username
      : "anonymous";

  // Permission rules matching our backend controller:
  // - Edit: post author ONLY
  // - Delete: post author OR community moderator (creator or moderators array)
  const isAuthor = Boolean(currentUserId && authorId && currentUserId === authorId);
  const isModerator = Boolean(
    currentUserId &&
      ((communityCreatorId && currentUserId === communityCreatorId) ||
        communityModerators.includes(currentUserId))
  );
  const canDelete = isAuthor || isModerator;

  const isEdited =
    post.updatedAt &&
    post.createdAt &&
    new Date(post.updatedAt).getTime() - new Date(post.createdAt).getTime() > 2000;

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/posts/${post._id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in non-HTTPS environments
      setCopied(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteError("");
    setIsDeleting(true);
    try {
      if (!useLocalDelete) {
        await deletePost(post._id);
      }
      if (onDelete) {
        onDelete(post._id);
      }
    } catch (err) {
      setDeleteError(
        err.response?.data?.message || "Could not delete post. Please try again."
      );
      setIsDeleting(false);
    }
  };

  return (
    <article className={`post-card ${isDetail ? "post-card--detail" : ""}`}>
      {/* Header Metadata Row: r/community • Posted by u/author • time */}
      <header className="post-card__meta">
        <span className="post-card__avatar" aria-hidden="true">
          r/
        </span>
        <Link
          to={`/r/${communityName}`}
          className="post-card__community"
        >
          r/{communityName}
        </Link>
        <span className="post-card__dot">•</span>
        <span className="post-card__author">
          Posted by{" "}
          <Link to={`/u/${authorUsername}`} className="post-card__author-link">
            u/{authorUsername}
          </Link>
        </span>
        <span className="post-card__dot">•</span>
        <time className="post-card__time" dateTime={post.createdAt}>
          {formatTimeAgo(post.createdAt, nowMs)}
        </time>
        {isEdited && <span className="post-card__edited">(edited)</span>}
      </header>

      {/* Title */}
      {isDetail ? (
        <h1 className="post-card__title post-card__title--detail">{post.title}</h1>
      ) : (
        <h2 className="post-card__title">
          <Link to={`/posts/${post._id}`} className="post-card__title-link">
            {post.title}
          </Link>
        </h2>
      )}

      {/* Optional Body Content */}
      {post.content && (
        <p
          className={`post-card__content ${
            isDetail ? "" : "post-card__content--clamped"
          }`}
        >
          {post.content}
        </p>
      )}

      {/* Optional Image Preview */}
      {post.imageUrl && (
        <div className="post-card__media">
          <img
            src={post.imageUrl}
            alt={post.title}
            className="post-card__image"
            loading="lazy"
          />
        </div>
      )}

      {/* Bottom Action Bar (Reddit Pill Style) */}
      <footer className="post-card__actions">
        {/* Member 5 plugs real <VoteButtons /> via renderVoteButtons prop */}
        {renderVoteButtons ? (
          renderVoteButtons(post)
        ) : (
          <div
            className="post-card__vote-pill"
            title="Voting logic owned by Member 5"
          >
            <button
              type="button"
              className="post-card__vote-btn"
              aria-label="Upvote (connects to Member 5)"
              disabled
            >
              <ArrowBigUp size={18} />
            </button>
            <span className="post-card__vote-score">{post.voteScore ?? 0}</span>
            <button
              type="button"
              className="post-card__vote-btn"
              aria-label="Downvote (connects to Member 5)"
              disabled
            >
              <ArrowBigDown size={18} />
            </button>
          </div>
        )}

        {/* Comments Pill (links to Member 6's Post Detail Page) */}
        <Link to={`/posts/${post._id}`} className="post-card__pill-btn">
          <MessageSquare size={16} />
          <span>
            {post.commentCount ?? 0}{" "}
            {post.commentCount === 1 ? "Comment" : "Comments"}
          </span>
        </Link>

        {/* Share Pill */}
        <button
          type="button"
          className="post-card__pill-btn"
          onClick={handleShare}
        >
          {copied ? <Check size={16} /> : <Share2 size={16} />}
          <span>{copied ? "Copied!" : "Share"}</span>
        </button>

        {/* Edit Button (Author ONLY) */}
        {isAuthor && (
          <Link
            to={`/posts/${post._id}/edit`}
            className="post-card__pill-btn post-card__pill-btn--edit"
          >
            <Pencil size={15} />
            <span>Edit</span>
          </Link>
        )}

        {/* Delete Button (Author OR Community Moderator) */}
        {canDelete && !confirmingDelete && (
          <button
            type="button"
            className="post-card__pill-btn post-card__pill-btn--danger"
            onClick={() => setConfirmingDelete(true)}
          >
            {!isAuthor && isModerator ? <Shield size={15} /> : <Trash2 size={15} />}
            <span>{!isAuthor && isModerator ? "Mod Remove" : "Delete"}</span>
          </button>
        )}
      </footer>

      {/* Inline Delete Confirmation Bar */}
      {confirmingDelete && (
        <div className="post-card__confirm" role="alert">
          <span>
            {!isAuthor && isModerator
              ? "Remove this post as community moderator?"
              : "Delete this post permanently?"}
          </span>
          <div className="post-card__confirm-buttons">
            <button
              type="button"
              className="post-card__confirm-cancel"
              onClick={() => {
                setConfirmingDelete(false);
                setDeleteError("");
              }}
              disabled={isDeleting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="post-card__confirm-delete"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </button>
          </div>
        </div>
      )}

      {deleteError && <p className="post-card__error">{deleteError}</p>}
    </article>
  );
}
