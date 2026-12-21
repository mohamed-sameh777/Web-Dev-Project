const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Post = require("../models/Post");
const Community = require("../models/Community");
const Comment = require("../models/Comment");
const postRoutes = require("../routes/postRoutes");
const searchRoutes = require("../routes/searchRoutes");
const commentRoutes = require("../routes/commentRoutes");
const aiRoutes = require("../routes/aiRoutes");
const httpFetch = globalThis.fetch;

const author = new mongoose.Types.ObjectId();
const moderator = new mongoose.Types.ObjectId();
const outsider = new mongoose.Types.ObjectId();
const postId = new mongoose.Types.ObjectId();
const communityId = new mongoose.Types.ObjectId();
const secret = "post-route-test-key";
let server;
let baseUrl;

before(async () => {
  process.env.JWT_SECRET = secret;
  mongoose.connection.readyState = 1;
  const app = express();
  app.use(express.json());
  app.use("/posts", postRoutes);
  app.use("/search", searchRoutes);
  app.use("/comments", commentRoutes);
  app.use("/ai", aiRoutes);
  await new Promise((resolve, reject) => {
    server = app.listen(0, "127.0.0.1", resolve).once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  mongoose.connection.readyState = 0;
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
});

function request(method, path, { userId, body } = {}) {
  const headers = {};
  if (userId) headers.Authorization = `Bearer ${jwt.sign({ id: String(userId) }, secret)}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return httpFetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function query(result, onActive = () => {}) {
  return {
    active() { onActive(); return this; },
    populate() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve(result); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
}

test("post creation uses the signed-in user and validates input types", async (t) => {
  const body = { title: " First post ", content: " Hello ", community: " WebDev " };
  assert.equal((await request("POST", "/posts", { body })).status, 401);
  assert.equal((await request("POST", "/posts", { userId: author, body: { ...body, title: {} } })).status, 400);
  assert.equal((await request("POST", "/posts", { userId: author, body: { ...body, imageUrl: "not-a-url" } })).status, 400);

  t.mock.method(Community, "findOne", async (filter) => {
    assert.deepEqual(filter, { name: "webdev" });
    return { _id: communityId };
  });
  t.mock.method(Post, "create", async (fields) => {
    assert.equal(fields.author, String(author));
    assert.equal(fields.community, communityId);
    assert.equal(fields.title, "First post");
    assert.equal(fields.content, "Hello");
    return new Post({ ...fields, _id: postId });
  });
  t.mock.method(Post.prototype, "populate", async function populate() { return this; });

  const response = await request("POST", "/posts", { userId: author, body });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).post._id, String(postId));
});

test("only the author can edit and content changes clear the cached summary", async (t) => {
  const post = new Post({ _id: postId, title: "Before", content: "Text", author, community: communityId });
  t.mock.method(Post, "findById", () => query(post));
  const update = t.mock.method(Post, "findOneAndUpdate", (filter, operation, options) => {
    assert.deepEqual(filter, { _id: String(postId), author: String(author) });
    assert.equal(operation.$set.aiSummary, null);
    assert.equal(operation.$set.aiSummaryUpdatedAt, null);
    assert.ok(operation.$set.editedAt instanceof Date);
    assert.equal(options.runValidators, true);
    return query(post.set(operation.$set));
  });
  t.mock.method(Post.prototype, "populate", async function populate() { return this; });

  const path = `/posts/${postId}`;
  assert.equal((await request("PUT", path, { userId: moderator, body: { title: "After" } })).status, 403);
  assert.equal((await request("PUT", path, { userId: author, body: { content: null } })).status, 400);
  assert.equal((await request("PUT", path, { userId: author, body: { title: "Before" } })).status, 200);
  assert.equal(update.mock.callCount(), 0);

  const response = await request("PUT", path, { userId: author, body: { title: "After" } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).post.title, "After");
  assert.equal(update.mock.callCount(), 1);
});

test("moderator deletion hides the post from detail, feed, search, and comments", async (t) => {
  assert.deepEqual(Post.find().active().getFilter(), { deletedAt: null });
  let deleted = false;
  const post = { _id: postId, title: "React", author, community: { creator: outsider, moderators: [moderator] } };
  const requireActive = t.mock.fn();
  t.mock.method(Post, "findById", () => query(deleted ? null : post, requireActive));
  t.mock.method(Post, "find", () => query(deleted ? [] : [post], requireActive));
  t.mock.method(Post, "countDocuments", () => query(deleted ? 0 : 1, requireActive));
  t.mock.method(Post, "exists", () => query(deleted ? null : { _id: postId }, requireActive));
  t.mock.method(Comment, "find", () => query([]));
  t.mock.method(Post, "updateOne", (filter, update) => {
    assert.equal(filter._id, String(postId));
    assert.ok(update.$set.deletedAt instanceof Date);
    deleted = true;
    return query({ matchedCount: 1 }, requireActive);
  });

  const path = `/posts/${postId}`;
  assert.equal((await request("DELETE", path, { userId: new mongoose.Types.ObjectId() })).status, 403);
  const response = await request("DELETE", path, { userId: moderator });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).deletedBy, "moderator");
  assert.equal((await request("GET", path)).status, 404);
  const feed = await request("GET", "/posts");
  const search = await request("GET", "/search?q=React&type=posts");
  assert.equal(feed.status, 200);
  assert.equal(search.status, 200);
  const page = await feed.json();
  assert.deepEqual(page.posts, []);
  assert.equal(page.total, 0);
  assert.equal(page.hasMore, false);
  assert.equal(page.nextCursor, null);
  assert.deepEqual((await search.json()).posts, []);
  assert.equal((await request("GET", `/comments/post/${postId}`)).status, 404);
  assert.equal(requireActive.mock.callCount(), 8);
});

test("New feed uses stable ordering, active totals, defaults and a capped page size", async (t) => {
  const calls = [];
  t.mock.method(Post.collection, "find", (filter, options) => {
    calls.push({ filter, options });
    return { toArray: async () => [] };
  });
  t.mock.method(Post.collection, "countDocuments", async () => 0);

  await request("GET", "/posts?page=0&limit=-1");
  await request("GET", "/posts?page=3&limit=99");
  assert.deepEqual(calls[0].filter, { deletedAt: null });
  assert.deepEqual(calls[0].options.sort, { createdAt: -1, _id: -1 });
  assert.equal(calls[0].options.skip, 0);
  assert.equal(calls[0].options.limit, 11); // One extra row tells us if there is a next page.
  assert.equal(calls[1].options.skip, 100);
  assert.equal(calls[1].options.limit, 51);
  assert.equal((await request("GET", "/posts?author=bad")).status, 400);
  assert.equal((await request("GET", "/posts?cursor=invalid")).status, 400);
});

test("Top feed keeps filters and resumes after a tie even if an earlier row disappears", async (t) => {
  const createdAt = new Date("2026-01-01T00:00:00Z");
  const rows = [3, 2, 1].map((n) => ({
    _id: new mongoose.Types.ObjectId(String(n).padStart(24, "0")),
    title: String(n), createdAt, voteScore: 8,
  }));
  const calls = [];
  t.mock.method(Community, "findOne", async () => ({ _id: communityId }));
  t.mock.method(Post.collection, "find", (filter, options) => {
    calls.push({ filter, options });
    return { toArray: async () => filter.$or ? rows.slice(2) : rows };
  });
  let total = 3;
  const count = t.mock.method(Post.collection, "countDocuments", async () => total);
  const path = `/posts?community=webdev&author=${author}&sort=top&limit=2`;
  const first = await (await request("GET", path)).json();
  assert.deepEqual(first.posts.map((p) => p.title), ["3", "2"]);
  assert.equal(first.hasMore, true);
  assert.equal(first.totalPages, 2);
  assert.deepEqual(calls[0].options.sort, { voteScore: -1, createdAt: -1, _id: -1 });
  total = 2;
  const second = await (await request("GET", `${path}&page=2&cursor=${first.nextCursor}`)).json();
  assert.equal(calls[1].options.skip, 0);
  const base = { community: communityId, author, deletedAt: null };
  assert.deepEqual(calls[1].filter, {
    ...base,
    $or: [
      { voteScore: { $lt: 8 } },
      { voteScore: 8, createdAt: { $lt: createdAt } },
      { voteScore: 8, createdAt, _id: { $lt: rows[1]._id } },
    ],
  });
  assert.deepEqual(count.mock.calls[1].arguments[0], base);
  assert.deepEqual(second.posts.map((p) => p.title), ["1"]);
  assert.equal(second.total, 2);
  assert.equal(second.nextCursor, null);
  assert.equal(second.hasMore, false);
  assert.equal((await request("GET", `/posts?sort=new&cursor=${first.nextCursor}`)).status, 400);
});

test("a summary generated from old content is rejected after a concurrent edit", async (t) => {
  const content = "A post with enough text to summarize. ".repeat(4);
  const editedAt = new Date();
  const post = { _id: postId, title: "Before the edit", content, editedAt };
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "fixture-key";
  t.after(() => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  });
  t.mock.method(Post, "findById", () => query(post));
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    json: async () => ({ candidates: [{ content: { parts: [{ text: "Old summary" }] } }] }),
  }));
  t.mock.method(Post, "updateOne", (filter) => {
    assert.deepEqual(filter, { _id: String(postId), title: post.title, content, editedAt });
    return query({ matchedCount: 0 });
  });

  const response = await request("POST", `/ai/summarize/${postId}`, { userId: author });
  assert.equal(response.status, 409);
  assert.match((await response.json()).message, /post changed/);
});
