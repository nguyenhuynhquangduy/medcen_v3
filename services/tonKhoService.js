'use strict';

const { Op } = require('sequelize');
const ExcelJS = require('exceljs');
const moment = require('moment');
const db = require('../db/models');
const { parseSerialList } = require('./khoErrors');

const { TonKho, Kho, ThietBi, ThietBiSeri, PhieuKho, ChiTietPhieuKho, NhaCungCap, KhachHang } = db;

async function listTonKho({ khoId = '', thietBiId = '', q = '' } = {}) {
    const where = {};
    if (khoId) where.khoId = parseInt(khoId, 10);
    if (thietBiId) where.thietBiId = parseInt(thietBiId, 10);

    const thietBiWhere = {};
    if (q && q.trim()) {
        const kw = `%${q.trim()}%`;
        thietBiWhere[Op.or] = [{ maTB: { [Op.like]: kw } }, { tenTB: { [Op.like]: kw } }];
    }

    return TonKho.findAll({
        where,
        include: [
            { model: Kho, as: 'kho', attributes: ['id', 'maKho', 'tenKho'] },
            {
                model: ThietBi,
                as: 'thietBi',
                where: Object.keys(thietBiWhere).length ? thietBiWhere : undefined,
                attributes: ['id', 'maTB', 'tenTB', 'donViTinh', 'quanLySeri', 'donGiaNhapMacDinh', 'donGiaBanMacDinh']
            }
        ],
        order: [
            [{ model: Kho, as: 'kho' }, 'tenKho', 'ASC'],
            [{ model: ThietBi, as: 'thietBi' }, 'tenTB', 'ASC']
        ]
    });
}

async function getAvailableSeris({ khoId, thietBiId }) {
    if (!khoId || !thietBiId) return [];
    return ThietBiSeri.findAll({
        where: {
            khoHienTaiId: parseInt(khoId, 10),
            thietBiId: parseInt(thietBiId, 10),
            trangThai: 'TRONG_KHO'
        },
        attributes: ['id', 'soSeri', 'phieuNhapId', 'createdAt'],
        order: [['soSeri', 'ASC']]
    });
}

async function listSeris({ q = '', khoId = '', thietBiId = '', trangThai = '' } = {}) {
    const where = {};
    if (q && q.trim()) {
        where.soSeri = { [Op.like]: `%${q.trim()}%` };
    }
    if (khoId) where.khoHienTaiId = parseInt(khoId, 10);
    if (thietBiId) where.thietBiId = parseInt(thietBiId, 10);
    if (trangThai && ['TRONG_KHO', 'DA_XUAT_KHACH', 'DANG_CHUYEN_KHO', 'BAO_HANH'].includes(trangThai)) {
        where.trangThai = trangThai;
    }

    return ThietBiSeri.findAll({
        where,
        include: [
            { model: ThietBi, as: 'thietBi', attributes: ['id', 'maTB', 'tenTB', 'donViTinh'] },
            { model: Kho, as: 'khoHienTai', attributes: ['id', 'maKho', 'tenKho'] },
            { model: KhachHang, as: 'khachHang', attributes: ['id', 'maKH', 'tenKH', 'soDienThoai'] },
            {
                model: PhieuKho,
                as: 'phieuNhap',
                attributes: ['id', 'maPhieu', 'loaiPhieu', 'ngayChungTu', 'soHoaDon', 'ngayHoaDon'],
                include: [
                    { model: NhaCungCap, as: 'nhaCungCap', attributes: ['id', 'maNCC', 'tenNCC'] },
                    { model: Kho, as: 'khoDich', attributes: ['id', 'maKho', 'tenKho'] }
                ]
            },
            {
                model: PhieuKho,
                as: 'phieuXuat',
                attributes: ['id', 'maPhieu', 'loaiPhieu', 'ngayChungTu', 'soHoaDon', 'ngayHoaDon'],
                include: [{ model: KhachHang, as: 'khachHang', attributes: ['id', 'maKH', 'tenKH'] }]
            }
        ],
        order: [['id', 'DESC']],
        limit: 200
    });
}

async function getBaoCaoNhapXuatTon({ tuNgay, denNgay, khoId = '' } = {}) {
    const startDate = tuNgay || moment().startOf('month').format('YYYY-MM-DD');
    const endDate = denNgay || moment().endOf('month').format('YYYY-MM-DD');
    const targetKhoId = khoId ? parseInt(khoId, 10) : null;

    const thietBis = await ThietBi.findAll({ order: [['maTB', 'ASC']] });

    const chiTiets = await ChiTietPhieuKho.findAll({
        include: [
            {
                model: PhieuKho,
                as: 'phieuKho',
                where: {
                    trangThaiPhieu: 'DA_CHOT',
                    ngayChungTu: { [Op.lte]: endDate }
                },
                required: true
            }
        ]
    });

    const map = new Map();
    for (const tb of thietBis) {
        map.set(tb.id, {
            thietBiId: tb.id,
            maTB: tb.maTB,
            tenTB: tb.tenTB,
            donViTinh: tb.donViTinh,
            tonDau: 0,
            nhapTrongKy: 0,
            xuatTrongKy: 0,
            tonCuoi: 0
        });
    }

    for (const ct of chiTiets) {
        const row = map.get(ct.thietBiId);
        if (!row) continue;
        const p = ct.phieuKho;
        const qty = ct.soLuong || 0;
        const inPeriod = p.ngayChungTu >= startDate && p.ngayChungTu <= endDate;

        let deltaIn = 0;
        let deltaOut = 0;

        if (p.loaiPhieu === 'TON_DAU_KY' || p.loaiPhieu === 'NHAP_MUA') {
            if (!targetKhoId || p.khoDichId === targetKhoId) deltaIn = qty;
        } else if (p.loaiPhieu === 'XUAT_BAN') {
            if (!targetKhoId || p.khoNguonId === targetKhoId) deltaOut = qty;
        } else if (p.loaiPhieu === 'CHUYEN_KHO') {
            if (targetKhoId) {
                if (p.khoDichId === targetKhoId) deltaIn = qty;
                if (p.khoNguonId === targetKhoId) deltaOut = qty;
            }
            // Nếu xem toàn hệ thống (không lọc kho), chuyển kho nội bộ không làm thay đổi tổng tồn
        }

        if (p.ngayChungTu < startDate) {
            row.tonDau += deltaIn - deltaOut;
        } else if (inPeriod) {
            row.nhapTrongKy += deltaIn;
            row.xuatTrongKy += deltaOut;
        }
    }

    const rows = [];
    for (const r of map.values()) {
        r.tonCuoi = r.tonDau + r.nhapTrongKy - r.xuatTrongKy;
        if (r.tonDau !== 0 || r.nhapTrongKy !== 0 || r.xuatTrongKy !== 0 || r.tonCuoi !== 0) {
            rows.push(r);
        }
    }

    return { startDate, endDate, rows };
}

async function exportNhapXuatTonExcel({ tuNgay, denNgay, khoId = '' } = {}) {
    const { startDate, endDate, rows } = await getBaoCaoNhapXuatTon({ tuNgay, denNgay, khoId });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Nhap Xuat Ton');

    sheet.mergeCells('A1:H1');
    sheet.getCell('A1').value = `BÁO CÁO TỔNG HỢP NHẬP - XUẤT - TỒN (${moment(startDate).format('DD/MM/YYYY')} - ${moment(endDate).format('DD/MM/YYYY')})`;
    sheet.getCell('A1').font = { bold: true, size: 14 };
    sheet.getCell('A1').alignment = { horizontal: 'center' };

    sheet.addRow([]);
    const headerRow = sheet.addRow([
        'STT',
        'Mã thiết bị',
        'Tên thiết bị',
        'ĐVT',
        'Tồn đầu kỳ',
        'Nhập trong kỳ',
        'Xuất trong kỳ',
        'Tồn cuối kỳ'
    ]);
    headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B5718' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
        };
    });

    rows.forEach((r, idx) => {
        const row = sheet.addRow([
            idx + 1,
            r.maTB,
            r.tenTB,
            r.donViTinh,
            r.tonDau,
            r.nhapTrongKy,
            r.xuatTrongKy,
            r.tonCuoi
        ]);
        row.eachCell((cell, colNumber) => {
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
            if (colNumber >= 5) cell.numFmt = '#,##0';
        });
    });

    sheet.columns = [
        { width: 6 },
        { width: 16 },
        { width: 36 },
        { width: 10 },
        { width: 14 },
        { width: 14 },
        { width: 14 },
        { width: 14 }
    ];

    return workbook.xlsx.writeBuffer();
}

/**
 * Xuất bảng tổng hợp Nhập kho dạng ngang (Pivot):
 * STT | Số HĐ | Ngày HĐ | Tên NCC | [Các cột tên thiết bị tự động sinh] | Danh sách Số Seri | Hóa đơn | BBBG | Ghi chú
 */
async function exportPivotNhapKhoExcel({ tuNgay, denNgay, khoId = '' } = {}) {
    const startDate = tuNgay || moment().startOf('month').format('YYYY-MM-DD');
    const endDate = denNgay || moment().endOf('month').format('YYYY-MM-DD');

    const wherePhieu = {
        loaiPhieu: { [Op.in]: ['NHAP_MUA', 'TON_DAU_KY'] },
        trangThaiPhieu: 'DA_CHOT',
        ngayChungTu: { [Op.between]: [startDate, endDate] }
    };
    if (khoId) wherePhieu.khoDichId = parseInt(khoId, 10);

    const phieus = await PhieuKho.findAll({
        where: wherePhieu,
        include: [
            { model: NhaCungCap, as: 'nhaCungCap', attributes: ['id', 'tenNCC'] },
            {
                model: ChiTietPhieuKho,
                as: 'chiTiets',
                include: [{ model: ThietBi, as: 'thietBi', attributes: ['id', 'maTB', 'tenTB'] }]
            },
            {
                model: ThietBiSeri,
                as: 'seriNhaps',
                attributes: ['soSeri', 'thietBiId']
            }
        ],
        order: [['ngayChungTu', 'ASC'], ['id', 'ASC']]
    });

    // Tự động thu thập danh sách các thiết bị xuất hiện trong các phiếu nhập
    const equipMap = new Map();
    for (const p of phieus) {
        for (const ct of p.chiTiets || []) {
            if (ct.thietBi && !equipMap.has(ct.thietBi.id)) {
                equipMap.set(ct.thietBi.id, ct.thietBi.tenTB);
            }
        }
    }
    const equipList = Array.from(equipMap.entries()); // [[id, tenTB], ...]

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Tong hop Nhap kho Pivot');

    const totalCols = 8 + equipList.length;
    sheet.mergeCells(1, 1, 1, totalCols);
    sheet.getCell(1, 1).value = `BẢNG TỔNG HỢP NHẬP KHO (PIVOT) (${moment(startDate).format('DD/MM/YYYY')} - ${moment(endDate).format('DD/MM/YYYY')})`;
    sheet.getCell(1, 1).font = { bold: true, size: 14 };
    sheet.getCell(1, 1).alignment = { horizontal: 'center' };

    sheet.addRow([]);

    const headers = [
        'STT',
        'Số HĐ',
        'Ngày HĐ',
        'Tên NCC',
        ...equipList.map(([, tenTB]) => tenTB),
        'Danh sách Số Seri',
        'Hóa đơn',
        'BBBG',
        'Ghi chú'
    ];

    const headerRow = sheet.addRow(headers);
    headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B5718' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
        };
    });

    const docLabel = { DU: 'Đủ', THIEU: 'Thiếu', KHONG_CO: 'Không có' };

    phieus.forEach((p, idx) => {
        const qtyByEquip = new Map();
        const serialsFromDetail = [];
        for (const ct of p.chiTiets || []) {
            qtyByEquip.set(ct.thietBiId, (qtyByEquip.get(ct.thietBiId) || 0) + (ct.soLuong || 0));
            serialsFromDetail.push(...parseSerialList(ct.danhSachSeri));
        }

        const seriList =
            p.seriNhaps && p.seriNhaps.length > 0
                ? p.seriNhaps.map((s) => s.soSeri)
                : serialsFromDetail;

        const rowValues = [
            idx + 1,
            p.soHoaDon || p.maPhieu,
            p.ngayHoaDon ? moment(p.ngayHoaDon).format('DD/MM/YYYY') : moment(p.ngayChungTu).format('DD/MM/YYYY'),
            p.nhaCungCap ? p.nhaCungCap.tenNCC : p.loaiPhieu === 'TON_DAU_KY' ? 'Tồn đầu kỳ' : '',
            ...equipList.map(([tbId]) => qtyByEquip.get(tbId) || ''),
            seriList.join(', '),
            docLabel[p.trangThaiHoaDon] || p.trangThaiHoaDon,
            docLabel[p.trangThaiBBBG] || p.trangThaiBBBG,
            p.ghiChu || ''
        ];

        const row = sheet.addRow(rowValues);
        row.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
            cell.alignment = { vertical: 'top', wrapText: true };
        });
    });

    sheet.columns = headers.map((h, i) => {
        if (i === 0) return { width: 6 };
        if (i === 1) return { width: 16 };
        if (i === 2) return { width: 13 };
        if (i === 3) return { width: 28 };
        if (i >= 4 && i < 4 + equipList.length) return { width: 16 };
        if (i === 4 + equipList.length) return { width: 34 };
        return { width: 14 };
    });

    return workbook.xlsx.writeBuffer();
}

module.exports = {
    listTonKho,
    getAvailableSeris,
    listSeris,
    getBaoCaoNhapXuatTon,
    exportNhapXuatTonExcel,
    exportPivotNhapKhoExcel
};
