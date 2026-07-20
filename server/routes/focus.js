// routes/focus.js
const express = require('express');
const router = express.Router();
const { getSessions, startSession, endSession, getStats } = require('../controllers/focusController');
const protect = require('../middleware/auth');

router.use(protect);

router.get('/stats', getStats);
router.route('/sessions').get(getSessions).post(startSession);
router.patch('/sessions/:id', endSession);

module.exports = router;
