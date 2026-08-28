// routes/syllabus.js
const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const { getTopicContent, toggleProgress, getTree, getSubjectDetail } = require('../controllers/syllabusController');

router.get('/tree', getTree);
router.get('/subject/:code', protect, getSubjectDetail);
router.get('/:subject/:topic', protect, getTopicContent);
router.post('/progress', protect, toggleProgress);

module.exports = router;
