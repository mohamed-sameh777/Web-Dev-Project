const express = require("express");
const cors = require("cors");
require("dotenv").config();

const commRoutes = require("./routes/commRoutes");
const postRoutes = require("./routes/postRoutes");
const searchRoutes = require("./routes/searchRoutes");

const app = express();

app.use(cors());
app.use(express.json());

let swaggerEnabled = false;
try {
  const swaggerUi = require("swagger-ui-express");
  const swaggerSpec = require("./docs/Swagger");
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  swaggerEnabled = true;
} catch {
  // Swagger packages (swagger-ui-express, swagger-jsdoc) not installed yet
}

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Reddit Clone API is running" });
});

app.use("/api/communities", commRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/search", searchRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  if (swaggerEnabled) {
    console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
  }
});
