const mongoose = require('mongoose');
const Subject = require('../models/Subject');
const Topic = require('../models/Topic');
const Exercise = require('../models/Exercise');
const SyllabusObjective = require('../models/SyllabusObjective');
const SyllabusNote = require('../models/SyllabusNote');
const SyllabusVideo = require('../models/SyllabusVideo');
const SyllabusFlashcard = require('../models/SyllabusFlashcard');
const SyllabusExercise = require('../models/SyllabusExercise');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

const CONTENT = { notes: SyllabusNote, videos: SyllabusVideo, flashcards: SyllabusFlashcard };
const validId = (id) => mongoose.isValidObjectId(id);
const pick = (source, keys) => Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
const fail = (res, message, status = 400) => res.status(status).json({ success: false, message });

async function log(req, action, entityType, doc, metadata = {}) {
  await AuditLog.create({ admin: req.user._id, action, entityType, entityId: doc?._id, summary: doc?.name || doc?.title || doc?.objectiveText || doc?.paper?.slice(0, 120) || '', metadata });
}

async function validateTopicHierarchy({ subjectId, topicId }) {
  if (!validId(subjectId) || !validId(topicId)) throw new Error('A valid subject and topic are required.');
  const topic = await Topic.findById(topicId);
  if (!topic || String(topic.subjectId) !== String(subjectId)) {
    throw new Error('The selected topic must belong to the selected subject.');
  }
}

async function validateExerciseHierarchy({ subjectId, topicId, exerciseId }) {
  await validateTopicHierarchy({ subjectId, topicId });
  if (!validId(exerciseId)) throw new Error('A valid exercise is required.');
  const exercise = await Exercise.findById(exerciseId);
  if (!exercise || String(exercise.subjectId) !== String(subjectId) || String(exercise.topicId) !== String(topicId)) {
    throw new Error('The selected exercise must belong to the selected topic.');
  }
}

async function validateSubjectHierarchy({ subjectId }) {
  if (!validId(subjectId)) throw new Error('A valid subject is required.');
  const subject = await Subject.findById(subjectId);
  if (!subject) {
    throw new Error('The selected subject does not exist.');
  }
}

async function createResource(req, res, next, Model, type, fields, validate) {
  try {
    const data = pick(req.body, fields);
    if (validate) await validate(data);
    const doc = await Model.create(data);
    await log(req, 'created', type, doc);
    res.status(201).json({ success: true, data: doc });
  } catch (err) {
    if (err.message.includes('valid') || err.message.includes('exercise') || err.message.includes('topic') || err.name === 'ValidationError') return fail(res, err.message);
    next(err);
  }
}

async function updateResource(req, res, next, Model, type, fields, validate) {
  try {
    if (!validId(req.params.id)) return fail(res, 'Invalid record id.');
    const doc = await Model.findById(req.params.id);
    if (!doc) return fail(res, 'Record not found.', 404);
    const data = pick(req.body, fields);
    if (validate) await validate({ ...doc.toObject(), ...data });
    Object.assign(doc, data);
    await doc.save();
    await log(req, 'updated', type, doc, { fields: Object.keys(data) });
    res.json({ success: true, data: doc });
  } catch (err) {
    if (err.message.includes('valid') || err.message.includes('exercise') || err.message.includes('topic') || err.name === 'ValidationError') return fail(res, err.message);
    next(err);
  }
}

async function deleteResource(req, res, next, Model, type, childCheck) {
  try {
    if (!validId(req.params.id)) return fail(res, 'Invalid record id.');
    const doc = await Model.findById(req.params.id);
    if (!doc) return fail(res, 'Record not found.', 404);
    if (childCheck && await childCheck(doc)) return fail(res, 'This item has child content. Remove or reassign it before deleting.', 409);
    await doc.deleteOne();
    await log(req, 'deleted', type, doc);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

exports.getTree = async (req, res, next) => {
  try {
    const [subjects, topics, exercises] = await Promise.all([
      Subject.find().sort('order name').lean(),
      Topic.find().sort('order topicCode').lean(),
      Exercise.find().sort('order exerciseCode').lean(),
    ]);
    res.json({
      success: true,
      data: subjects.map((subject) => ({
        ...subject,
        topics: topics
          .filter((topic) => String(topic.subjectId) === String(subject._id))
          .map((topic) => ({
            ...topic,
            exercises: exercises.filter((exercise) => String(exercise.topicId) === String(topic._id)),
          })),
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const [subjects, topics, exerciseGroups, objectives, notes, videos, flashcards, papers, students, recentActivity] = await Promise.all([
      Subject.countDocuments(),
      Topic.countDocuments(),
      Exercise.countDocuments(),
      SyllabusObjective.countDocuments(),
      SyllabusNote.countDocuments({ status: 'published' }),
      SyllabusVideo.countDocuments({ status: 'published' }),
      SyllabusFlashcard.countDocuments({ status: 'published' }),
      SyllabusExercise.countDocuments(),
      User.countDocuments({ role: 'user' }),
      AuditLog.find().populate('admin', 'name username email').sort('-createdAt').limit(8).lean(),
    ]);
    res.json({
      success: true,
      data: { subjects, topics, exercises: exerciseGroups, objectives, publishedContent: notes + videos + flashcards, papers, students, recentActivity },
    });
  } catch (err) {
    next(err);
  }
};

exports.getUsers = async (req, res, next) => {
  try {
    const users = await User.find({ role: 'user' }).select('name username email xp level streak completedObjectives createdAt').sort('-createdAt').lean();
    res.json({ success: true, data: users.map((user) => ({ ...user, completedObjectiveCount: user.completedObjectives?.length || 0 })) });
  } catch (err) {
    next(err);
  }
};

exports.getLeaderboard = async (req, res, next) => {
  try {
    res.json({ success: true, data: await User.find({ role: 'user' }).select('name username xp level streak').sort('-xp username').limit(100).lean() });
  } catch (err) {
    next(err);
  }
};

exports.getAuditLogs = async (req, res, next) => {
  try {
    res.json({ success: true, data: await AuditLog.find().populate('admin', 'name username email').sort('-createdAt').limit(100).lean() });
  } catch (err) {
    next(err);
  }
};

const subjectFields = ['name', 'code', 'description', 'color', 'icon', 'status', 'order', 'isActive'];
exports.getSubjects = async (req, res, next) => { try { res.json({ success: true, data: await Subject.find().sort('order name').lean() }); } catch (err) { next(err); } };
exports.createSubject = (req, res, next) => createResource(req, res, next, Subject, 'subject', subjectFields);
exports.updateSubject = (req, res, next) => updateResource(req, res, next, Subject, 'subject', subjectFields);
exports.deleteSubject = (req, res, next) => deleteResource(req, res, next, Subject, 'subject', (doc) => Topic.exists({ subjectId: doc._id }));

const topicFields = ['subjectId', 'topicCode', 'title', 'description', 'order', 'status'];
const validateTopic = async (data) => {
  if (!validId(data.subjectId) || !await Subject.exists({ _id: data.subjectId })) throw new Error('A valid subject is required.');
};
exports.getTopics = async (req, res, next) => {
  try {
    res.json({ success: true, data: await Topic.find(pick(req.query, ['subjectId'])).sort('order topicCode').lean() });
  } catch (err) {
    next(err);
  }
};
exports.createTopic = (req, res, next) => createResource(req, res, next, Topic, 'topic', topicFields, validateTopic);
exports.updateTopic = (req, res, next) => updateResource(req, res, next, Topic, 'topic', topicFields, validateTopic);
exports.deleteTopic = (req, res, next) => deleteResource(req, res, next, Topic, 'topic', (doc) => Exercise.exists({ topicId: doc._id }));

const exerciseFields = ['subjectId', 'topicId', 'exerciseCode', 'title', 'description', 'order', 'status'];
exports.getExercises = async (req, res, next) => {
  try {
    res.json({ success: true, data: await Exercise.find(pick(req.query, ['subjectId', 'topicId'])).sort('order exerciseCode').lean() });
  } catch (err) {
    next(err);
  }
};
exports.createExercise = (req, res, next) => createResource(req, res, next, Exercise, 'exercise', exerciseFields, validateTopicHierarchy);
exports.updateExercise = (req, res, next) => updateResource(req, res, next, Exercise, 'exercise', exerciseFields, validateTopicHierarchy);
exports.deleteExercise = (req, res, next) => deleteResource(req, res, next, Exercise, 'exercise', async (doc) =>
  Boolean(await SyllabusObjective.exists({ exerciseId: doc._id }))
  || Boolean(await SyllabusNote.exists({ exerciseId: doc._id }))
  || Boolean(await SyllabusVideo.exists({ exerciseId: doc._id }))
  || Boolean(await SyllabusFlashcard.exists({ exerciseId: doc._id }))
  || Boolean(await SyllabusExercise.exists({ exerciseId: doc._id })));

const objectiveFields = ['subjectId', 'topicId', 'exerciseId', 'section', 'objectiveNumber', 'objectiveText', 'order', 'status', 'aiInstructions'];
exports.getObjectives = async (req, res, next) => {
  try {
    res.json({ success: true, data: await SyllabusObjective.find(pick(req.query, ['subjectId', 'topicId', 'exerciseId'])).sort('order objectiveNumber').lean() });
  } catch (err) {
    next(err);
  }
};
exports.createObjective = (req, res, next) => createResource(req, res, next, SyllabusObjective, 'objective', objectiveFields, validateExerciseHierarchy);
exports.updateObjective = (req, res, next) => updateResource(req, res, next, SyllabusObjective, 'objective', objectiveFields, validateExerciseHierarchy);
exports.deleteObjective = (req, res, next) => deleteResource(req, res, next, SyllabusObjective, 'objective');

for (const [route, Model] of Object.entries(CONTENT)) {
  const fields = route === 'notes'
    ? ['subjectId', 'topicId', 'exerciseId', 'title', 'content', 'order', 'status']
    : route === 'videos'
      ? ['subjectId', 'topicId', 'exerciseId', 'title', 'videoURL', 'description', 'order', 'status']
      : ['subjectId', 'topicId', 'exerciseId', 'question', 'answer', 'order', 'status'];
  const singular = route.slice(0, -1);
  const capital = singular[0].toUpperCase() + singular.slice(1);
  exports[`get${capital}s`] = async (req, res, next) => {
    try {
      res.json({ success: true, data: await Model.find(pick(req.query, ['subjectId', 'topicId', 'exerciseId'])).sort('order -createdAt').lean() });
    } catch (err) {
      next(err);
    }
  };
  exports[`create${capital}`] = (req, res, next) => createResource(req, res, next, Model, singular, fields, validateExerciseHierarchy);
  exports[`update${capital}`] = (req, res, next) => updateResource(req, res, next, Model, singular, fields, validateExerciseHierarchy);
  exports[`delete${capital}`] = (req, res, next) => deleteResource(req, res, next, Model, singular);
}

const paperFields = ['subjectId', 'paperName', 'questionPaperLink', 'markingSchemeLink', 'order', 'status'];
exports.getPapers = async (req, res, next) => {
  try {
    res.json({ success: true, data: await SyllabusExercise.find(pick(req.query, ['subjectId'])).sort('order -createdAt').lean() });
  } catch (err) {
    next(err);
  }
};
exports.createPaper = (req, res, next) => createResource(req, res, next, SyllabusExercise, 'paper', paperFields, validateSubjectHierarchy);
exports.updatePaper = (req, res, next) => updateResource(req, res, next, SyllabusExercise, 'paper', paperFields, validateSubjectHierarchy);
exports.deletePaper = (req, res, next) => deleteResource(req, res, next, SyllabusExercise, 'paper');

exports.bulkImportFlashcards = async (req, res, next) => {
  try {
    await validateExerciseHierarchy(req.body);
    const { subjectId, topicId, exerciseId, rawText, status = 'draft' } = req.body;
    if (typeof rawText !== 'string') return fail(res, 'Flashcard text is required.');
    const cards = [...rawText.matchAll(/(?:^|\n)Q:\s*([\s\S]*?)\nA:\s*([\s\S]*?)(?=\nQ:|$)/g)]
      .map((m) => ({ question: m[1].trim(), answer: m[2].trim() }))
      .filter((c) => c.question && c.answer);
    if (!cards.length) return fail(res, 'Use one Q: and A: pair per flashcard.');
    const docs = await SyllabusFlashcard.insertMany(cards.map((card, order) => ({ ...card, subjectId, topicId, exerciseId, order, status })));
    await log(req, 'bulk_imported', 'flashcard', docs[0], { count: docs.length });
    res.status(201).json({ success: true, data: docs });
  } catch (err) {
    if (err.message.includes('valid') || err.message.includes('exercise') || err.message.includes('topic')) return fail(res, err.message);
    next(err);
  }
};

exports.globalSearch = async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ success: true, data: { subjects: [], topics: [], exercises: [], objectives: [] } });
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [subjects, topics, exercises, objectives] = await Promise.all([
      Subject.find({ name: regex }).limit(8).lean(),
      Topic.find({ title: regex }).limit(8).lean(),
      Exercise.find({ title: regex }).limit(8).lean(),
      SyllabusObjective.find({ objectiveText: regex }).limit(8).lean(),
    ]);
    res.json({ success: true, data: { subjects, topics, exercises, objectives } });
  } catch (err) {
    next(err);
  }
};
