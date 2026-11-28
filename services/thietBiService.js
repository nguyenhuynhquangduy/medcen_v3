'use strict';

const { Op } = require('sequelize');
const db = require('../db/models');
const { AppError, toCents, fromCents } = require('./khoErrors');

const { Kho, NhaCungCap, KhachHang, ThietBi, LichSuDonGia, TepDinhKemKho, taikhoan, sequelize } = db;

function parseBool(val, defaultVal = true) {
    if (val === undefined || val === null || val === '') return defaultVal;
    if (typeof val === 'boolean') return val;
    const s = String(val).trim().toLowerCase();
    return s === 'true' || s === '1' || s === 'on' || s === 'yes';
}

/* ==================== KHO ==================== */
async function listKhos({ q = '', trangThai = '' } = {}) {
    const where = {};
    if (q && q.trim()) {
        const kw = `%${q.trim()}%`;
        where[Op.or] = [{ maKho: { [Op.like]: kw } }, { tenKho: { [Op.like]: kw } }, { diaChi: { [Op.like]: kw } }];
    }
    if (trangThai !== '') {
        where.trangThai = parseBool(trangThai);
    }
    return Kho.findAll({ where, order: [['id', 'DESC']] });
}

async function createKho(data) {
    const maKho = String(data.maKho || '').trim();
    const tenKho = String(data.tenKho || '').trim();
    if (!maKho || !tenKho) throw new AppError('Mã kho và Tên kho là bắt buộc.');
    const exists = await Kho.findOne({ where: { maKho } });
    if (exists) throw new AppError(`Mã kho "${maKho}" đã tồn tại.`);
    return Kho.create({
        maKho,
        tenKho,
        diaChi: data.diaChi ? String(data.diaChi).trim() : null,
        trangThai: parseBool(data.trangThai, true)
    });
}

async function updateKho(id, data) {
    const kho = await Kho.findByPk(id);
    if (!kho) throw new AppError('Không tìm thấy kho.', 404);
    const maKho = String(data.maKho || '').trim();
    const tenKho = String(data.tenKho || '').trim();
    if (!maKho || !tenKho) throw new AppError('Mã kho và Tên kho là bắt buộc.');
    const dup = await Kho.findOne({ where: { maKho, id: { [Op.ne]: id } } });
    if (dup) throw new AppError(`Mã kho "${maKho}" đã tồn tại.`);
    await kho.update({
        maKho,
        tenKho,
        diaChi: data.diaChi ? String(data.diaChi).trim() : null,
        trangThai: parseBool(data.trangThai, true)
    });
    return kho;
}

async function deleteKho(id) {
    const kho = await Kho.findByPk(id);
    if (!kho) throw new AppError('Không tìm thấy kho.', 404);
    try {
        await kho.destroy();
    } catch {
        throw new AppError('Không thể xóa kho vì đang có dữ liệu tồn kho hoặc phiếu kho liên quan.');
    }
}

/* ==================== NHÀ CUNG CẤP ==================== */
async function listNhaCungCaps({ q = '' } = {}) {
    const where = {};
    if (q && q.trim()) {
        const kw = `%${q.trim()}%`;
        where[Op.or] = [
            { maNCC: { [Op.like]: kw } },
            { tenNCC: { [Op.like]: kw } },
            { maSoThue: { [Op.like]: kw } }
        ];
    }
    return NhaCungCap.findAll({ where, order: [['id', 'DESC']] });
}

async function createNhaCungCap(data) {
    const maNCC = String(data.maNCC || '').trim();
    const tenNCC = String(data.tenNCC || '').trim();
    if (!maNCC || !tenNCC) throw new AppError('Mã NCC và Tên NCC là bắt buộc.');
    const exists = await NhaCungCap.findOne({ where: { maNCC } });
    if (exists) throw new AppError(`Mã NCC "${maNCC}" đã tồn tại.`);
    return NhaCungCap.create({
        maNCC,
        tenNCC,
        maSoThue: data.maSoThue ? String(data.maSoThue).trim() : null,
        soDienThoai: data.soDienThoai ? String(data.soDienThoai).trim() : null,
        diaChi: data.diaChi ? String(data.diaChi).trim() : null,
        trangThai: parseBool(data.trangThai, true)
    });
}

async function updateNhaCungCap(id, data) {
    const ncc = await NhaCungCap.findByPk(id);
    if (!ncc) throw new AppError('Không tìm thấy nhà cung cấp.', 404);
    const maNCC = String(data.maNCC || '').trim();
    const tenNCC = String(data.tenNCC || '').trim();
    if (!maNCC || !tenNCC) throw new AppError('Mã NCC và Tên NCC là bắt buộc.');
    const dup = await NhaCungCap.findOne({ where: { maNCC, id: { [Op.ne]: id } } });
    if (dup) throw new AppError(`Mã NCC "${maNCC}" đã tồn tại.`);
    await ncc.update({
        maNCC,
        tenNCC,
        maSoThue: data.maSoThue ? String(data.maSoThue).trim() : null,
        soDienThoai: data.soDienThoai ? String(data.soDienThoai).trim() : null,
        diaChi: data.diaChi ? String(data.diaChi).trim() : null,
        trangThai: parseBool(data.trangThai, true)
    });
    return ncc;
}

async function deleteNhaCungCap(id) {
    const ncc = await NhaCungCap.findByPk(id);
    if (!ncc) throw new AppError('Không tìm thấy nhà cung cấp.', 404);
    try {
        await ncc.destroy();
    } catch {
        throw new AppError('Không thể xóa nhà cung cấp vì đã phát sinh phiếu kho.');
    }
}

/* ==================== KHÁCH HÀNG ==================== */
async function listKhachHangs({ q = '' } = {}) {
    const where = {};
    if (q && q.trim()) {
        const kw = `%${q.trim()}%`;
        where[Op.or] = [{ maKH: { [Op.like]: kw } }, { tenKH: { [Op.like]: kw } }, { soDienThoai: { [Op.like]: kw } }];
    }
    return KhachHang.findAll({ where, order: [['id', 'DESC']] });
}

async function createKhachHang(data) {
    const maKH = String(data.maKH || '').trim();
    const tenKH = String(data.tenKH || '').trim();
    if (!maKH || !tenKH) throw new AppError('Mã khách hàng và Tên khách hàng là bắt buộc.');
    const exists = await KhachHang.findOne({ where: { maKH } });
    if (exists) throw new AppError(`Mã khách hàng "${maKH}" đã tồn tại.`);
    return KhachHang.create({
        maKH,
        tenKH,
        soDienThoai: data.soDienThoai ? String(data.soDienThoai).trim() : null,
        diaChi: data.diaChi ? String(data.diaChi).trim() : null,
        trangThai: parseBool(data.trangThai, true)
    });
}

async function updateKhachHang(id, data) {
    const kh = await KhachHang.findByPk(id);
    if (!kh) throw new AppError('Không tìm thấy khách hàng.', 404);
    const maKH = String(data.maKH || '').trim();
    const tenKH = String(data.tenKH || '').trim();
    if (!maKH || !tenKH) throw new AppError('Mã khách hàng và Tên khách hàng là bắt buộc.');
    const dup = await KhachHang.findOne({ where: { maKH, id: { [Op.ne]: id } } });
    if (dup) throw new AppError(`Mã khách hàng "${maKH}" đã tồn tại.`);
    await kh.update({
        maKH,
        tenKH,
        soDienThoai: data.soDienThoai ? String(data.soDienThoai).trim() : null,
        diaChi: data.diaChi ? String(data.diaChi).trim() : null,
        trangThai: parseBool(data.trangThai, true)
    });
    return kh;
}

async function deleteKhachHang(id) {
    const kh = await KhachHang.findByPk(id);
    if (!kh) throw new AppError('Không tìm thấy khách hàng.', 404);
    try {
        await kh.destroy();
    } catch {
        throw new AppError('Không thể xóa khách hàng vì đã phát sinh phiếu kho.');
    }
}

/* ==================== THIẾT BỊ & LỊCH SỬ ĐƠN GIÁ ==================== */
async function listThietBis({ q = '', quanLySeri = '' } = {}) {
    const where = {};
    if (q && q.trim()) {
        const kw = `%${q.trim()}%`;
        where[Op.or] = [{ maTB: { [Op.like]: kw } }, { tenTB: { [Op.like]: kw } }];
    }
    if (quanLySeri !== '') {
        where.quanLySeri = parseBool(quanLySeri);
    }
    return ThietBi.findAll({ where, order: [['id', 'DESC']] });
}

async function getThietBiDetail(id) {
    const tb = await ThietBi.findByPk(id, {
        include: [
            {
                model: LichSuDonGia,
                as: 'lichSuDonGias',
                include: [{ model: taikhoan, as: 'nguoiSua', attributes: ['MATK', 'username', 'fullname'] }],
                order: [['ngayApDung', 'DESC'], ['id', 'DESC']]
            },
            {
                model: TepDinhKemKho,
                as: 'tepDinhKems',
                include: [{ model: taikhoan, as: 'nguoiTaiLen', attributes: ['MATK', 'username', 'fullname'] }]
            }
        ],
        order: [[{ model: LichSuDonGia, as: 'lichSuDonGias' }, 'id', 'DESC']]
    });
    if (!tb) throw new AppError('Không tìm thấy thiết bị.', 404);
    return tb;
}

async function createThietBi(data, userId) {
    const maTB = String(data.maTB || '').trim();
    const tenTB = String(data.tenTB || '').trim();
    if (!maTB || !tenTB) throw new AppError('Mã thiết bị và Tên thiết bị là bắt buộc.');
    const exists = await ThietBi.findOne({ where: { maTB } });
    if (exists) throw new AppError(`Mã thiết bị "${maTB}" đã tồn tại.`);

    const giaNhap = fromCents(toCents(data.donGiaNhapMacDinh || 0));
    const giaBan = fromCents(toCents(data.donGiaBanMacDinh || 0));
    if (giaNhap < 0 || giaBan < 0) throw new AppError('Đơn giá không được âm.');

    return sequelize.transaction(async (transaction) => {
        const tb = await ThietBi.create(
            {
                maTB,
                tenTB,
                donViTinh: String(data.donViTinh || 'Cái').trim() || 'Cái',
                quanLySeri: parseBool(data.quanLySeri, false),
                donGiaNhapMacDinh: giaNhap,
                donGiaBanMacDinh: giaBan,
                moTa: data.moTa ? String(data.moTa).trim() : null,
                trangThai: parseBool(data.trangThai, true)
            },
            { transaction }
        );

        const now = new Date();
        if (giaNhap > 0) {
            await LichSuDonGia.create(
                {
                    thietBiId: tb.id,
                    loaiGia: 'NHAP',
                    giaCu: 0,
                    giaMoi: giaNhap,
                    ngayApDung: now,
                    nguoiSuaId: userId || null,
                    lyDo: 'Khởi tạo đơn giá nhập ban đầu'
                },
                { transaction }
            );
        }
        if (giaBan > 0) {
            await LichSuDonGia.create(
                {
                    thietBiId: tb.id,
                    loaiGia: 'BAN',
                    giaCu: 0,
                    giaMoi: giaBan,
                    ngayApDung: now,
                    nguoiSuaId: userId || null,
                    lyDo: 'Khởi tạo đơn giá bán ban đầu'
                },
                { transaction }
            );
        }
        return tb;
    });
}

async function updateThietBi(id, data, userId) {
    const maTB = String(data.maTB || '').trim();
    const tenTB = String(data.tenTB || '').trim();
    if (!maTB || !tenTB) throw new AppError('Mã thiết bị và Tên thiết bị là bắt buộc.');

    const newNhapCents = toCents(data.donGiaNhapMacDinh ?? 0);
    const newBanCents = toCents(data.donGiaBanMacDinh ?? 0);
    if (newNhapCents < 0 || newBanCents < 0) throw new AppError('Đơn giá không được âm.');

    return sequelize.transaction(async (transaction) => {
        const tb = await ThietBi.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!tb) throw new AppError('Không tìm thấy thiết bị.', 404);

        const dup = await ThietBi.findOne({ where: { maTB, id: { [Op.ne]: id } }, transaction });
        if (dup) throw new AppError(`Mã thiết bị "${maTB}" đã tồn tại.`);

        const oldNhapCents = toCents(tb.donGiaNhapMacDinh);
        const oldBanCents = toCents(tb.donGiaBanMacDinh);
        const lyDo = data.lyDo ? String(data.lyDo).trim() : 'Cập nhật đơn giá danh mục';
        const now = new Date();

        if (newNhapCents !== oldNhapCents) {
            await LichSuDonGia.create(
                {
                    thietBiId: tb.id,
                    loaiGia: 'NHAP',
                    giaCu: fromCents(oldNhapCents),
                    giaMoi: fromCents(newNhapCents),
                    ngayApDung: now,
                    nguoiSuaId: userId || null,
                    lyDo
                },
                { transaction }
            );
        }

        if (newBanCents !== oldBanCents) {
            await LichSuDonGia.create(
                {
                    thietBiId: tb.id,
                    loaiGia: 'BAN',
                    giaCu: fromCents(oldBanCents),
                    giaMoi: fromCents(newBanCents),
                    ngayApDung: now,
                    nguoiSuaId: userId || null,
                    lyDo
                },
                { transaction }
            );
        }

        await tb.update(
            {
                maTB,
                tenTB,
                donViTinh: String(data.donViTinh || 'Cái').trim() || 'Cái',
                quanLySeri: parseBool(data.quanLySeri, false),
                donGiaNhapMacDinh: fromCents(newNhapCents),
                donGiaBanMacDinh: fromCents(newBanCents),
                moTa: data.moTa ? String(data.moTa).trim() : null,
                trangThai: parseBool(data.trangThai, true)
            },
            { transaction }
        );

        return tb;
    });
}

async function deleteThietBi(id) {
    const tb = await ThietBi.findByPk(id);
    if (!tb) throw new AppError('Không tìm thấy thiết bị.', 404);
    try {
        await tb.destroy();
    } catch {
        throw new AppError('Không thể xóa thiết bị vì đã có phát sinh phiếu kho hoặc tồn kho.');
    }
}

module.exports = {
    listKhos,
    createKho,
    updateKho,
    deleteKho,
    listNhaCungCaps,
    createNhaCungCap,
    updateNhaCungCap,
    deleteNhaCungCap,
    listKhachHangs,
    createKhachHang,
    updateKhachHang,
    deleteKhachHang,
    listThietBis,
    getThietBiDetail,
    createThietBi,
    updateThietBi,
    deleteThietBi
};
