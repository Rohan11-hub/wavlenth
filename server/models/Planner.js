// models/Planner.js

const mongoose = require('mongoose');

const plannerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    type: {
      type: String,
      enum: ['task', 'homework', 'assignment', 'exam', 'revision', 'event'],
      default: 'task',
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      default: null,
    },
    dueDate: {
      type: Date,
    },
    dueTime: {
      type: String,  // e.g. "14:30"
      default: '',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    completed: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
    },
    recurring: {
      enabled: { type: Boolean, default: false },
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'monthly'],
        default: 'weekly',
      },
    },
    tags: [String],
  },
  { timestamps: true }
);

// Index for fast user + date queries
plannerSchema.index({ user: 1, dueDate: 1 });
plannerSchema.index({ user: 1, completed: 1 });

module.exports = mongoose.model('Planner', plannerSchema);
