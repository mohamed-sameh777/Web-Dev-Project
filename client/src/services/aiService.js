import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const aiApi = axios.create({
  baseURL: `${API_BASE_URL}/ai`,
});

// Automatically attach JWT token so requireAuth on /api/ai passes
aiApi.interceptors.request.use((config) => {
  const token =
    localStorage.getItem("token") ||
    JSON.parse(localStorage.getItem("user") || "null")?.token;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// POST /api/ai/summarize/:postId -> { summarizable, summary, cached, updatedAt, message? }
export const summarizePost = async (postId) => {
  const response = await aiApi.post(`/summarize/${postId}`);
  return response.data;
};
