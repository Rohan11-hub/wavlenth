// models/SyllabusNote.js
const mongoose = require('mongoose');

const syllabusNoteSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, index: true },
    unit: { type: String, required: true, index: true },
    topic: { type: String, required: true, index: true },
    syllabusObjective: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SyllabusObjective',
    },
    title: { type: String, required: true },
    content: { type: String, required: true }, // Markdown
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SyllabusNote', syllabusNoteSchema);
