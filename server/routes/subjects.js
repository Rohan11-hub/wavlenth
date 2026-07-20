// routes/subjects.js
const express = require('express');
const router = express.Router();
const {
  getAllSubjects,
  getSubject,
  getTopics,
  getTopic,
  getPractice,
} = require('../controllers/subjectController');
const protect = require('../middleware/auth');

router.use(protect);

router.get('/', getAllSubjects);
router.get('/:id', getSubject);
router.get('/:id/topics', getTopics);
router.get('/:id/topics/:topicId', getTopic);
router.get('/:id/topics/:topicId/practice', getPractice);

module.exports = router;
