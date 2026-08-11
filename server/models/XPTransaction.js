const mongoose = require('mongoose');

const xpTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    eventType: {
      type: String,
      enum: ['FOCUS_SESSION_COMPLETED', 'PLANNER_TASK_COMPLETED', 'GOAL_COMPLETED'],
      required: true,
    },
    referenceId: { type: mongoose.Schema.Types.ObjectId, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
);

xpTransactionSchema.index({ user: 1, eventType: 1, referenceId: 1 }, { unique: true });
xpTransactionSchema.index({ createdAt: 1, user: 1 });

module.exports = mongoose.model('XPTransaction', xpTransactionSchema);