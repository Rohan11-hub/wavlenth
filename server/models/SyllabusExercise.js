// models/SyllabusExercise.js
const mongoose = require('mongoose');

const syllabusExerciseSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, index: true },
    unit: { type: String, required: true, index: true },
    topic: { type: String, required: true, index: true },
    syllabusObjective: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SyllabusObjective',
    },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    markScheme: { type: String, default: '' },
    marks: { type: Number, default: 1 },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    questionType: {
      type: String,
      enum: ['Short answer', 'Multiple choice', 'True/false'],
      default: 'Short answer',
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SyllabusExercise', syllabusExerciseSchema);
