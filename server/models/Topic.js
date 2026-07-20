// models/Topic.js

const mongoose = require('mongoose');

const flashcardSchema = new mongoose.Schema({
  question: { type: String, required: true },
  answer: { type: String, required: true },
  hint: { type: String, default: '' },
});

const practiceQuestionSchema = new mongoose.Schema({
  question: { type: String, required: true },
  options: [String],               // MCQ options (empty for open-ended)
  answer: { type: String, required: true },
  explanation: { type: String, default: '' },
  type: {
    type: String,
    enum: ['mcq', 'short', 'long'],
    default: 'mcq',
  },
});

const topicSchema = new mongoose.Schema(
  {
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Topic title is required'],
      trim: true,
    },
    notes: {
      type: String,     // Stored as Markdown
      default: '',
    },
    summary: {
      type: String,
      default: '',
    },
    flashcards: [flashcardSchema],
    practiceQuestions: [practiceQuestionSchema],
    order: {
      type: Number,
      default: 0,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    estimatedMinutes: {
      type: Number,
      default: 30,
    },
    tags: [String],
    isPublished: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Topic', topicSchema);
