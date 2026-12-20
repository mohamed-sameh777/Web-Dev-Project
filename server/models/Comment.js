const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    voteScore: {
  type: Number,
  default: 0,
},
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    parentComment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "DELETED_BY_USER", "REMOVED_BY_MOD"],
      default: "ACTIVE",
    },
  },
  {
    timestamps: true,
  },
);

commentSchema.index({ post: 1, createdAt: 1 });

module.exports = mongoose.model("Comment", commentSchema);
