const router = require('express').Router();
const adminController = require('../controllers/adminController');
const migrationController = require('../controllers/migrationController');
const systemLogController = require('../controllers/systemLogController');
const activityLogController = require('../controllers/activityLogController');
const userAdminController = require('../controllers/userAdminController');
const departmentController = require('../controllers/departmentController');
const permissionController = require('../controllers/permissionController');
const storageSettingsController = require('../controllers/storageSettingsController');
const { ensureAdmin, requirePermission } = require('../middleware/auth');
const logs = require('../utils/log');



// User Activity Logs
router.get('/activity-logs', requirePermission('Log_User', 'read'), activityLogController.index);
router.get('/activity-logs/export', requirePermission('Log_User', 'read'), activityLogController.exportExcel);
router.post('/activity-logs/clear', requirePermission('Log_User', 'delete'), activityLogController.clear);

// Dashboard
router.get('/dashboard', ensureAdmin, adminController.getDashboard);
router.post('/users/:id/unlock', ensureAdmin, adminController.unlockUser);
router.get('/settings', ensureAdmin, storageSettingsController.index);
router.post('/settings/upload-path', ensureAdmin, storageSettingsController.saveUploadPath);

router.use(logs);

// User Management
router.get('/users', requirePermission('taikhoan', 'read'), userAdminController.index);
router.post('/users', requirePermission('taikhoan', 'create'), userAdminController.create);
router.post('/users/:id/update', requirePermission('taikhoan', 'update'), userAdminController.update);
router.post('/users/:id/delete', requirePermission('taikhoan', 'delete'), userAdminController.destroy);
router.post('/users/:id/unlock', requirePermission('taikhoan', 'update'), userAdminController.unlock);

// Department Management
router.get('/departments', requirePermission('phongban', 'read'), departmentController.index);
router.post('/departments', requirePermission('phongban', 'create'), departmentController.create);
router.post('/departments/:id/update', requirePermission('phongban', 'update'), departmentController.update);
router.post('/departments/:id/delete', requirePermission('phongban', 'delete'), departmentController.destroy);

// Permission Management (RBAC)
router.get('/permissions', requirePermission('phanquyen', 'read'), permissionController.index);
router.post('/permissions/quyens', requirePermission('phanquyen', 'create'), permissionController.createQuyen);
router.post('/permissions/quyens/:id/update', requirePermission('phanquyen', 'update'), permissionController.updateQuyen);
router.post('/permissions/quyens/:id/delete', requirePermission('phanquyen', 'delete'), permissionController.deleteQuyen);

router.post('/permissions/nhomquyens', requirePermission('phanquyen', 'create'), permissionController.createNhomQuyen);
router.post('/permissions/nhomquyens/:id/update', requirePermission('phanquyen', 'update'), permissionController.updateNhomQuyen);
router.post('/permissions/nhomquyens/:id/delete', requirePermission('phanquyen', 'delete'), permissionController.deleteNhomQuyen);
router.post('/permissions/nhomquyens/:id/permissions', requirePermission('phanquyen', 'update'), permissionController.saveNhomQuyenPermissions);

router.post('/permissions/users/:matk/roles', requirePermission('phanquyen', 'update'), permissionController.saveUserRoles);
router.post('/permissions/users/:matk/permissions', requirePermission('phanquyen', 'update'), permissionController.saveUserPermissions);
router.post('/permissions/users/:matk/sync-roles', requirePermission('phanquyen', 'update'), permissionController.syncUserFromRoles);



// Migration Monitor
router.get('/migrations', ensureAdmin, migrationController.index);
router.post('/migrations/run', ensureAdmin, migrationController.runPending);
router.post('/migrations/rollback', ensureAdmin, migrationController.rollbackLast);
router.post('/migrations/export-permissions', ensureAdmin, migrationController.exportPermissions);
router.post('/migrations/:name/run', ensureAdmin, migrationController.runOne);
router.post('/migrations/:name/rollback', ensureAdmin, migrationController.rollbackOne);

// System Logs
router.get('/logs', ensureAdmin, systemLogController.index);
router.get('/logs/export', ensureAdmin, systemLogController.exportExcel);
router.get('/logs/download', ensureAdmin, systemLogController.download);
router.post('/logs/clear', ensureAdmin, systemLogController.clear);

module.exports = router;

