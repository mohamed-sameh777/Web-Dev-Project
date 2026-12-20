import { useEffect, useState } from "react";
import { MessageSquare, RefreshCw } from "lucide-react";
import {
  createComment,
  deleteComment,
  getCommentsByPost,
  updateComment,
} from "../../services/commentService";
import CommentForm from "./CommentForm";
import CommentItem from "./CommentItem";
import "./comments.css";

// Immutable tree helper: insert a new reply under parentId at any depth
const insertReplyInTree = (nodes, parentId, newReply) =>
  nodes.map((node) => {
    if (node._id === parentId) {
      return {
        ...node,
        replies: [...(node.replies || []), newReply],
      };
    }
    if (node.replies && node.replies.length > 0) {
      return {
        ...node,
        replies: insertReplyInTree(node.replies, parentId, newReply),
      };
    }
    return node;
  });

// Immutable tree helper: update an existing comment node in place (keeps replies intact)
const updateNodeInTree = (nodes, commentId, updatedFields) =>
  nodes.map((node) => {
    if (node._id === commentId) {
      return {
        ...node,
        ...updatedFields,
        replies: node.replies || [],
      };
    }
    if (node.replies && node.replies.length > 0) {
      return {
        ...node,
        replies: updateNodeInTree(node.replies, commentId, updatedFields),
      };
    }
    return node;
  });

// Fallback user reader until Member 1's AuthContext is wired in PostDetail
const getFallbackUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

function CommentSection({
  postId,
  communityCreatorId = null,
  currentUser = null,
  onCommentAdded,
}) {
  const [comments, setComments] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(postId));
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const activeUser = currentUser || getFallbackUser();
  const currentUserId = activeUser?._id || activeUser?.id || null;

  useEffect(() => {
    if (!postId) return;
    let ignore = false;

    getCommentsByPost(postId)
      .then((data) => {
        if (ignore) return;
        setComments(data.comments || []);
        setTotalCount(data.totalCount || 0);
        setError("");
      })
      .catch((err) => {
        if (ignore) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load comments."
        );
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [postId, reloadKey]);

  const handleRetry = () => {
    setIsLoading(true);
    setError("");
    setReloadKey((prev) => prev + 1);
  };

  const handleTopLevelSubmit = async (content) => {
    const created = await createComment({
      postId,
      content,
      parentCommentId: null,
    });
    setComments((prev) => [created, ...prev]);
    setTotalCount((prev) => prev + 1);
    onCommentAdded?.();
  };

  const handleReply = async (parentCommentId, content) => {
    const created = await createComment({
      postId,
      content,
      parentCommentId,
    });
    setComments((prev) => insertReplyInTree(prev, parentCommentId, created));
    setTotalCount((prev) => prev + 1);
    onCommentAdded?.();
  };

  const handleEdit = async (commentId, content) => {
    const updated = await updateComment(commentId, content);
    setComments((prev) => updateNodeInTree(prev, commentId, updated));
  };

  const handleDelete = async (commentId) => {
    const removed = await deleteComment(commentId);
    setComments((prev) => updateNodeInTree(prev, commentId, removed));
  };

  return (
    <section className="comment-section" aria-label="Comments">
      <div className="comment-section__header">
        <h3 className="comment-section__title">
          <MessageSquare size={18} />
          <span>
            {totalCount} {totalCount === 1 ? "Comment" : "Comments"}
          </span>
        </h3>
      </div>

      {/* Top-level comment composer */}
      {currentUserId ? (
        <div className="comment-section__composer">
          <CommentForm
            onSubmit={handleTopLevelSubmit}
            placeholder="Add a comment..."
            submitLabel="Comment"
          />
        </div>
      ) : (
        <p className="comment-section__login-prompt">
          Log in to join the conversation and post a comment.
        </p>
      )}

      {/* Loading / Error / Empty / Tree */}
      {isLoading ? (
        <div className="comment-section__status">Loading comments...</div>
      ) : error ? (
        <div className="comment-section__error-box">
          <p>{error}</p>
          <button
            type="button"
            className="comment-btn comment-btn--ghost"
            onClick={handleRetry}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : comments.length === 0 ? (
        <div className="comment-section__status">
          No comments yet. Be the first to share what you think!
        </div>
      ) : (
        <div className="comment-section__list">
          {comments.map((comment) => (
            <CommentItem
              key={comment._id}
              comment={comment}
              depth={0}
              currentUserId={currentUserId}
              communityCreatorId={communityCreatorId}
              onReply={handleReply}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default CommentSection;
