'use strict';

const thietBiService = require('../services/thietBiService');
const uploadService = require('../services/uploadService');
const { AppError } = require('../services/khoErrors');

function getUserId(user) {
    return user?.MATK || user?.id || null;
}

function isApiRequest(req) {
    return Boolean(
        req.xhr ||
        req.headers['hx-request'] ||
        (req.headers.accept && req.headers.accept.includes('application/json'))
    );
}

function handleError(req, res, next, err, fallbackRedirect) {
    if (err instanceof AppError) {
        if (isApiRequest(req)) {
            return res.status(err.statusCode).json({ success: false, message: err.message });
        }
        req.flash('error', err.message);
        return res.redirect(req.get('Referrer') || fallbackRedirect || '/kho');
    }
    return next(err);
}

/* ==================== KHO ==================== */
exports.listKhos = async (req, res, next) => {
    try {
        const khos = await thietBiService.listKhos({ q: req.query.q || '' });
        res.render('./pages/kho/danh_muc_kho', {
            title: 'Danh mục Kho - MEDCEN',
            khos,
            q: req.query.q || ''
        });
    } catch (err) {
        next(err);
    }
};

exports.createKho = async (req, res, next) => {
    try {
        await thietBiService.createKho(req.body);
        req.flash('success', 'Đã thêm kho mới thành công.');
        res.redirect('/kho/danh-muc/kho');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/kho');
    }
};

exports.updateKho = async (req, res, next) => {
    try {
        await thietBiService.updateKho(req.params.id, req.body);
        req.flash('success', 'Đã cập nhật thông tin kho.');
        res.redirect('/kho/danh-muc/kho');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/kho');
    }
};

exports.deleteKho = async (req, res, next) => {
    try {
        await thietBiService.deleteKho(req.params.id);
        req.flash('success', 'Đã xóa kho.');
        res.redirect('/kho/danh-muc/kho');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/kho');
    }
};

/* ==================== NHÀ CUNG CẤP ==================== */
exports.listNhaCungCaps = async (req, res, next) => {
    try {
        const nhaCungCaps = await thietBiService.listNhaCungCaps({ q: req.query.q || '' });
        res.render('./pages/kho/danh_muc_ncc', {
            title: 'Danh mục Nhà cung cấp - MEDCEN',
            nhaCungCaps,
            q: req.query.q || ''
        });
    } catch (err) {
        next(err);
    }
};

exports.createNhaCungCap = async (req, res, next) => {
    try {
        await thietBiService.createNhaCungCap(req.body);
        req.flash('success', 'Đã thêm nhà cung cấp mới.');
        res.redirect('/kho/danh-muc/nha-cung-cap');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/nha-cung-cap');
    }
};

exports.updateNhaCungCap = async (req, res, next) => {
    try {
        await thietBiService.updateNhaCungCap(req.params.id, req.body);
        req.flash('success', 'Đã cập nhật nhà cung cấp.');
        res.redirect('/kho/danh-muc/nha-cung-cap');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/nha-cung-cap');
    }
};

exports.deleteNhaCungCap = async (req, res, next) => {
    try {
        await thietBiService.deleteNhaCungCap(req.params.id);
        req.flash('success', 'Đã xóa nhà cung cấp.');
        res.redirect('/kho/danh-muc/nha-cung-cap');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/nha-cung-cap');
    }
};

/* ==================== KHÁCH HÀNG ==================== */
exports.listKhachHangs = async (req, res, next) => {
    try {
        const khachHangs = await thietBiService.listKhachHangs({ q: req.query.q || '' });
        res.render('./pages/kho/danh_muc_khach_hang', {
            title: 'Danh mục Khách hàng - MEDCEN',
            khachHangs,
            q: req.query.q || ''
        });
    } catch (err) {
        next(err);
    }
};

exports.createKhachHang = async (req, res, next) => {
    try {
        await thietBiService.createKhachHang(req.body);
        req.flash('success', 'Đã thêm khách hàng mới.');
        res.redirect('/kho/danh-muc/khach-hang');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/khach-hang');
    }
};

exports.updateKhachHang = async (req, res, next) => {
    try {
        await thietBiService.updateKhachHang(req.params.id, req.body);
        req.flash('success', 'Đã cập nhật khách hàng.');
        res.redirect('/kho/danh-muc/khach-hang');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/khach-hang');
    }
};

exports.deleteKhachHang = async (req, res, next) => {
    try {
        await thietBiService.deleteKhachHang(req.params.id);
        req.flash('success', 'Đã xóa khách hàng.');
        res.redirect('/kho/danh-muc/khach-hang');
    } catch (err) {
        handleError(req, res, next, err, '/kho/danh-muc/khach-hang');
    }
};

/* ==================== THIẾT BỊ & LỊCH SỬ ĐƠN GIÁ ==================== */
exports.listThietBis = async (req, res, next) => {
    try {
        const thietBis = await thietBiService.listThietBis({
            q: req.query.q || '',
            quanLySeri: req.query.quanLySeri ?? ''
        });
        res.render('./pages/kho/thiet_bi_index', {
            title: 'Danh mục Thiết bị - MEDCEN',
            thietBis,
            filters: {
                q: req.query.q || '',
                quanLySeri: req.query.quanLySeri ?? ''
            }
        });
    } catch (err) {
        next(err);
    }
};

exports.showThietBi = async (req, res, next) => {
    try {
        const thietBi = await thietBiService.getThietBiDetail(req.params.id);
        res.render('./pages/kho/thiet_bi_detail', {
            title: `${thietBi.tenTB} - Chi tiết Thiết bị`,
            thietBi
        });
    } catch (err) {
        handleError(req, res, next, err, '/kho/thiet-bi');
    }
};

exports.createThietBi = async (req, res, next) => {
    try {
        await thietBiService.createThietBi(req.body, getUserId(req.user));
        req.flash('success', 'Đã thêm thiết bị mới thành công.');
        res.redirect('/kho/thiet-bi');
    } catch (err) {
        handleError(req, res, next, err, '/kho/thiet-bi');
    }
};

exports.updateThietBi = async (req, res, next) => {
    try {
        await thietBiService.updateThietBi(req.params.id, req.body, getUserId(req.user));
        req.flash('success', 'Đã cập nhật thiết bị (lịch sử đơn giá đã được ghi nhận nếu có thay đổi).');
        res.redirect(`/kho/thiet-bi/${req.params.id}`);
    } catch (err) {
        handleError(req, res, next, err, `/kho/thiet-bi/${req.params.id}`);
    }
};

exports.deleteThietBi = async (req, res, next) => {
    try {
        await thietBiService.deleteThietBi(req.params.id);
        req.flash('success', 'Đã xóa thiết bị.');
        res.redirect('/kho/thiet-bi');
    } catch (err) {
        handleError(req, res, next, err, '/kho/thiet-bi');
    }
};

/* ==================== TỆP ĐÍNH KÈM KHO ==================== */
exports.uploadAttachments = async (req, res, next) => {
    try {
        const { loaiDoiTuong, doiTuongId } = req.params;
        const files = req.files || [];
        if (!files.length) {
            throw new AppError('Vui lòng chọn ít nhất 1 tệp để tải lên.');
        }
        await uploadService.saveUploadedFiles({
            files,
            loaiDoiTuong,
            doiTuongId: parseInt(doiTuongId, 10),
            loaiFile: req.body.loaiFile || 'KHAC',
            nguoiTaiLenId: getUserId(req.user)
        });
        req.flash('success', `Đã tải lên ${files.length} tệp đính kèm.`);
        res.redirect(req.get('Referrer') || '/kho');
    } catch (err) {
        handleError(req, res, next, err, '/kho');
    }
};

exports.downloadAttachment = async (req, res, next) => {
    try {
        const { file, absPath, disposition } = await uploadService.getAttachmentForDownload(req.params.id);
        const encodedName = encodeURIComponent(file.tenFileGoc);
        res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
        res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodedName}`);
        return res.sendFile(absPath);
    } catch (err) {
        handleError(req, res, next, err, '/kho');
    }
};

exports.deleteAttachment = async (req, res, next) => {
    try {
        await uploadService.deleteAttachment(req.params.id);
        req.flash('success', 'Đã xóa tệp đính kèm.');
        res.redirect(req.get('Referrer') || '/kho');
    } catch (err) {
        handleError(req, res, next, err, '/kho');
    }
};
