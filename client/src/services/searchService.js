import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const searchClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// GET /api/search?q=<query>&type=all|communities|users|posts&limit=10
export async function searchReddit({ query, type = "all", limit = 10, signal }) {
  const response = await searchClient.get("/search", {
    signal,
    params: {
      q: query,
      type,
      limit,
    },
  });
  return response.data;
}
