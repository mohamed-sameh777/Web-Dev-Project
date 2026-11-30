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
  previewMode = false,
  findLocalPost = null,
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
    let ignore = false;

    const load = async () => {
      try {
        const fetched =
          previewMode && findLocalPost
            ? findLocalPost(postId)
            : await getPostById(postId);
        if (ignore) return;
        setPost(fetched || null);
        setError("");
      } catch (err) {
        if (ignore) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load post."
        );
      } finally {
        if (!ignore) setIsLoading(false);
      }
    };

    load();
    return () => {
      ignore = true;
    };
  }, [postId, previewMode, findLocalPost, reloadKey]);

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

  const communityCreatorId =
    post?.community?.creator?._id || post?.community?.creator || null;

  return (
    <main className="post-detail">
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
            useLocalDelete={previewMode}
          />

          <div className="post-detail__discussion">
            <AISummary postId={post._id} />
            <CommentSection
              postId={post._id}
              communityCreatorId={communityCreatorId}
              currentUser={currentUser}
            />
          </div>
        </>
      )}
    </main>
  );
}

export default PostDetail;
