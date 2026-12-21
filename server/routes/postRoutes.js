const express = require("express");
const router = express.Router();
const {
  getAllPosts,
  createPost,
  getPostById,
  updatePost,
  deletePost,
} = require("../controllers/postController");
const { requireAuth } = require("../middleware/authMiddleware");
const receiveImage = require("../middleware/upload");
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
 *           maxLength: 40000
 *           example: Sharing my favorite extensions for React and Node development.
 *         imageUrl:
 *           type: string
 *           example: ""
 *         author:
 *           type: object
 *           nullable: true
 *           properties:
 *             _id: { type: string }
 *             username: { type: string }
 *             avatar: { type: string }
 *         community:
 *           type: object
 *           nullable: true
 *           properties:
 *             _id: { type: string }
 *             name: { type: string }
 *             description: { type: string }
 *             creator: { type: string }
 *             moderators:
 *               type: array
 *               items: { type: string }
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
 *         editedAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *           description: Time of the last post edit, if recorded.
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
 *           maxLength: 40000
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
 *           maxLength: 40000
 *           example: Updated body text for this post.
 *         imageUrl:
 *           type: string
 *           example: ""
 */

/**
 * @swagger
 * /api/posts:
 *   get:
 *     summary: Get paginated & sorted posts (optionally filtered by community or author)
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
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [new, top]
 *           default: new
 *         description: Sort posts by newest (new) or highest voteScore (top)
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number. When a cursor is provided this only labels the response.
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Continue from nextCursor using the same sort and filters. Overrides the page offset.
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Number of posts per page (max 50)
 *     responses:
 *       200:
 *         description: Paginated list of visible posts
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 posts:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Post'
 *                 page:
 *                   type: integer
 *                   example: 1
 *                 limit:
 *                   type: integer
 *                   example: 10
 *                 total:
 *                   type: integer
 *                   example: 25
 *                 totalPages:
 *                   type: integer
 *                   example: 3
 *                 nextCursor:
 *                   type: string
 *                   nullable: true
 *                   description: Position after the final post, or null on the last page.
 *                 hasMore:
 *                   type: boolean
 *                   example: true
 *       400:
 *         description: Invalid community filter, author ID, cursor or page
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
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreatePostInput'
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, community, image]
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 300
 *               content:
 *                 type: string
 *                 maxLength: 40000
 *               community:
 *                 type: string
 *                 description: Community ID or name.
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: A JPG, PNG or WebP file up to 5 MB.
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
 *         description: Invalid request body, post fields, or community identifier
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Target community not found
 *       413:
 *         description: Image exceeds 5 MB
 *       502:
 *         description: Image storage could not complete the upload
 *       503:
 *         description: Database unavailable or image storage is not configured
 */
router.get("/", getAllPosts);
router.post("/", requireAuth, receiveImage("image"), createPost);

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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [image]
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 300
 *               content:
 *                 type: string
 *                 maxLength: 40000
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: A JPG, PNG or WebP file up to 5 MB.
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
 *       413:
 *         description: Image exceeds 5 MB
 *       502:
 *         description: Image storage could not complete the upload
 *       503:
 *         description: Database unavailable or image storage is not configured
 *   delete:
 *     summary: Delete a post (post author OR community moderator)
 *     description: Hides the post and its discussion from public reads.
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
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
router.put("/:id", requireAuth, receiveImage("image"), updatePost);
router.delete("/:id", requireAuth, deletePost);

module.exports = router;
