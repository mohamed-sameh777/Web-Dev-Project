
const mongoose = require("mongoose");

// NEW: Import Cloudinary upload function
const { uploadToCloudinary } = require("../config/cloudinary");

const Post = require("../models/Post");
const Community = require("../models/Community");
require("../models/User");

function ensureDbConnected(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      message: "The database is unavailable. Please try again.",
    });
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
    if (typeof content !== "string") {
      return { error: "Post body must be text." };
    }

    fields.content = content.trim();

    if (fields.content.length > 40_000) {
      return { error: "Post body cannot exceed 40000 characters." };
    }
  }

  if (imageUrl !== undefined) {
    if (typeof imageUrl !== "string") {
      return { error: "Image URL must be text." };
    }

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

// Continue after the last displayed post even when earlier rows disappear.
function encodeCursor(post, sort) {
  const position = {
    sort,
    createdAt: post.createdAt,
    id: post._id,
  };

  if (sort === "top") position.score = post.voteScore;

  return Buffer.from(JSON.stringify(position)).toString("base64url");
}

function cursorFilter(cursor, sort) {
  if (
    typeof cursor !== "string" ||
    cursor.length > 512 ||
    !/^[\w-]+$/.test(cursor)
  ) {
    return null;
  }

  try {
    const position = JSON.parse(
      Buffer.from(cursor, "base64url").toString()
    );

    const date = new Date(position.createdAt);

    if (
      position.sort !== sort ||
      !mongoose.isObjectIdOrHexString(position.id) ||
      typeof position.createdAt !== "string" ||
      !Number.isFinite(date.getTime())
    ) {
      return null;
    }

    const equalScore = sort === "top" ? { voteScore: position.score } : {};

    const after = [
      { ...equalScore, createdAt: { $lt: date } },
      { ...equalScore, createdAt: date, _id: { $lt: position.id } },
    ];

    if (sort === "top") {
      if (!Number.isSafeInteger(position.score)) return null;
      after.unshift({ voteScore: { $lt: position.score } });
    }

    return { $or: after };
  } catch {
    return null;
  }
}

// GET /api/posts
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

    const sort =
      String(req.query.sort || "new").toLowerCase() === "top"
        ? "top"
        : "new";

    const order =
      sort === "top"
        ? { voteScore: -1, createdAt: -1, _id: -1 }
        : { createdAt: -1, _id: -1 };

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = requestedLimit > 0 ? Math.min(requestedLimit, 50) : 10;

    const { cursor } = req.query;
    const after = cursor === undefined ? {} : cursorFilter(cursor, sort);

    if (!after || !Number.isSafeInteger(page * limit)) {
      return res.status(400).json({
        message: "Invalid feed cursor or page.",
      });
    }

    // Keep numbered pages for direct API calls. Load More uses the cursor.
    const skip = cursor === undefined ? (page - 1) * limit : 0;

    const [posts, total] = await Promise.all([
      populatePostQuery(
        Post.find({ ...filter, ...after })
          .active()
          .sort(order)
          .skip(skip)
          .limit(limit + 1)
      ),
      Post.countDocuments(filter).active(),
    ]);

    const hasMore = posts.length > limit;

    if (hasMore) posts.pop();

    return res.json({
      posts,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      hasMore,
      nextCursor: hasMore ? encodeCursor(posts.at(-1), sort) : null,
    });
  } catch (error) {
    console.error("getAllPosts error:", error);
    return res.status(500).json({ message: "Failed to fetch posts" });
  }
};

// POST /api/posts
const createPost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req);

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required. Please log in.",
      });
    }

    const { fields, error: validationError } = validatePostFields(
      req.body,
      { creating: true }
    );

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    // NEW: Upload the selected local image to Cloudinary.
    // The returned URL will be saved in the imageUrl field in MongoDB.
    if (req.file) {
      fields.imageUrl = await uploadToCloudinary(
        req.file.buffer,
        "reddit/posts"
      );
    }

    const { community } = req.body;

    if (typeof community !== "string" || !community.trim()) {
      return res.status(400).json({
        message: "Please select a community for your post.",
      });
    }

    const communityDoc = await findCommunityByIdOrName(community.trim());

    if (!communityDoc) {
      return res.status(404).json({ message: "Community not found" });
    }

    const post = await Post.create({
      ...fields,
      author: userId,
      community: communityDoc._id,
      editedAt: null,
    });

    await populatePostQuery(post);

    return res.status(201).json({
      message: "Post created successfully",
      post,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const firstMessage = Object.values(error.errors)[0]?.message;

      return res.status(400).json({
        message: firstMessage || "Invalid post data",
      });
    }

    console.error("createPost error:", error);

    return res.status(500).json({
      message: "Failed to create post",
    });
  }
};

// GET /api/posts/:id
const getPostById = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await populatePostQuery(Post.findById(id).active());

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    return res.json({ post });
  } catch (error) {
    console.error("getPostById error:", error);

    return res.status(500).json({
      message: "Failed to fetch post",
    });
  }
};

// PUT /api/posts/:id
const updatePost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req);

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required. Please log in.",
      });
    }

    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await Post.findById(id).active();

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (String(post.author) !== String(userId)) {
      return res.status(403).json({
        message: "Only the post author can edit this post.",
      });
    }

    const { fields, error: validationError } = validatePostFields(req.body);

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    // NEW: Upload a replacement image when the user selects a new file.
    if (req.file) {
      fields.imageUrl = await uploadToCloudinary(
        req.file.buffer,
        "reddit/posts"
      );
    }

    const updates = {};

    for (const [field, value] of Object.entries(fields)) {
      if (value !== post[field]) {
        updates[field] = value;
      }
    }

    if (Object.keys(updates).length === 0) {
      await populatePostQuery(post);

      return res.json({
        message: "Post is unchanged",
        post,
      });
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
        { returnDocument: "after", runValidators: true }
      ).active()
    );

    if (!updatedPost) {
      return res.status(404).json({ message: "Post not found" });
    }

    return res.json({
      message: "Post updated successfully",
      post: updatedPost,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const firstMessage = Object.values(error.errors)[0]?.message;

      return res.status(400).json({
        message: firstMessage || "Invalid post data",
      });
    }

    console.error("updatePost error:", error);

    return res.status(500).json({
      message: "Failed to update post",
    });
  }
};

// DELETE /api/posts/:id
const deletePost = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = getCurrentUserId(req);

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required. Please log in.",
      });
    }

    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await Post.findById(id)
      .active()
      .populate("community", "creator moderators");

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const isAuthor = String(post.author) === String(userId);

    const isModerator =
      String(post.community?.creator) === String(userId) ||
      (post.community?.moderators ?? []).some(
        (moderatorId) => String(moderatorId) === String(userId)
      );

    if (!isAuthor && !isModerator) {
      return res.status(403).json({
        message:
          "Only the post author or a community moderator can delete this post.",
      });
    }

    // Keep the post ID valid for existing comments, while hiding the post and thread.
    const result = await Post.updateOne(
      { _id: id },
      { $set: { deletedAt: new Date() } }
    ).active();

    if (!result.matchedCount) {
      return res.status(404).json({ message: "Post not found" });
    }

    return res.json({
      message: "Post deleted successfully",
      postId: id,
      deletedBy: isAuthor ? "author" : "moderator",
    });
  } catch (error) {
    console.error("deletePost error:", error);

    return res.status(500).json({
      message: "Failed to delete post",
    });
  }
};

module.exports = {
  getAllPosts,
  createPost,
  getPostById,
  updatePost,
  deletePost,
};
