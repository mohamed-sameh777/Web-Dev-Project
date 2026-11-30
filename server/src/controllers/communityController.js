const mongoose = require('mongoose');
const Community = require('../models/Community');

const resolveUserId = (req) => {
  const candidate = req.user?.id || req.user?._id || req.body?.userId || req.query?.userId;
  if (candidate && mongoose.Types.ObjectId.isValid(candidate)) {
    return candidate;
  }
  return new mongoose.Types.ObjectId('656565656565656565656565');
};

exports.getAllCommunities = async (req, res) => {
  try {
    const communities = await Community.find().sort({ createdAt: -1 });
    res.status(200).json(communities);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch communities', error: error.message });
  }
};

exports.getCommunityByName = async (req, res) => {
  try {
    const normalizedName = req.params.name.trim().toLowerCase();
    const community = await Community.findOne({ name: normalizedName });

    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    res.status(200).json(community);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch community', error: error.message });
  }
};


exports.createCommunity = async (req, res) => {
  try {
    const { name, description } = req.body ?? {};

    // Validate community name
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        message: 'Community name is required',
      });
    }

    const normalizedName = name.trim().toLowerCase();

    // Validate name length
    if (normalizedName.length < 3 || normalizedName.length > 21) {
      return res.status(400).json({
        message: 'Community name must be between 3 and 21 characters',
      });
    }

    // Validate allowed characters
    if (!/^[a-z0-9_]+$/.test(normalizedName)) {
      return res.status(400).json({
        message: 'Community name can only contain letters, numbers and underscores',
      });
    }

    // Validate description type
    if (description !== undefined && typeof description !== 'string') {
      return res.status(400).json({
        message: 'Description must be a string',
      });
    }

    // Validate description length
    if (description && description.trim().length > 500) {
      return res.status(400).json({
        message: 'Description cannot exceed 500 characters',
      });
    }

    // Check for duplicate community names
    const existing = await Community.findOne({
      name: normalizedName,
    });

    if (existing) {
      return res.status(409).json({
        message: 'Community name already exists',
      });
    }

    const creatorId = resolveUserId(req);

    // Create community
    const community = await Community.create({
      name: normalizedName,
      description: description?.trim() || undefined,
      creator: creatorId,
      members: [creatorId],
      moderators: [creatorId],
    });

    return res.status(201).json(community);

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'Community name already exists',
      });
    }

    if (error.name === 'ValidationError') {
      return res.status(400).json({
        message: 'Invalid community data',
      });
    }

    console.error('Create community error:', error);

    return res.status(500).json({
      message: 'Failed to create community',
    });
  }
};


exports.joinCommunity = async (req, res) => {
  try {
    const userId = resolveUserId(req);
    const normalizedName = req.params.name.trim().toLowerCase();

    const community = await Community.findOneAndUpdate(
      { name: normalizedName },
      { $addToSet: { members: userId } },
      { new: true }
    );

    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    res.status(200).json(community);
  } catch (error) {
    res.status(500).json({ message: 'Failed to join community', error: error.message });
  }
};

exports.leaveCommunity = async (req, res) => {
  try {
    const userId = resolveUserId(req);
    const normalizedName = req.params.name.trim().toLowerCase();

    const community = await Community.findOneAndUpdate(
      { name: normalizedName },
      { $pull: { members: userId } },
      { new: true }
    );

    if (!community) {
      return res.status(404).json({ message: 'Community not found' });
    }

    res.status(200).json(community);
  } catch (error) {
    res.status(500).json({ message: 'Failed to leave community', error: error.message });
  }
};