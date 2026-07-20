// controllers/analyticsController.js

const Analytics = require('../models/Analytics');

// ── Helper: get date range ───────────────────────────────────
const getDateRange = (days) => {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date();
  start.setDate(start.getDate() - days + 1);
  start.setHours(0, 0, 0, 0);
  return { start, end };
};

// ── GET /api/analytics/daily ─────────────────────────────────
exports.getDaily = async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const record = await Analytics.findOne({
      user: req.user._id,
      date: { $gte: today, $lt: tomorrow },
    });

    res.status(200).json({ success: true, analytics: record || null });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/analytics/weekly ────────────────────────────────
exports.getWeekly = async (req, res, next) => {
  try {
    const { start, end } = getDateRange(7);
    const records = await Analytics.find({
      user: req.user._id,
      date: { $gte: start, $lte: end },
    }).sort('date');

    const totals = records.reduce(
      (acc, r) => ({
        studyMinutes: acc.studyMinutes + r.studyMinutes,
        focusSessions: acc.focusSessions + r.focusSessions,
        pomodorosCompleted: acc.pomodorosCompleted + r.pomodorosCompleted,
        goalsCompleted: acc.goalsCompleted + r.goalsCompleted,
        tasksCompleted: acc.tasksCompleted + r.tasksCompleted,
        xpEarned: acc.xpEarned + r.xpEarned,
      }),
      { studyMinutes: 0, focusSessions: 0, pomodorosCompleted: 0, goalsCompleted: 0, tasksCompleted: 0, xpEarned: 0 }
    );

    res.status(200).json({ success: true, records, totals });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/analytics/monthly ───────────────────────────────
exports.getMonthly = async (req, res, next) => {
  try {
    const { start, end } = getDateRange(30);
    const records = await Analytics.find({
      user: req.user._id,
      date: { $gte: start, $lte: end },
    }).sort('date');

    res.status(200).json({ success: true, count: records.length, records });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/analytics/log ──────────────────────────────────
// Upserts today's analytics document (one per user per day)
exports.logStudySession = async (req, res, next) => {
  try {
    const { studyMinutes, subjectId, focusSessions, pomodorosCompleted, goalsCompleted, tasksCompleted, xpEarned } = req.body;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const update = {
      $inc: {
        studyMinutes: studyMinutes || 0,
        focusSessions: focusSessions || 0,
        pomodorosCompleted: pomodorosCompleted || 0,
        goalsCompleted: goalsCompleted || 0,
        tasksCompleted: tasksCompleted || 0,
        xpEarned: xpEarned || 0,
      },
    };

    if (subjectId && studyMinutes) {
      update.$inc[`subjectBreakdown.${subjectId}`] = studyMinutes;
    }

    const record = await Analytics.findOneAndUpdate(
      { user: req.user._id, date: today },
      update,
      { upsert: true, new: true }
    );

    res.status(200).json({ success: true, analytics: record });
  } catch (err) {
    next(err);
  }
};
