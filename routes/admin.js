const router = require('express').Router();
const adminController = require('../controllers/adminController');
const { ensureAdmin } = require('../middleware/auth');

router.get('/dashboard', ensureAdmin, adminController.getDashboard);
router.post('/users/:id/unlock', ensureAdmin, adminController.unlockUser);

module.exports = router;
