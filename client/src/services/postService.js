
import axios from "axios";

// Central API base URL:
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// NEW: Configure FormData requests without manually setting multipart boundary.
const getRequestConfig = (data) => {
  if (data instanceof FormData) {
    return {
      headers: {
        "Content-Type": undefined,
      },
    };
  }

  return {};
};

// GET /api/posts
export async function getFeedPage(params = {}, signal) {
  const response = await apiClient.get("/posts", { params, signal });
  const data = response.data || {};

  return {
    posts: data.posts || [],
    page: data.page ?? 1,
    limit: data.limit ?? (params.limit || 10),
    total: data.total ?? (data.posts?.length || 0),
    totalPages: data.totalPages ?? 1,
    hasMore: Boolean(data.hasMore),
    nextCursor: data.nextCursor ?? null,
  };
}

// GET /api/posts
export async function getPosts(params = {}, signal) {
  const feed = await getFeedPage(params, signal);
  return feed.posts;
}

// GET /api/posts/:id
export async function getPostById(postId, signal) {
  const response = await apiClient.get(`/posts/${postId}`, { signal });
  return response.data.post;
}

// POST /api/posts
export async function createPost(postData) {
  // NEW: Supports both JSON data and FormData with an uploaded image.
  const response = await apiClient.post(
    "/posts",
    postData,
    getRequestConfig(postData)
  );

  return response.data;
}

// PUT /api/posts/:id
export async function updatePost(postId, updates) {
  // NEW: Supports both JSON data and FormData with an uploaded image.
  const response = await apiClient.put(
    `/posts/${postId}`,
    updates,
    getRequestConfig(updates)
  );

  return response.data;
}

// DELETE /api/posts/:id
export async function deletePost(postId) {
  const response = await apiClient.delete(`/posts/${postId}`);
  return response.data;
}

// GET /api/communities
export async function getCommunities() {
  const response = await apiClient.get("/communities");
  const data = response.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.communities)) return data.communities;

  return [];
}
