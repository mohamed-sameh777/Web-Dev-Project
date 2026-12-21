const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { once } = require("node:events");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { v2: cloudinary } = require("cloudinary");
const Community = require("../models/Community");
const Post = require("../models/Post");
const User = require("../models/User");
const postRoutes = require("../routes/postRoutes");
const userRoutes = require("../routes/userRoutes");

const secret = "image-upload-test-key";
const userId = new mongoose.Types.ObjectId().toString();
const communityId = new mongoose.Types.ObjectId();
const imageUrl = "https://example.com/fixture.png";
const uploadSettings = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/oasAAAAASUVORK5CYII=",
  "base64"
);
let server;

before(async () => {
  process.env.JWT_SECRET = secret;
  mongoose.connection.readyState = 1;
  const app = express();
  app.use(express.json());
  app.use("/posts", postRoutes);
  app.use("/users", userRoutes);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
});

after(async () => {
  mongoose.connection.readyState = 0;
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
});

function submit(path, method, { field = "image", type = "image/png", bytes = png, community = "webdev" } = {}) {
  const form = new FormData();
  if (path === "/posts") {
    form.append("title", "Example post");
    form.append("community", community);
  }
  form.append(field, new Blob([bytes], { type }), "fixture");
  return fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method,
    headers: { Authorization: `Bearer ${jwt.sign({ id: userId }, secret)}` },
    body: form,
  });
}

test("invalid uploads return JSON errors in post and avatar routes", async () => {
  const invalid = await submit("/posts", "POST", { type: "text/plain" });
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).message, /JPG, PNG or WebP/);

  const empty = await submit("/posts", "POST", { bytes: new Uint8Array(0) });
  assert.equal(empty.status, 400);
  assert.match((await empty.json()).message, /empty/);

  const oversized = await submit("/users/profile", "PATCH", {
    field: "avatar", bytes: new Uint8Array(5 * 1024 * 1024 + 1),
  });
  assert.equal(oversized.status, 413);
  assert.match((await oversized.json()).message, /5 MB/);
});

test("creating a post checks the community and image storage before sending a file", async (t) => {
  for (const key of uploadSettings) delete process.env[key];
  t.mock.method(Community, "findOne", async ({ name }) => name === "webdev" ? { _id: communityId } : null);
  const upload = t.mock.method(cloudinary.uploader, "upload_stream", (options, done) => ({
    end(bytes) {
      assert.equal(options.folder, "reddit/posts");
      assert.equal(bytes.length, 5 * 1024 * 1024);
      done(null, { secure_url: imageUrl });
    },
  }));
  const missingCommunity = await submit("/posts", "POST", { community: "missing" });
  assert.equal(missingCommunity.status, 404);
  assert.equal(upload.mock.callCount(), 0);

  const unconfigured = await submit("/posts", "POST");
  assert.equal(unconfigured.status, 503);
  assert.match((await unconfigured.json()).message, /unavailable/);
  assert.equal(upload.mock.callCount(), 0);

  for (const key of uploadSettings) process.env[key] = "fixture";
  t.mock.method(Post, "create", async (fields) => {
    assert.equal(fields.imageUrl, imageUrl);
    return new Post(fields);
  });
  t.mock.method(Post.prototype, "populate", async function populate() { return this; });
  const created = await submit("/posts", "POST", { bytes: new Uint8Array(5 * 1024 * 1024) });
  assert.equal(created.status, 201);
  assert.equal((await created.json()).post.imageUrl, imageUrl);
  assert.equal(upload.mock.callCount(), 1);
});

test("avatar uploads save the image URL and surface storage failures", async (t) => {
  for (const key of uploadSettings) process.env[key] = "fixture";
  t.mock.method(User, "exists", async () => ({ _id: userId }));
  const update = t.mock.method(User, "findByIdAndUpdate", async (id, { $set }) => {
    assert.equal(id, userId);
    return { _id: userId, ...$set };
  });
  t.mock.method(cloudinary.uploader, "upload_stream", (options, done) => ({
    end() {
      assert.equal(options.folder, "reddit/avatars");
      if (update.mock.callCount() === 0) done(null, { secure_url: imageUrl });
      else done(new Error("Storage not available"));
    },
  }));

  const updated = await submit("/users/profile", "PATCH", { field: "avatar" });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).user.avatar, imageUrl);

  const failed = await submit("/users/profile", "PATCH", { field: "avatar" });
  assert.equal(failed.status, 502);
  assert.match((await failed.json()).message, /Could not store/);
  assert.equal(update.mock.callCount(), 1);
});
