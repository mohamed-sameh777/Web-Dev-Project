
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const Vote = require("../models/Vote");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const { applyVote, recalculateScore } = require("../controllers/voteController");

const oid = () => new mongoose.Types.ObjectId();
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

let passed = 0;
let failed = 0;
function check(name, condition, details = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name} ${details}`);
  }
}

async function newPost() {
  return Post.create({ title: "stress test post", author: oid(), community: oid() });
}

async function sumOfVotes(targetType, targetId) {
  const rows = await Vote.aggregate([
    { $match: { targetType, target: targetId } },
    { $group: { _id: null, total: { $sum: "$value" }, count: { $sum: 1 } } },
  ]);
  return rows[0] || { total: 0, count: 0 };
}

async function main() {
  const uri = process.env.STRESS_MONGO_URI || process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGO_URI is missing in server/.env");
    process.exit(1);
  }
  const dbName = `vote_stress_test_${oid()}`;
  await mongoose.connect(uri, { dbName });
  await Promise.all([Vote.syncIndexes(), Post.syncIndexes(), Comment.syncIndexes()]);
  console.log(`Connected to throwaway DB '${dbName}'\n`);

  console.log("1) Basic up / switch / remove");
  {
    const post = await newPost();
    const user = oid();
    const base = { userId: user, targetType: "Post", targetId: post._id };

    let r = await applyVote({ ...base, value: 1 });
    check("upvote -> score 1", r.voteScore === 1 && r.userVote === 1, JSON.stringify(r));
    r = await applyVote({ ...base, value: 1 });
    check("upvote again is idempotent (still 1)", r.voteScore === 1);
    r = await applyVote({ ...base, value: -1 });
    check("switch up -> down moves score by 2 (1 -> -1)", r.voteScore === -1, JSON.stringify(r));
    r = await applyVote({ ...base, value: 0 });
    check("remove vote -> score 0", r.voteScore === 0 && r.userVote === 0);
    r = await applyVote({ ...base, value: 0 });
    check("removing when no vote exists is a no-op", r.voteScore === 0);
    const other = await applyVote({ userId: oid(), targetType: "Post", targetId: post._id, value: 1 });
    check("a different user adds on top", other.voteScore === 1);
  }
console.log("\n2) 100 simultaneous identical upvotes from one user");
  {
    const post = await newPost();
    const user = oid();
    const results = await Promise.allSettled(
      Array.from({ length: 100 }, () =>
        applyVote({ userId: user, targetType: "Post", targetId: post._id, value: 1 })
      )
    );
    const rejected = results.filter((x) => x.status === "rejected");
    const fresh = await Post.findById(post._id);
    const { count } = await sumOfVotes("Post", post._id);
    check("no request crashed", rejected.length === 0, rejected[0]?.reason?.message);
    check("voteScore is exactly 1", fresh.voteScore === 1, `got ${fresh.voteScore}`);
    check("exactly 1 vote document exists", count === 1, `got ${count}`);
  }
 console.log("\n3) 300 random simultaneous votes (up/down/remove) from ONE user");
  {
    const post = await newPost();
    const user = oid();
    const results = await Promise.allSettled(
      Array.from({ length: 300 }, () =>
        applyVote({ userId: user, targetType: "Post", targetId: post._id, value: pick([1, -1, 0]) })
      )
    );
    const rejected = results.filter((x) => x.status === "rejected");
    const fresh = await Post.findById(post._id);
    const { total, count } = await sumOfVotes("Post", post._id);
    check("no request crashed", rejected.length === 0, rejected[0]?.reason?.message);
    check("voteScore equals the stored vote", fresh.voteScore === total, `score=${fresh.voteScore} stored=${total}`);
    check("at most 1 vote document", count <= 1, `got ${count}`);
  }
 console.log("\n4) 200 different users, 1000 random simultaneous votes");
  {
    const post = await newPost();
    const users = Array.from({ length: 200 }, oid);
    const results = await Promise.allSettled(
      Array.from({ length: 1000 }, () =>
        applyVote({ userId: pick(users), targetType: "Post", targetId: post._id, value: pick([1, -1, 0]) })
      )
    );
    const rejected = results.filter((x) => x.status === "rejected");
    const fresh = await Post.findById(post._id);
    const { total, count } = await sumOfVotes("Post", post._id);
    check("no request crashed", rejected.length === 0, rejected[0]?.reason?.message);
    check("voteScore == sum of stored votes", fresh.voteScore === total, `score=${fresh.voteScore} stored=${total}`);
    check("never more vote docs than users", count <= users.length, `got ${count}`);
    const rebuilt = await recalculateScore("Post", post._id);
    check("recalculateScore agrees (no drift)", rebuilt === fresh.voteScore, `rebuilt=${rebuilt}`);
  }
  console.log("\n5) Comments");
  {
    const post = await newPost();
    const comment = await Comment.create({ post: post._id, author: oid(), content: "hello" });
    const users = Array.from({ length: 50 }, oid);
    await Promise.all(
      users.map((u) => applyVote({ userId: u, targetType: "Comment", targetId: comment._id, value: 1 }))
    );
    let fresh = await Comment.findById(comment._id);
    check("50 users upvote a comment -> 50", fresh.voteScore === 50, `got ${fresh.voteScore}`);

    await Comment.updateOne({ _id: comment._id }, { status: "DELETED_BY_USER" });
    let blocked = false;
    try {
      await applyVote({ userId: oid(), targetType: "Comment", targetId: comment._id, value: 1 });
    } catch (e) {
      blocked = e.status === 404;
    }
    check("voting on a deleted comment is rejected (404)", blocked);

    let missing = false;
    try {
      await applyVote({ userId: oid(), targetType: "Post", targetId: oid(), value: 1 });
    } catch (e) {
      missing = e.status === 404;
    }
    check("voting on a non-existent post is rejected (404)", missing);
  }
  console.log("\n6) Voting must not touch updatedAt");
  {
    const post = await newPost();
    await new Promise((r) => setTimeout(r, 1100));
    await applyVote({ userId: oid(), targetType: "Post", targetId: post._id, value: 1 });
    const fresh = await Post.findById(post._id);
    check("updatedAt unchanged", fresh.updatedAt.getTime() === post.updatedAt.getTime());
  }

  console.log("\n7) Deleted posts and transaction rollback");
  {
    const post = await newPost();
    const comment = await Comment.create({ post: post._id, author: oid(), content: "reply" });
    const vote = { userId: oid(), targetType: "Post", targetId: post._id, value: 1 };
    const original = Post.findByIdAndUpdate;
    let rolledBack = false;
    try {
      Post.findByIdAndUpdate = async () => { throw new Error("Simulated score write failure"); };
      await applyVote(vote);
    } catch (error) {
      rolledBack = error.message === "Simulated score write failure";
    } finally {
      Post.findByIdAndUpdate = original;
    }
    check("failed score write rolls back the vote",
      rolledBack && (await sumOfVotes("Post", post._id)).count === 0);
    await Post.updateOne({ _id: post._id }, { $set: { deletedAt: new Date() } });
    for (const [targetType, targetId] of [["Post", post._id], ["Comment", comment._id]]) {
      let blocked = false;
      try {
        await applyVote({ ...vote, targetType, targetId });
      } catch (error) {
        blocked = error.status === 404;
      }
      check(`${targetType} votes on deleted threads return 404`, blocked);
    }
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  try {
    if (mongoose.connection.name !== dbName) throw new Error("Unexpected test database");
    await mongoose.connection.dropDatabase();
    console.log("Throwaway DB dropped.");
  } catch (e) {
    console.log("Could not drop throwaway DB (not a problem):", e.message);
  }
  await mongoose.disconnect();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (err) => {
  console.error("Stress test crashed:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
