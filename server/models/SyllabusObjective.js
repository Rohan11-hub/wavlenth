// models/SyllabusObjective.js
const mongoose = require('mongoose');

const syllabusObjectiveSchema = new mongoose.Schema(
  {
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    unitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Unit',
      required: true,
      index: true,
    },
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
      required: true,
      index: true,
    },
    section: {
      type: String,
      enum: ['Core', 'Supplement'],
      required: true,
    },
    objectiveNumber: {
      type: Number,
      required: true,
    },
    objectiveText: {
      type: String,
      required: true,
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SyllabusObjective', syllabusObjectiveSchema);
