
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
    },
  });

  // JWT Authentication Middleware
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

      // Attach authenticated user to socket
      socket.user = {
        id: userId,
        _id: userId,
        username: decoded.username,
      };

      next();
    } catch (error) {
      next(new Error("Authentication error: Invalid or expired token."));
    }
  });

  io.on("connection", (socket) => {
    console.log(
      `Socket connected: ${socket.id}, User: ${socket.user.id}`
    );

    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

module.exports = initializeSocket;
