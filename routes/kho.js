'use strict';

const router = require('express').Router();
const { ensureAuthenticated, requirePermission, hasPermission } = require('../middleware/auth');
const logs = require('../utils/log');
const { uploadKhoMiddleware } = require('../services/uploadService');
const khoDanhMucController = require('../controllers/khoDanhMucController');
const phieuKhoController = require('../controllers/phieuKhoController');
const tonKhoController = require('../controllers/tonKhoController');

function requireAttachmentPermission(action) {
    return function (req, res, next) {
        const loai = String(req.params.loaiDoiTuong || '').toUpperCase();
        const maQuyen = loai === 'THIET_BI' ? 'thiebikho' : 'phieukho';
        if (hasPermission(req.user, maQuyen, action)) {
            return next();
        }
        req.flash('error', 'Bạn không có quyền thực hiện thao tác này.');
        return res.redirect(req.get('Referrer') || '/kho');
    };
}

router.use(ensureAuthenticated);
router.use(logs);
// Quyền tổng vào phân hệ Kho & Thiết bị
router.use(requirePermission('quanlykho', 'read'));

// Tra cứu Tồn kho & Số Seri
router.get('/', tonKhoController.index);
router.get('/api/available-seris', tonKhoController.apiAvailableSeris);

// Báo cáo & Xuất Excel
router.get('/bao-cao', requirePermission('baocaokho', 'read'), tonKhoController.baoCao);
router.get('/bao-cao/export-nxt', requirePermission('baocaokho', 'read'), tonKhoController.exportNhapXuatTon);
router.get('/bao-cao/export-pivot-nhap', requirePermission('baocaokho', 'read'), tonKhoController.exportPivotNhapKho);

// Danh mục Kho
router.get('/danh-muc/kho', requirePermission('danhmuckho', 'read'), khoDanhMucController.listKhos);
router.post('/danh-muc/kho', requirePermission('danhmuckho', 'create'), khoDanhMucController.createKho);
router.post('/danh-muc/kho/:id/update', requirePermission('danhmuckho', 'update'), khoDanhMucController.updateKho);
router.post('/danh-muc/kho/:id/delete', requirePermission('danhmuckho', 'delete'), khoDanhMucController.deleteKho);

// Danh mục Nhà cung cấp
router.get('/danh-muc/nha-cung-cap', requirePermission('danhmuckho', 'read'), khoDanhMucController.listNhaCungCaps);
router.post('/danh-muc/nha-cung-cap', requirePermission('danhmuckho', 'create'), khoDanhMucController.createNhaCungCap);
router.post('/danh-muc/nha-cung-cap/:id/update', requirePermission('danhmuckho', 'update'), khoDanhMucController.updateNhaCungCap);
router.post('/danh-muc/nha-cung-cap/:id/delete', requirePermission('danhmuckho', 'delete'), khoDanhMucController.deleteNhaCungCap);

// Danh mục Khách hàng
router.get('/danh-muc/khach-hang', requirePermission('danhmuckho', 'read'), khoDanhMucController.listKhachHangs);
router.post('/danh-muc/khach-hang', requirePermission('danhmuckho', 'create'), khoDanhMucController.createKhachHang);
router.post('/danh-muc/khach-hang/:id/update', requirePermission('danhmuckho', 'update'), khoDanhMucController.updateKhachHang);
router.post('/danh-muc/khach-hang/:id/delete', requirePermission('danhmuckho', 'delete'), khoDanhMucController.deleteKhachHang);

// Danh mục Thiết bị & Lịch sử đơn giá
router.get('/thiet-bi', requirePermission('thietbikho', 'read'), khoDanhMucController.listThietBis);
router.post('/thiet-bi', requirePermission('thietbikho', 'create'), khoDanhMucController.createThietBi);
router.get('/thiet-bi/:id', requirePermission('thietbikho', 'read'), khoDanhMucController.showThietBi);
router.post('/thiet-bi/:id/update', requirePermission('thietbikho', 'update'), khoDanhMucController.updateThietBi);
router.post('/thiet-bi/:id/delete', requirePermission('thietbikho', 'delete'), khoDanhMucController.deleteThietBi);

// Phiếu Kho (Nhập / Xuất / Chuyển kho / Tồn đầu kỳ)
router.get('/phieu-kho', requirePermission('phieukho', 'read'), phieuKhoController.index);
router.get('/phieu-kho/tao', requirePermission('phieukho', 'create'), phieuKhoController.createForm);
router.post('/phieu-kho', requirePermission('phieukho', 'create'), uploadKhoMiddleware('files'), phieuKhoController.create);
router.get('/phieu-kho/:id', requirePermission('phieukho', 'read'), phieuKhoController.show);
router.get('/phieu-kho/:id/sua', requirePermission('phieukho', 'update'), phieuKhoController.editForm);
router.post('/phieu-kho/:id/update', requirePermission('phieukho', 'update'), uploadKhoMiddleware('files'), phieuKhoController.update);
router.post('/phieu-kho/:id/delete', requirePermission('phieukho', 'delete'), phieuKhoController.destroy);
router.post('/phieu-kho/:id/chot', requirePermission('phieukho', ['create', 'update']), phieuKhoController.chot);
router.post('/phieu-kho/:id/huy', requirePermission('phieukho', ['update', 'delete']), phieuKhoController.huy);

// Tệp đính kèm Kho
router.post('/tep-dinh-kem/:loaiDoiTuong/:doiTuongId', requireAttachmentPermission(['create', 'update']), uploadKhoMiddleware('files'), khoDanhMucController.uploadAttachments);
router.get('/tep-dinh-kem/:id', khoDanhMucController.downloadAttachment);
router.post('/tep-dinh-kem/:id/delete', requirePermission('quanlykho', ['update', 'delete']), khoDanhMucController.deleteAttachment);

module.exports = router;
