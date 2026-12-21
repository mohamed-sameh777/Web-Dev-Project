const mongoose = require("mongoose");
const Vote = require("../models/Vote");
const Post = require("../models/Post");
const Comment = require("../models/Comment");

const MAX_BATCH_IDS = 100;

function ensureDbConnected(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ message: "Database is not connected yet." });
    return false;
  }
  return true;
}
function normalizeTargetType(raw) {
  const value = String(raw || "").toLowerCase();
  if (value === "post") return "Post";
  if (value === "comment") return "Comment";
  return null;
}

function modelFor(targetType) {
  return targetType === "Post" ? Post : Comment;
}
class VoteError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
// Vote state follows the same visibility rules as the feed and discussion.
async function visibleTargets(targetType, ids, session = null) {
  const filter = { _id: { $in: ids } };
  if (targetType === "Post") {
    return Post.find(filter).active().select("voteScore").session(session).lean();
  }
  const comments = await Comment.find({ ...filter, status: "ACTIVE" })
    .select("voteScore post")
    .session(session)
    .populate({ path: "post", select: "_id", match: { deletedAt: null } })
    .lean();
  return comments.filter((comment) => comment.post);
}

async function applyVote({ userId, targetType, targetId, value }) {
  const Model = modelFor(targetType);
  const voteFilter = { user: userId, targetType, target: targetId };

  // The driver retries transient write conflicts. Concurrent first votes can
  // also collide on the unique index, in which case retry the whole transaction.
  for (let attempt = 1; ; attempt++) {
    try {
      return await mongoose.connection.transaction(async (session) => {
        const [target] = await visibleTargets(targetType, [targetId], session);
        if (!target) throw new VoteError(404, `${targetType} not found`);

        const before = value === 0
          ? await Vote.findOneAndDelete(voteFilter, { session })
          : await Vote.findOneAndUpdate(
              voteFilter,
              { $set: { value } },
              { session, upsert: true, returnDocument: "before", runValidators: true }
            );
        const previous = before?.value ?? 0;
        const delta = value - previous;
        let voteScore = target.voteScore ?? 0;
        if (delta !== 0) {
          const updated = await Model.findByIdAndUpdate(
            targetId,
            { $inc: { voteScore: delta } },
            { session, returnDocument: "after", timestamps: false, projection: { voteScore: 1 } }
          );
          if (!updated) throw new VoteError(404, "Target was deleted");
          voteScore = updated.voteScore;
        }
        return { voteScore, userVote: value, previous, delta };
      });
    } catch (error) {
      if (error.code !== 11000 || attempt >= 5) throw error;
    }
  }
}

async function recalculateScore(targetType, targetId) {
  const Model = modelFor(targetType);
  const [row] = await Vote.aggregate([
    {
      $match: {
        targetType,
        target: new mongoose.Types.ObjectId(String(targetId)),
      },
    },
    { $group: { _id: null, total: { $sum: "$value" } } },
  ]);
  const total = row ? row.total : 0;
  await Model.updateOne(
    { _id: targetId },
    { $set: { voteScore: total } },
    { timestamps: false }
  );
  return total;
}
const castVote = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Authentication required. Please log in." });
    }

    const { targetType: rawType, targetId, value } = req.body || {};
    const targetType = normalizeTargetType(rawType);
    if (!targetType) {
      return res.status(400).json({ message: "targetType must be 'post' or 'comment'" });
    }
    if (!targetId || !mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).json({ message: "Valid targetId is required" });
    }
    if (![1, -1, 0].includes(value)) {
      return res
        .status(400)
        .json({ message: "value must be 1 (upvote), -1 (downvote) or 0 (remove vote)" });
    }

    const result = await applyVote({ userId, targetType, targetId, value });
    return res.status(200).json({
      targetType: targetType.toLowerCase(),
      targetId,
      voteScore: result.voteScore,
      userVote: result.userVote,
    });
  } catch (error) {
    if (error instanceof VoteError) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("castVote error:", error);
    return res.status(500).json({ message: "Failed to register vote" });
  }
};
const removeVote = async (req, res) => {
  req.body = {
    targetType: req.params.targetType,
    targetId: req.params.targetId,
    value: 0,
  };
  return castVote(req, res);
};

const getVoteState = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const targetType = normalizeTargetType(req.params.targetType);
    const { targetId } = req.params;
    if (!targetType) {
      return res.status(400).json({ message: "targetType must be 'post' or 'comment'" });
    }
    if (!mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).json({ message: "Invalid targetId" });
    }

    const [target] = await visibleTargets(targetType, [targetId]);
    if (!target) {
      return res.status(404).json({ message: `${targetType} not found` });
    }

    let userVote = 0;
    const userId = req.user?._id || req.user?.id;
    if (userId) {
      const vote = await Vote.findOne({ user: userId, targetType, target: targetId })
        .select("value")
        .lean();
      userVote = vote ? vote.value : 0;
    }

    return res.status(200).json({
      targetType: targetType.toLowerCase(),
      targetId,
      voteScore: target.voteScore ?? 0,
      userVote,
    });
  } catch (error) {
    console.error("getVoteState error:", error);
    return res.status(500).json({ message: "Failed to fetch vote state" });
  }
};

// GET /api/votes/mine?targetType=post&ids=id1,id2,id3
// -> { votes: { id1: 1, id3: -1 } }   (ids without a vote are simply absent)
// One request answers "which of these posts did I already vote on?" for a whole feed/comment tree.
const getMyVotes = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Authentication required. Please log in." });
    }

    const targetType = normalizeTargetType(req.query.targetType);
    if (!targetType) {
      return res.status(400).json({ message: "targetType must be 'post' or 'comment'" });
    }

    const ids = String(req.query.ids || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    if (ids.length === 0) {
      return res.status(200).json({ votes: {} });
    }
    if (ids.length > MAX_BATCH_IDS) {
      return res
        .status(400)
        .json({ message: `Too many ids (max ${MAX_BATCH_IDS} per request)` });
    }
    const validIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));

    const votes = await Vote.find({
      user: userId,
      targetType,
      target: { $in: validIds },
    })
      .select("target value")
      .lean();

    const map = {};
    if (votes.length) {
      const targets = await visibleTargets(targetType, votes.map((vote) => vote.target));
      const visibleIds = new Set(targets.map((target) => String(target._id)));
      for (const vote of votes) {
        if (visibleIds.has(String(vote.target))) map[vote.target.toString()] = vote.value;
      }
    }
    return res.status(200).json({ votes: map });
  } catch (error) {
    console.error("getMyVotes error:", error);
    return res.status(500).json({ message: "Failed to fetch your votes" });
  }
};

module.exports = {
  castVote,
  removeVote,
  getVoteState,
  getMyVotes,
  applyVote,
  recalculateScore,
};