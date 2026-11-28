'use strict';

const router = require('express').Router();
const { ensureAuthenticated } = require('../middleware/auth');
const logs = require('../utils/log');
const { uploadKhoMiddleware } = require('../services/uploadService');
const khoDanhMucController = require('../controllers/khoDanhMucController');
const phieuKhoController = require('../controllers/phieuKhoController');
const tonKhoController = require('../controllers/tonKhoController');

router.use(ensureAuthenticated);
router.use(logs);

// Tra cứu Tồn kho & Số Seri
router.get('/', tonKhoController.index);
router.get('/api/available-seris', tonKhoController.apiAvailableSeris);

// Báo cáo & Xuất Excel
router.get('/bao-cao', tonKhoController.baoCao);
router.get('/bao-cao/export-nxt', tonKhoController.exportNhapXuatTon);
router.get('/bao-cao/export-pivot-nhap', tonKhoController.exportPivotNhapKho);

// Danh mục Kho
router.get('/danh-muc/kho', khoDanhMucController.listKhos);
router.post('/danh-muc/kho', khoDanhMucController.createKho);
router.post('/danh-muc/kho/:id/update', khoDanhMucController.updateKho);
router.post('/danh-muc/kho/:id/delete', khoDanhMucController.deleteKho);

// Danh mục Nhà cung cấp
router.get('/danh-muc/nha-cung-cap', khoDanhMucController.listNhaCungCaps);
router.post('/danh-muc/nha-cung-cap', khoDanhMucController.createNhaCungCap);
router.post('/danh-muc/nha-cung-cap/:id/update', khoDanhMucController.updateNhaCungCap);
router.post('/danh-muc/nha-cung-cap/:id/delete', khoDanhMucController.deleteNhaCungCap);

// Danh mục Khách hàng
router.get('/danh-muc/khach-hang', khoDanhMucController.listKhachHangs);
router.post('/danh-muc/khach-hang', khoDanhMucController.createKhachHang);
router.post('/danh-muc/khach-hang/:id/update', khoDanhMucController.updateKhachHang);
router.post('/danh-muc/khach-hang/:id/delete', khoDanhMucController.deleteKhachHang);

// Danh mục Thiết bị & Lịch sử đơn giá
router.get('/thiet-bi', khoDanhMucController.listThietBis);
router.post('/thiet-bi', khoDanhMucController.createThietBi);
router.get('/thiet-bi/:id', khoDanhMucController.showThietBi);
router.post('/thiet-bi/:id/update', khoDanhMucController.updateThietBi);
router.post('/thiet-bi/:id/delete', khoDanhMucController.deleteThietBi);

// Phiếu Kho (Nhập / Xuất / Chuyển kho / Tồn đầu kỳ)
router.get('/phieu-kho', phieuKhoController.index);
router.get('/phieu-kho/tao', phieuKhoController.createForm);
router.post('/phieu-kho', uploadKhoMiddleware('files'), phieuKhoController.create);
router.get('/phieu-kho/:id', phieuKhoController.show);
router.get('/phieu-kho/:id/sua', phieuKhoController.editForm);
router.post('/phieu-kho/:id/update', uploadKhoMiddleware('files'), phieuKhoController.update);
router.post('/phieu-kho/:id/delete', phieuKhoController.destroy);
router.post('/phieu-kho/:id/chot', phieuKhoController.chot);
router.post('/phieu-kho/:id/huy', phieuKhoController.huy);

// Tệp đính kèm Kho
router.post('/tep-dinh-kem/:loaiDoiTuong/:doiTuongId', uploadKhoMiddleware('files'), khoDanhMucController.uploadAttachments);
router.get('/tep-dinh-kem/:id', khoDanhMucController.downloadAttachment);
router.post('/tep-dinh-kem/:id/delete', khoDanhMucController.deleteAttachment);

module.exports = router;
