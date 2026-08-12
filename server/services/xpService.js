const XPTransaction = require('../models/XPTransaction');
const User = require('../models/User');
const { getContentById, buildAcademicContext } = require('./contentService');

const XP_REWARDS = Object.freeze({
  SUBTOPIC_COMPLETED: 50,
  EXERCISE_COMPLETED: 20,
  PERFECT_EXERCISE: 15,
  FLASHCARD_SET_COMPLETED: 15,
  VIDEO_COMPLETED: 10,
  FOCUS_SESSION_COMPLETED: 10,
  GOAL_COMPLETED: 50,
  DAILY_STUDY_STREAK: 10,
  SEVEN_DAY_STREAK: 100,
  THIRTY_DAY_STREAK: 500,
  PLANNER_TASK_COMPLETED: 15,
});

const LEVEL_THRESHOLDS = Object.freeze([0, 250, 600, 1050, 1600, 2250]);

const calculateLevel = (totalXP = 0) => {
  const xp = Math.max(0, Number(totalXP) || 0);
  const knownLevel = LEVEL_THRESHOLDS.reduce(
    (level, threshold, index) => (xp >= threshold ? index + 1 : level),
    1
  );
  if (knownLevel < LEVEL_THRESHOLDS.length) return knownLevel;

  const threshold = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
  return knownLevel + Math.floor((xp - threshold) / 750);
};

const getXPForLevel = (level) => {
  if (level <= LEVEL_THRESHOLDS.length) return LEVEL_THRESHOLDS[Math.max(0, level - 1)];
  return LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] + ((level - LEVEL_THRESHOLDS.length) * 750);
};

const getXPForNextLevel = (totalXP = 0) => getXPForLevel(calculateLevel(totalXP) + 1);
const xpForNextLevel = (totalXP = 0) => Math.max(0, getXPForNextLevel(totalXP) - (Number(totalXP) || 0));

const getTransactionLabel = (eventType, metadata = {}) => metadata.label || eventType.toLowerCase().replaceAll('_', ' ');

const awardStreakXP = async (userId, streak, date = new Date()) => {
  const dateReference = date.toISOString().slice(0, 10);
  const rewards = [
    ['DAILY_STUDY_STREAK', streak >= 1],
    ['SEVEN_DAY_STREAK', streak > 0 && streak % 7 === 0],
    ['THIRTY_DAY_STREAK', streak > 0 && streak % 30 === 0],
  ];
  const awarded = [];
  for (const [eventType, eligible] of rewards) {
    if (eligible) awarded.push(await awardXP(userId, eventType, dateReference, { label: `Streak day ${streak}` }));
  }
  return awarded;
};

async function awardXP(userId, eventType, referenceId, metadata = {}) {
  let amount = XP_REWARDS[eventType];
  if (eventType === 'FOCUS_SESSION_COMPLETED') {
    const pomodoros = Math.max(0, Math.min(12, Number(metadata.pomodorosCompleted) || 0));
    amount = pomodoros * XP_REWARDS.FOCUS_SESSION_COMPLETED;
  }
  if (!amount || !referenceId) return { awarded: false, amount: 0 };

  try {
    const user = await User.findById(userId);
    if (!user) return { awarded: false, amount: 0 };
    const transaction = await XPTransaction.create({
      user: userId,
      amount,
      eventType,
      referenceId,
      metadata: {
        label: getTransactionLabel(eventType, metadata),
        ...(metadata.pomodorosCompleted !== undefined && { pomodorosCompleted: metadata.pomodorosCompleted }),
        ...(metadata.contentContext && { contentContext: metadata.contentContext }),
      },
    });
    user.xp = Math.max(0, user.xp || 0) + amount;
    user.level = calculateLevel(user.xp);
    await user.save();
    return { awarded: true, amount, transaction };
  } catch (error) {
    if (error.code === 11000) return { awarded: false, amount: 0, duplicate: true };
    throw error;
  }
}

async function awardAcademicXP(userId, contentId, eventType, metadata = {}) {
  const content = getContentById(contentId);
  if (!content) return { awarded: false, amount: 0, reason: 'content_not_found' };
  if (!['SUBTOPIC_COMPLETED', 'EXERCISE_COMPLETED', 'PERFECT_EXERCISE', 'FLASHCARD_SET_COMPLETED', 'VIDEO_COMPLETED'].includes(eventType)) {
    return { awarded: false, amount: 0, reason: 'invalid_event_type' };
  }
  if (eventType === 'PERFECT_EXERCISE' && Number(metadata.score) !== 100) {
    return { awarded: false, amount: 0, reason: 'perfect_score_required' };
  }
  if (eventType === 'EXERCISE_COMPLETED' && metadata.completed !== true) {
    return { awarded: false, amount: 0, reason: 'exercise_not_verified' };
  }
  if (eventType === 'SUBTOPIC_COMPLETED' && metadata.completed !== true) {
    return { awarded: false, amount: 0, reason: 'subtopic_not_verified' };
  }

  return awardXP(userId, eventType, contentId, {
    label: getTransactionLabel(eventType, metadata),
    contentContext: buildAcademicContext(content),
    score: metadata.score,
  });
}

const getXPBySubject = async (userId) => {
  const results = await XPTransaction.aggregate([
    { $match: { user: userId, 'metadata.contentContext.subject.code': { $exists: true } } },
    {
      $group: {
        _id: '$metadata.contentContext.subject.code',
        subjectName: { $first: '$metadata.contentContext.subject.name' },
        xp: { $sum: '$amount' },
      },
    },
    { $sort: { xp: -1, subjectName: 1 } },
  ]);
  return results.map((item) => ({ subjectCode: item._id, subjectName: item.subjectName, xp: item.xp }));
};

const getXPBySubjectUnits = async (userId, subjectCode) => {
  const results = await XPTransaction.aggregate([
    { $match: { user: userId, 'metadata.contentContext.subject.code': subjectCode } },
    {
      $group: {
        _id: '$metadata.contentContext.unit.code',
        unitName: { $first: '$metadata.contentContext.unit.name' },
        xp: { $sum: '$amount' },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return results.map((item) => ({ unitCode: item._id, unitName: item.unitName, xp: item.xp }));
};

const getXPByExercise = async (userId, subjectCode, unitCode) => {
  const results = await XPTransaction.aggregate([
    {
      $match: {
        user: userId,
        'metadata.contentContext.subject.code': subjectCode,
        'metadata.contentContext.unit.code': unitCode,
      },
    },
    {
      $group: {
        _id: '$metadata.contentContext.exercise.code',
        exerciseName: { $first: '$metadata.contentContext.exercise.name' },
        xp: { $sum: '$amount' },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return results.map((item) => ({ exerciseCode: item._id, exerciseName: item.exerciseName, xp: item.xp }));
};

const getXPForContent = async (userId, contentId) => {
  const content = getContentById(contentId);
  if (!content) return null;
  const transactions = await XPTransaction.find({ user: userId, referenceId: contentId }).lean();
  const xp = transactions.reduce((sum, record) => sum + (record.amount || 0), 0);
  const activities = transactions.map((record) => ({
    eventType: record.eventType,
    amount: record.amount,
    createdAt: record.createdAt,
    label: record.metadata?.label || record.eventType,
  }));
  return {
    contentContext: buildAcademicContext(content),
    totalXP: xp,
    activities,
    completedEvents: transactions.reduce((acc, record) => {
      acc[record.eventType] = true;
      return acc;
    }, {}),
  };
};

module.exports = {
  awardXP,
  awardStreakXP,
  awardAcademicXP,
  calculateLevel,
  getXPForLevel,
  getXPForNextLevel,
  xpForNextLevel,
  getXPBySubject,
  getXPBySubjectUnits,
  getXPByExercise,
  getXPForContent,
  XP_REWARDS,
  LEVEL_THRESHOLDS,
};

module.exports = {
  awardXP,
  awardStreakXP,
  calculateLevel,
  getXPForLevel,
  getXPForNextLevel,
  xpForNextLevel,
  XP_REWARDS,
  LEVEL_THRESHOLDS,
};