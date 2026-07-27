// controllers/dashboardController.js
// Aggregates data from multiple collections for a single dashboard response.
// Uses Promise.all for parallel queries to minimize latency.

const User = require('../models/User');
const Planner = require('../models/Planner');
const Analytics = require('../models/Analytics');
const Goal = require('../models/Goal');

// ── GET /api/dashboard ───────────────────────────────────────
exports.getDashboard = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Date helpers
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 6); // last 7 days incl. today

    // Run all queries in parallel for performance
    const [
      user,
      todaysTasks,
      upcomingTasks,
      todayAnalytics,
      weekAnalytics,
      activeGoals,
      completedGoals,
    ] = await Promise.all([
      // Full user with streak, xp, settings
      User.findById(userId).select('name username streak xp level theme accent settings lastStudyDate createdAt joinedDate'),

      // Tasks due today (not yet completed)
      Planner.find({
        user: userId,
        dueDate: { $gte: todayStart, $lt: todayEnd },
        completed: false,
      }).sort('dueDate').limit(5),

      // Upcoming tasks (next 7 days, not today)
      Planner.find({
        user: userId,
        dueDate: { $gte: todayEnd },
        completed: false,
      }).sort('dueDate').limit(3),

      // Today's analytics record
      Analytics.findOne({
        user: userId,
        date: { $gte: todayStart, $lt: todayEnd },
      }),

      // Last 7 days analytics
      Analytics.find({
        user: userId,
        date: { $gte: weekStart, $lte: todayEnd },
      }).sort('date'),

      // Active (not completed) goals
      Goal.find({ user: userId, completed: false })
        .sort('-createdAt')
        .limit(3)
        .select('title progress targetDate priority category'),

      // Completed goals count
      Goal.countDocuments({ user: userId, completed: true }),
    ]);

    // ── Aggregate weekly study stats ────────────────────────
    const weeklyTotals = weekAnalytics.reduce(
      (acc, r) => ({
        studyMinutes: acc.studyMinutes + (r.studyMinutes || 0),
        pomodorosCompleted: acc.pomodorosCompleted + (r.pomodorosCompleted || 0),
        focusSessions: acc.focusSessions + (r.focusSessions || 0),
        tasksCompleted: acc.tasksCompleted + (r.tasksCompleted || 0),
        goalsCompleted: acc.goalsCompleted + (r.goalsCompleted || 0),
        xpEarned: acc.xpEarned + (r.xpEarned || 0),
      }),
      { studyMinutes: 0, pomodorosCompleted: 0, focusSessions: 0, tasksCompleted: 0, goalsCompleted: 0, xpEarned: 0 }
    );

    // Build daily chart data (last 7 days)
    const chartData = weekAnalytics.map(r => ({
      date: r.date,
      studyHours: +(r.studyMinutes / 60).toFixed(1),
      pomodoros: r.pomodorosCompleted,
    }));

    // ── Nearest upcoming goal deadline ───────────────────────
    const goalsWithDeadline = await Goal.find({
      user: userId,
      completed: false,
      targetDate: { $gte: now },
    }).sort('targetDate').limit(1).select('title targetDate progress');

    const nearestDeadline = goalsWithDeadline[0] || null;

    // ── Build response ───────────────────────────────────────
    res.status(200).json({
      success: true,
      dashboard: {
        user: {
          name: user.name || user.username,
          username: user.username,
          streak: user.streak || 0,
          xp: user.xp || 0,
          level: user.level || 1,
          theme: user.theme || 'dark',
          accent: user.accent || '#00674F',
          joinedDate: user.joinedDate || user.createdAt,
          lastStudyDate: user.lastStudyDate,
        },
        planner: {
          todaysTasks,
          upcomingTasks,
          todayTaskCount: todaysTasks.length,
          nextTask: todaysTasks[0] || upcomingTasks[0] || null,
        },
        goals: {
          active: activeGoals,
          activeCount: activeGoals.length,
          completedCount: completedGoals,
          nearestDeadline,
          overallProgress: activeGoals.length > 0
            ? Math.round(activeGoals.reduce((s, g) => s + g.progress, 0) / activeGoals.length)
            : 0,
        },
        focus: {
          todayMinutes: todayAnalytics?.studyMinutes || 0,
          todayHours: todayAnalytics ? +(todayAnalytics.studyMinutes / 60).toFixed(1) : 0,
          todayPomodoros: todayAnalytics?.pomodorosCompleted || 0,
          todaySessions: todayAnalytics?.focusSessions || 0,
          weeklyMinutes: weeklyTotals.studyMinutes,
          weeklyHours: +(weeklyTotals.studyMinutes / 60).toFixed(1),
          weeklyPomodoros: weeklyTotals.pomodorosCompleted,
        },
        analytics: {
          weeklyHours: +(weeklyTotals.studyMinutes / 60).toFixed(1),
          weeklyPomodoros: weeklyTotals.pomodorosCompleted,
          weeklyTasksCompleted: weeklyTotals.tasksCompleted,
          weeklyXP: weeklyTotals.xpEarned,
          chartData,
          daysActive: weekAnalytics.filter(r => r.studyMinutes > 0).length,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};
