const XPTransaction = require('../models/XPTransaction');
const User = require('../models/User');
const SyllabusExercise = require('../models/SyllabusExercise');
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
const { awardXP } = require('../services/xpService');

// The browser never supplies XP. The server reads the reward stored by an
// admin on the published exercise and records a deduplicated transaction.
exports.submitSyllabusExercise = async (req, res, next) => {
  try {
    const { exerciseId, answer } = req.body;
    const exercise = await SyllabusExercise.findOne({ _id: exerciseId, status: 'published' });
    if (!exercise) return res.status(404).json({ success: false, message: 'Published exercise not found.' });
    const normalise = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const correct = normalise(answer) === normalise(exercise.answer);
    const result = correct ? await awardXP(req.user._id, 'EXERCISE_COMPLETED', String(exercise._id), { amountOverride: exercise.xpReward, label: `Completed exercise: ${exercise.question.slice(0, 80)}` }) : { awarded: false, amount: 0 };
    res.json({ success: true, correct, xpAwarded: result.awarded ? result.amount : 0, alreadyAwarded: Boolean(result.duplicate), explanation: exercise.explanation || exercise.markScheme || '' });
  } catch (err) { next(err); }
};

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
        contentContext: transaction.metadata?.contentContext,
        createdAt: transaction.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.awardAcademicXP = async (req, res, next) => {
  try {
    const { contentId, eventType, metadata } = req.body;
    
    if (!contentId || !eventType) {
      return res.status(400).json({ success: false, message: 'contentId and eventType are required' });
    }

    const result = await awardAcademicXP(req.user._id, contentId, eventType, metadata || {});
    
    if (!result.awarded) {
      if (result.duplicate) {
        return res.status(200).json({ success: true, awarded: false, message: 'XP already awarded for this activity' });
      }
      return res.status(400).json({ success: false, awarded: false, message: result.reason || 'Failed to award XP' });
    }

    res.json({ success: true, awarded: true, amount: result.amount });
  } catch (err) {
    next(err);
  }
};

exports.getSubjects = async (req, res, next) => {
  try {
    const subjects = await getXPBySubject(req.user._id);
    res.json({ success: true, subjects });
  } catch (err) {
    next(err);
  }
};

exports.getSubjectUnits = async (req, res, next) => {
  try {
    const { subjectCode } = req.params;
    const units = await getXPBySubjectUnits(req.user._id, subjectCode);
    res.json({ success: true, units });
  } catch (err) {
    next(err);
  }
};

exports.getUnitExercises = async (req, res, next) => {
  try {
    const { subjectCode, unitCode } = req.params;
    const exercises = await getXPByExercise(req.user._id, subjectCode, unitCode);
    res.json({ success: true, exercises });
  } catch (err) {
    next(err);
  }
};

exports.getContentXP = async (req, res, next) => {
  try {
    const { contentId } = req.params;
    const contentData = await getXPForContent(req.user._id, contentId);
    
    if (!contentData) {
      return res.status(404).json({ success: false, message: 'Content not found' });
    }
    
    res.json({ success: true, content: contentData });
  } catch (err) {
    next(err);
  }
};
