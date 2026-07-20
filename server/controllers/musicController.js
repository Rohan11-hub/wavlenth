// controllers/musicController.js

const Playlist = require('../models/Playlist');
const User = require('../models/User');

// ── GET /api/music/playlists ─────────────────────────────────
exports.getAllPlaylists = async (req, res, next) => {
  try {
    const { mood, tags } = req.query;
    const filter = { isPublic: true };
    if (mood) filter.mood = mood;
    if (tags) filter.tags = { $in: tags.split(',') };

    const playlists = await Playlist.find(filter).sort('-playCount').select('-tracks');
    res.status(200).json({ success: true, count: playlists.length, playlists });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/music/playlists/:id ─────────────────────────────
exports.getPlaylist = async (req, res, next) => {
  try {
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) {
      return res.status(404).json({ success: false, message: 'Playlist not found.' });
    }
    // Increment play count
    await Playlist.findByIdAndUpdate(req.params.id, { $inc: { playCount: 1 } });
    res.status(200).json({ success: true, playlist });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/music/me/favourites ─────────────────────────────
exports.getFavourites = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('musicPreferences.favouritePlaylists', '-tracks');
    res.status(200).json({
      success: true,
      favourites: user.musicPreferences.favouritePlaylists,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/music/me/favourites/:id ────────────────────────
exports.addFavourite = async (req, res, next) => {
  try {
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) {
      return res.status(404).json({ success: false, message: 'Playlist not found.' });
    }

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { 'musicPreferences.favouritePlaylists': req.params.id },
    });

    res.status(200).json({ success: true, message: 'Added to favourites.' });
  } catch (err) {
    next(err);
  }
};

// ── DELETE /api/music/me/favourites/:id ──────────────────────
exports.removeFavourite = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { 'musicPreferences.favouritePlaylists': req.params.id },
    });
    res.status(200).json({ success: true, message: 'Removed from favourites.' });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/music/me/recent ─────────────────────────────────
exports.getRecentlyPlayed = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('musicPreferences.recentlyPlayed.playlistId', 'title coverUrl mood');
    const recent = user.musicPreferences.recentlyPlayed
      .sort((a, b) => b.playedAt - a.playedAt)
      .slice(0, 10);
    res.status(200).json({ success: true, recent });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/music/me/recent/:id ────────────────────────────
exports.logPlay = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      $push: {
        'musicPreferences.recentlyPlayed': {
          $each: [{ playlistId: req.params.id, playedAt: new Date() }],
          $slice: -20, // Keep last 20
        },
      },
    });
    res.status(200).json({ success: true, message: 'Play logged.' });
  } catch (err) {
    next(err);
  }
};
