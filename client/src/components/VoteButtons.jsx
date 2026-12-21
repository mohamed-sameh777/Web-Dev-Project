import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { castVote, fetchMyVote } from "../services/voteService";
import "./VoteButtons.css";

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
 */
export default function VoteButtons(props) {
  const { user, isAuthenticated } = useAuth();
  const userId = isAuthenticated ? user?._id || user?.id : null;
  // Reset local optimistic state when a new score arrives or the account changes.
  const key = [userId, props.targetType, props.targetId, props.initialScore].join(":");
  return <VoteControl key={key} {...props} userId={userId} />;
}

function VoteControl({ targetType, targetId, userId, initialScore = 0, variant = "pill" }) {
  const navigate = useNavigate();
  const [{ score, userVote }, setState] = useState({ score: initialScore, userVote: 0 });
  const [error, setError] = useState("");

  const interacted = useRef(false);
  const sendingRef = useRef(false);
  const desiredRef = useRef(userVote);
  const confirmedRef = useRef({ score, userVote });

  // Load "what did I vote on this?" (batched with every other VoteButtons on the page).
  useEffect(() => {
    if (!userId) return undefined;

    let cancelled = false;
    fetchMyVote(targetType, targetId)
      .then((vote) => {
        if (cancelled || interacted.current) return;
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
  }, [userId, targetType, targetId]);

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
          if (desiredRef.current === value) {
            // No newer click is waiting -> show the server's authoritative number.
            setState({ ...confirmedRef.current });
          }
        } catch (err) {
          // Roll back to the last state the server confirmed.
          desiredRef.current = confirmedRef.current.userVote;
          setState({ ...confirmedRef.current });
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

    interacted.current = true;
    const next = userVote === direction ? 0 : direction;
    if (!sendingRef.current) {
      confirmedRef.current = { score, userVote };
    }

    // Optimistic update: switching up -> down changes the score by 2, removing by 1, etc.
    setError("");
    setState({ score: score + (next - userVote), userVote: next });
    desiredRef.current = next;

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