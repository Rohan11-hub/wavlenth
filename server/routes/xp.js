const express = require('express');
const protect = require('../middleware/auth');
const { getSummary, getHistory } = require('../controllers/xpController');

const router = express.Router();
router.use(protect);
router.get('/summary', getSummary);
router.get('/history', getHistory);

module.exports = router;