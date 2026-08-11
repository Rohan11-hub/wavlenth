// controllers/goalController.js

const Goal = require('../models/Goal');
const { awardXP } = require('../services/xpService');

// ── GET /api/goals ───────────────────────────────────────────
exports.getGoals = async (req, res, next) => {
  try {
    const { category, completed } = req.query;
    const filter = { user: req.user._id };
    if (category) filter.category = category;
    if (completed !== undefined) filter.completed = completed === 'true';

    const goals = await Goal.find(filter).sort('-createdAt');
    res.status(200).json({ success: true, count: goals.length, goals });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/goals ──────────────────────────────────────────
exports.createGoal = async (req, res, next) => {
  try {
    const goal = await Goal.create({ ...req.body, user: req.user._id });
    res.status(201).json({ success: true, goal });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/goals/:id ───────────────────────────────────────
exports.getGoal = async (req, res, next) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found.' });
    }
    res.status(200).json({ success: true, goal });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/goals/:id ─────────────────────────────────────
exports.updateGoal = async (req, res, next) => {
  try {
    const existingGoal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!existingGoal) {
      return res.status(404).json({ success: false, message: 'Goal not found.' });
    }
    const wasCompleted = existingGoal.completed;
    const allowedUpdates = ['title', 'description', 'category', 'targetDate', 'milestones', 'progress', 'completed', 'priority'];
    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) existingGoal[field] = req.body[field];
    });
    if (existingGoal.completed && !existingGoal.completedAt) existingGoal.completedAt = new Date();
    const goal = await existingGoal.save();
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found.' });
    }
    const reward = !wasCompleted && goal.completed
      ? await awardXP(req.user._id, 'GOAL_COMPLETED', goal._id)
      : { amount: 0 };
    res.status(200).json({ success: true, goal, reward: { amount: reward.amount } });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/goals/:id ────────────────────────────────────
exports.deleteGoal = async (req, res, next) => {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found.' });
    }
    res.status(200).json({ success: true, message: 'Goal deleted.' });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/goals/:id/milestones ───────────────────────────
exports.addMilestone = async (req, res, next) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found.' });
    }
    goal.milestones.push(req.body);
    goal.recalculateProgress();
    await goal.save();
    res.status(201).json({ success: true, goal });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/goals/:id/milestones/:mid ─────────────────────
exports.updateMilestone = async (req, res, next) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found.' });
    }

    const milestone = goal.milestones.id(req.params.mid);
    if (!milestone) {
      return res.status(404).json({ success: false, message: 'Milestone not found.' });
    }

    if (req.body.completed !== undefined) {
      milestone.completed = req.body.completed;
      if (req.body.completed) milestone.completedAt = new Date();
    }
    if (req.body.title) milestone.title = req.body.title;

    const wasCompleted = goal.completed;
    goal.recalculateProgress();
    await goal.save();
    const reward = !wasCompleted && goal.completed
      ? await awardXP(req.user._id, 'GOAL_COMPLETED', goal._id)
      : { amount: 0 };
    res.status(200).json({ success: true, goal, reward: { amount: reward.amount } });
  } catch (err) {
    next(err);
  }
};
