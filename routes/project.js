const router = require('express').Router();
const projectController = require('../controllers/projectController');
const { ensureAuthenticated, isAdmin, hasPermission } = require('../middleware/auth');
const { checkReportPermission } = require('../middleware/projectReportAuth');
const { uploadProjectFiles } = require('../middleware/uploadProjectFiles');
const logs = require('../utils/log');

function requireProjectManager(req, res, next) {
    if (!req.isAuthenticated || !req.isAuthenticated() || !req.user) {
        return res.status(401).redirect('/');
    }
    if (isAdmin(req.user) || hasPermission(req.user, 'duan', ['create', 'update', 'delete'])) {
        return next();
    }
    if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền quản lý dự án.' });
    }
    req.flash('error', 'Bạn không có quyền thực hiện thao tác quản lý dự án.');
    return res.redirect(req.get('Referrer') || '/du-an');
}

router.use(ensureAuthenticated);
router.use(logs);

// Danh sách & Chi tiết dự án (Quản lý xem tất cả, Nhân viên xem dự án mình tham gia)
router.get('/', projectController.index);
router.get('/:id', projectController.show);

// Nghiệp vụ Quản lý dự án
router.post('/', requireProjectManager, uploadProjectFiles('files'), projectController.create);
router.post('/:id/update', requireProjectManager, uploadProjectFiles('files'), projectController.update);
router.post('/:id/members', requireProjectManager, projectController.addMembers);
router.post('/:id/members/:memberId/remove', requireProjectManager, projectController.removeMember);
router.post('/:id/members/:memberId/approve', requireProjectManager, projectController.approveMember);
router.post('/:id/members/:memberId/return', requireProjectManager, projectController.returnMember);
router.post('/:id/complete', requireProjectManager, projectController.completeProject);
router.post('/:id/cancel', requireProjectManager, projectController.cancelProject);

// Nghiệp vụ Báo cáo tiến độ của Nhân viên (Bắt buộc qua Middleware 4 lớp)
router.post('/:duAnId/bao-cao', checkReportPermission('create'), uploadProjectFiles('files'), projectController.createReport);
router.put('/bao-cao/:baoCaoId', checkReportPermission('update'), uploadProjectFiles('files'), projectController.updateReport);
router.post('/bao-cao/:baoCaoId/update', checkReportPermission('update'), uploadProjectFiles('files'), projectController.updateReport);
router.delete('/bao-cao/:baoCaoId', checkReportPermission('delete'), projectController.deleteReport);
router.post('/bao-cao/:baoCaoId/delete', checkReportPermission('delete'), projectController.deleteReport);

module.exports = router;
