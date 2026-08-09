// controllers/authController.js

const User = require('../models/User');
const { signToken } = require('../config/jwt');

// ── Helper: build & send token response ─────────────────────
const sendTokenResponse = (user, statusCode, res) => {
  const token = signToken({ id: user._id, role: user.role });

  // Remove sensitive field just in case
  user.passwordHash = undefined;

  res.status(statusCode).json({
    success: true,
    token,
    user,
  });
};

// ── POST /api/auth/register ──────────────────────────────────
exports.register = async (req, res, next) => {
  try {
    const { name, username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ success: false, message: 'Username, email and password are required.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
    }

    // passwordHash field triggers the bcrypt pre-save hook
    const user = await User.create({
      name: name || username,
      username,
      email,
      passwordHash: password,
    });

    sendTokenResponse(user, 201, res);
  } catch (err) {
    next(err);
  }
};

// ── POST /api/auth/login ─────────────────────────────────────
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    // Explicitly include passwordHash (select: false in schema)
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

// ── GET /api/auth/me ─────────────────────────────────────────
exports.getMe = async (req, res, next) => {
  try {
    const u = req.user;
    // Always return a non-empty name so the frontend never shows blanks
    const user = u.toObject ? u.toObject() : { ...u };
    user.name = (user.name || '').trim() || user.username;
    res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/auth/logout ────────────────────────────────────
// JWT is stateless — logout is handled client-side by deleting the token.
// This endpoint exists as a clean hook for future token blacklisting.
exports.logout = (req, res) => {
  res.status(200).json({ success: true, message: 'Logged out successfully.' });
};
