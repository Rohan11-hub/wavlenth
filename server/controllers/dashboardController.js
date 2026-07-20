// controllers/dashboardController.js
// Aggregates data from multiple collections for the dashboard.

const User = require('../models/User');
const Planner = require('../models/Planner');
const Analytics = require('../models/Analytics');
const Subject = require('../models/Subject');
const Playlist = require('../models/Playlist');

// ── GET /api/dashboard ───────────────────────────────────────
exports.getDashboard = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);

    // Run all queries in parallel for performance
    const [user, todaysTasks, upcomingTasks, todayAnalytics, subjects, playlists] = await Promise.all([
      User.findById(userId).select('streak xp level username profilePicture musicPreferences'),
      Planner.find({ user: userId, dueDate: { $gte: today, $lt: tomorrow }, completed: false })
        .populate('subject', 'name color')
        .sort('dueDate')
        .limit(5),
      Planner.find({ user: userId, dueDate: { $gte: tomorrow, $lte: nextWeek }, completed: false })
        .populate('subject', 'name color')
        .sort('dueDate')
        .limit(5),
      Analytics.findOne({ user: userId, date: { $gte: today, $lt: tomorrow } }),
      Subject.find({ isActive: true }).sort('order').limit(6).select('name color icon'),
      Playlist.find({ isPublic: true }).sort('-playCount').limit(3).select('title coverUrl mood'),
    ]);

    // Recently played playlist
    const recentPlaylistId = user.musicPreferences?.recentlyPlayed?.[0]?.playlistId;
    let continuePlaylist = null;
    if (recentPlaylistId) {
      continuePlaylist = await Playlist.findById(recentPlaylistId).select('title coverUrl mood');
    }

    res.status(200).json({
      success: true,
      dashboard: {
        user: {
          username: user.username,
          profilePicture: user.profilePicture,
          streak: user.streak,
          xp: user.xp,
          level: user.level,
        },
        studyHoursToday: todayAnalytics ? +(todayAnalytics.studyMinutes / 60).toFixed(1) : 0,
        pomodorosToday: todayAnalytics?.pomodorosCompleted || 0,
        todaysTasks,
        upcomingTasks,
        recommendedSubjects: subjects,
        recommendedPlaylists: playlists,
        continuePlaylist,
      },
    });
  } catch (err) {
    next(err);
  }
};
