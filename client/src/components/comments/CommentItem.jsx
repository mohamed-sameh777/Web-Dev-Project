import { useState } from "react";
import {
  MessageSquare,
  MinusSquare,
  Pencil,
  PlusSquare,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import CommentForm from "./CommentForm";
import VoteButtons from "../VoteButtons";

const MAX_VISUAL_DEPTH = 5;

const formatTimeAgo = (dateString) => {
  if (!dateString) return "";
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateString).toLocaleDateString();
};

const countDescendants = (replies = []) =>
  replies.reduce((total, reply) => total + 1 + countDescendants(reply.replies), 0);

function CommentItem({
  comment,
  depth = 0,
  currentUserId = null,
  communityCreatorId = null,
  onReply,
  onEdit,
  onDelete,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const isActive = comment.status === "ACTIVE";
  const isDeletedByUser = comment.status === "DELETED_BY_USER";
  const isRemovedByMod = comment.status === "REMOVED_BY_MOD";

  const authorId = comment.author?._id || comment.author?.id || comment.author;
  const authorName = isActive
    ? comment.author?.username || "unknown"
    : isRemovedByMod
      ? "[removed]"
      : "[deleted]";

  const isLoggedIn = Boolean(currentUserId);
  const isAuthor =
    isLoggedIn && authorId && authorId.toString() === currentUserId.toString();
  const isCommunityMod =
    isLoggedIn &&
    communityCreatorId &&
    communityCreatorId.toString() === currentUserId.toString();

  const hiddenCount = countDescendants(comment.replies);
  const shouldIndent = depth > 0 && depth <= MAX_VISUAL_DEPTH;

  const handleReplySubmit = async (content) => {
    await onReply(comment._id, content);
    setIsReplying(false);
  };

  const handleEditSubmit = async (content) => {
    await onEdit(comment._id, content);
    setIsEditing(false);
  };

  const handleConfirmDelete = async () => {
    try {
      setIsDeleting(true);
      setActionError("");
      await onDelete(comment._id);
      setConfirmingDelete(false);
    } catch (err) {
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to remove comment."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className={`comment-item ${shouldIndent ? "comment-item--indented" : ""} ${
        depth > MAX_VISUAL_DEPTH ? "comment-item--capped" : ""
      }`}
    >
      {/* Collapsed compact bar */}
      {isCollapsed ? (
        <div className="comment-item__collapsed">
          <button
            type="button"
            className="comment-collapse-btn"
            onClick={() => setIsCollapsed(false)}
            aria-label="Expand comment thread"
          >
            <PlusSquare size={14} />
          </button>
          <span className="comment-item__author">
            {isActive ? `u/${authorName}` : authorName}
          </span>
          <span className="comment-item__meta">
            • {formatTimeAgo(comment.createdAt)}
            {hiddenCount > 0 &&
              ` (${hiddenCount} ${hiddenCount === 1 ? "reply" : "replies"} hidden)`}
          </span>
        </div>
      ) : (
        <div className="comment-item__layout">
          {/* Collapsible vertical Reddit thread line */}
          <div className="comment-item__gutter">
            <button
              type="button"
              className="comment-collapse-btn"
              onClick={() => setIsCollapsed(true)}
              aria-label="Collapse comment thread"
              title="Collapse thread"
            >
              <MinusSquare size={14} />
            </button>
            <button
              type="button"
              className="comment-thread-line"
              onClick={() => setIsCollapsed(true)}
              aria-label="Collapse thread line"
              title="Click to collapse thread"
            />
          </div>

          <div className="comment-item__main">
            {/* Header */}
            <div className="comment-item__header">
              <span
                className={`comment-item__author ${
                  !isActive ? "comment-item__author--muted" : ""
                }`}
              >
                {isActive ? `u/${authorName}` : authorName}
              </span>
              <span className="comment-item__meta">
                • {formatTimeAgo(comment.createdAt)}
              </span>
              {isActive && comment.isEdited && (
                <span className="comment-item__edited" title="Edited by author">
                  (edited)
                </span>
              )}
            </div>

            {/* Body or inline Edit form */}
            {isEditing ? (
              <CommentForm
                initialValue={comment.content}
                submitLabel="Save"
                placeholder="Edit your comment..."
                onSubmit={handleEditSubmit}
                onCancel={() => setIsEditing(false)}
                autoFocus
              />
            ) : (
              <p
                className={`comment-item__body ${
                  !isActive ? "comment-item__body--muted" : ""
                }`}
              >
                {isDeletedByUser
                  ? "[deleted]"
                  : isRemovedByMod
                    ? "[removed by moderator]"
                    : comment.content}
              </p>
            )}

            {actionError && <p className="comment-form__error">{actionError}</p>}

            {/* Action bar (only for ACTIVE comments) */}
            {isActive && !isEditing && (
              <div className="comment-item__actions">
                <VoteButtons
                  targetType="comment"
                  targetId={comment._id}
                  initialScore={comment.voteScore ?? 0}
                  variant="inline"
                />

                {isLoggedIn && (
                  <button
                    type="button"
                    className="comment-action-btn"
                    onClick={() => {
                      setIsReplying((prev) => !prev);
                      setConfirmingDelete(false);
                    }}
                  >
                    <MessageSquare size={14} />
                    <span>Reply</span>
                  </button>
                )}

                {isAuthor && (
                  <button
                    type="button"
                    className="comment-action-btn"
                    onClick={() => {
                      setIsEditing(true);
                      setIsReplying(false);
                      setConfirmingDelete(false);
                    }}
                  >
                    <Pencil size={14} />
                    <span>Edit</span>
                  </button>
                )}

                {isAuthor && !confirmingDelete && (
                  <button
                    type="button"
                    className="comment-action-btn comment-action-btn--danger"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                )}

                {!isAuthor && isCommunityMod && !confirmingDelete && (
                  <button
                    type="button"
                    className="comment-action-btn comment-action-btn--mod"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <ShieldAlert size={14} />
                    <span>Remove (Mod)</span>
                  </button>
                )}

                {confirmingDelete && (
                  <span className="comment-item__confirm">
                    <span>
                      {isAuthor ? "Delete comment?" : "Remove as moderator?"}
                    </span>
                    <button
                      type="button"
                      className="comment-action-btn comment-action-btn--danger"
                      onClick={handleConfirmDelete}
                      disabled={isDeleting}
                    >
                      {isDeleting ? "Removing..." : "Confirm"}
                    </button>
                    <button
                      type="button"
                      className="comment-action-btn"
                      onClick={() => setConfirmingDelete(false)}
                      disabled={isDeleting}
                    >
                      Cancel
                    </button>
                  </span>
                )}
              </div>
            )}

            {/* Inline Reply form */}
            {isReplying && (
              <div className="comment-item__reply-box">
                <CommentForm
                  placeholder={`Reply to u/${authorName}...`}
                  submitLabel="Reply"
                  onSubmit={handleReplySubmit}
                  onCancel={() => setIsReplying(false)}
                  autoFocus
                />
              </div>
            )}

            {/* Recursive nested replies (always kept visible even if parent is soft-deleted) */}
            {comment.replies && comment.replies.length > 0 && (
              <div className="comment-item__replies">
                {comment.replies.map((reply) => (
                  <CommentItem
                    key={reply._id}
                    comment={reply}
                    depth={depth + 1}
                    currentUserId={currentUserId}
                    communityCreatorId={communityCreatorId}
                    onReply={onReply}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default CommentItem;