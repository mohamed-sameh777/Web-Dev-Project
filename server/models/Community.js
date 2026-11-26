const mongoose = require("mongoose"); //lib el MongoDB
const commSchema = new mongoose.Schema(
    {
        //beysepcify el name beta3 any comm yekoon aamel ezay
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            minlength: 3,
            maxlength: 21,
            lowercase: true,
        },
        //beywary eld esc yekoon ezay bardo
        description: {
            type: String,
            required: true,
            maxlength: 500,
            default : "This community has no description yet to be shown.",
        },
        //beywary el creator beta3 el comm yebaa eh el criteria beta3to
        creator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        //same thing zay el creator bas lel members
        members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],    
    },
    {
        //to show timestamps lel comm kol haga emta
        timestamps: true,
    }
);
module.exports = mongoose.model("Community", commSchema);
