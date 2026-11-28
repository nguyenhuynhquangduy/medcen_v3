'use strict';

class AppError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
    }
}

/**
 * Chuyển số tiền sang đơn vị xu (integer) để tính toán chính xác, tránh sai số float.
 */
function toCents(value) {
    if (value === null || value === undefined || value === '') return 0;
    const num = Number(String(value).replace(/,/g, '').trim());
    if (!Number.isFinite(num)) {
        throw new AppError('Giá trị tiền tệ không hợp lệ.');
    }
    return Math.round(num * 100);
}

/**
 * Định dạng số xu thành số thập phân 2 chữ số (number).
 */
function fromCents(cents) {
    return Number((cents / 100).toFixed(2));
}

/**
 * Tính thành tiền = soLuong * donGia (chính xác theo xu).
 */
function calcThanhTien(soLuong, donGia) {
    const qty = parseInt(soLuong, 10);
    if (!Number.isInteger(qty) || qty <= 0) {
        throw new AppError('Số lượng phải là số nguyên dương.');
    }
    const unitCents = toCents(donGia);
    if (unitCents < 0) {
        throw new AppError('Đơn giá không được âm.');
    }
    return fromCents(qty * unitCents);
}

/**
 * Chuẩn hóa danh sách số Seri từ mảng hoặc chuỗi (phân tách bởi xuống dòng, dấu phẩy, chấm phẩy).
 */
function parseSerialList(raw) {
    if (!raw) return [];
    let items = [];
    if (Array.isArray(raw)) {
        items = raw;
    } else if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed) return [];
        if (trimmed.startsWith('[')) {
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) items = parsed;
            } catch {
                items = trimmed.split(/[\r\n,;]+/);
            }
        } else {
            items = trimmed.split(/[\r\n,;]+/);
        }
    }
    return items.map((s) => String(s || '').trim()).filter(Boolean);
}

module.exports = {
    AppError,
    toCents,
    fromCents,
    calcThanhTien,
    parseSerialList
};
