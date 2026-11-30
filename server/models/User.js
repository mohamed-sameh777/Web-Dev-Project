// MODIFIED (1/3): Changed `import mongoose from 'mongoose'` -> `require("mongoose")`
// WHY: Your server/package.json uses CommonJS (not `"type": "module"`), so `import` would crash Node with a SyntaxError.
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, "Username is required"],
      // NOTE: Removed `unique: true` here because we define a case-insensitive unique index below (avoids Mongoose duplicate index warnings).
      trim: true,
      minlength: 3,
      maxlength: 20,
      match: [/^[a-zA-Z0-9_-]+$/, "Letters, numbers, - and _ only"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email"],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // Never returned in queries unless explicitly selected with `.select("+passwordHash")`
    },
    // MODIFIED (2/3): Renamed `avatarUrl` -> `avatar` (and defaulted to `""` so frontend can render initials or default icon)
    // WHY: Member 3's `postController.js` already runs `.populate("author", "username avatar")`. Using `avatar` prevents `post.author.avatar` from breaking.
    avatar: {
      type: String,
      default: "",
    },
    bio: {
      type: String,
      default: "",
      maxlength: 200,
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    lastLoginAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

// Case-insensitive unique index on username (treats "Ahmed" and "ahmed" as the same username)
userSchema.index(
  { username: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

// Automatically strip passwordHash and __v whenever a User document is converted to JSON
userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.passwordHash;
    return ret;
  },
});

// MODIFIED (3/3): Changed `export default` -> `module.exports` to match CommonJS across `server/`.
module.exports = mongoose.model("User", userSchema);