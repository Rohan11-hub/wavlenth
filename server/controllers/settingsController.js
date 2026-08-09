// controllers/settingsController.js
// Handles retrieval and updates for user preferences, account details, security, and data export/import.

const User = require('../models/User');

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

    if (settings) {
      if (settings.theme) user.theme = settings.theme;
      if (settings.accent) user.accent = settings.accent;
      if (settings.preferences) {
        user.settings = { ...user.settings, ...settings.preferences };
      }
    }

    if (progress) {
      if (Array.isArray(progress.completedTopics)) user.completedTopics = progress.completedTopics;
      if (Array.isArray(progress.bookmarkedNotes)) user.bookmarkedNotes = progress.bookmarkedNotes;
      if (Array.isArray(progress.flashcards)) user.flashcards = progress.flashcards;
      if (Array.isArray(progress.practiceScores)) user.practiceScores = progress.practiceScores;
      if (typeof progress.streak === 'number') user.streak = progress.streak;
      if (typeof progress.xp === 'number') user.xp = progress.xp;
      if (typeof progress.level === 'number') user.level = progress.level;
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
    await User.findByIdAndDelete(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Account deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};
