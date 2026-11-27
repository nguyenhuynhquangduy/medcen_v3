const router = require('express').Router();
const adminController = require('../controllers/adminController');
const migrationController = require('../controllers/migrationController');
const systemLogController = require('../controllers/systemLogController');
const activityLogController = require('../controllers/activityLogController');
const userAdminController = require('../controllers/userAdminController');
const departmentController = require('../controllers/departmentController');
const { ensureAdmin } = require('../middleware/auth');
const logs = require('../utils/log');



// User Activity Logs
router.get('/activity-logs', ensureAdmin, activityLogController.index);
router.get('/activity-logs/export', ensureAdmin, activityLogController.exportExcel);
router.post('/activity-logs/clear', ensureAdmin, activityLogController.clear);

// Dashboard
router.get('/dashboard', ensureAdmin, adminController.getDashboard);
router.post('/users/:id/unlock', ensureAdmin, adminController.unlockUser);

router.use(logs);

// User Management
router.get('/users', ensureAdmin, userAdminController.index);
router.post('/users', ensureAdmin, userAdminController.create);
router.post('/users/:id/update', ensureAdmin, userAdminController.update);
router.post('/users/:id/delete', ensureAdmin, userAdminController.destroy);
router.post('/users/:id/unlock', ensureAdmin, userAdminController.unlock);

// Department Management
router.get('/departments', ensureAdmin, departmentController.index);
router.post('/departments', ensureAdmin, departmentController.create);
router.post('/departments/:id/update', ensureAdmin, departmentController.update);
router.post('/departments/:id/delete', ensureAdmin, departmentController.destroy);



// Migration Monitor
router.get('/migrations', ensureAdmin, migrationController.index);
router.post('/migrations/run', ensureAdmin, migrationController.runPending);
router.post('/migrations/rollback', ensureAdmin, migrationController.rollbackLast);
router.post('/migrations/:name/run', ensureAdmin, migrationController.runOne);
router.post('/migrations/:name/rollback', ensureAdmin, migrationController.rollbackOne);

// System Logs
router.get('/logs', ensureAdmin, systemLogController.index);
router.get('/logs/export', ensureAdmin, systemLogController.exportExcel);
router.get('/logs/download', ensureAdmin, systemLogController.download);
router.post('/logs/clear', ensureAdmin, systemLogController.clear);

module.exports = router;

