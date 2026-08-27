// controllers/settingsController.js
// Handles retrieval and updates for user preferences, account details, security, and data export/import.

const User = require('../models/User');
const FocusSession = require('../models/FocusSession');
const Analytics = require('../models/Analytics');
const Planner = require('../models/Planner');
const Goal = require('../models/Goal');
const XPTransaction = require('../models/XPTransaction');

// XP → level calculation — must match xpService.js exactly so imported
// data is recalculated consistently server-side.
const LEVEL_THRESHOLDS = [0, 250, 600, 1050, 1600, 2250];
function calculateLevel(totalXP = 0) {
  const xp = Math.max(0, Number(totalXP) || 0);
  const knownLevel = LEVEL_THRESHOLDS.reduce(
    (level, threshold, index) => (xp >= threshold ? index + 1 : level),
    1
  );
  if (knownLevel < LEVEL_THRESHOLDS.length) return knownLevel;
  return knownLevel + Math.floor((xp - LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]) / 750);
}

// ── GET /api/settings ────────────────────────────────────────
exports.getSettings = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        name: (user.name || '').trim() || user.username,
        username: user.username,
        email: user.email,
        theme: user.theme || 'dark',
        accent: user.accent || '#00674F',
        joinedDate: user.joinedDate || user.createdAt,
        streak: user.streak || 0,
        xp: user.xp || 0,
        level: user.level || 1,
        lastStudyDate: user.lastStudyDate || null,
        settings: user.settings || {},
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── PUT /api/settings ────────────────────────────────────────
exports.updateSettings = async (req, res, next) => {
  try {
    const { theme, accent, settings } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (theme && ['dark', 'light', 'system'].includes(theme)) {
      user.theme = theme;
    }

    if (accent) {
      user.accent = accent;
    }

    if (settings) {
      if (settings.notifications) {
        user.settings.notifications = {
          ...user.settings.notifications,
          ...settings.notifications,
        };
      }

      if (settings.privacy) {
        user.settings.privacy = {
          ...user.settings.privacy,
          ...settings.privacy,
        };
      }

      if (settings.securityPreferences) {
        user.settings.securityPreferences = {
          ...user.settings.securityPreferences,
          ...settings.securityPreferences,
        };
      }

      ['musicAutoplay', 'pomodoroLength', 'shortBreak', 'longBreak', 'aiEnabled'].forEach((key) => {
        if (settings[key] !== undefined) {
          user.settings[key] = settings[key];
        }
      });
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Settings saved successfully.',
      user: {
        _id: user._id,
        name: user.name || user.username,
        username: user.username,
        email: user.email,
        theme: user.theme,
        accent: user.accent,
        settings: user.settings,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── PUT /api/settings/account ────────────────────────────────
exports.updateAccount = async (req, res, next) => {
  try {
    const { name, username, email } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (username && username.trim() !== user.username) {
      const existingUser = await User.findOne({
        username: username.trim(),
        _id: { $ne: user._id },
      });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Username already taken.' });
      }
      user.username = username.trim();
    }

    if (email && email.trim() !== user.email) {
      const existingEmail = await User.findOne({
        email: email.trim().toLowerCase(),
        _id: { $ne: user._id },
      });
      if (existingEmail) {
        return res.status(400).json({ success: false, message: 'Email already in use.' });
      }
      user.email = email.trim().toLowerCase();
    }

    if (name !== undefined) {
      user.name = name.trim();
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Account details updated successfully.',
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── PUT /api/settings/password ───────────────────────────────
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current password and new password are required.' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters long.' });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New passwords do not match.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.passwordHash = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/settings/export ────────────────────────────────
exports.exportData = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-passwordHash');

    const exportObject = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      profile: {
        name: user.name,
        username: user.username,
        email: user.email,
        joinedDate: user.joinedDate,
      },
      settings: {
        theme: user.theme,
        accent: user.accent,
        preferences: user.settings,
      },
      progress: {
        streak: user.streak,
        xp: user.xp,
        level: user.level,
        completedTopics: user.completedTopics,
        bookmarkedNotes: user.bookmarkedNotes,
        flashcards: user.flashcards,
        practiceScores: user.practiceScores,
      },
    };

    res.status(200).json({
      success: true,
      data: exportObject,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/settings/import ────────────────────────────────
exports.importData = async (req, res, next) => {
  try {
    const { settings, progress } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // ── Settings (appearance/preferences only) ───────────────
    if (settings && typeof settings === 'object') {
      // Theme: only accept known values
      if (settings.theme && ['dark', 'light', 'system'].includes(settings.theme)) {
        user.theme = settings.theme;
      }
      // Accent: only accept a 7-char CSS hex colour string
      if (settings.accent && /^#[0-9a-fA-F]{6}$/.test(settings.accent)) {
        user.accent = settings.accent;
      }
      // Merge nested preferences — only known boolean/number keys
      if (settings.preferences && typeof settings.preferences === 'object') {
        const allowed = ['musicAutoplay', 'pomodoroLength', 'shortBreak', 'longBreak', 'aiEnabled'];
        allowed.forEach((key) => {
          if (settings.preferences[key] !== undefined) {
            user.settings[key] = settings.preferences[key];
          }
        });
      }
    }

    // ── Progress ─────────────────────────────────────────────
    if (progress && typeof progress === 'object') {
      // Non-gamification arrays: safe to restore as-is (these are ObjectId refs,
      // not values that affect rankings)
      if (Array.isArray(progress.completedTopics))  user.completedTopics  = progress.completedTopics;
      if (Array.isArray(progress.bookmarkedNotes))  user.bookmarkedNotes  = progress.bookmarkedNotes;
      if (Array.isArray(progress.flashcards))       user.flashcards       = progress.flashcards;
      if (Array.isArray(progress.practiceScores))   user.practiceScores   = progress.practiceScores;

      // ── XP: imported value must NEVER exceed the user's current server-side XP.
      // This allows restoring a previous export of one's own data but prevents
      // inflation — a user cannot import a value higher than what they legitimately earned.
      if (typeof progress.xp === 'number') {
        const importedXP = Math.floor(Number(progress.xp));
        if (!Number.isFinite(importedXP) || importedXP < 0) {
          return res.status(400).json({ success: false, message: 'Invalid XP value in import file.' });
        }
        if (importedXP > user.xp) {
          return res.status(400).json({
            success: false,
            message: 'Imported XP cannot exceed your current earned XP. Export/import is for restoring your own data only.',
          });
        }
        user.xp = importedXP;
      }

      // ── Level: always recalculate from XP — never trust a client-provided level.
      user.level = calculateLevel(user.xp);

      // ── Streak: cap at 365; never allow importing a value higher than current.
      // Streaks are earned through consecutive daily activity and cannot be restored
      // to a higher value than the server currently holds.
      if (typeof progress.streak === 'number') {
        const importedStreak = Math.floor(Number(progress.streak));
        if (!Number.isFinite(importedStreak) || importedStreak < 0) {
          return res.status(400).json({ success: false, message: 'Invalid streak value in import file.' });
        }
        const MAX_STREAK = 365;
        if (importedStreak > user.streak) {
          return res.status(400).json({
            success: false,
            message: 'Imported streak cannot exceed your current streak.',
          });
        }
        user.streak = Math.min(importedStreak, MAX_STREAK);
      }
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Application data imported successfully.',
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/settings/reset ─────────────────────────────────
exports.resetData = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    user.completedTopics = [];
    user.bookmarkedNotes = [];
    user.flashcards = [];
    user.practiceScores = [];
    user.streak = 0;
    user.xp = 0;
    user.level = 1;
    user.aiConversationHistory = [];

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Application data reset successfully.',
    });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/settings/account ─────────────────────────────
exports.deleteAccount = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Cascade-delete all user-owned documents before removing the User record.
    // This prevents orphaned documents that reference a non-existent user ID.
    // AuditLog is intentionally excluded — it is an admin audit trail, not student data.
    await Promise.all([
      FocusSession.deleteMany({ user: userId }),
      Analytics.deleteMany({ user: userId }),
      Planner.deleteMany({ user: userId }),
      Goal.deleteMany({ user: userId }),
      XPTransaction.deleteMany({ user: userId }),
    ]);

    // Delete the User document last so the above queries still resolve correctly
    // if any of them re-fetch the user mid-operation.
    await User.findByIdAndDelete(userId);

    res.status(200).json({
      success: true,
      message: 'Account and all associated data deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};
