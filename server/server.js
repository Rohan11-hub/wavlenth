// server.js
// Wavelength backend entry point.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');

const connectDB = require('./config/database');
const errorHandler = require('./middleware/errorHandler');

// ── Route imports ────────────────────────────────────────────
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const settingsRoutes = require('./routes/settings');
const subjectRoutes = require('./routes/subjects');
const musicRoutes = require('./routes/music');
const plannerRoutes = require('./routes/planner');
const goalRoutes = require('./routes/goals');
const analyticsRoutes = require('./routes/analytics');
const focusRoutes = require('./routes/focus');
const aiRoutes = require('./routes/ai');
const dashboardRoutes = require('./routes/dashboard');
const leaderboardRoutes = require('./routes/leaderboard');
const xpRoutes = require('./routes/xp');
const adminRoutes = require('./routes/admin');
const syllabusRoutes = require('./routes/syllabus');

// ── Connect to database ──────────────────────────────────────
connectDB();

// ── Create app ───────────────────────────────────────────────
const app = express();
app.set('trust proxy', 1); // Required for Render/Heroku hosting so rate limiter can read IPs

// ── Security middleware ──────────────────────────────────────
app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, Postman, curl, or file://)
      if (!origin) return callback(null, true);

      // Build allowed origins from env: support comma-separated list for flexibility
      const allowedOrigins = (process.env.CLIENT_URLS || process.env.CLIENT_URL || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      // Always allow non-production (local development)
      if (process.env.NODE_ENV !== 'production') return callback(null, true);

      // Allow explicit origins configured in env, or localhost patterns
      if (
        allowedOrigins.includes(origin) ||
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// Global rate limiter: 100 requests per 15 minutes per IP
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { success: false, message: 'Too many requests. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// ── Request parsing ──────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// ── Sanitize against NoSQL injection ────────────────────────
app.use(mongoSanitize());

// ── Logging (dev only) ───────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ── Health check ─────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Wavelength API is running 🎵',
    timestamp: new Date().toISOString(),
  });
});

// ── API routes ───────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/music', musicRoutes);
app.use('/api/planner', plannerRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/focus', focusRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/xp', xpRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/syllabus', syllabusRoutes);

// ── Serve frontend assets when deployed from the repo root ──
const clientBuildPath = path.join(__dirname, '..', 'client');
const clientIndex = path.join(clientBuildPath, 'index.html');
if (fs.existsSync(clientIndex)) {
  app.use(express.static(clientBuildPath));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    res.sendFile(clientIndex);
  });
}

// ── 404 handler ──────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// ── Global error handler (must be last) ─────────────────────
app.use(errorHandler);

// ── Start server ─────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🎵 Wavelength API running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log(`   Mode:   ${process.env.NODE_ENV || 'development'}\n`);
});

module.exports = app;
