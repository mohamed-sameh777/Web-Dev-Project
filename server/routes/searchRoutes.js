const express = require("express");
const router = express.Router();

/**
 * @swagger
 * /api/search:
 *   get:
 *     summary: Search communities and users (Member 3 — full MongoDB query in Step 4)
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *           example: webdev
 *         description: Search keyword (case-insensitive)
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [all, communities, users, posts]
 *           default: all
 *         description: Filter which categories to search
 *     responses:
 *       200:
 *         description: Matching search results grouped by category
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 query:
 *                   type: string
 *                   example: webdev
 *                 type:
 *                   type: string
 *                   example: all
 *                 communities:
 *                   type: array
 *                   items:
 *                     type: object
 *                 users:
 *                   type: array
 *                   items:
 *                     type: object
 *       400:
 *         description: Missing search query
 */
router.get("/", (req, res) => {
  const query = (req.query.q || "").trim();
  const type = req.query.type || "all";

  return res.status(200).json({
    message: "Search endpoint registered — full MongoDB search coming in Step 4",
    query,
    type,
    communities: [],
    users: [],
  });
});

module.exports = router;
