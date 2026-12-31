const router = require('express').Router();
const qcController = require('../controllers/qcController');
const { ensureAuthenticated, requirePermission } = require('../middleware/auth');
const logs = require('../utils/log');

router.use(ensureAuthenticated);
router.use(logs);

router.get('/danh-muc/chat-chuan', requirePermission('QC', 'read'), qcController.chatChuan.index);
router.post('/danh-muc/chat-chuan', requirePermission('QC', 'create'), qcController.chatChuan.create);
router.post('/danh-muc/chat-chuan/:id/update', requirePermission('QC', 'update'), qcController.chatChuan.update);
router.post('/danh-muc/chat-chuan/:id/delete', requirePermission('QC', 'delete'), qcController.chatChuan.destroy);

router.get('/danh-muc/hoa-chat', requirePermission('QC', 'read'), qcController.hoaChat.index);
router.post('/danh-muc/hoa-chat', requirePermission('QC', 'create'), qcController.hoaChat.create);
router.post('/danh-muc/hoa-chat/:id/update', requirePermission('QC', 'update'), qcController.hoaChat.update);
router.post('/danh-muc/hoa-chat/:id/delete', requirePermission('QC', 'delete'), qcController.hoaChat.destroy);

module.exports = router;