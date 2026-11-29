const express = require("express");
const router = express.Router();
const {
  getAllPosts,
  createPost,
  getPostById,
  updatePost,
  deletePost,
} = require("../controllers/postController");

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
 *           description: User ObjectId (or populated User summary)
 *         community:
 *           type: string
 *           description: Community ObjectId (or populated Community summary)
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
 *         description: Filter posts by community ID or community name (e.g. webdev)
 *       - in: query
 *         name: author
 *         schema:
 *           type: string
 *         description: Filter posts by author User ID
 *     responses:
 *       200:
 *         description: List of posts
 *       400:
 *         description: Invalid author ID
 *       404:
 *         description: Community not found
 *   post:
 *     summary: Create a new post in a community
 *     tags: [Posts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, community]
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 300
 *               content:
 *                 type: string
 *               imageUrl:
 *                 type: string
 *               community:
 *                 type: string
 *                 description: Community ObjectId or community name
 *     responses:
 *       201:
 *         description: Post created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Community not found
 */
router.get("/", getAllPosts);
router.post("/", createPost);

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
 *         description: MongoDB Post ID
 *     responses:
 *       200:
 *         description: Single post document
 *       400:
 *         description: Invalid post ID
 *       404:
 *         description: Post not found
 *   put:
 *     summary: Edit your own post (author only)
 *     tags: [Posts]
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
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 300
 *               content:
 *                 type: string
 *               imageUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Post updated successfully
 *       400:
 *         description: Validation error or invalid ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Only the post author can edit this post
 *       404:
 *         description: Post not found
 *   delete:
 *     summary: Delete a post (post author or community moderator)
 *     tags: [Posts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Post deleted successfully
 *       400:
 *         description: Invalid post ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Only the post author or community moderator can delete this post
 *       404:
 *         description: Post not found
 */
router.get("/:id", getPostById);
router.put("/:id", updatePost);
router.delete("/:id", deletePost);

module.exports = router;
