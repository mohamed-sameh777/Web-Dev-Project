const express = require("express");
const cors = require("cors");
require("dotenv").config();

const commRoutes = require("./routes/commRoutes");
const commentRoutes = require("./routes/commentRoutes");
const aiRoutes = require("./routes/aiRoutes");

const app = express();

app.use(cors());
app.use(express.json());

try {
  const swaggerUi = require("swagger-ui-express");
  const swaggerSpec = require("./docs/Swagger");
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
} catch {
  // Swagger packages (swagger-ui-express, swagger-jsdoc) not installed yet
}

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Reddit Clone API is running" });
});

app.use("/api/communities", commRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/ai", aiRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
