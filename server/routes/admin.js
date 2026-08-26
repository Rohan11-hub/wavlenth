// routes/admin.js
const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const admin = require('../middleware/admin');

const {
  getTree, getStats, getUsers, getLeaderboard, getAuditLogs, globalSearch,
  createSubject, updateSubject, deleteSubject, getSubjects,
  createUnit, updateUnit, deleteUnit, getUnits,
  createTopic, updateTopic, deleteTopic, getTopics,
  createObjective, updateObjective, deleteObjective, getObjectives,
  createNote, updateNote, deleteNote, getNotes,
  createVideo, updateVideo, deleteVideo, getVideos,
  createFlashcard, updateFlashcard, deleteFlashcard, getFlashcards, bulkImportFlashcards,
  createExercise, updateExercise, deleteExercise, getExercises
} = require('../controllers/adminController');

// All routes require login + admin role
router.use(protect);
router.use(admin);

// Dashboard & Structural
router.get('/tree', getTree);
router.get('/stats', getStats);
router.get('/users', getUsers);
router.get('/leaderboard', getLeaderboard);
router.get('/audit-logs', getAuditLogs);
router.get('/search', globalSearch);

// Hierarchy CRUD
router.route('/subjects').get(getSubjects).post(createSubject);
router.route('/subjects/:id').put(updateSubject).delete(deleteSubject);

router.route('/units').get(getUnits).post(createUnit);
router.route('/units/:id').put(updateUnit).delete(deleteUnit);

router.route('/topics').get(getTopics).post(createTopic);
router.route('/topics/:id').put(updateTopic).delete(deleteTopic);

// Syllabus Objectives
router.route('/objectives').get(getObjectives).post(createObjective);
router.route('/objectives/:id').put(updateObjective).delete(deleteObjective);

// Notes
router.route('/notes').get(getNotes).post(createNote);
router.route('/notes/:id').put(updateNote).delete(deleteNote);

// Videos
router.route('/videos').get(getVideos).post(createVideo);
router.route('/videos/:id').put(updateVideo).delete(deleteVideo);

// Flashcards
router.route('/flashcards').get(getFlashcards).post(createFlashcard);
router.route('/flashcards/bulk').post(bulkImportFlashcards);
router.route('/flashcards/:id').put(updateFlashcard).delete(deleteFlashcard);

// Exercises
router.route('/exercises').get(getExercises).post(createExercise);
router.route('/exercises/:id').put(updateExercise).delete(deleteExercise);

module.exports = router;
