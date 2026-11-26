const router = require('express').Router();
const adminController = require('../controllers/adminController');
const migrationController = require('../controllers/migrationController');
const systemLogController = require('../controllers/systemLogController');
const { ensureAdmin } = require('../middleware/auth');

// Dashboard
router.get('/dashboard', ensureAdmin, adminController.getDashboard);
router.post('/users/:id/unlock', ensureAdmin, adminController.unlockUser);

// Migration Monitor
router.get('/migrations', ensureAdmin, migrationController.index);
router.post('/migrations/run', ensureAdmin, migrationController.runPending);
router.post('/migrations/rollback', ensureAdmin, migrationController.rollbackLast);
router.post('/migrations/:name/run', ensureAdmin, migrationController.runOne);
router.post('/migrations/:name/rollback', ensureAdmin, migrationController.rollbackOne);

// System Logs
router.get('/logs', ensureAdmin, systemLogController.index);
router.get('/logs/download', ensureAdmin, systemLogController.download);
router.post('/logs/clear', ensureAdmin, systemLogController.clear);

module.exports = router;

