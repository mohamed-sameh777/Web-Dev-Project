const express = require("express");
const { requireAuth } = require("../middleware/authMiddleware");
const { summarizePost } = require("../controllers/aiController");

const router = express.Router();

/**
 * @swagger
 * /api/ai/summarize/{postId}:
 *   post:
 *     summary: Generate or return cached AI summary for a post
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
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
 *       409:
 *         description: The post changed while the summary was being generated
 */
router.post("/summarize/:postId", requireAuth, summarizePost);

module.exports = router;
