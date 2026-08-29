// models/SyllabusExercise.js — practice questions under an Exercise group
const mongoose = require('mongoose');

const syllabusExerciseSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise', required: true, index: true },
    paperName: { type: String, required: true },
    questionPaperLink: { type: String, required: true },
    markingSchemeLink: { type: String, required: true },
    order: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SyllabusExercise', syllabusExerciseSchema);
