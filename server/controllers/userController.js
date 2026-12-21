
const User = require("../models/User");
const Post = require("../models/Post");
const Comment = require("../models/Comment");

const { ImageUploadError, uploadToCloudinary } = require("../config/cloudinary");

// @desc    Get public user profile + their posts and comments history
// @route   GET /api/users/:username
const getUserProfile = async (req, res) => {
  try {
    const { username } = req.params;

    // Case-insensitive lookup matching User model's collation index
    // Explicitly select only public fields (excludes email & passwordHash)
    const user = await User.findOne({ username: username.trim() })
      .collation({ locale: "en", strength: 2 })
      .select("username avatar bio role createdAt");

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    // Fetch user's posts and comments in parallel
    const [posts, comments] = await Promise.all([
      Post.find({ author: user._id })
        .active()
        .sort({ createdAt: -1 })
        .populate("author", "username avatar")
        .populate("community", "name creator moderators"),

      Comment.find({
        author: user._id,
        status: { $in: ["ACTIVE", null] },
      })
        .sort({ createdAt: -1 })
        .populate("author", "username avatar")
        .populate({
          path: "post",
          select: "title",
          match: { deletedAt: null },
        }),
    ]);

    res.json({
      user,
      posts,
      comments: comments.filter((comment) => comment.post),
    });
  } catch (error) {
    res.status(500).json({
      message: "Server error fetching user profile.",
    });
  }
};

// @desc    Update logged-in user's bio and avatar
// @route   PATCH /api/users/profile
const updateUserProfile = async (req, res) => {
  try {
    const { bio, avatar } = req.body ?? {};
    const updates = {};

    if (bio !== undefined) {
      if (typeof bio !== "string" || bio.length > 200) {
        return res.status(400).json({
          message: "Bio must be 200 characters or fewer.",
        });
      }

      updates.bio = bio.trim();
    }

    if (avatar !== undefined) {
      if (typeof avatar !== "string") {
        return res.status(400).json({
          message: "Avatar must be a valid URL string.",
        });
      }

      updates.avatar = avatar.trim();
    }

    if (req.file) {
      const userExists = await User.exists({ _id: req.user.id });
      if (!userExists) {
        return res.status(404).json({ message: "User not found." });
      }
      updates.avatar = await uploadToCloudinary(req.file.buffer, "reddit/avatars");
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "Enter a bio or choose an avatar to update." });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    res.json({ user: updatedUser });
  } catch (error) {
    if (error instanceof ImageUploadError) {
      return res.status(error.status).json({ message: error.message });
    }

    if (error.name === "ValidationError") {
      const msg =
        Object.values(error.errors)[0]?.message ||
        "Invalid profile data.";

      return res.status(400).json({ message: msg });
    }

    console.error("updateUserProfile error:", error);

    res.status(500).json({
      message: "Server error updating profile.",
    });
  }
};

module.exports = {
  getUserProfile,
  updateUserProfile,
};
