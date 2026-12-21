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
      { name: "Auth", description: "Register, login, and authentication" },
      { name: "Users", description: "User profiles and profile management" },
      { name: "Votes", description: "Upvote, downvote, and remove votes" },
      { name: "Posts", description: "Create, read, edit, and delete posts" },
      { name: "Search", description: "Search communities, users, and posts" },
      { name: "Communities", description: "Create, browse, join, and leave communities" },
      { name: "Comments", description: "Create, edit, and delete comments" },
      { name: "AI", description: "Generative AI post summarization with caching" },
      { name: "Chat", description: "Direct 1-on-1 messaging and conversation history" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description:
            "Enter the JWT token received from login or register.",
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
