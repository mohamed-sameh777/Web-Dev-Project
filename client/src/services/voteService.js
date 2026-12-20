import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const voteApi = axios.create({
  baseURL: `${API_BASE_URL}/votes`,
  headers: { "Content-Type": "application/json" },
});
voteApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
export async function castVote({ targetType, targetId, value }) {
  const response = await voteApi.post("/", { targetType, targetId, value });
  return response.data;
}
export async function getMyVotes(targetType, ids) {
  const response = await voteApi.get("/mine", {
    params: { targetType, ids: ids.join(",") },
  });
  return response.data.votes || {};
}
const stateCache = new Map();
const cacheKey = (userId, targetType, targetId) =>
  `${userId || "guest"}:${targetType}:${targetId}`;

export function readVoteCache(userId, targetType, targetId) {
  return stateCache.get(cacheKey(userId, targetType, targetId)) || null;
}

export function writeVoteCache(userId, targetType, targetId, state) {
  stateCache.set(cacheKey(userId, targetType, targetId), state);
}
const pending = { post: new Map(), comment: new Map() };
let flushTimer = null;

function flushPending() {
  flushTimer = null;
  for (const targetType of ["post", "comment"]) {
    const waiting = pending[targetType];
    if (waiting.size === 0) continue;
    const ids = [...waiting.keys()];
    const callbacks = new Map(waiting);
    waiting.clear();
 for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      getMyVotes(targetType, chunk)
        .then((votes) => {
          chunk.forEach((id) =>
            callbacks.get(id).forEach(({ resolve }) => resolve(votes[id] || 0))
          );
        })
        .catch((error) => {
          chunk.forEach((id) =>
            callbacks.get(id).forEach(({ reject }) => reject(error))
          );
        });
    }
  }
}

export function fetchMyVote(targetType, targetId) {
  return new Promise((resolve, reject) => {
    const waiting = pending[targetType];
    if (!waiting.has(targetId)) waiting.set(targetId, []);
    waiting.get(targetId).push({ resolve, reject });
    if (!flushTimer) flushTimer = setTimeout(flushPending, 15);
  });
}