const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    // Deterministic sorted key ("<idA>:<idB>") prevents duplicate 1-on-1 DM rooms
    participantKey: {
      type: String,
      required: true,
      unique: true,
    },
    lastMessage: {
      text: {
        type: String,
        default: "",
      },
      sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      createdAt: {
        type: Date,
        default: null,
      },
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

conversationSchema.statics.buildParticipantKey = function (userIdA, userIdB) {
  return [userIdA.toString(), userIdB.toString()].sort().join(":");
};

module.exports = mongoose.model("Conversation", conversationSchema);
