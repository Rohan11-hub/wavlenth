// controllers/focusController.js

const FocusSession = require('../models/FocusSession');
const User = require('../models/User');

// ── GET /api/focus/sessions ──────────────────────────────────
exports.getSessions = async (req, res, next) => {
  try {
    const sessions = await FocusSession.find({ user: req.user._id })
      .populate('subject', 'name color')
      .sort('-startedAt')
      .limit(50);
    res.status(200).json({ success: true, count: sessions.length, sessions });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/focus/sessions ─────────────────────────────────
exports.startSession = async (req, res, next) => {
  try {
    const session = await FocusSession.create({
      user: req.user._id,
      subject: req.body.subject || null,
      startedAt: new Date(),
    });
    res.status(201).json({ success: true, session });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/focus/sessions/:id ────────────────────────────
exports.endSession = async (req, res, next) => {
  try {
    const { pomodorosCompleted, breaks, notes } = req.body;
    const endedAt = new Date();

    const session = await FocusSession.findOne({ _id: req.params.id, user: req.user._id });
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found.' });
    }

    session.endedAt = endedAt;
    session.durationMinutes = Math.round((endedAt - session.startedAt) / 60000);
    session.pomodorosCompleted = pomodorosCompleted || 0;
    session.breaks = breaks || 0;
    session.notes = notes || '';
    session.completed = true;
    await session.save();

    // Update user streak
    const user = await User.findById(req.user._id);
    user.updateStreak();
    user.xp += session.pomodorosCompleted * 10;
    await user.save();

    res.status(200).json({ success: true, session });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/focus/stats ─────────────────────────────────────
exports.getStats = async (req, res, next) => {
  try {
    const sessions = await FocusSession.find({ user: req.user._id, completed: true });

    const totalMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    const totalPomodoros = sessions.reduce((sum, s) => sum + s.pomodorosCompleted, 0);

    // Weekly breakdown (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const weekly = sessions.filter((s) => s.startedAt >= sevenDaysAgo);
    const weeklyMinutes = weekly.reduce((sum, s) => sum + s.durationMinutes, 0);

    res.status(200).json({
      success: true,
      stats: {
        totalSessions: sessions.length,
        totalMinutes,
        totalHours: +(totalMinutes / 60).toFixed(1),
        totalPomodoros,
        weeklyMinutes,
        weeklyHours: +(weeklyMinutes / 60).toFixed(1),
      },
    });
  } catch (err) {
    next(err);
  }
};
