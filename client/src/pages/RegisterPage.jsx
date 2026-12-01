import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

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
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 420, margin: "40px auto", background: "#fff", border: "1px solid #e5ebee", borderRadius: 16, padding: 28 }}>
      <h2 style={{ margin: "0 0 6px", fontSize: 22, color: "#0f1a1c" }}>Sign Up</h2>
      <p style={{ margin: "0 0 20px", fontSize: 14, color: "#576f76" }}>
        Create your Reddit Clone account
      </p>

      {error && (
        <div style={{ background: "#fff5f4", border: "1px solid #fecdca", color: "#b42318", borderRadius: 12, padding: "10px 14px", fontSize: 13, marginBottom: 16 }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 600, color: "#0f1a1c" }}>
          Username
          <input
            type="text"
            required
            minLength={3}
            maxLength={20}
            pattern="^[a-zA-Z0-9_-]+$"
            title="3–20 characters: letters, numbers, underscores, or hyphens"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. noreen_dev"
            style={{ border: "1px solid #c7d2d9", borderRadius: 12, padding: "11px 14px", fontSize: 14 }}
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 600, color: "#0f1a1c" }}>
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            style={{ border: "1px solid #c7d2d9", borderRadius: 12, padding: "11px 14px", fontSize: 14 }}
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 600, color: "#0f1a1c" }}>
          Password
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            style={{ border: "1px solid #c7d2d9", borderRadius: 12, padding: "11px 14px", fontSize: 14 }}
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          style={{
            marginTop: 4,
            background: "#ff4500",
            color: "#fff",
            border: "none",
            borderRadius: 999,
            padding: "12px 18px",
            fontSize: 14,
            fontWeight: 700,
            cursor: submitting ? "not-allowed" : "pointer",
            opacity: submitting ? 0.7 : 1,
          }}
        >
          {submitting ? "Creating account..." : "Sign Up"}
        </button>
      </form>

      <p style={{ marginTop: 18, fontSize: 13, color: "#576f76", textAlign: "center" }}>
        Already have an account?{" "}
        <Link to="/login" style={{ color: "#0045ac", fontWeight: 600, textDecoration: "none" }}>
          Log In
        </Link>
      </p>
    </div>
  );
}