const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Conversation = require("./models/Conversation");
const Message = require("./models/Message");
const {
  persistAndEmitMessage,
  isParticipant,
} = require("./controllers/chatController");

const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
    },
  });

  // 1. JWT Authentication Gatekeeper — runs once before a browser socket is allowed to connect
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error("Authentication error: No token provided."));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const userId = decoded.id || decoded._id;

      if (!userId) {
        return next(new Error("Authentication error: Invalid user."));
      }

      // Attach verified user info to the socket so every event handler trusts `socket.user`
      socket.user = {
        id: userId.toString(),
        _id: userId.toString(),
        username: decoded.username,
      };

      next();
    } catch {
      next(new Error("Authentication error: Invalid or expired token."));
    }
  });

  // 2. Per-client real-time chat event handlers
  io.on("connection", (socket) => {
    const userId = socket.user.id;
    console.log(`Socket connected: ${socket.id}, User: ${userId}`);

    // Join a personal notification room so this user receives incoming DMs & unread counts
    // even when they have not opened a specific conversation yet
    socket.join(`user:${userId}`);

    // Join a specific DM conversation room (after checking MongoDB that user is a participant)
    socket.on("chat:join", async ({ conversationId } = {}, ack) => {
      try {
        if (!conversationId || !mongoose.Types.ObjectId.isValid(conversationId)) {
          return ack?.({ ok: false, message: "Invalid conversation ID" });
        }

        const conversation = await Conversation.findById(conversationId).lean();
        if (!conversation) {
          return ack?.({ ok: false, message: "Conversation not found" });
        }

        if (!isParticipant(conversation, userId)) {
          return ack?.({ ok: false, message: "Forbidden: not a participant" });
        }

        socket.join(`conversation:${conversationId}`);

        // Mark existing messages in this room as read when the user opens it
        const userObjectId = new mongoose.Types.ObjectId(userId);
        await Message.updateMany(
          {
            conversation: conversationId,
            sender: { $ne: userObjectId },
            readBy: { $ne: userObjectId },
          },
          { $addToSet: { readBy: userObjectId } }
        );

        return ack?.({ ok: true, conversationId });
      } catch (err) {
        return ack?.({ ok: false, message: err.message || "Failed to join room" });
      }
    });

    // Leave a conversation room when the user closes or switches away from it
    socket.on("chat:leave", ({ conversationId } = {}) => {
      if (conversationId) {
        socket.leave(`conversation:${conversationId}`);
      }
    });

    // Send a message in real time (reuses the exact same MongoDB save + broadcast helper as REST)
    socket.on("chat:send", async ({ conversationId, content } = {}, ack) => {
      try {
        const message = await persistAndEmitMessage({
          io,
          conversationId,
          senderId: userId,
          content,
        });
        return ack?.({ ok: true, message });
      } catch (err) {
        return ack?.({ ok: false, message: err.message || "Failed to send message" });
      }
    });

    // Broadcast typing indicator to the other user in the active room (not saved to DB)
    socket.on("chat:typing", ({ conversationId, isTyping } = {}) => {
      if (!conversationId) return;
      // Only broadcast if this socket has actually joined that conversation room
      if (!socket.rooms.has(`conversation:${conversationId}`)) return;

      socket.to(`conversation:${conversationId}`).emit("chat:typing", {
        conversationId,
        userId,
        username: socket.user.username,
        isTyping: Boolean(isTyping),
      });
    });

    // Mark messages as read while viewing an open conversation
    socket.on("chat:mark_read", async ({ conversationId } = {}, ack) => {
      try {
        if (!conversationId || !mongoose.Types.ObjectId.isValid(conversationId)) {
          return ack?.({ ok: false, message: "Invalid conversation ID" });
        }
        const conversation = await Conversation.findById(conversationId).lean();
        if (!conversation || !isParticipant(conversation, userId)) {
          return ack?.({ ok: false, message: "Forbidden" });
        }

        const userObjectId = new mongoose.Types.ObjectId(userId);
        await Message.updateMany(
          {
            conversation: conversationId,
            sender: { $ne: userObjectId },
            readBy: { $ne: userObjectId },
          },
          { $addToSet: { readBy: userObjectId } }
        );

        return ack?.({ ok: true });
      } catch (err) {
        return ack?.({ ok: false, message: err.message });
      }
    });

    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

module.exports = initializeSocket;
