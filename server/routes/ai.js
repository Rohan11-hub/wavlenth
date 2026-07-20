// routes/ai.js
const express = require('express');
const router = express.Router();
const { chat, getHistory, clearHistory } = require('../controllers/aiController');
const protect = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

// Stricter rate limit just for AI chat (10 requests per minute per user)
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many AI requests. Please wait a moment.' },
  keyGenerator: (req) => req.user?._id?.toString() || req.ip,
});

router.use(protect);

router.post('/chat', aiLimiter, chat);
router.get('/history', getHistory);
router.delete('/history', clearHistory);

module.exports = router;
