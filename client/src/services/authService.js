import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const authClient = axios.create({
  baseURL: `${API_BASE_URL}/auth`,
  headers: { "Content-Type": "application/json" },
});

// Automatically attach Bearer token if present
authClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const registerUser = async ({ username, email, password }) => {
  const { data } = await authClient.post("/register", { username, email, password });
  return data; // { token, user }
};

export const loginUser = async ({ email, password }) => {
  const { data } = await authClient.post("/login", { email, password });
  return data; // { token, user }
};

export const fetchCurrentUser = async () => {
  const { data } = await authClient.get("/me");
  return data; // { user }
};