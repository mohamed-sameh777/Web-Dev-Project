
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

// NEW: Support both local avatar uploads and the existing avatar URL.
export const updateUserProfile = async ({ bio, avatar, avatarFile }) => {
  // NEW: Send FormData when the user selects an image from their device.
  if (avatarFile) {
    const formData = new FormData();

    formData.append("bio", bio);
    formData.append("avatar", avatarFile);

    const { data } = await userClient.patch("/profile", formData, {
      // NEW: Let the browser set the multipart boundary automatically.
      headers: {
        "Content-Type": undefined,
      },
    });

    return data;
  }

  // Keep the original JSON request for bio and avatar URL updates.
  const { data } = await userClient.patch("/profile", { bio, avatar });

  return data; // { user }
};
