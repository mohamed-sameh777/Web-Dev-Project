const mongoose = require("mongoose");
const Post = require("../models/Post");
const Community = require("../models/Community");
require("../models/User");

function ensureDbConnected(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ message: "The database is unavailable. Please try again." });
    return false;
  }
  return true;
}

function getCurrentUserId(req) {
  const userId = req.user?.id ?? req.user?._id;
  return mongoose.isObjectIdOrHexString(userId) ? userId : null;
}

function populatePostQuery(query) {
  return query.populate([
    { path: "community", select: "name description creator moderators" },
    { path: "author", select: "username avatar" },
  ]);
}

function validatePostFields(body, { creating = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Send the post fields as a JSON object." };
  }

  const { title, content, imageUrl } = body;
  const fields = {};
  if (creating || title !== undefined) {
    if (typeof title !== "string" || !title.trim()) {
      return { error: "Post title is required." };
    }
    fields.title = title.trim();
    if (fields.title.length > 300) {
      return { error: "Post title cannot exceed 300 characters." };
    }
  }

  if (content !== undefined) {
    if (typeof content !== "string") return { error: "Post body must be text." };
    fields.content = content.trim();
    if (fields.content.length > 40_000) {
      return { error: "Post body cannot exceed 40000 characters." };
    }
  }

  if (imageUrl !== undefined) {
    if (typeof imageUrl !== "string") return { error: "Image URL must be text." };
    fields.imageUrl = imageUrl.trim();
    if (fields.imageUrl) {
      try {
        const { protocol } = new URL(fields.imageUrl);
        if (protocol !== "http:" && protocol !== "https:") {
          return { error: "Enter a valid HTTP or HTTPS image URL." };
        }
      } catch {
        return { error: "Enter a valid HTTP or HTTPS image URL." };
      }
    }
  }

  return { fields };
}

async function findCommunityByIdOrName(identifier) {
  if (mongoose.isObjectIdOrHexString(identifier)) {
    const byId = await Community.findById(identifier);
    if (byId) return byId;
  }
  return Community.findOne({ name: identifier.toLowerCase() });
}

// GET /api/posts — Paginated & sorted feed
// Optional query params: ?community=<id|name>&author=<id>&sort=new|top&page=1&limit=10
const getAllPosts = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;
    const { community, author } = req.query;
    const filter = {};

    if (community !== undefined) {
      if (typeof community !== "string" || !community.trim()) {
        return res
          .status(400)
          .json({ message: "Provide a valid community ID or name." });
      }
      const communityDoc = await findCommunityByIdOrName(community.trim());
      if (!communityDoc) {
        return res.status(404).json({ message: "Community not found" });
      }
      filter.community = communityDoc._id;
    }

    if (author !== undefined) {
      if (!mongoose.isObjectIdOrHexString(author)) {
        return res.status(400).json({ message: "Invalid author ID" });
      }
      filter.author = author;
    }

    // 1. Sorting: default "new", allow "top" (with _id tie-breaker)
    const sortParam = String(req.query.sort || "new").toLowerCase();
    const sortQuery =
      sortParam === "top"
        ? { voteScore: -1, createdAt: -1, _id: -1 }
        : { createdAt: -1, _id: -1 };

    // 2. Pagination: safe defaults (page=1, limit=10) & max cap (50)
    const parsedPage = parseInt(req.query.page, 10);
    const parsedLimit = parseInt(req.query.limit, 10);
    const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
    const limit =
      Number.isNaN(parsedLimit) || parsedLimit < 1
        ? 10
        : Math.min(parsedLimit, 50);
    const skip = (page - 1) * limit;

    // 3. Run paginated query + total count in parallel (keeping .active() for soft-deletes)
    const [posts, total] = await Promise.all([
      populatePostQuery(
        Post.find(filter).active().sort(sortQuery).skip(skip).limit(limit)
      ),
      Post.countDocuments(filter).active(),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;
    const hasMore = page < totalPages;

    return res.json({
      posts,
      page,
      limit,
      total,
      totalPages,
      hasMore,
    });
  } catch (error) {
    console.error("getAllPosts error:", error);
    return res.status(500).json({ message: "Failed to fetch posts" });
  }
};

const createPost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req);
    if (!userId) return res.status(401).json({ message: "Authentication required. Please log in." });

    const { fields, error: validationError } = validatePostFields(req.body, { creating: true });
    if (validationError) return res.status(400).json({ message: validationError });

    const { community } = req.body;
    if (typeof community !== "string" || !community.trim()) {
      return res.status(400).json({ message: "Please select a community for your post." });
    }
    const communityDoc = await findCommunityByIdOrName(community.trim());
    if (!communityDoc) return res.status(404).json({ message: "Community not found" });

    const post = await Post.create({
      ...fields,
      author: userId,
      community: communityDoc._id,
      editedAt: null,
    });
    await populatePostQuery(post);
    return res.status(201).json({ message: "Post created successfully", post });
  } catch (error) {
    if (error.name === "ValidationError") {
      const firstMessage = Object.values(error.errors)[0]?.message;
      return res.status(400).json({ message: firstMessage || "Invalid post data" });
    }
    console.error("createPost error:", error);
    return res.status(500).json({ message: "Failed to create post" });
  }
};

const getPostById = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await populatePostQuery(Post.findById(id).active());
    if (!post) return res.status(404).json({ message: "Post not found" });
    return res.json({ post });
  } catch (error) {
    console.error("getPostById error:", error);
    return res.status(500).json({ message: "Failed to fetch post" });
  }
};

const updatePost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req);
    if (!userId) return res.status(401).json({ message: "Authentication required. Please log in." });

    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await Post.findById(id).active();
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (String(post.author) !== String(userId)) {
      return res.status(403).json({ message: "Only the post author can edit this post." });
    }

    const { fields, error: validationError } = validatePostFields(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    const updates = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value !== post[field]) updates[field] = value;
    }
    if (Object.keys(updates).length === 0) {
      await populatePostQuery(post);
      return res.json({ message: "Post is unchanged", post });
    }

    updates.editedAt = new Date();
    if (updates.title !== undefined || updates.content !== undefined) {
      updates.aiSummary = null;
      updates.aiSummaryUpdatedAt = null;
    }

    const updatedPost = await populatePostQuery(
      Post.findOneAndUpdate(
        { _id: id, author: userId },
        { $set: updates },
        { new: true, runValidators: true }
      ).active()
    );
    if (!updatedPost) return res.status(404).json({ message: "Post not found" });
    return res.json({ message: "Post updated successfully", post: updatedPost });
  } catch (error) {
    if (error.name === "ValidationError") {
      const firstMessage = Object.values(error.errors)[0]?.message;
      return res.status(400).json({ message: firstMessage || "Invalid post data" });
    }
    console.error("updatePost error:", error);
    return res.status(500).json({ message: "Failed to update post" });
  }
};

const deletePost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req);
    if (!userId) return res.status(401).json({ message: "Authentication required. Please log in." });

    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await Post.findById(id).active().populate("community", "creator moderators");
    if (!post) return res.status(404).json({ message: "Post not found" });

    const isAuthor = String(post.author) === String(userId);
    const isModerator =
      String(post.community?.creator) === String(userId) ||
      (post.community?.moderators ?? []).some((moderatorId) => String(moderatorId) === String(userId));
    if (!isAuthor && !isModerator) {
      return res.status(403).json({ message: "Only the post author or a community moderator can delete this post." });
    }

    // Keep the post ID valid for existing comments, while hiding the post and thread.
    const result = await Post.updateOne({ _id: id }, { $set: { deletedAt: new Date() } }).active();
    if (!result.matchedCount) return res.status(404).json({ message: "Post not found" });

    return res.json({
      message: "Post deleted successfully",
      postId: id,
      deletedBy: isAuthor ? "author" : "moderator",
    });
  } catch (error) {
    console.error("deletePost error:", error);
    return res.status(500).json({ message: "Failed to delete post" });
  }
};

module.exports = { getAllPosts, createPost, getPostById, updatePost, deletePost };
