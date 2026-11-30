
const mongoose = require('mongoose');
const Community = require('../models/Community');

const isModerator = async (req, res, next) => {
    try {
        // Get authenticated user ID
        const userId = req.user?.id || req.user?._id;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({
                message: 'Authentication required',
            });
        }

        // Get community name from URL
        const communityName = req.params.name;

        if (!communityName) {
            return res.status(400).json({
                message: 'Community name is required',
            });
        }

        // Find community
        const community = await Community.findOne({
            name: communityName.trim().toLowerCase(),
        });

        if (!community) {
            return res.status(404).json({
                message: 'Community not found',
            });
        }

        // Check if user is the community creator
        const isCreator =
            community.creator.toString() === userId.toString();

        // Check if user is in the moderators array
        const hasModeratorRole = community.moderators.some(
            (moderatorId) =>
                moderatorId.toString() === userId.toString()
        );

        if (!isCreator && !hasModeratorRole) {
            return res.status(403).json({
                message: 'Only community moderators can perform this action',
            });
        }

        // Pass community to the next controller
        req.community = community;

        next();

    } catch (error) {
        console.error('Moderator middleware error:', error);

        return res.status(500).json({
            message: 'Failed to verify moderator permissions',
        });
    }
};

module.exports = isModerator;
