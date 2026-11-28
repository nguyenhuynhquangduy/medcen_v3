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

    // Tính giá nhập bình quân & map giá nhập theo (phieuKhoId, thietBiId) để tính tiền vốn chính xác
    const importPriceByPhieuItem = new Map();
    const importStatsByEquip = new Map();
    const xuatPhieuIdsInPeriod = new Set();

    for (const ct of chiTiets) {
        const p = ct.phieuKho;
        const qty = Number(ct.soLuong || 0);
        const donGia = Number(ct.donGia || 0);
        const thanhTien = Number(ct.thanhTien || 0) || qty * donGia;

        if (p.loaiPhieu === 'TON_DAU_KY' || p.loaiPhieu === 'NHAP_MUA') {
            importPriceByPhieuItem.set(`${p.id}:${ct.thietBiId}`, qty > 0 ? thanhTien / qty : donGia);
            const stat = importStatsByEquip.get(ct.thietBiId) || { qty: 0, amount: 0 };
            stat.qty += qty;
            stat.amount += thanhTien;
            importStatsByEquip.set(ct.thietBiId, stat);
        } else if (p.loaiPhieu === 'XUAT_BAN' && p.ngayChungTu >= startDate && p.ngayChungTu <= endDate) {
            if (!targetKhoId || p.khoNguonId === targetKhoId) {
                xuatPhieuIdsInPeriod.add(p.id);
            }
        }
    }

    // Lấy giá vốn từng số Seri đã xuất trong kỳ (nếu thiết bị quản lý theo Seri)
    const seriCostByPhieuEquip = new Map();
    if (xuatPhieuIdsInPeriod.size > 0) {
        const exportedSeris = await ThietBiSeri.findAll({
            where: { phieuXuatId: { [Op.in]: Array.from(xuatPhieuIdsInPeriod) } },
            attributes: ['phieuXuatId', 'thietBiId', 'phieuNhapId']
        });
        for (const s of exportedSeris) {
            const key = `${s.phieuXuatId}:${s.thietBiId}`;
            if (!seriCostByPhieuEquip.has(key)) seriCostByPhieuEquip.set(key, []);
            seriCostByPhieuEquip.get(key).push(s.phieuNhapId);
        }
    }

    const thietBiMap = new Map();
    const map = new Map();
    for (const tb of thietBis) {
        thietBiMap.set(tb.id, tb);
        map.set(tb.id, {
            thietBiId: tb.id,
            maTB: tb.maTB,
            tenTB: tb.tenTB,
            donViTinh: tb.donViTinh,
            tonDau: 0,
            nhapTrongKy: 0,
            tienNhapTrongKy: 0,
            xuatTrongKy: 0,
            tienVonXuatTrongKy: 0,
            tienBanXuatTrongKy: 0,
            tonCuoi: 0
        });
    }

    const getAvgCost = (thietBiId) => {
        const stat = importStatsByEquip.get(thietBiId);
        if (stat && stat.qty > 0 && stat.amount > 0) {
            return stat.amount / stat.qty;
        }
        const tb = thietBiMap.get(thietBiId);
        return tb ? Number(tb.donGiaNhapMacDinh || 0) : 0;
    };

    for (const ct of chiTiets) {
        const row = map.get(ct.thietBiId);
        if (!row) continue;
        const p = ct.phieuKho;
        const qty = Number(ct.soLuong || 0);
        const donGia = Number(ct.donGia || 0);
        const thanhTien = Number(ct.thanhTien || 0) || qty * donGia;
        const inPeriod = p.ngayChungTu >= startDate && p.ngayChungTu <= endDate;

        let deltaIn = 0;
        let deltaOut = 0;
        let amountIn = 0;
        let amountCostOut = 0;
        let amountSaleOut = 0;

        if (p.loaiPhieu === 'TON_DAU_KY' || p.loaiPhieu === 'NHAP_MUA') {
            if (!targetKhoId || p.khoDichId === targetKhoId) {
                deltaIn = qty;
                amountIn = thanhTien;
            }
        } else if (p.loaiPhieu === 'XUAT_BAN') {
            if (!targetKhoId || p.khoNguonId === targetKhoId) {
                deltaOut = qty;
                amountSaleOut = thanhTien;
                if (inPeriod) {
                    const avgCost = getAvgCost(ct.thietBiId);
                    const seriNhapIds = seriCostByPhieuEquip.get(`${p.id}:${ct.thietBiId}`);
                    if (seriNhapIds && seriNhapIds.length > 0) {
                        for (const phieuNhapId of seriNhapIds) {
                            const unitCost = phieuNhapId
                                ? importPriceByPhieuItem.get(`${phieuNhapId}:${ct.thietBiId}`)
                                : undefined;
                            amountCostOut += unitCost !== undefined ? unitCost : avgCost;
                        }
                        if (seriNhapIds.length < qty) {
                            amountCostOut += (qty - seriNhapIds.length) * avgCost;
                        }
                    } else {
                        amountCostOut = qty * avgCost;
                    }
                }
            }
        } else if (p.loaiPhieu === 'CHUYEN_KHO') {
            if (targetKhoId) {
                const avgCost = getAvgCost(ct.thietBiId);
                if (p.khoDichId === targetKhoId) {
                    deltaIn = qty;
                    amountIn = thanhTien > 0 ? thanhTien : qty * avgCost;
                }
                if (p.khoNguonId === targetKhoId) {
                    deltaOut = qty;
                    amountCostOut = thanhTien > 0 ? thanhTien : qty * avgCost;
                }
            }
            // Nếu xem toàn hệ thống (không lọc kho), chuyển kho nội bộ không làm thay đổi tổng tồn
        }

        if (p.ngayChungTu < startDate) {
            row.tonDau += deltaIn - deltaOut;
        } else if (inPeriod) {
            row.nhapTrongKy += deltaIn;
            row.tienNhapTrongKy += Math.round(amountIn);
            row.xuatTrongKy += deltaOut;
            row.tienVonXuatTrongKy += Math.round(amountCostOut);
            row.tienBanXuatTrongKy += Math.round(amountSaleOut);
        }
    }

    const rows = [];
    const totals = {
        tonDau: 0,
        nhapTrongKy: 0,
        tienNhapTrongKy: 0,
        xuatTrongKy: 0,
        tienVonXuatTrongKy: 0,
        tienBanXuatTrongKy: 0,
        tonCuoi: 0
    };

    for (const r of map.values()) {
        r.tonCuoi = r.tonDau + r.nhapTrongKy - r.xuatTrongKy;
        if (r.tonDau !== 0 || r.nhapTrongKy !== 0 || r.xuatTrongKy !== 0 || r.tonCuoi !== 0) {
            rows.push(r);
            totals.tonDau += r.tonDau;
            totals.nhapTrongKy += r.nhapTrongKy;
            totals.tienNhapTrongKy += r.tienNhapTrongKy;
            totals.xuatTrongKy += r.xuatTrongKy;
            totals.tienVonXuatTrongKy += r.tienVonXuatTrongKy;
            totals.tienBanXuatTrongKy += r.tienBanXuatTrongKy;
            totals.tonCuoi += r.tonCuoi;
        }
    }

    return { startDate, endDate, rows, totals };
}

async function exportNhapXuatTonExcel({ tuNgay, denNgay, khoId = '' } = {}) {
    const { startDate, endDate, rows, totals } = await getBaoCaoNhapXuatTon({ tuNgay, denNgay, khoId });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Nhap Xuat Ton');

    sheet.mergeCells('A1:K1');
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
        'SL Nhập',
        'Tiền nhập (VNĐ)',
        'SL Xuất',
        'Tiền vốn xuất (VNĐ)',
        'Tiền bán xuất (VNĐ)',
        'Tồn cuối kỳ'
    ]);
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

    rows.forEach((r, idx) => {
        const row = sheet.addRow([
            idx + 1,
            r.maTB,
            r.tenTB,
            r.donViTinh,
            r.tonDau,
            r.nhapTrongKy,
            r.tienNhapTrongKy,
            r.xuatTrongKy,
            r.tienVonXuatTrongKy,
            r.tienBanXuatTrongKy,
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

    const totalRow = sheet.addRow([
        '',
        '',
        'TỔNG CỘNG',
        '',
        totals.tonDau,
        totals.nhapTrongKy,
        totals.tienNhapTrongKy,
        totals.xuatTrongKy,
        totals.tienVonXuatTrongKy,
        totals.tienBanXuatTrongKy,
        totals.tonCuoi
    ]);
    totalRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'double' },
            right: { style: 'thin' }
        };
        if (colNumber >= 5) cell.numFmt = '#,##0';
    });

    sheet.columns = [
        { width: 6 },
        { width: 16 },
        { width: 34 },
        { width: 10 },
        { width: 13 },
        { width: 12 },
        { width: 18 },
        { width: 12 },
        { width: 20 },
        { width: 20 },
        { width: 13 }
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
