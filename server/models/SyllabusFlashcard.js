// models/SyllabusFlashcard.js
const mongoose = require('mongoose');

const syllabusFlashcardSchema = new mongoose.Schema(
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
    order: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SyllabusFlashcard', syllabusFlashcardSchema);
