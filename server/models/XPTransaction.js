const mongoose = require('mongoose');

const xpTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    eventType: {
      type: String,
      enum: [
        'SUBTOPIC_COMPLETED',
        'EXERCISE_COMPLETED',
        'PERFECT_EXERCISE',
        'FLASHCARD_SET_COMPLETED',
        'VIDEO_COMPLETED',
        'FOCUS_SESSION_COMPLETED',
        'GOAL_COMPLETED',
        'DAILY_STUDY_STREAK',
        'SEVEN_DAY_STREAK',
        'THIRTY_DAY_STREAK',
        'PLANNER_TASK_COMPLETED',
      ],
      required: true,
    },
    referenceId: { type: String, required: true },
    metadata: {
      type: {
        label: { type: String, default: '' },
        contentContext: { type: mongoose.Schema.Types.Mixed },
        pomodorosCompleted: { type: Number },
      },
      default: {},
    },
  },
  { timestamps: true }
);

xpTransactionSchema.index({ user: 1, eventType: 1, referenceId: 1 }, { unique: true });
xpTransactionSchema.index({ createdAt: 1, user: 1 });

module.exports = mongoose.model('XPTransaction', xpTransactionSchema);