// routes/syllabus.js
const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const { getTopicContent, toggleProgress, getTree } = require('../controllers/syllabusController');

router.get('/tree', getTree);

// GET allows optional auth? Actually, protect middleware will block if no token.
// If we want unauthenticated students to see objectives but not their progress,
// we should make auth optional or require login. Wavelength currently requires login for app pages.
router.get('/:subject/:unit/:topic', protect, getTopicContent);

// POST toggle progress (requires login)
router.post('/progress', protect, toggleProgress);

module.exports = router;
