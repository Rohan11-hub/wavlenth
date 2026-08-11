const User = require('../models/User');
const { calculateLevel, getXPForNextLevel } = require('../services/xpService');

const PERIODS = {
  week: () => {
    const start = new Date();
    const day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);
    start.setHours(0, 0, 0, 0);
    return start;
  },
  month: () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
};

exports.getLeaderboard = async (req, res, next) => {
  try {
    const period = req.query.period || 'week';
    if (!['week', 'month', 'all'].includes(period)) {
      return res.status(400).json({ success: false, message: 'Invalid leaderboard period.' });
    }

    const lookup = { from: 'xptransactions', localField: '_id', foreignField: 'user', as: 'transactions' };
    if (period !== 'all') {
      lookup.pipeline = [{ $match: { createdAt: { $gte: PERIODS[period]() } } }];
    }

    const rows = await User.aggregate([
      { $project: { username: 1, name: 1, xp: 1, level: 1, streak: 1 } },
      { $lookup: lookup },
      {
        $set: {
          periodXP: period === 'all'
            ? { $ifNull: ['$xp', 0] }
            : { $sum: '$transactions.amount' },
        },
      },
      { $sort: { periodXP: -1, username: 1, _id: 1 } },
      { $project: { _id: 0, userKey: '$_id', displayName: { $ifNull: ['$name', '$username'] }, username: 1, xp: '$periodXP', totalXP: { $ifNull: ['$xp', 0] }, streak: { $ifNull: ['$streak', 0] } } },
    ]);

    const rankedRows = rows.map((row, index) => ({ ...row, rank: index + 1 }));
    const current = rankedRows.find((row) => row.userKey.toString() === req.user._id.toString());
    const leaderboard = rankedRows.slice(0, 50).map(({ userKey, totalXP, ...row }) => ({
      ...row,
      level: calculateLevel(totalXP),
    }));
    const currentUser = current
      ? {
        rank: current.rank,
        displayName: current.displayName,
        username: current.username,
        xp: current.xp,
        totalXP: current.totalXP,
        level: calculateLevel(current.totalXP),
        nextLevelXP: getXPForNextLevel(current.totalXP),
        xpToNextLevel: Math.max(0, getXPForNextLevel(current.totalXP) - current.totalXP),
        streak: current.streak,
      }
      : null;

    res.json({ success: true, period, leaderboard, currentUser });
  } catch (err) {
    next(err);
  }
};