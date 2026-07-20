// models/Goal.js

const mongoose = require('mongoose');

const milestoneSchema = new mongoose.Schema({
  title: { type: String, required: true },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date },
  order: { type: Number, default: 0 },
});

const goalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: ['academic', 'personal', 'habit', 'exam', 'project', 'other'],
      default: 'academic',
    },
    targetDate: {
      type: Date,
    },
    milestones: [milestoneSchema],
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
    },
    xpReward: {
      type: Number,
      default: 50,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
  },
  { timestamps: true }
);

// Auto-calculate progress from milestones
goalSchema.methods.recalculateProgress = function () {
  if (!this.milestones.length) return;
  const done = this.milestones.filter((m) => m.completed).length;
  this.progress = Math.round((done / this.milestones.length) * 100);
  if (this.progress === 100 && !this.completed) {
    this.completed = true;
    this.completedAt = new Date();
  }
};

module.exports = mongoose.model('Goal', goalSchema);
