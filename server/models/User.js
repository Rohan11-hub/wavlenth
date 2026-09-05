// models/User.js

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: '',
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Username must be at least 2 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // Never returned in queries by default
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    profilePicture: {
      type: String,
      default: '',
    },
    joinedDate: {
      type: Date,
      default: Date.now,
    },

    // ── Appearance ──────────────────────────────────────────
    theme: {
      type: String,
      enum: ['dark', 'light', 'system'],
      default: 'dark',
    },
    accent: {
      type: String,
      default: '#E11D74',
    },

    // ── Settings ────────────────────────────────────────────
    settings: {
      notifications: {
        studyReminders: { type: Boolean, default: true },
        goalReminders: { type: Boolean, default: true },
        plannerReminders: { type: Boolean, default: true },
        focusNotifications: { type: Boolean, default: true },
        weeklyAnalytics: { type: Boolean, default: true },
        productAnnouncements: { type: Boolean, default: false },
      },
      privacy: {
        privateProfile: { type: Boolean, default: false },
        anonymousAnalytics: { type: Boolean, default: true },
        aiAccess: { type: Boolean, default: true },
      },
      securityPreferences: {
        lastLogin: { type: Date, default: Date.now },
        currentDevice: { type: String, default: 'Web Browser' },
      },
      musicAutoplay: { type: Boolean, default: false },
      pomodoroLength: { type: Number, default: 25 },
      shortBreak: { type: Number, default: 5 },
      longBreak: { type: Number, default: 15 },
      aiEnabled: { type: Boolean, default: true },
    },

    // ── Study Progress ───────────────────────────────────────
    completedTopics: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Topic' }],
    bookmarkedNotes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Topic' }],
    completedObjectives: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SyllabusObjective' }],

    // Tracks which individual notes/videos/flashcards/papers the user has marked "done"
    completedContent: [
      {
        itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
        itemType: { type: String, enum: ['note', 'video', 'flashcard', 'paper'], required: true },
      },
    ],

    // ── Flashcards & Practice ────────────────────────────────
    flashcards: [
      {
        topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic' },
        cardIndex: Number,
        mastered: { type: Boolean, default: false },
      },
    ],
    practiceScores: [
      {
        topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic' },
        score: Number,
        total: Number,
        attemptedAt: { type: Date, default: Date.now },
      },
    ],

    // ── Music ────────────────────────────────────────────────
    musicPreferences: {
      favouritePlaylists: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Playlist' }],
      recentlyPlayed: [
        {
          playlistId: { type: mongoose.Schema.Types.ObjectId, ref: 'Playlist' },
          playedAt: { type: Date, default: Date.now },
        },
      ],
    },

    // ── Gamification ─────────────────────────────────────────
    streak: { type: Number, default: 0 },
    lastStudyDate: { type: Date },
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 1 },

    // ── AI ───────────────────────────────────────────────────
    aiConversationHistory: [
      {
        role: { type: String, enum: ['user', 'model'] },
        parts: [{ text: String }],
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// ── Hash password before saving ──────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  next();
});

// ── Instance method: compare password ────────────────────────
userSchema.methods.comparePassword = async function (candidate) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(candidate, this.passwordHash);
};

// ── Streak helper: update streak on study ────────────────────
userSchema.methods.updateStreak = function () {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (!this.lastStudyDate) {
    this.streak = 1;
  } else {
    const last = new Date(this.lastStudyDate);
    last.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((today - last) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) this.streak += 1;
    else if (diffDays > 1) this.streak = 1;
    // diffDays === 0 → same day, no change
  }
  this.lastStudyDate = new Date();
  return this.streak;
};

module.exports = mongoose.model('User', userSchema);
