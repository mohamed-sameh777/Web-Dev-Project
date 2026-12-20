const express = require("express");
const cors = require("cors");
const http = require("http");
require("dotenv").config();

const connectDB = require("./config/db");
const initializeSocket = require("./socket");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const commRoutes = require("./routes/commRoutes");
const postRoutes = require("./routes/postRoutes");
const searchRoutes = require("./routes/searchRoutes");
const commentRoutes = require("./routes/commentRoutes");
const aiRoutes = require("./routes/aiRoutes");
const voteRoutes = require("./routes/voteRoutes");
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Create HTTP server using Express
const httpServer = http.createServer(app);

// Initialize Socket.io
const io = initializeSocket(httpServer);


// Swagger API Docs
let swaggerEnabled = false;
try {
  const swaggerUi = require("swagger-ui-express");
  const swaggerSpec = require("./docs/Swagger");
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  swaggerEnabled = true;
} catch (err) {
  console.warn("Swagger docs skipped:", err.message);
}

// Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Reddit Clone API is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/communities", commRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/users", userRoutes);
app.use("/api/votes", voteRoutes);
// Connect to MongoDB, then start server
const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => {
    httpServer.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);

      if (swaggerEnabled) {
        console.log(
          `Swagger docs available at http://localhost:${PORT}/api-docs`
        );
      }

      console.log("Socket.io server is running");
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });

module.exports = { app, httpServer, io };