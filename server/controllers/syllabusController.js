// controllers/syllabusController.js
const SyllabusObjective = require('../models/SyllabusObjective');
const SyllabusNote = require('../models/SyllabusNote');
const SyllabusVideo = require('../models/SyllabusVideo');
const SyllabusFlashcard = require('../models/SyllabusFlashcard');
const SyllabusExercise = require('../models/SyllabusExercise');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Unit = require('../models/Unit');
const Topic = require('../models/Topic');

exports.getTree = async (req, res, next) => {
  try {
    const subjects = await Subject.find({ status: 'published' }).sort('order').lean();
    const units = await Unit.find({ status: 'published' }).sort('order unitNumber').lean();
    const topics = await Topic.find({ status: 'published' }).sort('order topicCode').lean();

    const tree = subjects.map(sub => {
      sub.units = units.filter(u => u.subjectId.toString() === sub._id.toString()).map(u => {
        u.topics = topics.filter(t => t.unitId.toString() === u._id.toString());
        return u;
      });
      return sub;
    });

    res.status(200).json({ success: true, data: tree });
  } catch (err) { next(err); }
};

// GET /api/syllabus/:subjectCode/:unitCode/:topicCode
// Returns the syllabus objectives and associated published content for a topic
exports.getTopicContent = async (req, res, next) => {
  try {
    const { subject, unit, topic } = req.params;

    // Resolve ObjectIds from string codes to maintain frontend compatibility
    const subDoc = await Subject.findOne({ code: subject, status: 'published' });
    // Assuming unitCode is passed, but maybe it's just the ID string like "chem-unit-1"
    // For now, let's just query by whatever unique field it is, or we'll assume the frontend passes the right thing.
    // Actually, in the old system, unit was just "chem-unit-1" and topic was "chem-1-1-1"
    // Let's assume Unit.title or Unit.unitNumber matches? No, we should add `code` to Unit and Topic as well.
    // Since we already added `topicCode` to Topic, let's add `code` to Unit.
    const unitDoc = await Unit.findOne({ subjectId: subDoc?._id, unitNumber: parseInt(unit.replace(/[^\d]/g, '')) || 0, status: 'published' });
    const topicDoc = await Topic.findOne({ unitId: unitDoc?._id, topicCode: topic, status: 'published' });

    if (!subDoc || !unitDoc || !topicDoc) {
      return res.status(404).json({ success: false, message: 'Topic not found in CMS tree' });
    }

    const subjectId = subDoc._id;
    const unitId = unitDoc._id;
    const topicId = topicDoc._id;

    // 1. Fetch objectives for this topic
    const objectives = await SyllabusObjective.find({ subjectId, unitId, topicId, status: 'published' }).sort('order objectiveNumber').lean();
    
    // 2. Fetch published content
    const notes = await SyllabusNote.find({ subjectId, unitId, topicId, status: 'published' }).lean();
    const videos = await SyllabusVideo.find({ subjectId, unitId, topicId, status: 'published' }).lean();
    const flashcards = await SyllabusFlashcard.find({ subjectId, unitId, topicId, status: 'published' }).sort('order').lean();
    const exercises = await SyllabusExercise.find({ subjectId, unitId, topicId, status: 'published' }).lean();

    // 3. Attach student completion state if logged in
    let completedIds = new Set();
    if (req.user && req.user.completedObjectives) {
      completedIds = new Set(req.user.completedObjectives.map(id => id.toString()));
    }

    objectives.forEach(obj => {
      obj.completed = completedIds.has(obj._id.toString());
      
      // Group content by objective (if linked)
      const isLinked = (content) => String(content.syllabusObjective || '') === String(obj._id) || (content.relatedObjectiveIds || []).some((id) => String(id) === String(obj._id));
      obj.notes = notes.filter(isLinked);
      obj.videos = videos.filter(isLinked);
      obj.flashcards = flashcards.filter(isLinked);
      obj.exercises = exercises.filter(isLinked);
    });

    // We can also send unlinked content
    const unlinkedNotes = notes.filter(n => !n.syllabusObjective && !(n.relatedObjectiveIds || []).length);
    const unlinkedVideos = videos.filter(v => !v.syllabusObjective && !(v.relatedObjectiveIds || []).length);
    const unlinkedFlashcards = flashcards.filter(f => !f.syllabusObjective && !(f.relatedObjectiveIds || []).length);
    const unlinkedExercises = exercises.filter(e => !e.syllabusObjective && !(e.relatedObjectiveIds || []).length);

    res.status(200).json({
      success: true,
      objectives,
      unlinkedContent: {
        notes: unlinkedNotes,
        videos: unlinkedVideos,
        flashcards: unlinkedFlashcards,
        exercises: unlinkedExercises
      }
    });

  } catch (err) { next(err); }
};

// POST /api/syllabus/progress
// Toggles the completion status of a specific objective for the logged-in student
exports.toggleProgress = async (req, res, next) => {
  try {
    const { objectiveId } = req.body;
    if (!objectiveId) {
      return res.status(400).json({ success: false, message: 'objectiveId is required' });
    }

    const user = await User.findById(req.user.id);
    const objIndex = user.completedObjectives.findIndex(id => id.toString() === objectiveId);
    
    let isCompleted = false;
    if (objIndex === -1) {
      user.completedObjectives.push(objectiveId);
      isCompleted = true;
    } else {
      user.completedObjectives.splice(objIndex, 1);
    }
    
    await user.save();

    res.status(200).json({ success: true, completed: isCompleted });
  } catch (err) { next(err); }
};
