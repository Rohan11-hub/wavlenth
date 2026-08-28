// controllers/syllabusController.js
const SyllabusObjective = require('../models/SyllabusObjective');
const SyllabusNote = require('../models/SyllabusNote');
const SyllabusVideo = require('../models/SyllabusVideo');
const SyllabusFlashcard = require('../models/SyllabusFlashcard');
const SyllabusExercise = require('../models/SyllabusExercise');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Topic = require('../models/Topic');

async function countByTopic(Model, topicIds) {
  if (!topicIds.length) return new Map();
  const rows = await Model.aggregate([
    { $match: { topicId: { $in: topicIds }, status: 'published' } },
    { $group: { _id: '$topicId', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

exports.getTree = async (req, res, next) => {
  try {
    const subjects = await Subject.find({ status: 'published', isActive: { $ne: false } }).sort('order name').lean();
    const topics = await Topic.find({ status: 'published' }).sort('order topicCode').lean();

    const tree = subjects.map((subject) => ({
      ...subject,
      topics: topics.filter((topic) => String(topic.subjectId) === String(subject._id)),
    }));

    res.status(200).json({ success: true, data: tree });
  } catch (err) {
    next(err);
  }
};

exports.getSubjectDetail = async (req, res, next) => {
  try {
    const subject = await Subject.findOne({ code: req.params.code, status: 'published', isActive: { $ne: false } }).lean();
    if (!subject) return res.status(404).json({ success: false, message: 'Subject not found.' });

    const topics = await Topic.find({ subjectId: subject._id, status: 'published' }).sort('order topicCode').lean();
    const topicIds = topics.map((topic) => topic._id);

    const [notesMap, videosMap, flashcardsMap, exercisesMap, objectivesMap] = await Promise.all([
      countByTopic(SyllabusNote, topicIds),
      countByTopic(SyllabusVideo, topicIds),
      countByTopic(SyllabusFlashcard, topicIds),
      countByTopic(SyllabusExercise, topicIds),
      countByTopic(SyllabusObjective, topicIds),
    ]);

    const enrichedTopics = topics.map((topic) => {
      const id = String(topic._id);
      return {
        ...topic,
        notesCount: notesMap.get(id) || 0,
        videosCount: videosMap.get(id) || 0,
        flashcardsCount: flashcardsMap.get(id) || 0,
        exercisesCount: exercisesMap.get(id) || 0,
        objectivesCount: objectivesMap.get(id) || 0,
      };
    });

    const totals = enrichedTopics.reduce(
      (acc, topic) => ({
        notes: acc.notes + topic.notesCount,
        videos: acc.videos + topic.videosCount,
        flashcards: acc.flashcards + topic.flashcardsCount,
        exercises: acc.exercises + topic.exercisesCount,
        objectives: acc.objectives + topic.objectivesCount,
      }),
      { notes: 0, videos: 0, flashcards: 0, exercises: 0, objectives: 0 }
    );

    res.status(200).json({
      success: true,
      data: {
        ...subject,
        topics: enrichedTopics,
        totals,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getTopicContent = async (req, res, next) => {
  try {
    const { subject: subjectCode, topic: topicCode } = req.params;

    const subDoc = await Subject.findOne({ code: subjectCode, status: 'published', isActive: { $ne: false } });
    const topicDoc = await Topic.findOne({ subjectId: subDoc?._id, topicCode, status: 'published' });

    if (!subDoc || !topicDoc) {
      return res.status(404).json({ success: false, message: 'Topic not found in CMS tree' });
    }

    const subjectId = subDoc._id;
    const topicId = topicDoc._id;

    const [objectives, notes, videos, flashcards, exercises] = await Promise.all([
      SyllabusObjective.find({ subjectId, topicId, status: 'published' }).sort('order objectiveNumber').lean(),
      SyllabusNote.find({ subjectId, topicId, status: 'published' }).sort('order title').lean(),
      SyllabusVideo.find({ subjectId, topicId, status: 'published' }).sort('order title').lean(),
      SyllabusFlashcard.find({ subjectId, topicId, status: 'published' }).sort('order').lean(),
      SyllabusExercise.find({ subjectId, topicId, status: 'published' }).sort('order').lean(),
    ]);

    let completedIds = new Set();
    if (req.user?.completedObjectives) {
      completedIds = new Set(req.user.completedObjectives.map((id) => id.toString()));
    }

    objectives.forEach((obj) => {
      obj.completed = completedIds.has(obj._id.toString());
    });

    const completedObjectives = objectives.filter((obj) => obj.completed).length;
    const progress = objectives.length ? Math.round((completedObjectives / objectives.length) * 100) : 0;

    res.status(200).json({
      success: true,
      subject: {
        _id: subDoc._id,
        name: subDoc.name,
        code: subDoc.code,
        color: subDoc.color,
        icon: subDoc.icon,
        description: subDoc.description,
      },
      topic: {
        _id: topicDoc._id,
        topicCode: topicDoc.topicCode,
        title: topicDoc.title,
        description: topicDoc.description,
        progress,
      },
      objectives,
      notes,
      videos,
      flashcards,
      exercises,
    });
  } catch (err) {
    next(err);
  }
};

exports.toggleProgress = async (req, res, next) => {
  try {
    const { objectiveId } = req.body;
    if (!objectiveId) {
      return res.status(400).json({ success: false, message: 'objectiveId is required' });
    }

    const user = await User.findById(req.user.id);
    const objIndex = user.completedObjectives.findIndex((id) => id.toString() === objectiveId);

    let isCompleted = false;
    if (objIndex === -1) {
      user.completedObjectives.push(objectiveId);
      isCompleted = true;
    } else {
      user.completedObjectives.splice(objIndex, 1);
    }

    await user.save();
    res.status(200).json({ success: true, completed: isCompleted });
  } catch (err) {
    next(err);
  }
};
