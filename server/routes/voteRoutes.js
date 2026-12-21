const express = require("express");
const { requireAuth, optionalAuth } = require("../middleware/authMiddleware");
const {
  castVote,
  removeVote,
  getVoteState,
  getMyVotes,
} = require("../controllers/voteController");

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     CastVoteInput:
 *       type: object
 *       required: [targetType, targetId, value]
 *       properties:
 *         targetType:
 *           type: string
 *           enum: [post, comment]
 *           example: post
 *         targetId:
 *           type: string
 *           description: ObjectId of the Post or Comment being voted on
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         value:
 *           type: integer
 *           enum: [1, -1, 0]
 *           description: "1 = upvote, -1 = downvote, 0 = remove my vote. Sending the same value twice is safe (idempotent)."
 *           example: 1
 *     VoteResult:
 *       type: object
 *       properties:
 *         targetType:
 *           type: string
 *           example: post
 *         targetId:
 *           type: string
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         voteScore:
 *           type: integer
 *           description: The target's up-to-date total score after this vote
 *           example: 15
 *         userVote:
 *           type: integer
 *           enum: [1, -1, 0]
 *           description: The current user's vote on this target (0 = no vote)
 *           example: 1
 */

/**
 * @swagger
 * /api/votes:
 *   post:
 *     summary: Upvote, downvote, switch or remove your vote on a post or comment (atomic)
 *     description: >
 *       Concurrency-safe. A unique index on (user, targetType, target) guarantees one vote per user per
 *       target, and the target's voteScore is changed only with $inc using the delta between the new and
 *       previous vote (e.g. switching up -> down changes the score by -2).
 *       A MongoDB transaction commits the vote and score together.
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CastVoteInput'
 *     responses:
 *       200:
 *         description: Vote registered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VoteResult'
 *       400:
 *         description: Invalid targetType, targetId or value
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Post, comment or parent post is missing or removed
 */
router.post("/", requireAuth, castVote);

/**
 * @swagger
 * /api/votes/mine:
 *   get:
 *     summary: Get my votes for a batch of posts or comments
 *     description: Used by the UI to highlight arrows for a whole feed or comment tree with ONE request.
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: targetType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [post, comment]
 *       - in: query
 *         name: ids
 *         required: true
 *         schema:
 *           type: string
 *         description: Comma-separated ObjectIds (max 100)
 *         example: 665f1a2b3c4d5e6f7a8b9c0d,665f1a2b3c4d5e6f7a8b9c0e
 *     responses:
 *       200:
 *         description: Map of targetId -> my vote (ids I have not voted on are absent)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 votes:
 *                   type: object
 *                   additionalProperties:
 *                     type: integer
 *                     enum: [1, -1]
 *                   example:
 *                     665f1a2b3c4d5e6f7a8b9c0d: 1
 *       401:
 *         description: Authentication required
 */
router.get("/mine", requireAuth, getMyVotes);

/**
 * @swagger
 * /api/votes/{targetType}/{targetId}:
 *   get:
 *     summary: Get a target's current score and (if logged in) my vote on it
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: targetType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [post, comment]
 *       - in: path
 *         name: targetId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Current vote state
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VoteResult'
 *       404:
 *         description: Target not found
 *   delete:
 *     summary: Remove my vote from a post or comment
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: targetType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [post, comment]
 *       - in: path
 *         name: targetId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Vote removed (userVote is 0)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VoteResult'
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Target not found
 */
router.get("/:targetType/:targetId", optionalAuth, getVoteState);
router.delete("/:targetType/:targetId", requireAuth, removeVote);

module.exports = router;