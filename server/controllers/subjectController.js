// controllers/subjectController.js

const Subject = require('../models/Subject');
const Topic = require('../models/Topic');

// ── GET /api/subjects ────────────────────────────────────────
exports.getAllSubjects = async (req, res, next) => {
  try {
    const subjects = await Subject.find({ isActive: true }).sort('order').select('-topics');
    res.status(200).json({ success: true, count: subjects.length, subjects });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/subjects/:id ────────────────────────────────────
exports.getSubject = async (req, res, next) => {
  try {
    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }
    res.status(200).json({ success: true, subject });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/subjects/:id/topics ─────────────────────────────
exports.getTopics = async (req, res, next) => {
  try {
    const topics = await Topic.find({ subject: req.params.id, isPublished: true })
      .sort('order')
      .select('-notes -flashcards -practiceQuestions'); // Lightweight list
    res.status(200).json({ success: true, count: topics.length, topics });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/subjects/:id/topics/:topicId ────────────────────
exports.getTopic = async (req, res, next) => {
  try {
    const topic = await Topic.findOne({
      _id: req.params.topicId,
      subject: req.params.id,
      isPublished: true,
    }).select('-practiceQuestions'); // Notes + flashcards, no practice
    if (!topic) {
      return res.status(404).json({ success: false, message: 'Topic not found.' });
    }
    res.status(200).json({ success: true, topic });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/subjects/:id/topics/:topicId/practice ───────────
exports.getPractice = async (req, res, next) => {
  try {
    const topic = await Topic.findOne({
      _id: req.params.topicId,
      subject: req.params.id,
      isPublished: true,
    }).select('practiceQuestions title');
    if (!topic) {
      return res.status(404).json({ success: false, message: 'Topic not found.' });
    }
    res.status(200).json({ success: true, topic });
  } catch (err) {
    next(err);
  }
};
