// models/FocusSession.js

const mongoose = require('mongoose');

const focusSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      default: null,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    endedAt: {
      type: Date,
    },
    durationMinutes: {
      type: Number,
      default: 0,
    },
    pomodorosCompleted: {
      type: Number,
      default: 0,
    },
    breaks: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
      default: '',
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

focusSessionSchema.index({ user: 1, startedAt: -1 });

module.exports = mongoose.model('FocusSession', focusSessionSchema);
