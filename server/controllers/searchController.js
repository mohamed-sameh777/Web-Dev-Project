const mongoose = require("mongoose");
const Community = require("../models/Community");
const User = require("../models/User");
const Post = require("../models/Post");

const VALID_TYPES = new Set(["all", "communities", "users", "posts"]);

// Escape special RegExp characters (e.g. "c++", "[react]") so user input
// is searched literally and never crashes MongoDB with an invalid regex.
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Guard helper: return clean 503 if MongoDB is not connected
function ensureDbConnected(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      message: "Database is not connected yet. Check MONGO_URI in server/.env.",
    });
    return false;
  }
  return true;
}

// GET /api/search?q=<keyword>&type=all|communities|users|posts&limit=10
const searchAll = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const type =
      typeof req.query.type === "string"
        ? req.query.type.trim().toLowerCase()
        : "all";
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isNaN(parsedLimit)
      ? 10
      : Math.min(Math.max(parsedLimit, 1), 50);

    if (!rawQuery) {
      return res
        .status(400)
        .json({ message: "Search query parameter 'q' is required" });
    }
    if (rawQuery.length > 100) {
      return res
        .status(400)
        .json({ message: "Search query cannot exceed 100 characters" });
    }
    if (!VALID_TYPES.has(type)) {
      return res.status(400).json({
        message: "Invalid search type. Use: all, communities, users, or posts",
      });
    }

    const regex = new RegExp(escapeRegex(rawQuery), "i");

    // Run only the requested category queries in parallel
    const shouldSearchCommunities = type === "all" || type === "communities";
    const shouldSearchUsers = type === "all" || type === "users";
    const shouldSearchPosts = type === "all" || type === "posts";

    const [rawCommunities, users, posts] = await Promise.all([
      shouldSearchCommunities
        ? Community.find({
            $or: [{ name: regex }, { description: regex }],
          })
            .select("name description creator members createdAt")
            .sort({ name: 1 })
            .limit(limit)
            .lean()
        : Promise.resolve([]),

      shouldSearchUsers
        ? User.find({
            $or: [{ username: regex }, { bio: regex }],
          })
            // Privacy: never expose email or passwordHash in public search results
            .select("username avatar bio createdAt")
            .sort({ username: 1 })
            .limit(limit)
            .lean()
        : Promise.resolve([]),

      shouldSearchPosts
        ? Post.find({
            $or: [{ title: regex }, { content: regex }],
          })
            .active()
            .populate("community", "name description creator moderators")
            .populate("author", "username avatar")
            .sort({ voteScore: -1, createdAt: -1 })
            .limit(limit)
            .lean()
        : Promise.resolve([]),
    ]);

    const communities = rawCommunities.map((comm) => ({
      _id: comm._id,
      name: comm.name,
      description: comm.description,
      creator: comm.creator,
      memberCount: Array.isArray(comm.members) ? comm.members.length : 0,
      createdAt: comm.createdAt,
    }));

    return res.status(200).json({
      query: rawQuery,
      type,
      counts: {
        communities: communities.length,
        users: users.length,
        posts: posts.length,
      },
      communities,
      users,
      posts,
    });
  } catch (error) {
    console.error("searchAll error:", error);
    return res.status(500).json({ message: "Search failed. Please try again." });
  }
};

module.exports = {
  searchAll,
  escapeRegex,
};
