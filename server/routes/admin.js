// routes/admin.js
const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const admin = require('../middleware/admin');

const {
  getTree, getStats, getUsers, getLeaderboard, getAuditLogs, globalSearch,
  createSubject, updateSubject, deleteSubject, getSubjects,
  createTopic, updateTopic, deleteTopic, getTopics,
  createExercise, updateExercise, deleteExercise, getExercises,
  createObjective, updateObjective, deleteObjective, getObjectives,
  createNote, updateNote, deleteNote, getNotes,
  createVideo, updateVideo, deleteVideo, getVideos,
  createFlashcard, updateFlashcard, deleteFlashcard, getFlashcards, bulkImportFlashcards,
  createPaper, updatePaper, deletePaper, getPapers,
} = require('../controllers/adminController');

router.use(protect);
router.use(admin);

router.get('/tree', getTree);
router.get('/stats', getStats);
router.get('/users', getUsers);
router.get('/leaderboard', getLeaderboard);
router.get('/audit-logs', getAuditLogs);
router.get('/search', globalSearch);

router.route('/subjects').get(getSubjects).post(createSubject);
router.route('/subjects/:id').put(updateSubject).delete(deleteSubject);

router.route('/topics').get(getTopics).post(createTopic);
router.route('/topics/:id').put(updateTopic).delete(deleteTopic);

router.route('/exercises').get(getExercises).post(createExercise);
router.route('/exercises/:id').put(updateExercise).delete(deleteExercise);

router.route('/objectives').get(getObjectives).post(createObjective);
router.route('/objectives/:id').put(updateObjective).delete(deleteObjective);

router.route('/notes').get(getNotes).post(createNote);
router.route('/notes/:id').put(updateNote).delete(deleteNote);

router.route('/videos').get(getVideos).post(createVideo);
router.route('/videos/:id').put(updateVideo).delete(deleteVideo);

router.route('/flashcards').get(getFlashcards).post(createFlashcard);
router.route('/flashcards/bulk').post(bulkImportFlashcards);
router.route('/flashcards/:id').put(updateFlashcard).delete(deleteFlashcard);

router.route('/papers').get(getPapers).post(createPaper);
router.route('/papers/:id').put(updatePaper).delete(deletePaper);

router.route('/papers').get(getPapers).post(createPaper);
router.route('/papers/:id').put(updatePaper).delete(deletePaper);

module.exports = router;
