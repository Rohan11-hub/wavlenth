// services/recommendationEngine.js
// Simple heuristic recommendations. Future: replace with ML model.

const Analytics = require('../models/Analytics');
const Subject = require('../models/Subject');
const Playlist = require('../models/Playlist');
const User = require('../models/User');

/**
 * Recommend a subject based on the least studied subject in the past 7 days.
 * Falls back to the first subject if no analytics exist.
 * @param {string} userId
 * @returns {Promise<object|null>} Subject document
 */
const recommendSubject = async (userId) => {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const analytics = await Analytics.find({
    user: userId,
    date: { $gte: sevenDaysAgo },
  });

  const allSubjects = await Subject.find({ isActive: true }).select('name color icon');
  if (!allSubjects.length) return null;

  if (!analytics.length) return allSubjects[0];

  // Sum minutes per subject
  const studiedMap = {};
  analytics.forEach((record) => {
    record.subjectBreakdown.forEach((minutes, subjectId) => {
      studiedMap[subjectId] = (studiedMap[subjectId] || 0) + minutes;
    });
  });

  // Find least-studied subject
  let least = null;
  let leastMinutes = Infinity;
  allSubjects.forEach((subject) => {
    const mins = studiedMap[subject._id.toString()] || 0;
    if (mins < leastMinutes) {
      leastMinutes = mins;
      least = subject;
    }
  });

  return least;
};

/**
 * Recommend a playlist based on the user's most-played mood.
 * Falls back to highest play-count playlist.
 * @param {string} userId
 * @returns {Promise<object|null>} Playlist document
 */
const recommendPlaylist = async (userId) => {
  const user = await User.findById(userId).select('musicPreferences');
  const recentIds = user.musicPreferences?.recentlyPlayed?.map((r) => r.playlistId) || [];

  // Exclude recently played
  const playlists = await Playlist.find({
    isPublic: true,
    _id: { $nin: recentIds },
  })
    .sort('-playCount')
    .limit(1)
    .select('title coverUrl mood');

  return playlists[0] || null;
};

module.exports = { recommendSubject, recommendPlaylist };
