// models/SyllabusExercise.js — practice questions under an Exercise group
const mongoose = require('mongoose');

const syllabusExerciseSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise', required: true, index: true },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    markScheme: { type: String, default: '' },
    marks: { type: Number, default: 1 },
    xpReward: { type: Number, default: 20, min: 0, max: 1000 },
    explanation: { type: String, default: '' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    questionType: { type: String, enum: ['Short answer', 'Multiple choice', 'True/false'], default: 'Short answer' },
    options: [String],
    order: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SyllabusExercise', syllabusExerciseSchema);
