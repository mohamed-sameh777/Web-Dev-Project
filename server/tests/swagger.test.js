const { test } = require("node:test");
const assert = require("node:assert/strict");
const spec = require("../docs/Swagger");

test("Swagger uses the host serving the docs for local and deployed APIs", () => {
  assert.equal(spec.servers[0].url, "/");
});

test("Swagger requires a bearer token for comment writes and AI summaries", () => {
  assert.equal(spec.components.securitySchemes.bearerAuth.scheme, "bearer");
  const protectedOperations = [
    ["post", "/api/comments"],
    ["put", "/api/comments/{id}"],
    ["delete", "/api/comments/{id}"],
    ["post", "/api/ai/summarize/{postId}"],
  ];

  for (const [method, path] of protectedOperations) {
    const operation = spec.paths[path][method];
    assert.deepEqual(operation.security, [{ bearerAuth: [] }], path);
    assert.ok(operation.responses[401], path);
  }

  const read = spec.paths["/api/comments/post/{postId}"].get;
  assert.deepEqual(read.security ?? spec.security ?? [], []);
});
