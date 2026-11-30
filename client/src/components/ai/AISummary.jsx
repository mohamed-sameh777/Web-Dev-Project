import { useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { summarizePost } from "../../services/aiService";
import "./AISummary.css";

// Split Gemini's bullet-point string into clean individual lines
const parseSummaryBullets = (text) =>
  text
    .split("\n")
    .map((line) => line.replace(/^[-*•]\s*/, "").trim())
    .filter(Boolean);

function AISummary({ postId }) {
  const [summary, setSummary] = useState(null);
  const [cached, setCached] = useState(false);
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(true);

  const handleSummarize = async () => {
    if (!postId || isLoading) return;

    // If we already fetched the summary in this session, just toggle the card
    if (summary) {
      setIsOpen((prev) => !prev);
      return;
    }

    try {
      setIsLoading(true);
      setError("");
      setNotice("");

      const data = await summarizePost(postId);

      if (data.summarizable === false) {
        setNotice(
          data.message || "This post is too short or image-only to summarize."
        );
        return;
      }

      setSummary(data.summary);
      setCached(Boolean(data.cached));
      setIsOpen(true);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not generate summary right now."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const bullets = summary ? parseSummaryBullets(summary) : [];

  return (
    <div className="ai-summary">
      <button
        type="button"
        className="ai-summary__trigger"
        onClick={handleSummarize}
        disabled={isLoading}
      >
        {isLoading ? (
          <>
            <Loader2 size={16} className="ai-summary__spinner" />
            <span>Summarizing post...</span>
          </>
        ) : (
          <>
            <Sparkles size={16} />
            <span>
              {summary
                ? isOpen
                  ? "Hide AI Summary"
                  : "Show AI Summary"
                : "Summarize Post"}
            </span>
            {summary &&
              (isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
          </>
        )}
      </button>

      {notice && (
        <div className="ai-summary__notice" role="status">
          <Info size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="ai-summary__error" role="alert">
          <div className="ai-summary__error-text">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            className="ai-summary__retry"
            onClick={handleSummarize}
          >
            <RotateCcw size={14} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {summary && isOpen && (
        <div className="ai-summary__card">
          <div className="ai-summary__card-header">
            <span className="ai-summary__card-title">
              <Sparkles size={14} />
              <span>AI Summary</span>
            </span>
            {cached && (
              <span className="ai-summary__badge" title="Loaded from saved cache">
                Cached
              </span>
            )}
          </div>

          <ul className="ai-summary__list">
            {bullets.map((point, index) => (
              <li key={index} className="ai-summary__list-item">
                {point}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default AISummary;
