// routes/auth.js
const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { register, login, getMe, logout } = require('../controllers/authController');
const protect = require('../middleware/auth');

// Strict rate limiter for authentication endpoints only.
// 5 attempts per 15 minutes per IP — intentionally tighter than the global limit.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: { success: false, message: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  // Key by IP only — don't trust X-Forwarded-For unless proxy is trusted (set in server.js)
  keyGenerator: (req) => req.ip,
  skipSuccessfulRequests: true, // only count failed/errored requests toward the limit
});

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);

module.exports = router;
