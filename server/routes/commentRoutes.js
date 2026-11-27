const express = require("express");
const jwt = require("jsonwebtoken");
const {
  getCommentsByPost,
  createComment,
  updateComment,
  deleteComment,
} = require("../controllers/commentController");

const router = express.Router();

// Use teammate's auth middleware once merged; fallback to standard Bearer JWT verification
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
 * /api/comments/post/{postId}:
 *   get:
 *     summary: Get nested comment tree for a post
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Nested comment tree and total count
 */
router.get("/post/:postId", getCommentsByPost);

/**
 * @swagger
 * /api/comments:
 *   post:
 *     summary: Create a top-level comment or reply
 *     tags: [Comments]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [postId, content]
 *             properties:
 *               postId:
 *                 type: string
 *               content:
 *                 type: string
 *               parentCommentId:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Comment created
 */
router.post("/", requireAuth, createComment);

/**
 * @swagger
 * /api/comments/{id}:
 *   put:
 *     summary: Edit own active comment
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content:
 *                 type: string
 *     responses:
 *       200:
 *         description: Comment updated
 *   delete:
 *     summary: Soft-delete own comment or remove as community moderator
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Comment soft-deleted or removed by moderator
 */
router.put("/:id", requireAuth, updateComment);
router.delete("/:id", requireAuth, deleteComment);

module.exports = router;
