// controllers/adminController.js
const Subject = require('../models/Subject');
const Unit = require('../models/Unit');
const Topic = require('../models/Topic');
const SyllabusObjective = require('../models/SyllabusObjective');
const SyllabusNote = require('../models/SyllabusNote');
const SyllabusVideo = require('../models/SyllabusVideo');
const SyllabusFlashcard = require('../models/SyllabusFlashcard');
const SyllabusExercise = require('../models/SyllabusExercise');
const User = require('../models/User');

// --- Helper for standard CRUD ops ---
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

const getAllHandler = (Model, sortStr = '-createdAt') => async (req, res, next) => {
  try {
    const docs = await Model.find().sort(sortStr);
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (err) { next(err); }
};

// --- Subjects, Units, Topics ---
exports.createSubject = createHandler(Subject);
exports.updateSubject = updateHandler(Subject);
exports.deleteSubject = deleteHandler(Subject);
exports.getSubjects = getAllHandler(Subject, 'order');

exports.createUnit = createHandler(Unit);
exports.updateUnit = updateHandler(Unit);
exports.deleteUnit = deleteHandler(Unit);
exports.getUnits = getAllHandler(Unit, 'order unitNumber');

exports.createTopic = createHandler(Topic);
exports.updateTopic = updateHandler(Topic);
exports.deleteTopic = deleteHandler(Topic);
exports.getTopics = getAllHandler(Topic, 'order topicCode');

// --- Tree & Dashboard ---
exports.getTree = async (req, res, next) => {
  try {
    const subjects = await Subject.find().sort('order').lean();
    const units = await Unit.find().sort('order unitNumber').lean();
    const topics = await Topic.find().sort('order topicCode').lean();

    // Nest
    const tree = subjects.map(sub => {
      const subUnits = units.filter(u => u.subjectId.toString() === sub._id.toString());
      sub.units = subUnits.map(u => {
        const uTopics = topics.filter(t => t.unitId.toString() === u._id.toString());
        u.topics = uTopics;
        return u;
      });
      return sub;
    });

    res.status(200).json({ success: true, data: tree });
  } catch (err) { next(err); }
};

exports.getStats = async (req, res, next) => {
  try {
    const stats = {
      subjects: await Subject.countDocuments(),
      units: await Unit.countDocuments(),
      topics: await Topic.countDocuments(),
      objectives: await SyllabusObjective.countDocuments(),
      notes: await SyllabusNote.countDocuments(),
      videos: await SyllabusVideo.countDocuments(),
      flashcards: await SyllabusFlashcard.countDocuments(),
      exercises: await SyllabusExercise.countDocuments(),
      users: await User.countDocuments()
    };
    res.status(200).json({ success: true, data: stats });
  } catch (err) { next(err); }
};

exports.getUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('username email role currentXP isActive createdAt').sort('-createdAt');
    res.status(200).json({ success: true, data: users });
  } catch (err) { next(err); }
};

// --- Content Handlers (Filtered by Topic) ---
const getByTopicHandler = (Model) => async (req, res, next) => {
  try {
    const { subjectId, unitId, topicId } = req.query;
    const query = {};
    if (subjectId) query.subjectId = subjectId;
    if (unitId) query.unitId = unitId;
    if (topicId) query.topicId = topicId;
    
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

// Flashcard Bulk Import
exports.bulkImportFlashcards = async (req, res, next) => {
  try {
    const { subjectId, unitId, topicId, rawText } = req.body;
    if (!subjectId || !unitId || !topicId || !rawText) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    // Basic parsing: Q: ... A: ...
    const lines = rawText.split('\n');
    let cards = [];
    let currentQ = '';
    let currentA = '';
    
    for (let line of lines) {
      line = line.trim();
      if (line.startsWith('Q:')) {
        if (currentQ && currentA) {
          cards.push({ question: currentQ, answer: currentA });
        }
        currentQ = line.substring(2).trim();
        currentA = '';
      } else if (line.startsWith('A:')) {
        currentA = line.substring(2).trim();
      } else if (line !== '') {
        // Append to whichever we are building
        if (currentA !== '') currentA += '\n' + line;
        else if (currentQ !== '') currentQ += '\n' + line;
      }
    }
    if (currentQ && currentA) {
      cards.push({ question: currentQ, answer: currentA });
    }

    const docs = cards.map(c => ({
      subjectId, unitId, topicId,
      question: c.question,
      answer: c.answer,
      status: 'published'
    }));

    const result = await SyllabusFlashcard.insertMany(docs);
    res.status(201).json({ success: true, count: result.length, data: result });
  } catch (err) { next(err); }
};

// Exercises
exports.createExercise = createHandler(SyllabusExercise);
exports.updateExercise = updateHandler(SyllabusExercise);
exports.deleteExercise = deleteHandler(SyllabusExercise);
exports.getExercises = getByTopicHandler(SyllabusExercise);

// Global Search
exports.globalSearch = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q) return res.status(200).json({ success: true, data: [] });
    
    const regex = new RegExp(q, 'i');
    
    // Quick parallel search
    const [sub, un, top, obj, no, vi, fl, ex] = await Promise.all([
      Subject.find({ name: regex }).limit(5),
      Unit.find({ title: regex }).limit(5),
      Topic.find({ title: regex }).limit(5),
      SyllabusObjective.find({ objectiveText: regex }).limit(5),
      SyllabusNote.find({ title: regex }).limit(5),
      SyllabusVideo.find({ title: regex }).limit(5),
      SyllabusFlashcard.find({ question: regex }).limit(5),
      SyllabusExercise.find({ question: regex }).limit(5),
    ]);

    res.status(200).json({
      success: true,
      data: {
        subjects: sub, units: un, topics: top, objectives: obj, notes: no, videos: vi, flashcards: fl, exercises: ex
      }
    });
  } catch (err) { next(err); }
};
