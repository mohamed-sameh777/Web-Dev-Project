const express = require('express');
const router = express.Router();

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
 */
router.get('/', (req, res) => res.json({ message: 'Get all communities - ready' }));
router.post('/', (req, res) => res.status(201).json({ message: 'Create community - ready' }));

/**
 * @swagger
 * /api/communities/{name}/join:
 *   post:
 *     summary: Join a community
 *     tags: [Communities]
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Joined community
 */
router.post('/:name/join', (req, res) => res.json({ message: `Joined ${req.params.name}` }));

/**
 * @swagger
 * /api/communities/{name}/leave:
 *   post:
 *     summary: Leave a community
 *     tags: [Communities]
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Left community
 */
router.post('/:name/leave', (req, res) => res.json({ message: `Left ${req.params.name}` }));

module.exports = router;
