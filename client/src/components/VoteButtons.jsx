import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  castVote,
  fetchMyVote,
  readVoteCache,
  writeVoteCache,
} from "../services/voteService";
import "./VoteButtons.css";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

// 1234 -> "1.2k", 1500000 -> "1.5M" (same style as Reddit)
function formatScore(value) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(value);
}

/**
 * Reddit-style vote control (Member 5). Works for posts AND comments.
 *
 * <VoteButtons targetType="post" targetId={post._id} initialScore={post.voteScore} />
 * <VoteButtons targetType="comment" targetId={comment._id} initialScore={comment.voteScore} variant="inline" />
 *
 * Behaviour:
 * - Optimistic: the number and arrow change instantly, then the server confirms (or we roll back).
 * - Click the active arrow again to remove your vote; click the other arrow to switch.
 * - Rapid clicking is safe: requests are sent one at a time and only the LATEST intention is sent.
 * - Guests are sent to /login when they click.
 * - Demo posts (ids that are not real MongoDB ids) vote locally only, so Preview Mode still works.
 */
export default function VoteButtons({
  targetType,
  targetId,
  initialScore = 0,
  variant = "pill", // "pill" (posts) | "inline" (comments)
}) {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const userId = isAuthenticated ? user?._id || user?.id || null : null;
  const isLocalOnly = !OBJECT_ID_PATTERN.test(String(targetId));

  const [state, setState] = useState(() => {
    const cached = readVoteCache(userId, targetType, targetId);
    return cached
      ? { score: cached.score, userVote: cached.userVote, touched: true }
      : { score: initialScore ?? 0, userVote: 0, touched: false };
  });
  const [error, setError] = useState("");

  // Until the user interacts we follow the score the parent passes in (e.g. after a refetch).
  const score = state.touched ? state.score : initialScore ?? 0;
  // Guests never have a highlighted arrow.
  const userVote = userId ? state.userVote : 0;

  const sendingRef = useRef(false);
  const desiredRef = useRef(userVote);
  const confirmedRef = useRef({ score, userVote });

  // Load "what did I vote on this?" (batched with every other VoteButtons on the page).
  useEffect(() => {
    if (!userId || isLocalOnly) return undefined;
    if (readVoteCache(userId, targetType, targetId)) return undefined;

    let cancelled = false;
    fetchMyVote(targetType, targetId)
      .then((vote) => {
        if (cancelled || sendingRef.current) return;
        desiredRef.current = vote;
        confirmedRef.current = { ...confirmedRef.current, userVote: vote };
        setState((prev) => ({ ...prev, userVote: vote }));
      })
      .catch(() => {
        // Not fatal: arrows just stay un-highlighted until the next click.
      });
    return () => {
      cancelled = true;
    };
  }, [userId, targetType, targetId, isLocalOnly]);

  // Sends the user's latest wish to the server. Runs one request at a time; if the user clicked
  // again meanwhile, the loop sends the newest value afterwards (older clicks are skipped).
  const flushVotes = async () => {
    sendingRef.current = true;
    try {
      while (desiredRef.current !== confirmedRef.current.userVote) {
        const value = desiredRef.current;
        try {
          const result = await castVote({ targetType, targetId, value });
          confirmedRef.current = {
            score: result.voteScore,
            userVote: result.userVote,
          };
          writeVoteCache(userId, targetType, targetId, confirmedRef.current);
          if (desiredRef.current === value) {
            // No newer click is waiting -> show the server's authoritative number.
            setState({ ...confirmedRef.current, touched: true });
          }
        } catch (err) {
          // Roll back to the last state the server confirmed.
          desiredRef.current = confirmedRef.current.userVote;
          setState({ ...confirmedRef.current, touched: true });
          if (err?.response?.status === 401) {
            setError("Please log in again to vote.");
          } else {
            setError(err?.response?.data?.message || "Could not register your vote.");
          }
          break;
        }
      }
    } finally {
      sendingRef.current = false;
    }
  };

  const handleVote = (direction) => {
    if (!userId) {
      navigate("/login");
      return;
    }

    const next = userVote === direction ? 0 : direction;
    if (!sendingRef.current) {
      confirmedRef.current = { score, userVote };
    }

    // Optimistic update: switching up -> down changes the score by 2, removing by 1, etc.
    setError("");
    setState({ score: score + (next - userVote), userVote: next, touched: true });
    desiredRef.current = next;

    if (isLocalOnly) {
      confirmedRef.current = { score: score + (next - userVote), userVote: next };
      return;
    }
    if (!sendingRef.current) {
      flushVotes();
    }
  };

  const upActive = userVote === 1;
  const downActive = userVote === -1;
  const stateClass = upActive ? "vote-buttons--up" : downActive ? "vote-buttons--down" : "";

  return (
    <div className="vote-buttons-wrap">
      <div
        className={`vote-buttons vote-buttons--${variant} ${stateClass}`}
        role="group"
        aria-label="Vote"
      >
        <button
          type="button"
          className={`vote-buttons__btn vote-buttons__btn--up ${upActive ? "is-active" : ""}`}
          onClick={() => handleVote(1)}
          aria-label="Upvote"
          aria-pressed={upActive}
          title={userId ? "Upvote" : "Log in to vote"}
        >
          <ArrowBigUp size={variant === "inline" ? 18 : 20} fill={upActive ? "currentColor" : "none"} />
        </button>
        <span className="vote-buttons__score" aria-live="polite" title={String(score)}>
          {formatScore(score)}
        </span>
        <button
          type="button"
          className={`vote-buttons__btn vote-buttons__btn--down ${downActive ? "is-active" : ""}`}
          onClick={() => handleVote(-1)}
          aria-label="Downvote"
          aria-pressed={downActive}
          title={userId ? "Downvote" : "Log in to vote"}
        >
          <ArrowBigDown size={variant === "inline" ? 18 : 20} fill={downActive ? "currentColor" : "none"} />
        </button>
      </div>
      {error && (
        <span className="vote-buttons__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}