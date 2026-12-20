const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Generate JWT valid for 7 days
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id.toString(),
      username: user.username,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// Validate email format
const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

// Register
const register = async (req, res) => {
  try {
    const { username, email, password } = req.body ?? {};

    // Check input types
    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Username, email, and password are required.",
      });
    }

    const normalizedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    // Required fields
    if (!normalizedUsername || !normalizedEmail || !password) {
      return res.status(400).json({
        message: "Username, email, and password are required.",
      });
    }

    // Username validation
    if (normalizedUsername.length < 3 || normalizedUsername.length > 20) {
      return res.status(400).json({
        message: "Username must be between 3 and 20 characters.",
      });
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(normalizedUsername)) {
      return res.status(400).json({
        message: "Username can only contain letters, numbers, - and _.",
      });
    }

    // Email validation
    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        message: "Please provide a valid email address.",
      });
    }

    // Password validation
    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters.",
      });
    }

    // Check duplicate email
    const existingEmail = await User.findOne({
      email: normalizedEmail,
    });

    if (existingEmail) {
      return res.status(409).json({
        message: "Email is already registered.",
      });
    }

    // Check duplicate username (case-insensitive)
    const existingUsername = await User.findOne({
      username: normalizedUsername,
    }).collation({
      locale: "en",
      strength: 2,
    });

    if (existingUsername) {
      return res.status(409).json({
        message: "Username is already taken.",
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create user
    const user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      lastLoginAt: new Date(),
    });

    const token = generateToken(user);

    return res.status(201).json({
      token,
      user,
    });

  } catch (error) {
    // Handle duplicate key errors
    if (error.code === 11000) {
      const duplicatedField = Object.keys(error.keyPattern || {})[0];

      return res.status(409).json({
        message:
          duplicatedField === "email"
            ? "Email is already registered."
            : "Username is already taken.",
      });
    }

    if (error.name === "ValidationError") {
      const msg =
        Object.values(error.errors)[0]?.message || "Invalid input.";

      return res.status(400).json({ message: msg });
    }

    console.error("Register error:", error);

    return res.status(500).json({
      message: "Server error during registration.",
    });
  }
};

// Login
const login = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        message: "Please provide a valid email address.",
      });
    }

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+passwordHash");

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = generateToken(user);

    return res.status(200).json({
      token,
      user,
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Server error during login.",
    });
  }
};

// Get current authenticated user
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({ user });

  } catch (error) {
    console.error("Get current user error:", error);

    return res.status(500).json({
      message: "Server error fetching current user.",
    });
  }
};

module.exports = {
  register,
  login,
  getMe,
};
