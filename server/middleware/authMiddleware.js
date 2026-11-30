const jwt = require("jsonwebtoken");

// 1. Strict Gatekeeper: Blocks guests (returns 401 if token is missing or invalid)
// Used by: M1 (profile edit, /me), M2 (create/join community), M3 (create/edit post), M5 (voting), M6 (comments)
const requireAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Access denied. No token provided." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach both `id` and `_id` so all teammates' controllers/middlewares work seamlessly
    const userId = decoded.id || decoded._id;
    req.user = {
      id: userId,
      _id: userId,
      username: decoded.username,
    };

    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
};

// 2. Soft Gatekeeper: Attaches req.user if logged in, or sets req.user = null for guests
// Used by: M4 (Feeds) to show whether the logged-in user already upvoted/downvoted each post
const optionalAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      req.user = null;
      return next();
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const userId = decoded.id || decoded._id;
    req.user = {
      id: userId,
      _id: userId,
      username: decoded.username,
    };

    next();
  } catch (_error) {
    // Even if token is expired/invalid, don't block a guest from viewing public feeds
    req.user = null;
    next();
  }
};

module.exports = { requireAuth, optionalAuth };