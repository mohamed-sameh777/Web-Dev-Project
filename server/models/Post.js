const mongoose = require("mongoose");

// Blueprint (Schema) for every Post document stored in MongoDB.
// Shared contract with:
// - Member 1 (Profile post history queries by `author`)
// - Member 2 (Communities referenced via `community`)
// - Member 4 (Global & Community feeds sort by `createdAt` and `voteScore`)
// - Member 5 (Atomic voting updates `voteScore` using MongoDB $inc)
// - Member 6 (Comments update `commentCount` and reference this Post `_id`)
const postSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Post title is required"],
      trim: true,
      minlength: [1, "Post title cannot be empty"],
      maxlength: [300, "Post title cannot exceed 300 characters"],
    },
    content: {
      type: String,
      trim: true,
      maxlength: [40000, "Post content is too long"],
      default: "",
    },
    imageUrl: {
      type: String,
      trim: true,
      default: "",
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Post author is required"],
    },
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Community",
      required: [true, "Post community is required"],
    },
    // Updated atomically by Member 5's voting endpoints ($inc)
    voteScore: {
      type: Number,
      default: 0,
    },
    // Updated by Member 6's comment endpoints when comments are added/removed
    commentCount: {
      type: Number,
      default: 0,
    },
    // Cached AI summary written by Member 6's /api/ai/summarize/:postId endpoint
    aiSummary: {
      type: String,
      default: null,
    },
    aiSummaryUpdatedAt: {
      type: Date,
      default: null,
    },
    // Kept optional so older posts can use the card's legacy edit indicator.
    editedAt: Date,
    deletedAt: Date,
  },
  {
    // Automatically creates `createdAt` and `updatedAt` timestamps
    timestamps: true,
  }
);

// Indexes to keep Member 4's Feeds (New / Top) and Member 1's Profile fast
postSchema.index({ createdAt: -1, _id: -1 });
postSchema.index({ voteScore: -1, createdAt: -1, _id: -1 });
postSchema.index({ community: 1, createdAt: -1, _id: -1 });
postSchema.index({ community: 1, voteScore: -1, createdAt: -1, _id: -1 });
postSchema.index({ author: 1, createdAt: -1, _id: -1 });

postSchema.query.active = function active() {
  return this.where({ deletedAt: null });
};

module.exports = mongoose.model("Post", postSchema);
