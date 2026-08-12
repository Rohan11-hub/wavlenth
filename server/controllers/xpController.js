const XPTransaction = require('../models/XPTransaction');
const User = require('../models/User');
const {
  calculateLevel,
  getXPForNextLevel,
  xpForNextLevel,
  awardAcademicXP,
  getXPBySubject,
  getXPBySubjectUnits,
  getXPByExercise,
  getXPForContent,
} = require('../services/xpService');

exports.getSummary = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('xp streak');
    const totalXP = Math.max(0, user?.xp || 0);
    const level = calculateLevel(totalXP);
    const nextLevelXP = getXPForNextLevel(totalXP);
    res.json({
      success: true,
      summary: {
        totalXP,
        level,
        nextLevelXP,
        xpToNextLevel: xpForNextLevel(totalXP),
        currentStreak: user?.streak || 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getHistory = async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const transactions = await XPTransaction.find({ user: req.user._id })
      .select('amount eventType metadata createdAt')
      .sort('-createdAt')
      .limit(limit)
      .lean();
    res.json({
      success: true,
      history: transactions.map((transaction) => ({
        amount: transaction.amount,
        eventType: transaction.eventType,
        label: transaction.metadata?.label || transaction.eventType,
        createdAt: transaction.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
};