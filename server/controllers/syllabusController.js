// controllers/syllabusController.js
const SyllabusObjective = require('../models/SyllabusObjective');
const SyllabusNote = require('../models/SyllabusNote');
const SyllabusVideo = require('../models/SyllabusVideo');
const SyllabusFlashcard = require('../models/SyllabusFlashcard');
const SyllabusExercise = require('../models/SyllabusExercise');
const User = require('../models/User');

// GET /api/syllabus/:subject/:unit/:topic
// Returns the syllabus objectives and associated published content for a topic
exports.getTopicContent = async (req, res, next) => {
  try {
    const { subject, unit, topic } = req.params;

    // 1. Fetch objectives for this topic
    const objectives = await SyllabusObjective.find({ subject, unit, topic }).sort('order objectiveNumber').lean();
    
    // 2. Fetch published content
    const notes = await SyllabusNote.find({ subject, unit, topic, status: 'published' }).lean();
    const videos = await SyllabusVideo.find({ subject, unit, topic, status: 'published' }).lean();
    const flashcards = await SyllabusFlashcard.find({ subject, unit, topic, status: 'published' }).sort('order').lean();
    const exercises = await SyllabusExercise.find({ subject, unit, topic, status: 'published' }).lean();

    // 3. Attach student completion state if logged in
    let completedIds = new Set();
    if (req.user && req.user.completedObjectives) {
      completedIds = new Set(req.user.completedObjectives.map(id => id.toString()));
    }

    objectives.forEach(obj => {
      obj.completed = completedIds.has(obj._id.toString());
      
      // Group content by objective (if linked)
      obj.notes = notes.filter(n => n.syllabusObjective && n.syllabusObjective.toString() === obj._id.toString());
      obj.videos = videos.filter(v => v.syllabusObjective && v.syllabusObjective.toString() === obj._id.toString());
      obj.flashcards = flashcards.filter(f => f.syllabusObjective && f.syllabusObjective.toString() === obj._id.toString());
      obj.exercises = exercises.filter(e => e.syllabusObjective && e.syllabusObjective.toString() === obj._id.toString());
    });

    // We can also send unlinked content
    const unlinkedNotes = notes.filter(n => !n.syllabusObjective);
    const unlinkedVideos = videos.filter(v => !v.syllabusObjective);
    const unlinkedFlashcards = flashcards.filter(f => !f.syllabusObjective);
    const unlinkedExercises = exercises.filter(e => !e.syllabusObjective);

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
