const path = require("path");
const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Reddit Clone API",
      version: "1.0.0",
      description:
        "Interactive REST API documentation for the CSE343 Fall 2026 Reddit Clone (MERN Stack).",
    },
    servers: [
      {
        url: "http://localhost:5000",
        description: "Local Development Server",
      },
    ],
    tags: [
      { name: "Votes", description: "Member 5 — Atomic upvote / downvote / remove vote on posts and comments" },
      { name: "Posts", description: "Member 3 — Create, read, edit, and delete posts" },
      { name: "Search", description: "Member 3 — Search communities, users, and posts" },
      { name: "Communities", description: "Member 2 — Create, browse, join, and leave communities" },
    ],
    components: {
      securitySchemes: {
        // Member 1's JWT Bearer token auth (paste token via Authorize button)
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter JWT token from Member 1's /api/auth/login",
        },
        // Temporary dev header to test author/moderator checks before JWT is merged
        devUserId: {
          type: "apiKey",
          in: "header",
          name: "x-user-id",
          description: "Temporary MongoDB User ObjectId for local testing before JWT auth",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            message: {
              type: "string",
              example: "Post not found",
            },
          },
        },
      },
    },
  },
  // Normalize backslashes to forward slashes so glob finds routes on Windows, Mac, and Linux
  apis: [path.join(__dirname, "../routes/*.js").replace(/\\/g, "/")],
};

module.exports = swaggerJsdoc(options);
