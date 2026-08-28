const { chatWithGemini } = require('../services/gemini');
const User = require('../models/User');
const SyllabusObjective = require('../models/SyllabusObjective');

// ── POST /api/ai/chat ────────────────────────────────────────
exports.chat = async (req, res, next) => {
  try {
    const { message, subject, topic, objectiveId, mode = 'tutor' } = req.body;

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Please enter a message for Wavelength AI.' });
    }
    if (message.trim().length > 4000) {
      return res.status(400).json({ success: false, message: 'Messages must be 4,000 characters or fewer.' });
    }
    if (subject !== undefined && (typeof subject !== 'string' || subject.length > 100)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid subject.' });
    }
    if (topic !== undefined && (typeof topic !== 'string' || topic.length > 150)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid topic.' });
    }
    if (mode !== 'tutor') {
      return res.status(400).json({ success: false, message: 'Unsupported tutoring mode.' });
    }

    let objectiveContext = '';
    if (objectiveId) {
      const objective = await SyllabusObjective.findById(objectiveId)
        .populate('subjectId', 'name')
        .populate('topicId', 'topicCode title')
        .populate('exerciseId', 'exerciseCode title');
      if (!objective || objective.status !== 'published') {
        return res.status(404).json({ success: false, message: 'The selected syllabus objective is not available.' });
      }
      objectiveContext = `You are tutoring exactly this published syllabus objective.\nSubject: ${objective.subjectId?.name || subject || ''}\nTopic: ${objective.topicId?.topicCode || ''} ${objective.topicId?.title || ''}\nExercise: ${objective.exerciseId?.exerciseCode || ''} ${objective.exerciseId?.title || ''}\nObjective ${objective.objectiveNumber} (${objective.section}): ${objective.objectiveText}\nAdmin teaching boundary: ${objective.aiInstructions || 'Teach only this objective. If asked about something outside it, say so and invite the student to switch objectives.'}`;
    }

    const user = await User.findById(req.user._id).select('aiConversationHistory settings');
    if (user.settings?.aiEnabled === false) {
      return res.status(403).json({ success: false, message: 'Wavelength AI is disabled in your settings.' });
    }

    const history = (user.aiConversationHistory || []).slice(-20).map((h) => ({
      role: h.role,
      parts: h.parts,
    }));

    const reply = await chatWithGemini({
      message: message.trim(),
      subject: subject?.trim(),
      topic: topic?.trim(),
      history, progressContext: objectiveContext,
    });

    await User.findByIdAndUpdate(req.user._id, {
      $push: {
        aiConversationHistory: {
          $each: [
            { role: 'user', parts: [{ text: message.trim() }] },
            { role: 'model', parts: [{ text: reply }] },
          ],
          $slice: -100,
        },
      },
    });

    res.status(200).json({ success: true, reply });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/ai/history ──────────────────────────────────────
exports.getHistory = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('aiConversationHistory');
    res.status(200).json({
      success: true,
      history: user.aiConversationHistory,
    });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/ai/history ───────────────────────────────────
exports.clearHistory = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { aiConversationHistory: [] });
    res.status(200).json({ success: true, message: 'Conversation history cleared.' });
  } catch (err) {
    next(err);
  }
};
