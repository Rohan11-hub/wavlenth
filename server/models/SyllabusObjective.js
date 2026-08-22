// models/SyllabusObjective.js
const mongoose = require('mongoose');

const syllabusObjectiveSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: true,
      index: true,
    },
    unit: {
      type: String,
      required: true,
      index: true,
    },
    topic: {
      type: String,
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
