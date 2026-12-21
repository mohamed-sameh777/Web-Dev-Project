const express = require("express");
const { requireAuth } = require("../middleware/authMiddleware");
const {
  getCommentsByPost,
  createComment,
  updateComment,
  deleteComment,
} = require("../controllers/commentController");

const router = express.Router();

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
 *         description: Nested comment tree and count of all entries, including placeholders for removed comments
 */
router.get("/post/:postId", getCommentsByPost);

/**
 * @swagger
 * /api/comments:
 *   post:
 *     summary: Create a top-level comment or reply
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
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
 *       401:
 *         description: Authentication required
 */
router.post("/", requireAuth, createComment);

/**
 * @swagger
 * /api/comments/{id}:
 *   put:
 *     summary: Edit own active comment
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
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
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Only the author can edit a comment
 *   delete:
 *     summary: Soft-delete own comment or remove as community moderator
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Comment soft-deleted or removed by moderator
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Only the author or a community moderator can remove a comment
 */
router.put("/:id", requireAuth, updateComment);
router.delete("/:id", requireAuth, deleteComment);

module.exports = router;
