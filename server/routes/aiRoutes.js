const express = require("express");
const jwt = require("jsonwebtoken");
const { summarizePost } = require("../controllers/aiController");

const router = express.Router();

// Reuse teammate's auth middleware once merged; fallback to Bearer JWT check
const resolveAuthMiddleware = () => {
  const candidates = ["../middleware/authMiddleware", "../middleware/auth"];
  for (const modPath of candidates) {
    try {
      const mod = require(modPath);
      if (typeof mod === "function") return mod;
      if (typeof mod?.protect === "function") return mod.protect;
      if (typeof mod?.auth === "function") return mod.auth;
      if (typeof mod?.verifyToken === "function") return mod.verifyToken;
    } catch {
      // Teammate middleware not present yet
    }
  }

  return (req, res, next) => {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "No token provided" });
    }
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded.user || decoded;
      return next();
    } catch {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
  };
};

const requireAuth = resolveAuthMiddleware();

/**
 * @swagger
 * /api/ai/summarize/{postId}:
 *   post:
 *     summary: Generate or return cached AI summary for a post
 *     tags: [AI]
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Summary returned (cached or freshly generated)
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Post not found
 */
router.post("/summarize/:postId", requireAuth, summarizePost);

module.exports = router;
