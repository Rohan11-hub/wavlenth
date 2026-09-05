// routes/syllabus.js
const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const { getTree, getSubjectDetail, getTopicDetail, getExerciseContent, toggleProgress, toggleContentDone } = require('../controllers/syllabusController');

router.get('/tree', getTree);
router.get('/subject/:code', protect, getSubjectDetail);
router.get('/:subject/:topic/:exercise', protect, getExerciseContent);
router.get('/:subject/:topic', protect, getTopicDetail);
router.post('/progress', protect, toggleProgress);
router.post('/content-done', protect, toggleContentDone);

module.exports = router;
