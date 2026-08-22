// models/SyllabusVideo.js
const mongoose = require('mongoose');

const syllabusVideoSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, index: true },
    unit: { type: String, required: true, index: true },
    topic: { type: String, required: true, index: true },
    syllabusObjective: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SyllabusObjective',
    },
    title: { type: String, required: true },
    videoURL: { type: String, required: true },
    description: { type: String, default: '' },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SyllabusVideo', syllabusVideoSchema);
