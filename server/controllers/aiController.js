const mongoose = require("mongoose");

const MIN_TEXT_LENGTH = 80;
const GEMINI_MODEL = "gemini-2.5-flash";

// Helper: Call Gemini REST API using Node's built-in fetch
const generateGeminiSummary = async (title, bodyText) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.startsWith("your_")) {
    const err = new Error("GEMINI_API_KEY is not configured on the server");
    err.statusCode = 503;
    throw err;
  }

  const prompt = [
    "You are a concise Reddit post summarizer.",
    "Summarize the following post in 3 to 4 short bullet points.",
    "Rules: stay neutral, stick strictly to facts in the post, and do not invent details.",
    "",
    `Title: ${title}`,
    `Post content:\n${bodyText}`,
  ].join("\n");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 300,
      },
    }),
  });

  if (response.status === 429) {
    const err = new Error("AI quota exceeded. Please try again in a moment.");
    err.statusCode = 429;
    throw err;
  }

  if (!response.ok) {
    const errText = await response.text();
    const err = new Error(` API error (${response.status}): ${errText}`);
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json();
  const summary = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

  if (!summary) {
    const err = new Error("AI returned an empty summary");
    err.statusCode = 502;
    throw err;
  }

  return summary;
};

// POST /api/ai/summarize/:postId
const summarizePost = async (req, res) => {
  try {
    const { postId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const Post = mongoose.models.Post;
    if (!Post) {
      return res
        .status(503)
        .json({ message: "Post model is not registered yet" });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    // 1. Check cache: reuse summary if it exists and the post hasn't been edited since
    const postUpdatedAt = post.updatedAt ? new Date(post.updatedAt) : null;
    const summaryUpdatedAt = post.aiSummaryUpdatedAt
      ? new Date(post.aiSummaryUpdatedAt)
      : null;

    if (
      post.aiSummary &&
      summaryUpdatedAt &&
      (!postUpdatedAt || summaryUpdatedAt >= postUpdatedAt)
    ) {
      return res.status(200).json({
        summarizable: true,
        summary: post.aiSummary,
        cached: true,
        updatedAt: post.aiSummaryUpdatedAt,
      });
    }

    // 2. Guard against image-only or very short posts
    const title = (post.title || "").trim();
    const bodyText = (post.content || post.body || "").trim();
    const combinedLength = title.length + bodyText.length;

    if (!bodyText || combinedLength < MIN_TEXT_LENGTH) {
      return res.status(200).json({
        summarizable: false,
        summary: null,
        cached: false,
        message: "This post is too short or image-only to summarize.",
      });
    }

    // 3. Call Gemini API on the backend
    const summary = await generateGeminiSummary(title, bodyText);
    const now = new Date();

    // 4. Persist cache without bumping post.updatedAt
    await Post.updateOne(
      { _id: postId },
      { $set: { aiSummary: summary, aiSummaryUpdatedAt: now } },
      { timestamps: false },
    );

    return res.status(200).json({
      summarizable: true,
      summary,
      cached: false,
      updatedAt: now,
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || "Failed to summarize post",
    });
  }
};

module.exports = {
  summarizePost,
};
