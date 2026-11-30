const mongoose = require("mongoose");
const commSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            minlength: 3,
            maxlength: 21,
            lowercase: true,
            match: /^[a-z0-9_]+$/,
        },

        description: {
            type: String,
            required: true,
            maxlength: 500,
            default: "This community has no description yet to be shown.",
        },

        creator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        moderators: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Community", commSchema);
