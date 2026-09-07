// controllers/syllabusController.js
const SyllabusObjective = require('../models/SyllabusObjective');
const SyllabusNote = require('../models/SyllabusNote');
const SyllabusVideo = require('../models/SyllabusVideo');
const SyllabusFlashcard = require('../models/SyllabusFlashcard');
const SyllabusExercise = require('../models/SyllabusExercise');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Topic = require('../models/Topic');
const Exercise = require('../models/Exercise');

async function countByExercise(Model, exerciseIds) {
  if (!exerciseIds.length) return new Map();
  const rows = await Model.aggregate([
    { $match: { exerciseId: { $in: exerciseIds }, status: 'published' } },
    { $group: { _id: '$exerciseId', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

exports.getTree = async (req, res, next) => {
  try {
    const subjects = await Subject.find({ status: 'published', isActive: { $ne: false } }).sort('order name').lean();
    const topics = await Topic.find({ status: 'published' }).sort('order topicCode').lean();
    const exercises = await Exercise.find({ status: 'published' }).sort('order exerciseCode').lean();

    // Progress calculation
    let completedSet = new Set();
    if (req.user && req.user.completedObjectives) {
      completedSet = new Set(req.user.completedObjectives.map((id) => String(id)));
    }
    const objectives = await SyllabusObjective.find({ status: 'published' }, 'subjectId topicId').lean();

    const tree = subjects.map((subject) => {
      const subjectObjectives = objectives.filter(o => String(o.subjectId) === String(subject._id));
      const total = subjectObjectives.length;
      const completed = subjectObjectives.filter(o => completedSet.has(String(o._id))).length;
      const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        ...subject,
        progress,
        topics: topics
          .filter((topic) => String(topic.subjectId) === String(subject._id))
          .map((topic) => ({
            ...topic,
            exercises: exercises.filter((exercise) => String(exercise.topicId) === String(topic._id)),
          })),
      };
    });

    res.status(200).json({ success: true, data: tree });
  } catch (err) {
    next(err);
  }
};

exports.getSubjectDetail = async (req, res, next) => {
  try {
    const code = req.params.code.trim();
    // Try case-insensitive published first
    let subject = await Subject.findOne({ 
      code: { $regex: new RegExp(`^${code}$`, 'i') }, 
      status: 'published', 
      isActive: { $ne: false } 
    }).lean();

    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    const topics = await Topic.find({ subjectId: subject._id, status: 'published' }).sort('order topicCode').lean();
    const topicIds = topics.map((topic) => topic._id);
    const exercises = await Exercise.find({ topicId: { $in: topicIds }, status: 'published' }).sort('order exerciseCode').lean();

    // Progress calculation
    let completedSet = new Set();
    if (req.user && req.user.completedObjectives) {
      completedSet = new Set(req.user.completedObjectives.map((id) => String(id)));
    }
    const objectives = await SyllabusObjective.find({ subjectId: subject._id, status: 'published' }, 'topicId').lean();
    
    // Overall subject progress
    const subjectTotal = objectives.length;
    const subjectCompleted = objectives.filter(o => completedSet.has(String(o._id))).length;
    subject.progress = subjectTotal > 0 ? Math.round((subjectCompleted / subjectTotal) * 100) : 0;

    const exercisesByTopic = new Map();
    exercises.forEach((exercise) => {
      const key = String(exercise.topicId);
      if (!exercisesByTopic.has(key)) exercisesByTopic.set(key, []);
      exercisesByTopic.get(key).push(exercise);
    });

    const enrichedTopics = topics.map((topic) => {
      const topicIdStr = String(topic._id);
      const topicObjectives = objectives.filter(o => String(o.topicId) === topicIdStr);
      const total = topicObjectives.length;
      const completed = topicObjectives.filter(o => completedSet.has(String(o._id))).length;
      const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
      
      return {
        ...topic,
        progress,
        exerciseCount: (exercisesByTopic.get(topicIdStr) || []).length,
      };
    });

    const papers = await SyllabusExercise.find({ subjectId: subject._id, status: 'published' }).sort('order -createdAt').lean();

    res.status(200).json({
      success: true,
      data: {
        ...subject,
        topics: enrichedTopics,
        papers,
        totals: { topics: topics.length, exercises: exercises.length, papers: papers.length },
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getTopicDetail = async (req, res, next) => {
  try {
    const subjectCode = req.params.subject.trim();
    const topicCode = req.params.topic.trim();

    const subDoc = await Subject.findOne({ 
      code: { $regex: new RegExp(`^${subjectCode}$`, 'i') }, 
      status: 'published', 
      isActive: { $ne: false } 
    });
    if (!subDoc) {
      return res.status(404).json({ success: false, message: 'Topic not found (invalid subject).' });
    }
    const topicDoc = await Topic.findOne({ 
      subjectId: subDoc._id, 
      topicCode: { $regex: new RegExp(`^${topicCode}$`, 'i') }, 
      status: 'published' 
    });

    if (!topicDoc) {
      return res.status(404).json({ success: false, message: 'Topic not found.' });
    }

    const exerciseList = await Exercise.find({ subjectId: subDoc._id, topicId: topicDoc._id, status: 'published' }).sort('order exerciseCode').lean();
    const exerciseIds = exerciseList.map((exercise) => exercise._id);

    const [notesMap, videosMap, flashcardsMap, papersMap, objectivesMap] = await Promise.all([
      countByExercise(SyllabusNote, exerciseIds),
      countByExercise(SyllabusVideo, exerciseIds),
      countByExercise(SyllabusFlashcard, exerciseIds),
      countByExercise(SyllabusExercise, exerciseIds),
      countByExercise(SyllabusObjective, exerciseIds),
    ]);

    const exercises = exerciseList.map((exercise) => {
      const id = String(exercise._id);
      return {
        ...exercise,
        notesCount: notesMap.get(id) || 0,
        videosCount: videosMap.get(id) || 0,
        flashcardsCount: flashcardsMap.get(id) || 0,
        papersCount: papersMap.get(id) || 0,
        objectivesCount: objectivesMap.get(id) || 0,
      };
    });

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
      },
      exercises,
    });
  } catch (err) {
    next(err);
  }
};

exports.getExerciseContent = async (req, res, next) => {
  try {
    const subjectCode = req.params.subject.trim();
    const topicCode = req.params.topic.trim();
    const exerciseCode = req.params.exercise.trim();

    const subDoc = await Subject.findOne({ 
      code: { $regex: new RegExp(`^${subjectCode}$`, 'i') }, 
      status: 'published', 
      isActive: { $ne: false } 
    });
    if (!subDoc) return res.status(404).json({ success: false, message: 'Exercise not found (invalid subject).' });

    const topicDoc = await Topic.findOne({ 
      subjectId: subDoc._id, 
      topicCode: { $regex: new RegExp(`^${topicCode}$`, 'i') }, 
      status: 'published' 
    });
    if (!topicDoc) return res.status(404).json({ success: false, message: 'Exercise not found (invalid topic).' });

    const exerciseDoc = await Exercise.findOne({ 
      topicId: topicDoc._id, 
      exerciseCode: { $regex: new RegExp(`^${exerciseCode}$`, 'i') }, 
      status: 'published' 
    });
    if (!exerciseDoc) return res.status(404).json({ success: false, message: 'Exercise not found.' });

    const { subjectId, topicId, _id: exerciseId } = exerciseDoc;

    const [objectives, notes, videos, flashcards, papers] = await Promise.all([
      SyllabusObjective.find({ subjectId, topicId, exerciseId, status: 'published' }).sort('order objectiveNumber').lean(),
      SyllabusNote.find({ subjectId, topicId, exerciseId, status: 'published' }).sort('order title').lean(),
      SyllabusVideo.find({ subjectId, topicId, exerciseId, status: 'published' }).sort('order title').lean(),
      SyllabusFlashcard.find({ subjectId, topicId, exerciseId, status: 'published' }).sort('order').lean(),
      SyllabusExercise.find({ subjectId, topicId, exerciseId, status: 'published' }).sort('order').lean(),
    ]);

    let completedIds = new Set();
    if (req.user?.completedObjectives) {
      completedIds = new Set(req.user.completedObjectives.map((id) => id.toString()));
    }

    objectives.forEach((obj) => {
      obj.completed = completedIds.has(obj._id.toString());
    });

    // Build a set of completed content item IDs for this user
    const completedContentSet = new Set(
      (req.user?.completedContent || []).map((c) => c.itemId.toString())
    );
    const markDone = (items) => items.forEach((item) => { item.done = completedContentSet.has(item._id.toString()); });
    markDone(notes); markDone(videos); markDone(flashcards); markDone(papers);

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
      },
      topic: {
        _id: topicDoc._id,
        topicCode: topicDoc.topicCode,
        title: topicDoc.title,
      },
      exercise: {
        _id: exerciseDoc._id,
        exerciseCode: exerciseDoc.exerciseCode,
        title: exerciseDoc.title,
        description: exerciseDoc.description,
        progress,
      },
      objectives,
      notes,
      videos,
      flashcards,
      papers,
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

// Toggle read/done state for a content item (note/video/flashcard/paper).
// This does NOT affect the progress percentage — that is objectives-only.
exports.toggleContentDone = async (req, res, next) => {
  try {
    const { itemId, itemType } = req.body;
    const validTypes = ['note', 'video', 'flashcard', 'paper'];
    if (!itemId || !validTypes.includes(itemType)) {
      return res.status(400).json({ success: false, message: 'itemId and valid itemType are required.' });
    }

    const user = await User.findById(req.user.id);
    const idx = user.completedContent.findIndex(
      (c) => c.itemId.toString() === itemId && c.itemType === itemType
    );

    let done = false;
    if (idx === -1) {
      user.completedContent.push({ itemId, itemType });
      done = true;
    } else {
      user.completedContent.splice(idx, 1);
    }

    await user.save();
    res.status(200).json({ success: true, done });
  } catch (err) {
    next(err);
  }
};
