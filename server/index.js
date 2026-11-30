const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");
const commRoutes = require("./routes/commRoutes");
const authRoutes = require("./routes/authRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Swagger API Docs (optional until swagger packages are installed)
try {
  const swaggerUi = require("swagger-ui-express");
  const swaggerSpec = require("./docs/Swagger");
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
} catch (err) {
  console.warn("Swagger docs skipped:", err.message);
}

// Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Reddit Clone API is running" });
});

app.use("/api/communities", commRoutes);
app.use("/api/auth", authRoutes);

// Connect to MongoDB, then start server
const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});