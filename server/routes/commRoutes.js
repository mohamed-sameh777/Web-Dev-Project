const express = require('express');
const router = express.Router();
const {
  getAllCommunities,
  getCommunityByName,
  createCommunity,
  joinCommunity,
  leaveCommunity,
} = require('../controllers/communityController');
const { requireAuth } = require('../middleware/authMiddleware');

/**
 * @swagger
 * /api/communities:
 *   get:
 *     summary: Get all communities
 *     tags: [Communities]
 *     responses:
 *       200:
 *         description: List of communities
 *   post:
 *     summary: Create a new community
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Community created
 *       400:
 *         description: Invalid community name or description
 *       401:
 *         description: Authentication required
 *       409:
 *         description: Community name already exists
 */
router.get('/', getAllCommunities);
router.post('/', requireAuth, createCommunity);

/**
 * @swagger
 * /api/communities/{name}:
 *   get:
 *     summary: Get a community by name
 *     tags: [Communities]
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *         description: Community name (slug)
 *     responses:
 *       200:
 *         description: Community details
 *       404:
 *         description: Community not found
 */
router.get('/:name', getCommunityByName);

/**
 * @swagger
 * /api/communities/{name}/join:
 *   post:
 *     summary: Join a community
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *         description: Community name (slug)
 *     responses:
 *       200:
 *         description: Joined community
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Community not found
 */
router.post('/:name/join', requireAuth, joinCommunity);

/**
 * @swagger
 * /api/communities/{name}/leave:
 *   post:
 *     summary: Leave a community
 *     description: Community creators and listed moderators cannot leave.
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *         description: Community name (slug)
 *     responses:
 *       200:
 *         description: Left community
 *       401:
 *         description: Authentication required
 *       403:
 *         description: The user is a community creator or moderator
 *       404:
 *         description: Community not found
 */
router.post('/:name/leave', requireAuth, leaveCommunity);

module.exports = router;
