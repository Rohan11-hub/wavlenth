// routes/goals.js
const express = require('express');
const router = express.Router();
const {
  getGoals,
  createGoal,
  getGoal,
  updateGoal,
  deleteGoal,
  addMilestone,
  updateMilestone,
} = require('../controllers/goalController');
const protect = require('../middleware/auth');

router.use(protect);

router.route('/').get(getGoals).post(createGoal);
router.route('/:id').get(getGoal).patch(updateGoal).delete(deleteGoal);
router.post('/:id/milestones', addMilestone);
router.patch('/:id/milestones/:mid', updateMilestone);

module.exports = router;
