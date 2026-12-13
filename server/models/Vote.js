const mongoose = require("mongoose");

const voteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Vote user is required"],
    },
  
    targetType: {
      type: String,
      enum: ["Post", "Comment"],
      required: [true, "Vote targetType is required"],
    },
    target: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Vote target is required"],
      refPath: "targetType",
    },
    value: {
      type: Number,
      enum: {
        values: [1, -1],
        message: "Vote value must be 1 (upvote) or -1 (downvote)",
      },
      required: [true, "Vote value is required"],
    },
  },
  { timestamps: true }
);
voteSchema.index({ user: 1, targetType: 1, target: 1 }, { unique: true });
voteSchema.index({ targetType: 1, target: 1 });

module.exports = mongoose.model("Vote", voteSchema);
