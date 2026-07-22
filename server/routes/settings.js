// routes/settings.js
const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const {
  getSettings,
  updateSettings,
  updateAccount,
  changePassword,
  exportData,
  importData,
  resetData,
  deleteAccount,
} = require('../controllers/settingsController');

router.use(protect); // All settings routes require JWT authentication

router.get('/', getSettings);
router.put('/', updateSettings);
router.put('/account', updateAccount);
router.put('/password', changePassword);
router.post('/export', exportData);
router.post('/import', importData);
router.post('/reset', resetData);
router.delete('/account', deleteAccount);

module.exports = router;
