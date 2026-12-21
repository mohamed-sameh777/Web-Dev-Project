const express = require("express");
const router = express.Router();

const {
  getUserProfile,
  updateUserProfile,
} = require("../controllers/userController");

const { requireAuth } = require("../middleware/authMiddleware");
const receiveImage = require("../middleware/upload");
/**
 * @swagger
 * /api/users/{username}:
 *   get:
 *     summary: Get public user profile
 *     description: |
 *       Retrieves a user's public profile, including their posts
 *       and comments history. Email and passwordHash are excluded.
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           minLength: 3
 *           maxLength: 20
 *         description: Username of the user to retrieve
 *         example: Ahmed123
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     username:
 *                       type: string
 *                       example: Ahmed123
 *                     avatar:
 *                       type: string
 *                       example: https://example.com/avatar.png
 *                     bio:
 *                       type: string
 *                       example: Software engineering student
 *                     role:
 *                       type: string
 *                       enum: [user, admin]
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                 posts:
 *                   type: array
 *                   items:
 *                     type: object
 *                 comments:
 *                   type: array
 *                   items:
 *                     type: object
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Server error fetching user profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get("/:username", getUserProfile);

/**
 * @swagger
 * /api/users/profile:
 *   patch:
 *     summary: Update logged-in user's profile
 *     description: Updates the authenticated user's bio and avatar.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               bio:
 *                 type: string
 *                 maxLength: 200
 *                 example: Computer Science student
 *               avatar:
 *                 type: string
 *                 example: https://example.com/avatar.png
 *             minProperties: 1
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [avatar]
 *             properties:
 *               bio:
 *                 type: string
 *                 maxLength: 200
 *               avatar:
 *                 type: string
 *                 format: binary
 *                 description: A JPG, PNG or WebP file up to 5 MB.
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     username:
 *                       type: string
 *                     email:
 *                       type: string
 *                     avatar:
 *                       type: string
 *                     bio:
 *                       type: string
 *       400:
 *         description: Invalid profile data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized - missing or invalid JWT token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Server error updating profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       413:
 *         description: Image exceeds 5 MB
 *       502:
 *         description: Image storage could not complete the upload
 *       503:
 *         description: Image storage is not configured
 */
router.patch(
  "/profile",
  requireAuth,
  receiveImage("avatar"),
  updateUserProfile
);
module.exports = router;
