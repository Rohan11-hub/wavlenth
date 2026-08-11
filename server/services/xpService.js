const XPTransaction = require('../models/XPTransaction');
const User = require('../models/User');

const XP_VALUES = Object.freeze({
  PLANNER_TASK_COMPLETED: 15,
  GOAL_COMPLETED: 50,
});

const levelForXP = (xp = 0) => Math.floor(Math.max(0, xp) / 500) + 1;
const xpForNextLevel = (xp = 0) => (levelForXP(xp) * 500) - xp;

async function awardXP(userId, eventType, referenceId, metadata = {}) {
  let amount = XP_VALUES[eventType];
  if (eventType === 'FOCUS_SESSION_COMPLETED') {
    const pomodoros = Math.max(0, Math.min(12, Number(metadata.pomodorosCompleted) || 0));
    amount = pomodoros * 10;
  }
  if (!amount || !referenceId) return { awarded: false, amount: 0 };

  try {
    const transaction = await XPTransaction.create({
      user: userId,
      amount,
      eventType,
      referenceId,
      metadata: { pomodorosCompleted: metadata.pomodorosCompleted || undefined },
    });
    const user = await User.findById(userId);
    if (!user) return { awarded: false, amount: 0 };
    user.xp = Math.max(0, user.xp || 0) + amount;
    user.level = levelForXP(user.xp);
    await user.save();
    return { awarded: true, amount, transaction };
  } catch (error) {
    if (error.code === 11000) return { awarded: false, amount: 0, duplicate: true };
    throw error;
  }
}

module.exports = { awardXP, levelForXP, xpForNextLevel, XP_VALUES };