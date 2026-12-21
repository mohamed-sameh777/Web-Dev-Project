const express = require("express");
const { requireAuth } = require("../middleware/authMiddleware");
const {
  getConversations,
  getOrCreateConversation,
  getMessages,
  sendMessage,
} = require("../controllers/chatController");

const router = express.Router();

/**
 * @swagger
 * /api/chat/conversations:
 *   get:
 *     summary: Get all 1-on-1 conversations for the logged-in user
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of conversations sorted by latest message, including unread counts
 *       401:
 *         description: Authentication required
 *   post:
 *     summary: Find or create a 1-on-1 conversation with another user
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [recipientId]
 *             properties:
 *               recipientId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Existing conversation returned
 *       201:
 *         description: New conversation created
 *       400:
 *         description: Invalid recipientId or attempted self-chat
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Recipient user not found
 */
router.get("/conversations", requireAuth, getConversations);
router.post("/conversations", requireAuth, getOrCreateConversation);

/**
 * @swagger
 * /api/chat/conversations/{conversationId}/messages:
 *   get:
 *     summary: Get chronological message history for a conversation and mark unread messages as read
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *     responses:
 *       200:
 *         description: Chronological list of messages
 *       400:
 *         description: Invalid conversation ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Forbidden — requester is not a participant
 *       404:
 *         description: Conversation not found
 *   post:
 *     summary: Send a message in a conversation (persists to MongoDB and broadcasts via Socket.io)
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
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
 *                 maxLength: 2000
 *     responses:
 *       201:
 *         description: Message saved and broadcast
 *       400:
 *         description: Invalid conversationId or message content
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Forbidden — requester is not a participant
 *       404:
 *         description: Conversation not found
 */
router.get("/conversations/:conversationId/messages", requireAuth, getMessages);
router.post("/conversations/:conversationId/messages", requireAuth, sendMessage);

module.exports = router;
