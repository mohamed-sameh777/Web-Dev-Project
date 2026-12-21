import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, RefreshCw } from "lucide-react";
import PostCard from "../components/PostCard";
import AISummary from "../components/ai/AISummary";
import CommentSection from "../components/comments/CommentSection";
import { getPostById } from "../services/postService";
import "./PostDetail.css";

function PostDetail({
  currentUser = null,
  onDelete = null,
}) {
  const params = useParams();
  const postId = params.id || params.postId;
  const navigate = useNavigate();

  const [post, setPost] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(postId));
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!postId) return;
    const controller = new AbortController();

    const load = async () => {
      try {
        const fetched = await getPostById(postId, controller.signal);
        if (controller.signal.aborted) return;
        setPost(fetched || null);
        setError("");
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load post."
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    load();
    return () => {
      controller.abort();
    };
  }, [postId, reloadKey]);

  const handleRetry = () => {
    setIsLoading(true);
    setError("");
    setReloadKey((prev) => prev + 1);
  };

  const handlePostDelete = (deletedId) => {
    if (onDelete) {
      onDelete(deletedId);
    }
    navigate("/");
  };

  const handleCommentAdded = () => {
    setPost((currentPost) =>
      currentPost && { ...currentPost, commentCount: (currentPost.commentCount ?? 0) + 1 }
    );
  };

  const userId = currentUser?._id || currentUser?.id;
  const community = post?.community;
  const isCommunityMod = Boolean(userId) &&
    [community?.creator, ...(community?.moderators ?? [])].some(
      (member) => (member?._id ?? member) === userId
    );

  return (
    <section className="post-detail">
      <Link to="/" className="post-detail__back">
        <ArrowLeft size={16} />
        <span>Back to posts</span>
      </Link>

      {isLoading ? (
        <div className="post-detail__status">Loading post...</div>
      ) : error ? (
        <div className="post-detail__error">
          <p>{error}</p>
          <button
            type="button"
            className="post-detail__retry"
            onClick={handleRetry}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : !post ? (
        <div className="post-detail__status">Post not found.</div>
      ) : (
        <>
          <PostCard
            post={post}
            currentUser={currentUser}
            onDelete={handlePostDelete}
            isDetail
          />

          <div className="post-detail__discussion">
            <AISummary postId={post._id} />
            <CommentSection
              postId={post._id}
              isCommunityMod={isCommunityMod}
              currentUser={currentUser}
              onCommentAdded={handleCommentAdded}
            />
          </div>
        </>
      )}
    </section>
  );
}

export default PostDetail;
