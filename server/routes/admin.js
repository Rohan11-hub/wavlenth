// routes/admin.js
const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const admin = require('../middleware/admin');

const {
  createObjective, updateObjective, deleteObjective, getObjectives,
  createNote, updateNote, deleteNote, getNotes,
  createVideo, updateVideo, deleteVideo, getVideos,
  createFlashcard, updateFlashcard, deleteFlashcard, getFlashcards,
  createExercise, updateExercise, deleteExercise, getExercises
} = require('../controllers/adminController');

// All routes require login + admin role
router.use(protect);
router.use(admin);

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
router.route('/flashcards/:id').put(updateFlashcard).delete(deleteFlashcard);

// Exercises
router.route('/exercises').get(getExercises).post(createExercise);
router.route('/exercises/:id').put(updateExercise).delete(deleteExercise);

module.exports = router;
