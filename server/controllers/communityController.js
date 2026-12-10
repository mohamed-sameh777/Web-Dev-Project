const mongoose = require('mongoose');
const Community = require('../models/Community');

const resolveUserId = (req) => {
  const candidate = req.user?.id || req.user?._id;
  return mongoose.isObjectIdOrHexString(candidate) ? candidate : null;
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
    const creatorId = resolveUserId(req);
    if (!creatorId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const { name, description } = req.body ?? {};

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        message: 'Community name is required',
      });
    }

    const normalizedName = name.trim().toLowerCase();

    if (normalizedName.length < 3 || normalizedName.length > 21) {
      return res.status(400).json({
        message: 'Community name must be between 3 and 21 characters',
      });
    }

    if (!/^[a-z0-9_]+$/.test(normalizedName)) {
      return res.status(400).json({
        message: 'Community name can only contain letters, numbers and underscores',
      });
    }

    if (description !== undefined && typeof description !== 'string') {
      return res.status(400).json({
        message: 'Description must be a string',
      });
    }

    if (description && description.trim().length > 500) {
      return res.status(400).json({
        message: 'Description cannot exceed 500 characters',
      });
    }

    const existing = await Community.findOne({ name: normalizedName });
    if (existing) {
      return res.status(409).json({
        message: 'Community name already exists',
      });
    }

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
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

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
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const normalizedName = req.params.name.trim().toLowerCase();

    const community = await Community.findOneAndUpdate(
      {
        name: normalizedName,
        creator: { $ne: userId },
        moderators: { $ne: userId },
      },
      { $pull: { members: userId } },
      { new: true }
    );

    if (!community) {
      if (await Community.exists({ name: normalizedName })) {
        return res.status(403).json({ message: 'Community moderators cannot leave' });
      }

      return res.status(404).json({ message: 'Community not found' });
    }

    res.status(200).json(community);
  } catch (error) {
    res.status(500).json({ message: 'Failed to leave community', error: error.message });
  }
};
