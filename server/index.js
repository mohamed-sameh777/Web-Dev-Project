const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");
const commRoutes = require("./routes/commRoutes");
<<<<<<< HEAD
const postRoutes = require("./routes/postRoutes");
const searchRoutes = require("./routes/searchRoutes");
const commentRoutes = require("./routes/commentRoutes");
const aiRoutes = require("./routes/aiRoutes");
=======
const authRoutes = require("./routes/authRoutes");
>>>>>>> feat/auth-profile

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Swagger API Docs (optional until swagger packages are installed)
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

app.use("/api/communities", commRoutes);
<<<<<<< HEAD
app.use("/api/posts", postRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/ai", aiRoutes);
=======
app.use("/api/auth", authRoutes);
>>>>>>> feat/auth-profile

// Connect to MongoDB, then start server
const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    if (swaggerEnabled) {
      console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
    }
  });
});
