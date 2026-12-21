
import { useState } from "react";
import { useMatch, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { createCommunity } from "../services/communityApi";
import "./CreateCommunityModal.css";

export default function CreateCommunityModal({
    onClose,
    onCreated,
    token,
}) {
    const navigate = useNavigate();
    const isCreatingPost = useMatch("/submit") !== null;
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        const normalizedName = name.trim().toLowerCase();

        if (!/^[a-z0-9_]{3,21}$/.test(normalizedName)) {
            setError(
                "Name must contain 3–21 letters, numbers or underscores."
            );
            return;
        }

        if (description.trim().length > 500) {
            setError("Description cannot exceed 500 characters.");
            return;
        }

        if (!token) {
            setError("Please log in first.");
            return;
        }

        try {
            setLoading(true);

            const community = await createCommunity(
                {
                    name: normalizedName,
                    description: description.trim(),
                },
                token
            );

            onCreated(community);
            onClose();
            if (!isCreatingPost) {
                navigate(`/r/${encodeURIComponent(community.name)}`);
            }

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Failed to create community."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="community-modal-overlay">
            <section
                className="community-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="community-modal-title"
            >
                <div className="community-modal-header">
                    <h2 id="community-modal-title">
                        Create a community
                    </h2>

                    <button
                        type="button"
                        className="community-modal-close"
                        onClick={onClose}
                        disabled={loading}
                        aria-label="Close modal"
                    >
                        <X size={22} />
                    </button>
                </div>

                <p className="community-modal-subtitle">
                    Build a community around something
                    you're interested in.
                </p>

                <form onSubmit={handleSubmit}>
                    <label htmlFor="community-name">
                        Community name *
                    </label>

                    <div className="community-name-input">
                        <span>r/</span>

                        <input
                            id="community-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            maxLength={21}
                            placeholder="community_name"
                            required
                            autoFocus
                        />
                    </div>

                    <small className="community-counter">
                        {name.length}/21
                    </small>

                    <label htmlFor="community-description">
                        Description
                    </label>

                    <textarea
                        id="community-description"
                        value={description}
                        onChange={(e) =>
                            setDescription(e.target.value)
                        }
                        maxLength={500}
                        rows={4}
                        placeholder="What is your community about?"
                    />

                    <small className="community-counter">
                        {description.length}/500
                    </small>

                    {error && (
                        <p className="community-modal-error" role="alert">
                            {error}
                        </p>
                    )}

                    <div className="community-modal-actions">
                        <button
                            type="button"
                            className="community-cancel-button"
                            onClick={onClose}
                            disabled={loading}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="community-create-button"
                            disabled={loading || !name.trim()}
                        >
                            {loading
                                ? "Creating..."
                                : "Create community"}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}
