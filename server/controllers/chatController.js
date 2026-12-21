const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");

const MAX_MESSAGE_LENGTH = 2000;

// Extract the logged-in user's ID regardless of whether middleware sets id or _id
const getUserId = (req) => req.user?.id || req.user?._id;

// Check if a userId belongs to a conversation's participants array
const isParticipant = (conversation, userId) =>
  (conversation?.participants || []).some(
    (p) => (p?._id || p).toString() === userId.toString()
  );

// Format a conversation document so the frontend gets `otherUser` and `unreadCount` directly
const formatConversation = (convObj, currentUserId, unreadCount = 0) => {
  const otherUser =
    (convObj.participants || []).find(
      (p) => (p?._id || p).toString() !== currentUserId.toString()
    ) || null;

  return {
    _id: convObj._id,
    participants: convObj.participants,
    otherUser,
    lastMessage: convObj.lastMessage || null,
    lastMessageAt: convObj.lastMessageAt,
    unreadCount,
    createdAt: convObj.createdAt,
    updatedAt: convObj.updatedAt,
  };
};

// Shared helper used by BOTH the REST endpoint (POST /messages) and Socket.io ("chat:send")
// Keeping persistence + broadcasting in one function guarantees identical validation and DB state.
const persistAndEmitMessage = async ({ io, conversationId, senderId, content }) => {
  if (!conversationId || !mongoose.Types.ObjectId.isValid(conversationId)) {
    const err = new Error("Valid conversationId is required");
    err.statusCode = 400;
    throw err;
  }

  if (typeof content !== "string" || !content.trim()) {
    const err = new Error("Message content must be a non-empty string");
    err.statusCode = 400;
    throw err;
  }

  const trimmed = content.trim();
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    const err = new Error(`Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`);
    err.statusCode = 400;
    throw err;
  }

  // Verify conversation exists and sender is actually one of its participants
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    const err = new Error("Conversation not found");
    err.statusCode = 404;
    throw err;
  }

  if (!isParticipant(conversation, senderId)) {
    const err = new Error("Forbidden: you are not a participant in this conversation");
    err.statusCode = 403;
    throw err;
  }

  // 1. Save message in MongoDB (sender has already read their own message)
  const newMessage = await Message.create({
    conversation: conversationId,
    sender: senderId,
    content: trimmed,
    readBy: [senderId],
  });

  await newMessage.populate("sender", "username avatar");
  const messageObj = newMessage.toObject();

  // 2. Update the conversation's sidebar preview & sort timestamp
  const now = newMessage.createdAt || new Date();
  await Conversation.updateOne(
    { _id: conversationId },
    {
      $set: {
        lastMessage: {
          text: trimmed,
          sender: senderId,
          createdAt: now,
        },
        lastMessageAt: now,
      },
    }
  );

  // 3. Broadcast in real time via Socket.io (if io is available)
  // Chaining .to(...) in Socket.io automatically deduplicates recipients, so a user who is
  // inside BOTH `conversation:<id>` AND `user:<id>` only receives this event once!
  if (io) {
    let emitter = io.to(`conversation:${conversationId}`);
    for (const participantId of conversation.participants) {
      emitter = emitter.to(`user:${participantId.toString()}`);
    }
    emitter.emit("chat:new_message", {
      conversationId: conversationId.toString(),
      message: messageObj,
    });
  }

  return messageObj;
};

// GET /api/chat/conversations
// Returns the logged-in user's DM inbox with unread counts calculated in one aggregation query
const getConversations = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const conversations = await Conversation.find({ participants: userId })
      .populate("participants", "username avatar")
      .sort({ lastMessageAt: -1 })
      .lean();

    const conversationIds = conversations.map((c) => c._id);

    // Count unread messages across all conversations in ONE MongoDB aggregation (no N+1 loop)
    const unreadMap = new Map();
    if (conversationIds.length > 0) {
      const userObjectId = new mongoose.Types.ObjectId(userId);
      const unreadCounts = await Message.aggregate([
        {
          $match: {
            conversation: { $in: conversationIds },
            sender: { $ne: userObjectId },
            readBy: { $ne: userObjectId },
          },
        },
        {
          $group: {
            _id: "$conversation",
            count: { $sum: 1 },
          },
        },
      ]);

      for (const row of unreadCounts) {
        unreadMap.set(row._id.toString(), row.count);
      }
    }

    const formatted = conversations.map((conv) =>
      formatConversation(conv, userId, unreadMap.get(conv._id.toString()) || 0)
    );

    return res.status(200).json({ conversations: formatted });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Failed to fetch conversations", error: error.message });
  }
};

// POST /api/chat/conversations
// Finds an existing 1-on-1 conversation with `recipientId`, or creates a new one atomically
const getOrCreateConversation = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { recipientId } = req.body || {};

    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }
    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({ message: "Valid recipientId is required" });
    }
    if (recipientId.toString() === userId.toString()) {
      return res
        .status(400)
        .json({ message: "You cannot start a conversation with yourself" });
    }

    const recipientExists = await User.exists({ _id: recipientId });
    if (!recipientExists) {
      return res.status(404).json({ message: "Recipient user not found" });
    }

    // Sorted key guarantees UserA+UserB and UserB+UserA always map to the exact same room
    const participantKey = Conversation.buildParticipantKey(userId, recipientId);

    let conversation = await Conversation.findOne({ participantKey })
      .populate("participants", "username avatar")
      .lean();

    let created = false;
    if (!conversation) {
      try {
        const doc = await Conversation.create({
          participants: [userId, recipientId],
          participantKey,
          lastMessageAt: new Date(),
        });
        await doc.populate("participants", "username avatar");
        conversation = doc.toObject();
        created = true;
      } catch (err) {
        // Handle simultaneous clicks creating the same room (duplicate key 11000)
        if (err.code === 11000) {
          conversation = await Conversation.findOne({ participantKey })
            .populate("participants", "username avatar")
            .lean();
        } else {
          throw err;
        }
      }
    }

    return res.status(created ? 201 : 200).json({
      conversation: formatConversation(conversation, userId, 0),
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Failed to open conversation", error: error.message });
  }
};

// GET /api/chat/conversations/:conversationId/messages
// Loads message history for a conversation and marks incoming messages as read
const getMessages = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { conversationId } = req.params;
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 100)
      : 50;

    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: "Invalid conversation ID" });
    }

    const conversation = await Conversation.findById(conversationId).lean();
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    if (!isParticipant(conversation, userId)) {
      return res
        .status(403)
        .json({ message: "Forbidden: you are not a participant in this conversation" });
    }

    // Grab the most recent `limit` messages, then reverse into chronological (oldest -> newest) order
    const newestFirst = await Message.find({ conversation: conversationId })
      .populate("sender", "username avatar")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const messages = newestFirst.reverse();

    // Mark any unread messages in this room as read by the current user
    const userObjectId = new mongoose.Types.ObjectId(userId);
    await Message.updateMany(
      {
        conversation: conversationId,
        sender: { $ne: userObjectId },
        readBy: { $ne: userObjectId },
      },
      { $addToSet: { readBy: userObjectId } }
    );

    return res.status(200).json({ messages });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Failed to fetch messages", error: error.message });
  }
};

// POST /api/chat/conversations/:conversationId/messages
// REST endpoint to send a message (also broadcasts via Socket.io)
const sendMessage = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { conversationId } = req.params;
    const { content } = req.body || {};

    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const io = req.app.get("io");
    const message = await persistAndEmitMessage({
      io,
      conversationId,
      senderId: userId,
      content,
    });

    return res.status(201).json({ message });
  } catch (error) {
    const status = error.statusCode || 500;
    return res
      .status(status)
      .json({ message: error.message || "Failed to send message" });
  }
};

module.exports = {
  getConversations,
  getOrCreateConversation,
  getMessages,
  sendMessage,
  persistAndEmitMessage,
  isParticipant,
};
