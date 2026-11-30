import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, RefreshCw } from "lucide-react";
import AISummary from "../components/ai/AISummary";
import CommentSection from "../components/comments/CommentSection";
import "./PostDetail.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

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

function PostDetail({ currentUser = null }) {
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

    const token =
      localStorage.getItem("token") ||
      JSON.parse(localStorage.getItem("user") || "null")?.token;

    axios
      .get(`${API_BASE_URL}/posts/${postId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      .then((res) => {
        if (ignore) return;
        setPost(res.data?.post || res.data);
        setError("");
      })
      .catch((err) => {
        if (ignore) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load post."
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

  const communityName = post?.community?.name;
  const authorName = post?.author?.username || "unknown";
  const communityCreatorId =
    post?.community?.creator?._id || post?.community?.creator || null;
  const bodyText = post?.content || post?.body || "";

  return (
    <main className="post-detail">
      <button
        type="button"
        className="post-detail__back"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft size={16} />
        <span>Back</span>
      </button>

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
        <article className="post-detail__card">
          <header className="post-detail__meta">
            {communityName && (
              <span className="post-detail__community">r/{communityName}</span>
            )}
            <span>• Posted by u/{authorName}</span>
            {post.createdAt && <span>• {formatTimeAgo(post.createdAt)}</span>}
          </header>

          <h1 className="post-detail__title">{post.title}</h1>

          {bodyText && <p className="post-detail__body">{bodyText}</p>}

          {post.imageUrl && (
            <div className="post-detail__media">
              <img
                src={post.imageUrl}
                alt={post.title}
                className="post-detail__image"
              />
            </div>
          )}

          {/* Member 6: Generative AI Post Summarization */}
          <AISummary postId={post._id} />

          {/* Member 6: Recursive Nested Comments & Community Moderation */}
          <CommentSection
            postId={post._id}
            communityCreatorId={communityCreatorId}
            currentUser={currentUser}
          />
        </article>
      )}
    </main>
  );
}

export default PostDetail;
