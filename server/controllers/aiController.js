// controllers/aiController.js
// Gemini AI chat. Gracefully stubs when GEMINI_API_KEY is not set.

const { chatWithGemini } = require('../services/gemini');
const User = require('../models/User');

// ── POST /api/ai/chat ────────────────────────────────────────
exports.chat = async (req, res, next) => {
  try {
    const { message, subjectContext } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Message cannot be empty.' });
    }

    // Build conversation history for context
    const user = await User.findById(req.user._id).select('aiConversationHistory settings');
    if (!user.settings.aiEnabled) {
      return res.status(403).json({ success: false, message: 'AI Tutor is disabled in your settings.' });
    }

    // Last 10 exchanges for context (keep tokens low)
    const history = user.aiConversationHistory.slice(-20).map((h) => ({
      role: h.role,
      parts: h.parts,
    }));

    const response = await chatWithGemini(message, history, subjectContext);

    // Persist to conversation history
    await User.findByIdAndUpdate(req.user._id, {
      $push: {
        aiConversationHistory: {
          $each: [
            { role: 'user', parts: [{ text: message }] },
            { role: 'model', parts: [{ text: response }] },
          ],
          $slice: -100, // Keep last 100 messages
        },
      },
    });

    res.status(200).json({ success: true, response });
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
