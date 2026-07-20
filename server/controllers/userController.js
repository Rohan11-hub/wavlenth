// controllers/userController.js

const User = require('../models/User');

// ── GET /api/users/me ────────────────────────────────────────
exports.getProfile = async (req, res, next) => {
  try {
    res.status(200).json({ success: true, user: req.user });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/users/me ──────────────────────────────────────
exports.updateProfile = async (req, res, next) => {
  try {
    // Only allow safe fields to be updated here
    const allowed = ['username', 'profilePicture', 'theme', 'settings'];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/users/me/stats ──────────────────────────────────
exports.getStats = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select(
      'streak xp level lastStudyDate completedTopics'
    );

    res.status(200).json({
      success: true,
      stats: {
        streak: user.streak,
        xp: user.xp,
        level: user.level,
        lastStudyDate: user.lastStudyDate,
        topicsCompleted: user.completedTopics.length,
      },
    });
  } catch (err) {
    next(err);
  }
};
