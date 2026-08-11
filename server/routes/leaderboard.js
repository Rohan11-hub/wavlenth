const express = require('express');
const protect = require('../middleware/auth');
const { getLeaderboard } = require('../controllers/leaderboardController');

const router = express.Router();
router.use(protect);
router.get('/', getLeaderboard);

module.exports = router;