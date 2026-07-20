// routes/users.js
const express = require('express');
const router = express.Router();
const { getProfile, updateProfile, getStats } = require('../controllers/userController');
const protect = require('../middleware/auth');

router.use(protect); // All user routes are protected

router.get('/me', getProfile);
router.patch('/me', updateProfile);
router.get('/me/stats', getStats);

module.exports = router;
