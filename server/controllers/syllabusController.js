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

    const tree = subjects.map((subject) => ({
      ...subject,
      topics: topics
        .filter((topic) => String(topic.subjectId) === String(subject._id))
        .map((topic) => ({
          ...topic,
          exercises: exercises.filter((exercise) => String(exercise.topicId) === String(topic._id)),
        })),
    }));

    res.status(200).json({ success: true, data: tree });
  } catch (err) {
    next(err);
  }
};

exports.getSubjectDetail = async (req, res, next) => {
  try {
    const code = req.params.code.trim();
    console.log('[getSubjectDetail] Looking up code:', JSON.stringify(code));
    // Try published first
    let subject = await Subject.findOne({ code, status: 'published', isActive: { $ne: false } }).lean();
    console.log('[getSubjectDetail] Published match:', subject ? subject.name : 'NONE');
    // Fallback: find any subject with this code to debug
    if (!subject) {
      const anySubject = await Subject.findOne({ code }).lean();
      if (anySubject) {
        console.log('[getSubjectDetail] Found unpublished:', anySubject.name, 'status:', anySubject.status);
        return res.status(404).json({ success: false, message: `Subject found but not published. Status: ${anySubject.status}, isActive: ${anySubject.isActive}, code stored: "${anySubject.code}" (${anySubject.code.length} chars)` });
      }
      // Try case-insensitive
      const caseInsensitive = await Subject.findOne({ code: { $regex: new RegExp(`^${code}$`, 'i') } }).lean();
      if (caseInsensitive) {
        console.log('[getSubjectDetail] Found case mismatch:', caseInsensitive.code, 'vs', code);
        return res.status(404).json({ success: false, message: `Subject found with different case. DB code: "${caseInsensitive.code}", URL code: "${code}", status: ${caseInsensitive.status}` });
      }
      console.log('[getSubjectDetail] No subject found at all for code:', JSON.stringify(code));
      // List all subject codes to help debug
      const allSubjects = await Subject.find({}, 'name code status').lean();
      console.log('[getSubjectDetail] All subjects in DB:', allSubjects.map(s => `${s.name}(${s.code}/${s.status})`));
      return res.status(404).json({ success: false, message: `No subject with code: "${code}". All DB codes: ${allSubjects.map(s=>s.code).join(', ')}` });
    }

    const topics = await Topic.find({ subjectId: subject._id, status: 'published' }).sort('order topicCode').lean();
    const topicIds = topics.map((topic) => topic._id);
    const exercises = await Exercise.find({ topicId: { $in: topicIds }, status: 'published' }).sort('order exerciseCode').lean();

    const exercisesByTopic = new Map();
    exercises.forEach((exercise) => {
      const key = String(exercise.topicId);
      if (!exercisesByTopic.has(key)) exercisesByTopic.set(key, []);
      exercisesByTopic.get(key).push(exercise);
    });

    const enrichedTopics = topics.map((topic) => ({
      ...topic,
      exerciseCount: (exercisesByTopic.get(String(topic._id)) || []).length,
    }));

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

    const subDoc = await Subject.findOne({ code: subjectCode, status: 'published', isActive: { $ne: false } });
    if (!subDoc) {
      return res.status(404).json({ success: false, message: 'Topic not found (invalid subject).' });
    }
    const topicDoc = await Topic.findOne({ subjectId: subDoc._id, topicCode, status: 'published' });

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

    const subDoc = await Subject.findOne({ code: subjectCode, status: 'published', isActive: { $ne: false } });
    if (!subDoc) return res.status(404).json({ success: false, message: 'Exercise not found (invalid subject).' });

    const topicDoc = await Topic.findOne({ subjectId: subDoc._id, topicCode, status: 'published' });
    if (!topicDoc) return res.status(404).json({ success: false, message: 'Exercise not found (invalid topic).' });

    const exerciseDoc = await Exercise.findOne({ topicId: topicDoc._id, exerciseCode, status: 'published' });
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
