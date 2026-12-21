const express = require("express");
const router = express.Router();
const { searchAll } = require("../controllers/searchController");

/**
 * @swagger
 * components:
 *   schemas:
 *     SearchCommunityResult:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         name:
 *           type: string
 *           example: webdev
 *         description:
 *           type: string
 *           example: A community for full-stack web developers
 *         memberCount:
 *           type: integer
 *           example: 12
 *         createdAt:
 *           type: string
 *           format: date-time
 *     SearchUserResult:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         username:
 *           type: string
 *           example: student_m3
 *         avatar:
 *           type: string
 *           example: ""
 *         bio:
 *           type: string
 *           example: MERN stack developer
 *         createdAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/search:
 *   get:
 *     summary: Search communities, users, and posts by keyword
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *           maxLength: 100
 *           example: web
 *         description: Case-insensitive search keyword (special regex characters are escaped safely)
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [all, communities, users, posts]
 *           default: all
 *         description: Filter which result categories to return
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Maximum number of results per category
 *     responses:
 *       200:
 *         description: Matching results grouped by category, with counts of returned items
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 query:
 *                   type: string
 *                   example: web
 *                 type:
 *                   type: string
 *                   example: all
 *                 counts:
 *                   type: object
 *                   properties:
 *                     communities:
 *                       type: integer
 *                     users:
 *                       type: integer
 *                     posts:
 *                       type: integer
 *                 communities:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SearchCommunityResult'
 *                 users:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SearchUserResult'
 *                 posts:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Post'
 *       400:
 *         description: Missing or invalid search parameters
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       503:
 *         description: Database not connected yet
 */
router.get("/", searchAll);

module.exports = router;
