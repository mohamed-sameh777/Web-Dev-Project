const express = require("express");
const router = express.Router();
const {
  getAllPosts,
  createPost,
  getPostById,
  updatePost,
  deletePost,
} = require("../controllers/postController");
const { requireAuth } = require("../middleware/authMiddleware"); //zawedt dy

// TODO(M1 integration): Once Member 1 merges `server/middleware/authMiddleware.js`,
// import it here and attach it to POST /, PUT /:id, and DELETE /:id.

/**
 * @swagger
 * components:
 *   schemas:
 *     Post:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         title:
 *           type: string
 *           maxLength: 300
 *           example: What are the best VS Code extensions for MERN?
 *         content:
 *           type: string
 *           example: Sharing my favorite extensions for React and Node development.
 *         imageUrl:
 *           type: string
 *           example: ""
 *         author:
 *           type: string
 *           description: User ObjectId (or populated User summary with username & avatar)
 *           example: 65f000000000000000000001
 *         community:
 *           type: string
 *           description: Community ObjectId (or populated Community summary with name & creator)
 *           example: 65f000000000000000000010
 *         voteScore:
 *           type: integer
 *           example: 14
 *         commentCount:
 *           type: integer
 *           example: 3
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     CreatePostInput:
 *       type: object
 *       required: [title, community]
 *       properties:
 *         title:
 *           type: string
 *           maxLength: 300
 *           example: My first Reddit Clone post!
 *         content:
 *           type: string
 *           example: Testing our Post CRUD API through Swagger UI.
 *         imageUrl:
 *           type: string
 *           example: ""
 *         community:
 *           type: string
 *           description: Target Community ObjectId or lowercase community name (e.g. webdev)
 *           example: webdev
 *     UpdatePostInput:
 *       type: object
 *       properties:
 *         title:
 *           type: string
 *           maxLength: 300
 *           example: Updated post title
 *         content:
 *           type: string
 *           example: Updated body text for this post.
 *         imageUrl:
 *           type: string
 *           example: ""
 */

/**
 * @swagger
 * /api/posts:
 *   get:
 *     summary: Get recent posts (optionally filtered by community or author)
 *     tags: [Posts]
 *     parameters:
 *       - in: query
 *         name: community
 *         schema:
 *           type: string
 *         description: Filter posts by community ObjectId or lowercase community name (e.g. webdev)
 *       - in: query
 *         name: author
 *         schema:
 *           type: string
 *         description: Filter posts by author User ObjectId
 *     responses:
 *       200:
 *         description: List of posts sorted newest first
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 posts:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Post'
 *       400:
 *         description: Invalid author ID
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Community not found
 *       503:
 *         description: Database not connected yet
 *   post:
 *     summary: Create a new post in a community
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *       - devUserId: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreatePostInput'
 *     responses:
 *       201:
 *         description: Post created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Post created successfully
 *                 post:
 *                   $ref: '#/components/schemas/Post'
 *       400:
 *         description: Validation error (empty title, title > 300 chars, invalid URL or user ID)
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Target community not found
 *       503:
 *         description: Database not connected yet
 */
router.get("/", getAllPosts);
router.post("/", requireAuth, createPost); //zawedt al requireAuth

/**
 * @swagger
 * /api/posts/{id}:
 *   get:
 *     summary: Get a single post by ID
 *     tags: [Posts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: MongoDB Post ObjectId
 *     responses:
 *       200:
 *         description: Single post document
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 post:
 *                   $ref: '#/components/schemas/Post'
 *       400:
 *         description: Invalid post ID format
 *       404:
 *         description: Post not found
 *       503:
 *         description: Database not connected yet
 *   put:
 *     summary: Edit your own post (author only)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *       - devUserId: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: MongoDB Post ObjectId
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdatePostInput'
 *     responses:
 *       200:
 *         description: Post updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Post updated successfully
 *                 post:
 *                   $ref: '#/components/schemas/Post'
 *       400:
 *         description: Validation error or invalid ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Forbidden — only the post author can edit this post
 *       404:
 *         description: Post not found
 *       503:
 *         description: Database not connected yet
 *   delete:
 *     summary: Delete a post (post author OR community moderator)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *       - devUserId: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: MongoDB Post ObjectId
 *     responses:
 *       200:
 *         description: Post deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Post deleted successfully
 *                 postId:
 *                   type: string
 *                 deletedBy:
 *                   type: string
 *                   enum: [author, moderator]
 *       400:
 *         description: Invalid post ID format
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Forbidden — only the post author or community moderator can delete this post
 *       404:
 *         description: Post not found
 *       503:
 *         description: Database not connected yet
 */
router.get("/:id", getPostById);
router.put("/:id", requireAuth, updatePost);
router.delete("/:id", requireAuth, deletePost);

module.exports = router;
