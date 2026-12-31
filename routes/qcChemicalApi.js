'use strict';

const router = require('express').Router();
const controller = require('../controllers/qcChemicalController');
const { ensureAuthenticated, requirePermission } = require('../middleware/auth');
const { uploadQcFiles } = require('../middleware/uploadQcFiles');

router.use(ensureAuthenticated);

const STOCK_PERMISSION = 'QC_KHO_HOACHAT';

router.get('/chung-tu', requirePermission(STOCK_PERMISSION, 'read'), controller.files.download);
router.get('/danh-muc/hoa-chat', requirePermission(STOCK_PERMISSION, 'read'), controller.catalog.chemicals);
router.get('/danh-muc/quy-cach', requirePermission(STOCK_PERMISSION, 'read'), controller.catalog.packages);
router.get('/kho-hoachat/export', requirePermission(STOCK_PERMISSION, 'read'), controller.stock.export);
router.get('/kho-hoachat', requirePermission(STOCK_PERMISSION, 'read'), controller.stock.list);
router.get('/kho-hoachat/:id', requirePermission(STOCK_PERMISSION, 'read'), controller.stock.show);

function mountVoucher(path, handlers, category) {
    router.get(path, requirePermission(STOCK_PERMISSION, 'read'), handlers.list);
    router.get(`${path}/:id`, requirePermission(STOCK_PERMISSION, 'read'), handlers.show);
    router.post(path, requirePermission(STOCK_PERMISSION, 'create'), uploadQcFiles(category), handlers.create);
    router.put(`${path}/:id`, requirePermission(STOCK_PERMISSION, 'update'), uploadQcFiles(category), handlers.update);
    router.post(`${path}/:id/post`, requirePermission(STOCK_PERMISSION, 'update'), handlers.post);
    router.post(`${path}/:id/cancel`, requirePermission(STOCK_PERMISSION, 'update'), handlers.cancel);
}

mountVoucher('/phieu-nhap', controller.inbound, 'nhap');
mountVoucher('/phieu-xuat', controller.outbound, 'xuat');

module.exports = router;
