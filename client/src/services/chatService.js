import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Dedicated Axios client scoped to /api/chat
const chatApi = axios.create({
  baseURL: `${API_BASE_URL}/chat`,
});

// Automatically attach the logged-in user's JWT Bearer token on every chat API request
chatApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// GET /api/chat/conversations -> { conversations: [...] }
export const getConversations = async () => {
  const response = await chatApi.get("/conversations");
  return response.data.conversations || [];
};

// POST /api/chat/conversations -> { conversation }
export const createOrGetConversation = async (recipientId) => {
  const response = await chatApi.post("/conversations", { recipientId });
  return response.data.conversation;
};

// GET /api/chat/conversations/:id/messages -> { messages: [...] }
export const getConversationMessages = async (conversationId, limit = 50) => {
  const response = await chatApi.get(`/conversations/${conversationId}/messages`, {
    params: { limit },
  });
  return response.data.messages || [];
};

// POST /api/chat/conversations/:id/messages -> { message } (REST fallback when socket is offline)
export const sendConversationMessage = async (conversationId, content) => {
  const response = await chatApi.post(`/conversations/${conversationId}/messages`, {
    content,
  });
  return response.data.message;
};
