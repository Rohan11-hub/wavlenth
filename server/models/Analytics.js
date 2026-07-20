// models/Analytics.js

const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Store one document per user per day
    date: {
      type: Date,
      required: true,
    },
    studyMinutes: {
      type: Number,
      default: 0,
    },
    // Map of subjectId → minutes
    subjectBreakdown: {
      type: Map,
      of: Number,
      default: {},
    },
    focusSessions: {
      type: Number,
      default: 0,
    },
    pomodorosCompleted: {
      type: Number,
      default: 0,
    },
    goalsCompleted: {
      type: Number,
      default: 0,
    },
    tasksCompleted: {
      type: Number,
      default: 0,
    },
    xpEarned: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// One analytics record per user per day
analyticsSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Analytics', analyticsSchema);
