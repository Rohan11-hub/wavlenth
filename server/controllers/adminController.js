// controllers/adminController.js
const SyllabusObjective = require('../models/SyllabusObjective');
const SyllabusNote = require('../models/SyllabusNote');
const SyllabusVideo = require('../models/SyllabusVideo');
const SyllabusFlashcard = require('../models/SyllabusFlashcard');
const SyllabusExercise = require('../models/SyllabusExercise');

// Helper to handle standard CRUD ops
const createHandler = (Model) => async (req, res, next) => {
  try {
    const doc = await Model.create(req.body);
    res.status(201).json({ success: true, data: doc });
  } catch (err) { next(err); }
};

const updateHandler = (Model) => async (req, res, next) => {
  try {
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (err) { next(err); }
};

const deleteHandler = (Model) => async (req, res, next) => {
  try {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.status(200).json({ success: true, data: {} });
  } catch (err) { next(err); }
};

const getByTopicHandler = (Model) => async (req, res, next) => {
  try {
    const { subject, unit, topic } = req.query;
    const query = {};
    if (subject) query.subject = subject;
    if (unit) query.unit = unit;
    if (topic) query.topic = topic;
    
    let docs = Model.find(query);
    if (Model.modelName === 'SyllabusObjective') {
      docs = docs.sort('order objectiveNumber');
    } else {
      docs = docs.sort('-createdAt');
    }
    
    const results = await docs;
    res.status(200).json({ success: true, count: results.length, data: results });
  } catch (err) { next(err); }
};

// Objectives
exports.createObjective = createHandler(SyllabusObjective);
exports.updateObjective = updateHandler(SyllabusObjective);
exports.deleteObjective = deleteHandler(SyllabusObjective);
exports.getObjectives = getByTopicHandler(SyllabusObjective);

// Notes
exports.createNote = createHandler(SyllabusNote);
exports.updateNote = updateHandler(SyllabusNote);
exports.deleteNote = deleteHandler(SyllabusNote);
exports.getNotes = getByTopicHandler(SyllabusNote);

// Videos
exports.createVideo = createHandler(SyllabusVideo);
exports.updateVideo = updateHandler(SyllabusVideo);
exports.deleteVideo = deleteHandler(SyllabusVideo);
exports.getVideos = getByTopicHandler(SyllabusVideo);

// Flashcards
exports.createFlashcard = createHandler(SyllabusFlashcard);
exports.updateFlashcard = updateHandler(SyllabusFlashcard);
exports.deleteFlashcard = deleteHandler(SyllabusFlashcard);
exports.getFlashcards = getByTopicHandler(SyllabusFlashcard);

// Exercises
exports.createExercise = createHandler(SyllabusExercise);
exports.updateExercise = updateHandler(SyllabusExercise);
exports.deleteExercise = deleteHandler(SyllabusExercise);
exports.getExercises = getByTopicHandler(SyllabusExercise);
