// models/Playlist.js

const mongoose = require('mongoose');

const trackSchema = new mongoose.Schema({
  title: { type: String, required: true },
  artist: { type: String, default: '' },
  duration: { type: Number, default: 0 }, // seconds
  url: { type: String, default: '' },      // Future: Spotify/YouTube URL
  coverUrl: { type: String, default: '' },
});

const playlistSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Playlist title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    coverUrl: {
      type: String,
      default: '',
    },
    tracks: [trackSchema],
    tags: [String],   // e.g. ['lofi', 'study', 'focus']
    mood: {
      type: String,
      enum: ['focus', 'relax', 'energise', 'sleep', 'ambient'],
      default: 'focus',
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,  // null = system/curated playlist
    },
    playCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Playlist', playlistSchema);
