import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const userClient = axios.create({
  baseURL: `${API_BASE_URL}/users`,
  headers: { "Content-Type": "application/json" },
});

// Automatically attach Bearer token for protected profile updates
userClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const getUserProfile = async (username) => {
  const { data } = await userClient.get(`/${encodeURIComponent(username)}`);
  return data; // { user, posts, comments }
};

export const updateUserProfile = async ({ bio, avatar }) => {
  const { data } = await userClient.patch("/profile", { bio, avatar });
  return data; // { user }
};