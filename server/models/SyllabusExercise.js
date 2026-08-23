// models/SyllabusExercise.js
const mongoose = require('mongoose');

const syllabusExerciseSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    unitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
    relatedObjectiveIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SyllabusObjective' }],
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
    options: [String], // for multiple choice
    order: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SyllabusExercise', syllabusExerciseSchema);
