const mongoose = require('mongoose');
const Subject = require('../models/Subject');
const Unit = require('../models/Unit');
const Topic = require('../models/Topic');
const SyllabusObjective = require('../models/SyllabusObjective');
const SyllabusNote = require('../models/SyllabusNote');
const SyllabusVideo = require('../models/SyllabusVideo');
const SyllabusFlashcard = require('../models/SyllabusFlashcard');
const SyllabusExercise = require('../models/SyllabusExercise');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

const CONTENT = { notes: SyllabusNote, videos: SyllabusVideo, flashcards: SyllabusFlashcard, exercises: SyllabusExercise };
const validId = (id) => mongoose.isValidObjectId(id);
const pick = (source, keys) => Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
const fail = (res, message, status = 400) => res.status(status).json({ success: false, message });

async function log(req, action, entityType, doc, metadata = {}) {
  await AuditLog.create({ admin: req.user._id, action, entityType, entityId: doc?._id, summary: doc?.name || doc?.title || doc?.objectiveText || doc?.question?.slice(0, 120) || '', metadata });
}
async function validateHierarchy({ subjectId, unitId, topicId, syllabusObjective }) {
  if (![subjectId, unitId, topicId].every(validId)) throw new Error('A valid subject, unit and topic are required.');
  const [subject, unit, topic] = await Promise.all([Subject.findById(subjectId), Unit.findById(unitId), Topic.findById(topicId)]);
  if (!subject || !unit || !topic || String(unit.subjectId) !== String(subject._id) || String(topic.unitId) !== String(unit._id)) throw new Error('The selected subject, unit and topic do not form a valid hierarchy.');
  if (syllabusObjective) {
    const objective = validId(syllabusObjective) && await SyllabusObjective.findById(syllabusObjective);
    if (!objective || String(objective.subjectId) !== String(subjectId) || String(objective.unitId) !== String(unitId) || String(objective.topicId) !== String(topicId)) throw new Error('The objective must belong to the selected topic.');
  }
}
async function createResource(req, res, next, Model, type, fields, validate) {
  try { const data = pick(req.body, fields); if (validate) await validate(data); const doc = await Model.create(data); await log(req, 'created', type, doc); res.status(201).json({ success: true, data: doc }); }
  catch (err) { if (err.message.includes('valid') || err.message.includes('objective') || err.name === 'ValidationError') return fail(res, err.message); next(err); }
}
async function updateResource(req, res, next, Model, type, fields, validate) {
  try {
    if (!validId(req.params.id)) return fail(res, 'Invalid record id.');
    const doc = await Model.findById(req.params.id); if (!doc) return fail(res, 'Record not found.', 404);
    const data = pick(req.body, fields); if (validate) await validate({ ...doc.toObject(), ...data });
    Object.assign(doc, data); await doc.save(); await log(req, 'updated', type, doc, { fields: Object.keys(data) }); res.json({ success: true, data: doc });
  } catch (err) { if (err.message.includes('valid') || err.message.includes('objective') || err.name === 'ValidationError') return fail(res, err.message); next(err); }
}
async function deleteResource(req, res, next, Model, type, childCheck) {
  try { if (!validId(req.params.id)) return fail(res, 'Invalid record id.'); const doc = await Model.findById(req.params.id); if (!doc) return fail(res, 'Record not found.', 404); if (childCheck && await childCheck(doc)) return fail(res, 'This item has child content. Remove or reassign it before deleting.', 409); await doc.deleteOne(); await log(req, 'deleted', type, doc); res.json({ success: true }); } catch (err) { next(err); }
}

exports.getTree = async (req, res, next) => { try { const [subjects, units, topics] = await Promise.all([Subject.find().sort('order name').lean(), Unit.find().sort('order unitNumber').lean(), Topic.find().sort('order topicCode').lean()]); res.json({ success: true, data: subjects.map((subject) => ({ ...subject, units: units.filter((unit) => String(unit.subjectId) === String(subject._id)).map((unit) => ({ ...unit, topics: topics.filter((topic) => String(topic.unitId) === String(unit._id)) })) })) }); } catch (err) { next(err); } };
exports.getStats = async (req, res, next) => { try { const [subjects, units, topics, objectives, notes, videos, flashcards, exercises, students, recentActivity] = await Promise.all([Subject.countDocuments(), Unit.countDocuments(), Topic.countDocuments(), SyllabusObjective.countDocuments(), SyllabusNote.countDocuments({ status: 'published' }), SyllabusVideo.countDocuments({ status: 'published' }), SyllabusFlashcard.countDocuments({ status: 'published' }), SyllabusExercise.countDocuments(), User.countDocuments({ role: 'user' }), AuditLog.find().populate('admin', 'name username email').sort('-createdAt').limit(8).lean()]); res.json({ success: true, data: { subjects, units, topics, objectives, publishedContent: notes + videos + flashcards, exercises, students, recentActivity } }); } catch (err) { next(err); } };
exports.getUsers = async (req, res, next) => { try { const users = await User.find({ role: 'user' }).select('name username email xp level streak completedObjectives createdAt').sort('-createdAt').lean(); res.json({ success: true, data: users.map((user) => ({ ...user, completedObjectiveCount: user.completedObjectives?.length || 0 })) }); } catch (err) { next(err); } };
exports.getLeaderboard = async (req, res, next) => { try { res.json({ success: true, data: await User.find({ role: 'user' }).select('name username xp level streak').sort('-xp username').limit(100).lean() }); } catch (err) { next(err); } };
exports.getAuditLogs = async (req, res, next) => { try { res.json({ success: true, data: await AuditLog.find().populate('admin', 'name username email').sort('-createdAt').limit(100).lean() }); } catch (err) { next(err); } };

const subjectFields = ['name', 'code', 'description', 'color', 'icon', 'status', 'order', 'isActive'];
exports.getSubjects = async (req, res, next) => { try { res.json({ success: true, data: await Subject.find().sort('order name').lean() }); } catch (err) { next(err); } };
exports.createSubject = (req, res, next) => createResource(req, res, next, Subject, 'subject', subjectFields);
exports.updateSubject = (req, res, next) => updateResource(req, res, next, Subject, 'subject', subjectFields);
exports.deleteSubject = (req, res, next) => deleteResource(req, res, next, Subject, 'subject', (doc) => Unit.exists({ subjectId: doc._id }));
const unitFields = ['subjectId', 'unitNumber', 'title', 'description', 'order', 'status']; const validateUnit = async (data) => { if (!validId(data.subjectId) || !await Subject.exists({ _id: data.subjectId })) throw new Error('A valid subject is required.'); };
exports.getUnits = async (req, res, next) => { try { res.json({ success: true, data: await Unit.find().sort('order unitNumber').lean() }); } catch (err) { next(err); } };
exports.createUnit = (req, res, next) => createResource(req, res, next, Unit, 'unit', unitFields, validateUnit);
exports.updateUnit = (req, res, next) => updateResource(req, res, next, Unit, 'unit', unitFields, validateUnit);
exports.deleteUnit = (req, res, next) => deleteResource(req, res, next, Unit, 'unit', (doc) => Topic.exists({ unitId: doc._id }));
const topicFields = ['unitId', 'topicCode', 'title', 'description', 'order', 'status']; const validateTopic = async (data) => { if (!validId(data.unitId) || !await Unit.exists({ _id: data.unitId })) throw new Error('A valid unit is required.'); };
exports.getTopics = async (req, res, next) => { try { res.json({ success: true, data: await Topic.find().sort('order topicCode').lean() }); } catch (err) { next(err); } };
exports.createTopic = (req, res, next) => createResource(req, res, next, Topic, 'topic', topicFields, validateTopic);
exports.updateTopic = (req, res, next) => updateResource(req, res, next, Topic, 'topic', topicFields, validateTopic);
exports.deleteTopic = (req, res, next) => deleteResource(req, res, next, Topic, 'topic', async (doc) => Boolean(await SyllabusObjective.exists({ topicId: doc._id })) || Boolean(await SyllabusNote.exists({ topicId: doc._id })) || Boolean(await SyllabusVideo.exists({ topicId: doc._id })) || Boolean(await SyllabusFlashcard.exists({ topicId: doc._id })) || Boolean(await SyllabusExercise.exists({ topicId: doc._id })));
const objectiveFields = ['subjectId', 'unitId', 'topicId', 'section', 'objectiveNumber', 'objectiveText', 'order', 'status', 'aiInstructions'];
exports.getObjectives = async (req, res, next) => { try { res.json({ success: true, data: await SyllabusObjective.find(pick(req.query, ['subjectId', 'unitId', 'topicId'])).sort('order objectiveNumber').lean() }); } catch (err) { next(err); } };
exports.createObjective = (req, res, next) => createResource(req, res, next, SyllabusObjective, 'objective', objectiveFields, validateHierarchy);
exports.updateObjective = (req, res, next) => updateResource(req, res, next, SyllabusObjective, 'objective', objectiveFields, validateHierarchy);
exports.deleteObjective = (req, res, next) => deleteResource(req, res, next, SyllabusObjective, 'objective', async (doc) => Boolean(await SyllabusNote.exists({ syllabusObjective: doc._id })) || Boolean(await SyllabusVideo.exists({ syllabusObjective: doc._id })) || Boolean(await SyllabusFlashcard.exists({ syllabusObjective: doc._id })) || Boolean(await SyllabusExercise.exists({ syllabusObjective: doc._id })));

for (const [route, Model] of Object.entries(CONTENT)) {
  const fields = route === 'notes' ? ['subjectId', 'unitId', 'topicId', 'syllabusObjective', 'title', 'content', 'status'] : route === 'videos' ? ['subjectId', 'unitId', 'topicId', 'syllabusObjective', 'title', 'videoURL', 'description', 'status'] : route === 'flashcards' ? ['subjectId', 'unitId', 'topicId', 'syllabusObjective', 'question', 'answer', 'order', 'status'] : ['subjectId', 'unitId', 'topicId', 'syllabusObjective', 'question', 'answer', 'markScheme', 'explanation', 'marks', 'difficulty', 'questionType', 'options', 'order', 'status', 'xpReward'];
  const singular = route.slice(0, -1); const capital = singular[0].toUpperCase() + singular.slice(1);
  exports[`get${capital}s`] = async (req, res, next) => { try { res.json({ success: true, data: await Model.find(pick(req.query, ['subjectId', 'unitId', 'topicId', 'syllabusObjective'])).sort('order -createdAt').lean() }); } catch (err) { next(err); } };
  const validateContent = async (data) => { if (!data.syllabusObjective) throw new Error('A syllabus objective is required for every content item.'); await validateHierarchy(data); };
  exports[`create${capital}`] = (req, res, next) => createResource(req, res, next, Model, singular, fields, validateContent);
  exports[`update${capital}`] = (req, res, next) => updateResource(req, res, next, Model, singular, fields, validateContent);
  exports[`delete${capital}`] = (req, res, next) => deleteResource(req, res, next, Model, singular);
}
exports.bulkImportFlashcards = async (req, res, next) => { try { await validateHierarchy(req.body); const { subjectId, unitId, topicId, syllabusObjective, rawText, status = 'draft' } = req.body; if (!syllabusObjective || typeof rawText !== 'string') return fail(res, 'An objective and flashcard text are required.'); const cards = [...rawText.matchAll(/(?:^|\n)Q:\s*([\s\S]*?)\nA:\s*([\s\S]*?)(?=\nQ:|$)/g)].map((m) => ({ question: m[1].trim(), answer: m[2].trim() })).filter((c) => c.question && c.answer); if (!cards.length) return fail(res, 'Use one Q: and A: pair per flashcard.'); const docs = await SyllabusFlashcard.insertMany(cards.map((card, order) => ({ ...card, subjectId, unitId, topicId, syllabusObjective, relatedObjectiveIds: [syllabusObjective], order, status }))); await log(req, 'bulk_imported', 'flashcard', docs[0], { count: docs.length }); res.status(201).json({ success: true, data: docs }); } catch (err) { if (err.message.includes('valid') || err.message.includes('objective')) return fail(res, err.message); next(err); } };
exports.globalSearch = async (req, res, next) => { try { const q = String(req.query.q || '').trim(); if (!q) return res.json({ success: true, data: [] }); const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); const [subjects, units, topics, objectives] = await Promise.all([Subject.find({ name: regex }).limit(8).lean(), Unit.find({ title: regex }).limit(8).lean(), Topic.find({ title: regex }).limit(8).lean(), SyllabusObjective.find({ objectiveText: regex }).limit(8).lean()]); res.json({ success: true, data: { subjects, units, topics, objectives } }); } catch (err) { next(err); } };
