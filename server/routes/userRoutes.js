const express = require("express");
const router = express.Router();
const { getUserProfile, updateUserProfile } = require("../controllers/userController");
const { requireAuth } = require("../middleware/authMiddleware");

// Public route: view any user's profile + their posts/comments history
router.get("/:username", getUserProfile);

// Protected route: update currently logged-in user's bio and avatar
router.patch("/profile", requireAuth, updateUserProfile);

module.exports = router;