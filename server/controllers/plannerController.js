// controllers/plannerController.js

const Planner = require('../models/Planner');
const { awardXP } = require('../services/xpService');

// ── GET /api/planner ─────────────────────────────────────────
exports.getTasks = async (req, res, next) => {
  try {
    const { date, type, completed } = req.query;
    const filter = { user: req.user._id };

    if (type) filter.type = type;
    if (completed !== undefined) filter.completed = completed === 'true';

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      filter.dueDate = { $gte: start, $lte: end };
    }

    const tasks = await Planner.find(filter)
      .populate('subject', 'name color')
      .sort('dueDate priority');

    res.status(200).json({ success: true, count: tasks.length, tasks });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/planner ────────────────────────────────────────
exports.createTask = async (req, res, next) => {
  try {
    const task = await Planner.create({ ...req.body, user: req.user._id });
    res.status(201).json({ success: true, task });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/planner/:id ───────────────────────────────────
exports.updateTask = async (req, res, next) => {
  try {
    const task = await Planner.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }
    res.status(200).json({ success: true, task });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/planner/:id ──────────────────────────────────
exports.deleteTask = async (req, res, next) => {
  try {
    const task = await Planner.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }
    res.status(200).json({ success: true, message: 'Task deleted.' });
  } catch (err) {
    next(err);
  }
};

// ── PATCH /api/planner/:id/complete ─────────────────────────
exports.completeTask = async (req, res, next) => {
  try {
    const existingTask = await Planner.findOne({ _id: req.params.id, user: req.user._id });
    if (!existingTask) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }
    if (existingTask.completed) {
      return res.status(200).json({ success: true, task: existingTask, reward: { amount: 0 } });
    }
    existingTask.completed = true;
    existingTask.completedAt = new Date();
    const task = await existingTask.save();
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }
    const reward = await awardXP(req.user._id, 'PLANNER_TASK_COMPLETED', task._id);
    res.status(200).json({ success: true, task, reward: { amount: reward.amount } });
  } catch (err) {
    next(err);
  }
};
