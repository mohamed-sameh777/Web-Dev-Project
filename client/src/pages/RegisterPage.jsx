
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./AuthPages.css";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await register({ username, email, password });
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not create account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <section className="auth-promo">
          <div className="auth-promo-brand">
            <span className="auth-promo-logo">r/</span>
            <span>reddit clone</span>
          </div>

          <div className="auth-promo-message">
            <h1>Find your people. Find your community.</h1>
            <p>
              Create an account to join discussions,
              explore new interests, and share your world.
            </p>
          </div>

          <div className="auth-promo-bottom">
            A world of communities awaits.
          </div>
        </section>

        <section className="auth-form-panel">
          <div className="auth-heading">
            <h2>Sign Up</h2>
            <p>Create your account and join the conversation.</p>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="auth-field">
              Username
              <input
                type="text"
                required
                minLength={3}
                maxLength={20}
                pattern="^[a-zA-Z0-9_-]+$"
                title="3–20 characters: letters, numbers, underscores, or hyphens"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Choose a username"
              />
            </label>

            <label className="auth-field">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
              />
            </label>

            <label className="auth-field">
              Password
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </label>

            <button
              className="auth-submit"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Creating account..." : "Continue"}
            </button>
          </form>

          <p className="auth-switch">
            Already a Redditor?{" "}
            <Link to="/login">Log In</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
