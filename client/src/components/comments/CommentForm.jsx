import { useState } from "react";

function CommentForm({
  onSubmit,
  initialValue = "",
  placeholder = "What are your thoughts?",
  submitLabel = "Comment",
  onCancel = null,
  autoFocus = false,
}) {
  const [content, setContent] = useState(initialValue);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmed = content.trim();
    if (!trimmed) {
      setError("Comment cannot be empty.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");
      await onSubmit(trimmed);

      // Clear the box only for new comments/replies (not when editing)
      if (!initialValue) {
        setContent("");
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Something went wrong. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="comment-form" onSubmit={handleSubmit}>
      <textarea
        className="comment-form__textarea"
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          if (error) setError("");
        }}
        placeholder={placeholder}
        rows={3}
        maxLength={10000}
        autoFocus={autoFocus}
        disabled={isSubmitting}
      />

      {error && <p className="comment-form__error">{error}</p>}

      <div className="comment-form__actions">
        {onCancel && (
          <button
            type="button"
            className="comment-btn comment-btn--ghost"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="comment-btn comment-btn--primary"
          disabled={isSubmitting || !content.trim()}
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}

export default CommentForm;
