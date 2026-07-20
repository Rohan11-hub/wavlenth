// routes/analytics.js
const express = require('express');
const router = express.Router();
const { getDaily, getWeekly, getMonthly, logStudySession } = require('../controllers/analyticsController');
const protect = require('../middleware/auth');

router.use(protect);

router.get('/daily', getDaily);
router.get('/weekly', getWeekly);
router.get('/monthly', getMonthly);
router.post('/log', logStudySession);

module.exports = router;
