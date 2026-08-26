const express = require('express');
const protect = require('../middleware/auth');
const { 
  getSummary, 
  getHistory,
  awardAcademicXP,
  getSubjects,
  getSubjectUnits,
  getUnitExercises,
  getContentXP
} = require('../controllers/xpController');
const { submitSyllabusExercise } = require('../controllers/xpController');

const router = express.Router();
router.use(protect);

router.get('/summary', getSummary);
router.get('/history', getHistory);
router.post('/award', awardAcademicXP);
router.post('/exercises/submit', submitSyllabusExercise);
router.get('/subjects', getSubjects);
router.get('/subjects/:subjectCode', getSubjectUnits);
router.get('/subjects/:subjectCode/units/:unitCode', getUnitExercises);
router.get('/content/:contentId', getContentXP);

module.exports = router;
