'use strict';

const HEADER_FIELDS = {
    nhap: [
        'soPhieu', 'ngayNhap', 'nhaCungCap', 'soHoaDon', 'soChungTu',
        'nguoiGiao', 'nguoiNhan', 'ghiChu'
    ],
    xuat: [
        'soPhieu', 'ngayXuat', 'loaiXuat', 'boPhanNhan', 'nguoiNhan',
        'nguoiXuat', 'lyDoXuat', 'ghiChu'
    ]
};

function cleanText(value) {
    if (value === undefined || value === null) return null;
    const text = String(value).trim();
    return text || null;
}

function validDateOnly(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseDetails(value) {
    let rows = value;
    if (typeof value === 'string') {
        try {
            rows = JSON.parse(value);
        } catch {
            throw Object.assign(new Error('Danh sách chi tiết không đúng định dạng JSON.'), { status: 400 });
        }
    }
    if (!Array.isArray(rows) || rows.length === 0) {
        throw Object.assign(new Error('Phiếu phải có ít nhất một dòng chi tiết.'), { status: 400 });
    }
    if (rows.length > 500) {
        throw Object.assign(new Error('Phiếu vượt quá 500 dòng chi tiết.'), { status: 400 });
    }
    return rows;
}

function validateDetails(value, type) {
    const rows = parseDetails(value).map((row, index) => {
        const danhMucHoaChatId = Number(row.danhMucHoaChatId);
        const hoatChatId = Number(row.hoatChatId);
        const detailId = row.id === undefined || row.id === null || row.id === ''
            ? null
            : Number(row.id);
        const soLuong = Number(row.soLuong);
        const donGia = type === 'nhap' ? Number(row.donGia || 0) : 0;
        const ngayMoNap = cleanText(row.ngayMoNap);
        if (!Number.isSafeInteger(danhMucHoaChatId) || danhMucHoaChatId <= 0) {
            throw Object.assign(new Error(`Dòng ${index + 1}: vui lòng chọn hoạt chất từ danh mục.`), { status: 400 });
        }
        if (type === 'xuat' && (!Number.isSafeInteger(hoatChatId) || hoatChatId <= 0)) {
            throw Object.assign(new Error(`Dòng ${index + 1}: vui lòng chọn đúng lô tồn kho.`), { status: 400 });
        }
        if (detailId !== null && (!Number.isSafeInteger(detailId) || detailId <= 0)) {
            throw Object.assign(new Error(`Dòng ${index + 1}: mã dòng chi tiết không hợp lệ.`), { status: 400 });
        }
        if (typeof row.tenHoaChat !== 'string' || row.tenHoaChat.trim().length === 0) {
            throw Object.assign(new Error(`Dòng ${index + 1}: tên hoạt chất không hợp lệ.`), { status: 400 });
        }
        if (!Number.isFinite(soLuong) || soLuong <= 0) {
            throw Object.assign(new Error(`Dòng ${index + 1}: số lượng phải lớn hơn 0.`), { status: 400 });
        }
        if (type === 'nhap' && (!Number.isFinite(donGia) || donGia < 0)) {
            throw Object.assign(new Error(`Dòng ${index + 1}: đơn giá không hợp lệ.`), { status: 400 });
        }
        if (type === 'nhap' && ngayMoNap && !validDateOnly(ngayMoNap)) {
            throw Object.assign(new Error(`Dòng ${index + 1}: ngày mở nắp không hợp lệ.`), { status: 400 });
        }
        return {
            ...(detailId ? { id: detailId } : {}),
            danhMucHoaChatId,
            tenHoaChat: row.tenHoaChat,
            ...(type === 'xuat' ? { hoatChatId } : {}),
            maSoTheKho: cleanText(row.maSoTheKho),
            casCode: cleanText(row.casCode),
            congThucHoaHoc: cleanText(row.congThucHoaHoc),
            maHoaChat: cleanText(row.maHoaChat),
            soLo: cleanText(row.soLo) || '',
            quyCach: cleanText(row.quyCach) || '',
            soKiemSoat: cleanText(row.soKiemSoat),
            hanDung: cleanText(row.hanDung),
            donViTinh: cleanText(row.donViTinh),
            soLuong,
            ...(type === 'nhap' ? {
                donGia,
                thanhTien: Number((soLuong * donGia).toFixed(4)),
                viTriLuuTru: cleanText(row.viTriLuuTru),
                ngayMoNap,
                ghiChu: cleanText(row.ghiChu),
                nsx: cleanText(row.nsx),
                phanLoai: cleanText(row.phanLoai)
            } : {
                viTriLuuTru: cleanText(row.viTriLuuTru),
                ghiChu: cleanText(row.ghiChu),
                ngayMoNap: cleanText(row.ngayMoNap)
            })
        };
    });
    return rows;
}

function validateHeader(body, type, options = {}) {
    const allowed = HEADER_FIELDS[type];
    const values = {};
    for (const field of allowed) values[field] = cleanText(body[field]);
    if (!values.soPhieu && !options.allowMissingNumber) {
        throw Object.assign(new Error('Vui lòng nhập số phiếu.'), { status: 400 });
    }
    if (values.soPhieu && values.soPhieu.length > 50) {
        throw Object.assign(new Error('Số phiếu không được vượt quá 50 ký tự.'), { status: 400 });
    }
    const dateField = type === 'nhap' ? 'ngayNhap' : 'ngayXuat';
    if (!validDateOnly(values[dateField])) {
        throw Object.assign(new Error('Ngày phiếu không hợp lệ (định dạng YYYY-MM-DD).'), { status: 400 });
    }
    return values;
}

module.exports = { cleanText, validDateOnly, validateDetails, validateHeader };
