const mongoose = require("mongoose");
const Post = require("../models/Post");
const Community = require("../models/Community");
// Register Member 1's User model so .populate("author") always works
require("../models/User");

// Guard helper: fail fast with a clear message if MongoDB is not connected yet
function ensureDbConnected(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      message:
        "Database is not connected yet. Add MONGO_URI to server/.env and connect MongoDB in server/config/db.js.",
    });
    return false;
  }
  return true;
}

// Helper: extract the logged-in user's ID.
// Once Member 1 merges `authMiddleware`, `req.user.id` / `req.user._id` will be set automatically.
// Until then, `x-user-id` header (or `req.body.author` on create) lets us test locally.
function getCurrentUserId(req, allowBodyFallback = false) {
  if (req.user) {
    return req.user.id || req.user._id;
  }
  if (req.headers["x-user-id"]) {
    return req.headers["x-user-id"];
  }
  if (allowBodyFallback && req.body && req.body.author) {
    return req.body.author;
  }
  return null;
}

// Helper: safely populate related documents.
// `User` is only populated once Member 1 registers the User model in Mongoose.
function populatePostQuery(query) {
  let populated = query.populate(
    "community",
    "name description creator moderators"
  );
  if (mongoose.models.User) {
    populated = populated.populate("author", "username avatar");
  }
  return populated;
}

// Helper: basic URL check for optional imageUrl field
function isValidHttpUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// Helper: resolve a community by either MongoDB ObjectId or community name (e.g. "webdev")
async function findCommunityByIdOrName(identifier) {
  if (!identifier) return null;
  if (mongoose.Types.ObjectId.isValid(identifier)) {
    const byId = await Community.findById(identifier);
    if (byId) return byId;
  }
  return Community.findOne({ name: String(identifier).trim().toLowerCase() });
}

// GET /api/posts — List recent posts (optional filters: ?community=...&author=...)
// Note: Member 4 will build full paginated/sorted Feeds (New/Top + infinite scroll).
const getAllPosts = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const filter = {};

    if (req.query.community) {
      const communityDoc = await findCommunityByIdOrName(req.query.community);
      if (!communityDoc) {
        return res.status(404).json({ message: "Community not found" });
      }
      filter.community = communityDoc._id;
    }

    if (req.query.author) {
      if (!mongoose.Types.ObjectId.isValid(req.query.author)) {
        return res.status(400).json({ message: "Invalid author ID" });
      }
      filter.author = req.query.author;
    }

    const posts = await populatePostQuery(
      Post.find(filter).sort({ createdAt: -1 }).limit(50)
    );

    return res.status(200).json({ posts });
  } catch (error) {
    console.error("getAllPosts error:", error);
    return res.status(500).json({ message: "Failed to fetch posts" });
  }
};

// POST /api/posts — Create a new post in a community
const createPost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req, true);
    if (!userId) {
      return res
        .status(401)
        .json({ message: "Authentication required. Please log in." });
    }
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const { title, content = "", imageUrl = "", community } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: "Post title is required" });
    }
    if (String(title).trim().length > 300) {
      return res
        .status(400)
        .json({ message: "Post title cannot exceed 300 characters" });
    }
    if (!community) {
      return res
        .status(400)
        .json({ message: "Please select a community for your post" });
    }
    if (!isValidHttpUrl(String(imageUrl).trim())) {
      return res
        .status(400)
        .json({ message: "Image URL must start with http:// or https://" });
    }

    const communityDoc = await findCommunityByIdOrName(community);
    if (!communityDoc) {
      return res.status(404).json({ message: "Community not found" });
    }

    const created = await Post.create({
      title: String(title).trim(),
      content: String(content).trim(),
      imageUrl: String(imageUrl).trim(),
      author: userId,
      community: communityDoc._id,
    });

    const post = await populatePostQuery(Post.findById(created._id));

    return res.status(201).json({
      message: "Post created successfully",
      post,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const firstMsg = Object.values(error.errors)[0]?.message;
      return res.status(400).json({ message: firstMsg || "Invalid post data" });
    }
    console.error("createPost error:", error);
    return res.status(500).json({ message: "Failed to create post" });
  }
};

// GET /api/posts/:id — Fetch a single post (used by Edit page & Member 6 Post Detail)
const getPostById = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await populatePostQuery(Post.findById(id));
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    return res.status(200).json({ post });
  } catch (error) {
    console.error("getPostById error:", error);
    return res.status(500).json({ message: "Failed to fetch post" });
  }
};

// PUT /api/posts/:id — Edit an existing post (Author ONLY)
const updatePost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req);
    if (!userId) {
      return res
        .status(401)
        .json({ message: "Authentication required. Please log in." });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    // Ownership validation (Requirement #13: edit only your own posts)
    if (post.author.toString() !== String(userId)) {
      return res
        .status(403)
        .json({ message: "Forbidden: you can only edit your own posts" });
    }

    const { title, content, imageUrl } = req.body;

    if (title !== undefined) {
      const trimmedTitle = String(title).trim();
      if (!trimmedTitle) {
        return res.status(400).json({ message: "Post title cannot be empty" });
      }
      if (trimmedTitle.length > 300) {
        return res
          .status(400)
          .json({ message: "Post title cannot exceed 300 characters" });
      }
      post.title = trimmedTitle;
    }

    if (content !== undefined) {
      post.content = String(content).trim();
    }

    if (imageUrl !== undefined) {
      const trimmedUrl = String(imageUrl).trim();
      if (!isValidHttpUrl(trimmedUrl)) {
        return res
          .status(400)
          .json({ message: "Image URL must start with http:// or https://" });
      }
      post.imageUrl = trimmedUrl;
    }

    await post.save();
    const updatedPost = await populatePostQuery(Post.findById(post._id));

    return res.status(200).json({
      message: "Post updated successfully",
      post: updatedPost,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const firstMsg = Object.values(error.errors)[0]?.message;
      return res.status(400).json({ message: firstMsg || "Invalid post data" });
    }
    console.error("updatePost error:", error);
    return res.status(500).json({ message: "Failed to update post" });
  }
};

// DELETE /api/posts/:id — Delete a post (Author OR Community Moderator)
const deletePost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req);
    if (!userId) {
      return res
        .status(401)
        .json({ message: "Authentication required. Please log in." });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await Post.findById(id).populate(
      "community",
      "name creator moderators"
    );
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    // Requirement #13 (Author) & Requirement #14 (Community Creator or Listed Moderator)
    const isAuthor = post.author.toString() === String(userId);
    const isCreator =
      post.community &&
      post.community.creator &&
      post.community.creator.toString() === String(userId);
    const isListedMod =
      Array.isArray(post.community?.moderators) &&
      post.community.moderators.some(
        (modId) => modId.toString() === String(userId)
      );
    const isModerator = Boolean(isCreator || isListedMod);

    if (!isAuthor && !isModerator) {
      return res.status(403).json({
        message:
          "Forbidden: only the post author or community moderator can delete this post",
      });
    }

    await Post.findByIdAndDelete(id);

    return res.status(200).json({
      message: "Post deleted successfully",
      postId: id,
      deletedBy: isAuthor ? "author" : "moderator",
    });
  } catch (error) {
    console.error("deletePost error:", error);
    return res.status(500).json({ message: "Failed to delete post" });
  }
};

module.exports = {
  getAllPosts,
  createPost,
  getPostById,
  updatePost,
  deletePost,
};
