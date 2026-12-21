import axios from "axios";

// Central API base URL:
// - Locally defaults to Express server on port 5000
// - On Vercel (Week 3 deploy), set VITE_API_URL to Member 4's live Render URL
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});


// Automatically attach the logged-in user's JWT token (from Member 1's Auth)
// or temporary dev user ID header when testing locally before Auth is merged.
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});


// GET /api/posts — Fetch paginated & sorted feed metadata
// params: { community?, author?, sort?: "new" | "top", page?: number, limit?: number }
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
  };
}

// GET /api/posts — Backwards-compatible helper returning only the posts array
export async function getPosts(params = {}, signal) {
  const feed = await getFeedPage(params, signal);
  return feed.posts;
}
// GET /api/posts/:id — Fetch a single post by ID
export async function getPostById(postId, signal) {
  const response = await apiClient.get(`/posts/${postId}`, { signal });
  return response.data.post;
}

// POST /api/posts — Create a new post
export async function createPost(postData) {
  const response = await apiClient.post("/posts", postData);
  return response.data;
}

// PUT /api/posts/:id — Edit your own post
export async function updatePost(postId, updates) {
  const response = await apiClient.put(`/posts/${postId}`, updates);
  return response.data;
}

// DELETE /api/posts/:id — Delete a post (author or community moderator)
export async function deletePost(postId) {
  const response = await apiClient.delete(`/posts/${postId}`);
  return response.data;
}

// GET /api/communities — Load communities for the Create Post dropdown
export async function getCommunities() {
  const response = await apiClient.get("/communities");
  const data = response.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.communities)) return data.communities;
  return [];
}