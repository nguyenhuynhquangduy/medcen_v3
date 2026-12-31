'use strict';

const fs = require('node:fs');
const path = require('node:path');
const ExcelJS = require('exceljs');
const service = require('../services/qcChemical.service');
const uploadStorage = require('../services/uploadStorage.service');
const { hasPermission } = require('../middleware/auth');

function sendError(res, error) {
    const status = error.status || (error.name === 'SequelizeUniqueConstraintError' ? 409 : 500);
    return res.status(status).json({
        success: false,
        message: status >= 500 ? 'Đã xảy ra lỗi khi xử lý nghiệp vụ kho hóa chất.' : error.message,
        ...(status >= 500 && process.env.NODE_ENV !== 'production' ? { detail: error.message } : {})
    });
}

function asyncHandler(handler) {
    return async (req, res) => {
        try {
            const data = await handler(req);
            return res.json({ success: true, data });
        } catch (error) {
            return sendError(res, error);
        }
    };
}

function wrapAtWordCount(value, wordLimit = 30) {
    if (typeof value !== 'string' || !value.trim()) return value;
    const words = value.trim().split(/\s+/);
    const lines = [];
    for (let index = 0; index < words.length; index += wordLimit) {
        lines.push(words.slice(index, index + wordLimit).join(' '));
    }
    return lines.join('\n');
}

function longestLineLength(value) {
    return String(value === undefined || value === null ? '' : value)
        .split(/\r?\n/)
        .reduce((max, line) => Math.max(max, line.length), 0);
}

function voucherHandlers(type) {
    return {
        list: asyncHandler((req) => service.listVouchers(type, req.query)),
        show: asyncHandler((req) => service.getVoucher(type, req.params.id)),
        create: asyncHandler((req) => service.createVoucher(type, req.body, req.files, req.user)),
        update: asyncHandler((req) => service.updateVoucher(type, req.params.id, req.body, req.files, req.user)),
        post: asyncHandler((req) => service.postVoucher(type, req.params.id, req.body, req.user)),
        cancel: asyncHandler((req) => service.cancelVoucher(type, req.params.id, req.user))
    };
}

const page = (view, title) => (req, res) => res.render(view, {
    title: `${title} - MEDCEN`,
    csrfToken: res.locals.csrfToken,
    canCreate: hasPermission(req.user, 'QC_KHO_HOACHAT', 'create'),
    canUpdate: hasPermission(req.user, 'QC_KHO_HOACHAT', 'update')
});

module.exports = {
    stock: {
        list: asyncHandler((req) => service.listStock(req.query)),
        show: asyncHandler((req) => service.getStock(req.params.id)),
        async export(req, res) {
            try {
                const records = await service.exportStock(req.query);
                const workbook = new ExcelJS.Workbook();
                workbook.creator = 'MEDCEN';
                workbook.created = new Date();
                const sheet = workbook.addWorksheet('Kho hóa chất', {
                    views: [{ state: 'frozen', ySplit: 1 }]
                });
                const columns = [
                    { header: 'ID', key: 'id' },
                    { header: 'Tên hóa chất', key: 'tenHoaChat' },
                    { header: 'Công thức', key: 'congThucHoaHoc' },
                    { header: 'Mã thẻ kho', key: 'maSoTheKho' },
                    { header: 'CAS', key: 'casCode' },
                    { header: 'Số lô', key: 'soLo' },
                    { header: 'Số kiểm soát', key: 'soKiemSoat' },
                    { header: 'Mã hóa chất', key: 'maHoaChat' },
                    { header: 'Nhà sản xuất', key: 'nsx' },
                    { header: 'ĐVT', key: 'donViTinh' },
                    { header: 'Quy cách', key: 'quyCach' },
                    { header: 'Hạn dùng', key: 'hanDung' },
                    { header: 'Ngày nhận', key: 'ngayNhan' },
                    { header: 'Số lượng nhập kho', key: 'soLuongNhapKho' },
                    { header: 'Tồn kho', key: 'tonKho' },
                    { header: 'Ngày mở nắp', key: 'ngayMoNap' },
                    { header: 'Phân loại', key: 'phanLoai' },
                    { header: 'Vị trí lưu trữ', key: 'viTriLuuTru' },
                    { header: 'Ghi chú', key: 'ghiChu' },
                    { header: 'Người sửa cuối', key: 'nguoiChinhSuaCuoi' },
                    { header: 'Trạng thái', key: 'trangThai' },
                    { header: 'Chứng từ', key: 'chungTu' }
                ];
                const noWrapColumns = new Set([
                    'id', 'congThucHoaHoc', 'maSoTheKho', 'casCode', 'soLo', 'soKiemSoat',
                    'maHoaChat', 'donViTinh', 'hanDung', 'ngayNhan', 'soLuongNhapKho', 'tonKho', 'ngayMoNap'
                ]);
                sheet.columns = columns;
                sheet.getRow(1).height = 30;
                sheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
                sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF198754' } };
                sheet.autoFilter = { from: 'A1', to: 'V1' };
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const expiryCutoff = new Date(today);
                expiryCutoff.setDate(expiryCutoff.getDate() + 90);
                records.forEach((instance) => {
                    const record = instance.toJSON();
                    const files = [
                        ...(record.chiTietNhap || []),
                        ...(record.chiTietXuat || [])
                    ].flatMap((detail) => service.FILE_FIELDS.map((field) => detail[field]).filter(Boolean));
                    const statuses = [Number(record.tonKho) > 0 ? 'Còn tồn' : 'Hết tồn'];
                    if (record.hanDung) {
                        const expiry = new Date(`${record.hanDung}T00:00:00`);
                        if (!Number.isNaN(expiry.getTime()) && expiry < today) statuses.push('Hết hạn');
                        else if (!Number.isNaN(expiry.getTime()) && expiry <= expiryCutoff) statuses.push('Sắp hết hạn');
                    }
                    const rowValues = {
                        ...record,
                        trangThai: statuses.join(' · '),
                        chungTu: [...new Set(files)].join('; ')
                    };
                    columns.forEach(({ key }) => {
                        if (!noWrapColumns.has(key)) rowValues[key] = wrapAtWordCount(rowValues[key]);
                    });
                    const row = sheet.addRow(rowValues);
                    row.eachCell((cell, columnNumber) => {
                        cell.alignment = {
                            vertical: 'top',
                            wrapText: !noWrapColumns.has(columns[columnNumber - 1].key)
                        };
                    });
                });
                columns.forEach((column, index) => {
                    let longest = column.header.length;
                    sheet.eachRow((row) => {
                        longest = Math.max(longest, longestLineLength(row.getCell(index + 1).value));
                    });
                    sheet.getColumn(index + 1).width = Math.min(255, Math.max(10, longest + 4));
                });
                const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
                res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                res.setHeader('Content-Disposition', `attachment; filename="qc-chemical-stock-${timestamp}.xlsx"`);
                await workbook.xlsx.write(res);
                return res.end();
            } catch (error) {
                return sendError(res, error);
            }
        }
    },
    catalog: {
        chemicals: asyncHandler((req) => service.listChemicalCatalog(req.query)),
        packages: asyncHandler((req) => service.listPackageCatalog(req.query))
    },
    files: {
        download(req, res) {
            const relativePath = String(req.query.path || '').replace(/\\/g, '/');
            if (!/^uploads\/qc\/(nhap|xuat|hoachat)\/[A-Za-z0-9._-]+$/.test(relativePath)) {
                return res.status(400).json({ success: false, message: 'Đường dẫn chứng từ không hợp lệ.' });
            }
            const fullPath = uploadStorage.resolveStoredPath(relativePath);
            const allowedRoots = uploadStorage.getUploadRootDirs()
                .map((root) => path.resolve(root, 'qc'));
            const isAllowedPath = allowedRoots.some((root) => {
                const relative = path.relative(root, fullPath);
                return relative && relative !== '..' &&
                    !relative.startsWith(`..${path.sep}`) &&
                    !path.isAbsolute(relative);
            });
            if (!isAllowedPath || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
                return res.status(404).json({ success: false, message: 'Không tìm thấy tệp chứng từ.' });
            }
            return res.sendFile(fullPath, { dotfiles: 'deny' }, (error) => {
                if (error && !res.headersSent) sendError(res, error);
            });
        }
    },
    inbound: voucherHandlers('nhap'),
    outbound: voucherHandlers('xuat'),
    pages: {
        stock: page('pages/qc/kho-hoachat', 'Kho hóa chất QC'),
        inbound: page('pages/qc/quan-ly-phieu-nhap', 'Quản lý phiếu nhập hóa chất'),
        inboundForm: page('pages/qc/phieu-nhap', 'Phiếu nhập hóa chất'),
        outbound: page('pages/qc/quan-ly-phieu-xuat', 'Quản lý phiếu xuất hóa chất'),
        outboundForm: page('pages/qc/phieu-xuat', 'Phiếu xuất hóa chất')
    }
};
