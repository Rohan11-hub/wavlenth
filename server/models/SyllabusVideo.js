// models/SyllabusVideo.js
const mongoose = require('mongoose');

const syllabusVideoSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    unitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
    relatedObjectiveIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SyllabusObjective' }],
    syllabusObjective: { type: mongoose.Schema.Types.ObjectId, ref: 'SyllabusObjective', index: true },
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
