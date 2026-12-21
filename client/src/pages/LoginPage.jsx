import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./AuthPages.css";
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
   const returnTo = state?.returnTo;
   const destination =
    typeof returnTo === "string" &&
    /^\/(submit|posts\/[a-f\d]{24}\/edit)$/i.test(returnTo)
      ? returnTo
      : "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
   try {
      await login({ email, password });
      navigate(destination, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Invalid email or password."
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
            <h1>Join the most interesting place on the internet.</h1>
            <p>
              Discover communities, share your ideas, and
              connect with people who love what you love.
            </p>
          </div>

          <div className="auth-promo-bottom">
            Your community is waiting for you.
          </div>
        </section>

        <section className="auth-form-panel">
          <div className="auth-heading">
            <h2>Log In</h2>
            <p>Welcome back! Enter your details to continue.</p>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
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
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </label>

            <button
              className="auth-submit"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Logging in..." : "Log In"}
            </button>
          </form>

          <p className="auth-switch">
            New to Reddit Clone?{" "}
            <Link to="/register">Sign Up</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
