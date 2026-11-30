import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const commentApi = axios.create({
  baseURL: `${API_BASE_URL}/comments`,
});

// Automatically attach JWT token on every request if the user is logged in
commentApi.interceptors.request.use((config) => {
  const token =
    localStorage.getItem("token") ||
    JSON.parse(localStorage.getItem("user") || "null")?.token;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// GET /api/comments/post/:postId -> { comments: [...], totalCount }
export const getCommentsByPost = async (postId) => {
  const response = await commentApi.get(`/post/${postId}`);
  return response.data;
};

// POST /api/comments -> newly created comment node
export const createComment = async ({
  postId,
  content,
  parentCommentId = null,
}) => {
  const response = await commentApi.post("/", {
    postId,
    content,
    parentCommentId,
  });
  return response.data;
};

// PUT /api/comments/:id -> updated comment
export const updateComment = async (commentId, content) => {
  const response = await commentApi.put(`/${commentId}`, { content });
  return response.data;
};

// DELETE /api/comments/:id -> sanitized soft-deleted / mod-removed comment
export const deleteComment = async (commentId) => {
  const response = await commentApi.delete(`/${commentId}`);
  return response.data;
};
