const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Helper: Generate a signed JWT valid for 7 days
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id.toString(), username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// @desc    Register a new user
// @route   POST /api/auth/register
const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: "Username, email, and password are required." });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    // Check if email or username already exists (case-insensitive for username)
    const existingEmail = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingEmail) {
      return res.status(409).json({ message: "Email is already registered." });
    }

    const existingUsername = await User.findOne({ username: username.trim() }).collation({
      locale: "en",
      strength: 2,
    });
    if (existingUsername) {
      return res.status(409).json({ message: "Username is already taken." });
    }

    // Hash password before saving
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await User.create({
      username: username.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      lastLoginAt: new Date(),
    });

    const token = generateToken(user);

    res.status(201).json({
      token,
      user, // User model's toJSON automatically strips passwordHash
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const msg = Object.values(error.errors)[0]?.message || "Invalid input";
      return res.status(400).json({ message: msg });
    }
    res.status(500).json({ message: "Server error during registration." });
  }
};

// @desc    Login existing user
// @route   POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    // Explicitly select passwordHash because User schema sets `select: false`
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+passwordHash");
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = generateToken(user);

    res.json({
      token,
      user,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error during login." });
  }
};

// @desc    Get currently logged-in user
// @route   GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: "Server error fetching current user." });
  }
};

module.exports = { register, login, getMe };