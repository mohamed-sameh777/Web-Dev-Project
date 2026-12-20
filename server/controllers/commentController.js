const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Post = require("../models/Post");

// Helper 1: Extract logged-in user's ID safely regardless of auth middleware shape
const getUserId = (req) => req.user?._id || req.user?.id;

// Helper 2: Mask content & author if a comment was soft-deleted or mod-removed
const sanitizeComment = (comment) => {
  if (comment.status === "DELETED_BY_USER") {
    return { ...comment, author: null, content: "[deleted]" };
  }
  if (comment.status === "REMOVED_BY_MOD") {
    return { ...comment, author: null, content: "[removed by moderator]" };
  }
  return comment;
};

// Helper 3: Assemble a flat array of comments into a nested tree in O(n) time
const buildCommentTree = (flatComments) => {
  const map = new Map();
  const roots = [];

  // Pass 1: Index every comment by its string ID and attach an empty replies array
  for (const raw of flatComments) {
    const clean = sanitizeComment(raw);
    map.set(clean._id.toString(), { ...clean, replies: [] });
  }

  // Pass 2: Link each reply to its parent, or push top-level comments to roots
  for (const node of map.values()) {
    const parentId = node.parentComment ? node.parentComment.toString() : null;
    if (parentId && map.has(parentId)) {
      map.get(parentId).replies.push(node);
    } else {
      roots.push(node);
    }
  }

  // Show newest top-level comments first (replies stay oldest-first for reading order)
  roots.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return roots;
};

// GET /api/comments/post/:postId
const getCommentsByPost = async (req, res) => {
  try {
    const { postId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }
    if (!(await Post.exists({ _id: postId }).active())) {
      return res.status(404).json({ message: "Post not found" });
    }

    const commentsQuery = Comment.find({ post: postId }).sort({ createdAt: 1 });
    if (mongoose.models.User) {
      commentsQuery.populate("author", "username avatar");
    }
    const flatComments = await commentsQuery.lean();

    const tree = buildCommentTree(flatComments);

    res.status(200).json({
      comments: tree,
      totalCount: flatComments.length,
    });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch comments", error: error.message });
  }
};

// POST /api/comments
const createComment = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { postId, content, parentCommentId = null } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }
    if (!postId || !mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ message: "Valid postId is required" });
    }
    if (!content || !content.trim()) {
      return res
        .status(400)
        .json({ message: "Comment content cannot be empty" });
    }

    if (!(await Post.exists({ _id: postId }).active())) {
      return res.status(404).json({ message: "Post not found" });
    }

    // If replying to a comment, verify parent exists and belongs to the same post
    if (parentCommentId) {
      if (!mongoose.Types.ObjectId.isValid(parentCommentId)) {
        return res.status(400).json({ message: "Invalid parentCommentId" });
      }
      const parent = await Comment.findById(parentCommentId);
      if (!parent) {
        return res.status(404).json({ message: "Parent comment not found" });
      }
      if (parent.post.toString() !== postId.toString()) {
        return res
          .status(400)
          .json({ message: "Parent comment belongs to a different post" });
      }
    }

    const newComment = await Comment.create({
      post: postId,
      author: userId,
      parentComment: parentCommentId || null,
      content: content.trim(),
    });

    await Post.updateOne(
      { _id: postId },
      { $inc: { commentCount: 1 } },
      { timestamps: false }
    ).active();

    if (mongoose.models.User) {
      await newComment.populate("author", "username avatar");
    }

    res.status(201).json({
      ...newComment.toObject(),
      replies: [],
    });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to create comment", error: error.message });
  }
};

// PUT /api/comments/:id
const updateComment = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const { content } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid comment ID" });
    }
    if (!content || !content.trim()) {
      return res
        .status(400)
        .json({ message: "Comment content cannot be empty" });
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }
    if (!(await Post.exists({ _id: comment.post }).active())) {
      return res.status(404).json({ message: "Post not found" });
    }
    if (comment.status !== "ACTIVE") {
      return res
        .status(400)
        .json({ message: "Cannot edit a deleted or removed comment" });
    }
    if (comment.author.toString() !== userId.toString()) {
      return res
        .status(403)
        .json({ message: "You can only edit your own comments" });
    }

    comment.content = content.trim();
    comment.isEdited = true;
    await comment.save();
    if (mongoose.models.User) {
      await comment.populate("author", "username avatar");
    }

    res.status(200).json(comment.toObject());
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to update comment", error: error.message });
  }
};

// DELETE /api/comments/:id
const deleteComment = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid comment ID" });
    }

    // Build query and trace Comment -> Post -> Community (creator & moderators)
    const comment = await Comment.findById(id).populate({
      path: "post",
      select: "community",
      match: { deletedAt: null },
      populate: { path: "community", select: "creator moderators" },
    });
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }
    if (!comment.post) return res.status(404).json({ message: "Post not found" });
    if (comment.status !== "ACTIVE") {
      return res
        .status(400)
        .json({ message: "Comment is already deleted or removed" });
    }

    const isAuthor = comment.author.toString() === userId.toString();
    const communityCreatorId = comment.post?.community?.creator;
    const communityModerators = comment.post?.community?.moderators || [];
    const isCommunityMod =
      (communityCreatorId &&
        communityCreatorId.toString() === userId.toString()) ||
      communityModerators.some(
        (modId) => modId && modId.toString() === userId.toString()
      );

    if (isAuthor) {
      comment.status = "DELETED_BY_USER";
      comment.content = "[deleted]";
    } else if (isCommunityMod) {
      comment.status = "REMOVED_BY_MOD";
      comment.content = "[removed by moderator]";
    } else {
      return res.status(403).json({
        message:
          "Forbidden: only the comment author or community moderator can remove this comment",
      });
    }

    await comment.save();

    res.status(200).json(sanitizeComment(comment.toObject()));
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to delete comment", error: error.message });
  }
};

module.exports = {
  getCommentsByPost,
  createComment,
  updateComment,
  deleteComment,
};
