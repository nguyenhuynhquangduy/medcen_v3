'use strict';

const moment = require('moment');
const phieuKhoService = require('../services/phieuKhoService');
const thietBiService = require('../services/thietBiService');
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

/**
 * Chuẩn hóa items từ form HTML (có thể là mảng hoặc object có index) hoặc JSON
 */
function extractItemsFromBody(body) {
    if (Array.isArray(body.items)) return body.items;
    if (typeof body.itemsJson === 'string' && body.itemsJson.trim()) {
        try {
            const parsed = JSON.parse(body.itemsJson);
            if (Array.isArray(parsed)) return parsed;
        } catch {
            // fallback
        }
    }
    if (body.items && typeof body.items === 'object') {
        return Object.values(body.items);
    }
    return [];
}

exports.index = async (req, res, next) => {
    try {
        const filters = {
            q: req.query.q || '',
            loaiPhieu: req.query.loaiPhieu || '',
            trangThaiPhieu: req.query.trangThaiPhieu || '',
            tuNgay: req.query.tuNgay || '',
            denNgay: req.query.denNgay || ''
        };
        const phieuKhos = await phieuKhoService.listPhieuKhos(filters);
        res.render('./pages/kho/phieu_kho_index', {
            title: 'Quản lý Phiếu Kho - MEDCEN',
            phieuKhos,
            filters
        });
    } catch (err) {
        next(err);
    }
};

exports.createForm = async (req, res, next) => {
    try {
        const [khos, nhaCungCaps, khachHangs, thietBis] = await Promise.all([
            thietBiService.listKhos({ trangThai: true }),
            thietBiService.listNhaCungCaps(),
            thietBiService.listKhachHangs(),
            thietBiService.listThietBis()
        ]);
        const loaiPhieu = ['TON_DAU_KY', 'NHAP_MUA', 'XUAT_BAN', 'CHUYEN_KHO'].includes(req.query.loai)
            ? req.query.loai
            : 'NHAP_MUA';

        res.render('./pages/kho/phieu_kho_form', {
            title: 'Lập Phiếu Kho mới - MEDCEN',
            mode: 'create',
            phieu: null,
            loaiPhieu,
            today: moment().format('YYYY-MM-DD'),
            khos,
            nhaCungCaps,
            khachHangs,
            thietBis
        });
    } catch (err) {
        next(err);
    }
};

exports.create = async (req, res, next) => {
    try {
        const items = extractItemsFromBody(req.body);
        const payload = { ...req.body, items };
        const phieu = await phieuKhoService.createPhieuKho(payload, getUserId(req.user), req.files || []);

        if (req.body.chotNgay === '1' || req.body.chotNgay === 'true') {
            await phieuKhoService.chotPhieu(phieu.id, getUserId(req.user));
            req.flash('success', `Đã tạo và chốt phiếu kho ${phieu.maPhieu} thành công.`);
        } else {
            req.flash('success', `Đã lưu nháp phiếu kho ${phieu.maPhieu}.`);
        }

        if (isApiRequest(req)) {
            return res.json({ success: true, data: phieu });
        }
        return res.redirect(`/kho/phieu-kho/${phieu.id}`);
    } catch (err) {
        if (err instanceof AppError) {
            if (isApiRequest(req)) return res.status(err.statusCode).json({ success: false, message: err.message });
            req.flash('error', err.message);
            return res.redirect(req.get('Referrer') || '/kho/phieu-kho/tao');
        }
        return next(err);
    }
};

exports.show = async (req, res, next) => {
    try {
        const phieu = await phieuKhoService.getPhieuKhoDetail(req.params.id);
        res.render('./pages/kho/phieu_kho_detail', {
            title: `Phiếu ${phieu.maPhieu} - MEDCEN`,
            phieu
        });
    } catch (err) {
        if (err instanceof AppError) {
            req.flash('error', err.message);
            return res.redirect('/kho/phieu-kho');
        }
        return next(err);
    }
};

exports.editForm = async (req, res, next) => {
    try {
        const [phieu, khos, nhaCungCaps, khachHangs, thietBis] = await Promise.all([
            phieuKhoService.getPhieuKhoDetail(req.params.id),
            thietBiService.listKhos({ trangThai: true }),
            thietBiService.listNhaCungCaps(),
            thietBiService.listKhachHangs(),
            thietBiService.listThietBis()
        ]);
        if (phieu.trangThaiPhieu !== 'NHAP_NHAP') {
            req.flash('error', 'Chỉ được sửa phiếu đang ở trạng thái Nháp.');
            return res.redirect(`/kho/phieu-kho/${phieu.id}`);
        }
        res.render('./pages/kho/phieu_kho_form', {
            title: `Sửa phiếu ${phieu.maPhieu} - MEDCEN`,
            mode: 'edit',
            phieu,
            loaiPhieu: phieu.loaiPhieu,
            today: phieu.ngayChungTu,
            khos,
            nhaCungCaps,
            khachHangs,
            thietBis
        });
    } catch (err) {
        if (err instanceof AppError) {
            req.flash('error', err.message);
            return res.redirect('/kho/phieu-kho');
        }
        return next(err);
    }
};

exports.update = async (req, res, next) => {
    try {
        const items = extractItemsFromBody(req.body);
        const payload = { ...req.body, items };
        const phieu = await phieuKhoService.updatePhieuKho(
            req.params.id,
            payload,
            getUserId(req.user),
            req.files || []
        );

        if (req.body.chotNgay === '1' || req.body.chotNgay === 'true') {
            await phieuKhoService.chotPhieu(phieu.id, getUserId(req.user));
            req.flash('success', `Đã cập nhật và chốt phiếu ${phieu.maPhieu}.`);
        } else {
            req.flash('success', `Đã cập nhật phiếu nháp ${phieu.maPhieu}.`);
        }

        if (isApiRequest(req)) return res.json({ success: true, data: phieu });
        return res.redirect(`/kho/phieu-kho/${phieu.id}`);
    } catch (err) {
        if (err instanceof AppError) {
            if (isApiRequest(req)) return res.status(err.statusCode).json({ success: false, message: err.message });
            req.flash('error', err.message);
            return res.redirect(req.get('Referrer') || `/kho/phieu-kho/${req.params.id}/sua`);
        }
        return next(err);
    }
};

exports.destroy = async (req, res, next) => {
    try {
        await phieuKhoService.deletePhieuKho(req.params.id);
        req.flash('success', 'Đã xóa phiếu nháp.');
        if (isApiRequest(req)) return res.json({ success: true });
        return res.redirect('/kho/phieu-kho');
    } catch (err) {
        if (err instanceof AppError) {
            if (isApiRequest(req)) return res.status(err.statusCode).json({ success: false, message: err.message });
            req.flash('error', err.message);
            return res.redirect(`/kho/phieu-kho/${req.params.id}`);
        }
        return next(err);
    }
};

exports.chot = async (req, res, next) => {
    try {
        const serialsMap = req.body?.serials || {};
        const phieu = await phieuKhoService.chotPhieu(req.params.id, getUserId(req.user), serialsMap);
        req.flash('success', `Đã chốt phiếu ${phieu.maPhieu} và cập nhật tồn kho / Seri thành công.`);
        if (isApiRequest(req)) return res.json({ success: true, data: phieu });
        return res.redirect(`/kho/phieu-kho/${phieu.id}`);
    } catch (err) {
        if (err instanceof AppError) {
            if (isApiRequest(req)) return res.status(err.statusCode).json({ success: false, message: err.message });
            req.flash('error', err.message);
            return res.redirect(`/kho/phieu-kho/${req.params.id}`);
        }
        return next(err);
    }
};

exports.huy = async (req, res, next) => {
    try {
        const phieu = await phieuKhoService.huyPhieu(req.params.id, getUserId(req.user), req.body?.lyDo || '');
        req.flash('success', `Đã hủy phiếu ${phieu.maPhieu} và hoàn tác tồn kho an toàn.`);
        if (isApiRequest(req)) return res.json({ success: true, data: phieu });
        return res.redirect(`/kho/phieu-kho/${phieu.id}`);
    } catch (err) {
        if (err instanceof AppError) {
            if (isApiRequest(req)) return res.status(err.statusCode).json({ success: false, message: err.message });
            req.flash('error', err.message);
            return res.redirect(`/kho/phieu-kho/${req.params.id}`);
        }
        return next(err);
    }
};
