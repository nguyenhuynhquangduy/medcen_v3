const router = require('express').Router();
const qcController = require('../controllers/qcController');
const { ensureAuthenticated, requirePermission } = require('../middleware/auth');
const logs = require('../utils/log');
const qcChemicalController = require('../controllers/qcChemicalController');

router.use(ensureAuthenticated);
router.use(logs);

router.get('/kho-hoachat', requirePermission('QC_KHO_HOACHAT', 'read'), qcChemicalController.pages.stock);
router.get('/phieu-nhap', requirePermission('QC_KHO_HOACHAT', 'read'), qcChemicalController.pages.inbound);
router.get('/phieu-nhap/tao', requirePermission('QC_KHO_HOACHAT', 'read'), qcChemicalController.pages.inboundForm);
router.get('/phieu-xuat', requirePermission('QC_KHO_HOACHAT', 'read'), qcChemicalController.pages.outbound);
router.get('/phieu-xuat/tao', requirePermission('QC_KHO_HOACHAT', 'read'), qcChemicalController.pages.outboundForm);

router.get('/danh-muc/chat-chuan', requirePermission('QC', 'read'), qcController.chatChuan.index);
router.post('/danh-muc/chat-chuan', requirePermission('QC', 'create'), qcController.chatChuan.create);
router.post('/danh-muc/chat-chuan/:id/update', requirePermission('QC', 'update'), qcController.chatChuan.update);
router.post('/danh-muc/chat-chuan/:id/delete', requirePermission('QC', 'delete'), qcController.chatChuan.destroy);

router.get('/danh-muc/hoa-chat', requirePermission('QC', 'read'), qcController.hoaChat.index);
router.post('/danh-muc/hoa-chat', requirePermission('QC', 'create'), qcController.hoaChat.create);
router.post('/danh-muc/hoa-chat/:id/update', requirePermission('QC', 'update'), qcController.hoaChat.update);
router.post('/danh-muc/hoa-chat/:id/delete', requirePermission('QC', 'delete'), qcController.hoaChat.destroy);

router.get('/danh-muc/quy-cach', requirePermission('QC', 'read'), qcController.quyCach.index);
router.post('/danh-muc/quy-cach', requirePermission('QC', 'create'), qcController.quyCach.create);
router.post('/danh-muc/quy-cach/:id/update', requirePermission('QC', 'update'), qcController.quyCach.update);
router.post('/danh-muc/quy-cach/:id/delete', requirePermission('QC', 'delete'), qcController.quyCach.destroy);

module.exports = router;