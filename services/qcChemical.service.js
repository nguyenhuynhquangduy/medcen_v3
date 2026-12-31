'use strict';

const { Op } = require('sequelize');
const db = require('../db/models');
const { validDateOnly, validateDetails, validateHeader } = require('../validators/qcChemical.validator');
const path = require('node:path');

const FILE_FIELDS = Array.from({ length: 5 }, (_, index) => `fileChungTu${index + 1}`);

function httpError(message, status = 400) {
    return Object.assign(new Error(message), { status });
}

function actorName(user) {
    const username = user && typeof user.username === 'string' ? user.username.trim() : '';
    if (!username) throw httpError('Không xác định được tài khoản thực hiện thao tác.', 401);
    return username;
}

function detailFiles(record) {
    return FILE_FIELDS.map((field) => record[field]).filter(Boolean);
}

function setDetailFiles(record, files) {
    const newest = files.slice(-5);
    FILE_FIELDS.forEach((field, index) => {
        record[field] = newest[index] || null;
    });
}

function normalizedKey(value) {
    return String(value === undefined || value === null ? '' : value).trim();
}

function mergeInboundDetails(details) {
    const byKey = new Map();
    for (const detail of details) {
        const key = [
            detail.hoatChatId,
            normalizedKey(detail.soLo),
            normalizedKey(detail.quyCach)
        ].join('\u0000');
        const current = byKey.get(key);
        if (!current) {
            byKey.set(key, { ...detail, soLo: normalizedKey(detail.soLo), quyCach: normalizedKey(detail.quyCach) });
            continue;
        }
        const previousAmount = current.thanhTien;
        const incomingAmount = detail.thanhTien;
        current.soLuong = Number((current.soLuong + detail.soLuong).toFixed(4));
        current.thanhTien = Number((previousAmount + incomingAmount).toFixed(4));
        setDetailFiles(current, [...detailFiles(current), ...detailFiles(detail)]);
        for (const field of ['viTriLuuTru', 'soKiemSoat', 'ngayMoNap', 'phanLoai']) {
            if (detail[field]) current[field] = detail[field];
        }
        current.donGia = current.soLuong ? Number((current.thanhTien / current.soLuong).toFixed(4)) : 0;
    }
    return [...byKey.values()];
}

function pagination(query) {
    const pageRaw = Number(query.page);
    const limitRaw = Number(query.limit);
    const page = Number.isSafeInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const limit = Number.isSafeInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 100) : 25;
    return { page, limit, offset: (page - 1) * limit };
}

function dateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function stockWhere(query) {
    const where = {};
    const searchFields = ['tenHoaChat', 'maSoTheKho', 'casCode', 'soLo', 'phanLoai'];
    const search = String(query.q || '').trim();
    if (search) where[Op.or] = searchFields.map((field) => ({ [field]: { [Op.like]: `%${search}%` } }));
    if (query.phanLoai) where.phanLoai = query.phanLoai;
    if (query.hetTon === 'true') where.tonKho = { [Op.lte]: 0 };
    else if (query.hetTon === 'false') where.tonKho = { [Op.gt]: 0 };
    if (query.sapHetHan === 'true') {
        const today = dateString(new Date());
        const horizon = new Date();
        horizon.setDate(horizon.getDate() + 90);
        const limitDate = dateString(horizon);
        where.hanDung = { [Op.and]: [{ [Op.gte]: today }, { [Op.lte]: limitDate }] };
    }
    return where;
}

function stockIncludes() {
    return [
        {
            model: db.qc_phieu_nhap_hoachat_ct,
            as: 'chiTietNhap',
            attributes: ['id', 'phieuNhapId', 'hoatChatId', 'donViTinh', ...FILE_FIELDS],
            include: [{
                model: db.qc_phieu_nhap_hoachat,
                as: 'phieuNhap',
                attributes: ['id', 'soPhieu', 'ngayNhap', 'trangThai']
            }]
        },
        {
            model: db.qc_phieu_xuat_hoachat_ct,
            as: 'chiTietXuat',
            attributes: ['id', 'phieuXuatId', 'hoatChatId', ...FILE_FIELDS],
            include: [{
                model: db.qc_phieu_xuat_hoachat,
                as: 'phieuXuat',
                attributes: ['id', 'soPhieu', 'ngayXuat', 'trangThai']
            }]
        }
    ];
}

function attachStockUnits(records) {
    records.forEach((record) => {
        const latestReceipt = (record.chiTietNhap || [])
            .filter((detail) => detail.phieuNhap && detail.phieuNhap.trangThai === 'POSTED' && detail.donViTinh)
            .sort((left, right) => {
                const leftDate = String(left.phieuNhap.ngayNhap || '');
                const rightDate = String(right.phieuNhap.ngayNhap || '');
                if (leftDate !== rightDate) return rightDate.localeCompare(leftDate);
                return Number(right.phieuNhap.id || right.id) - Number(left.phieuNhap.id || left.id);
            })[0];
        record.setDataValue('donViTinh', latestReceipt ? latestReceipt.donViTinh : null);
    });
    return records;
}

async function listStock(query) {
    const { page, limit, offset } = pagination(query);
    const result = await db.qc_kho_hoatchat.findAndCountAll({
        where: stockWhere(query),
        include: stockIncludes(),
        distinct: true,
        limit, offset, order: [['hanDung', 'ASC'], ['id', 'DESC']]
    });
    return {
        items: attachStockUnits(result.rows),
        pagination: { page, limit, total: result.count, totalPages: Math.ceil(result.count / limit) }
    };
}

async function exportStock(query) {
    const records = await db.qc_kho_hoatchat.findAll({
        where: stockWhere(query),
        include: stockIncludes(),
        distinct: true,
        order: [['hanDung', 'ASC'], ['id', 'DESC']]
    });
    return attachStockUnits(records);
}

async function getStock(id) {
    const item = await db.qc_kho_hoatchat.findByPk(id, {
        include: [
            { model: db.qc_phieu_nhap_hoachat_ct, as: 'chiTietNhap', include: [{ model: db.qc_phieu_nhap_hoachat, as: 'phieuNhap' }] },
            { model: db.qc_phieu_xuat_hoachat_ct, as: 'chiTietXuat', include: [{ model: db.qc_phieu_xuat_hoachat, as: 'phieuXuat' }] }
        ]
    });
    if (!item) throw httpError('Không tìm thấy hóa chất trong kho.', 404);
    return attachStockUnits([item])[0];
}

async function listChemicalCatalog(query) {
    const { page, limit, offset } = pagination(query);
    const where = {};
    const search = String(query.q || '').trim();
    if (search) {
        where[Op.or] = ['tenHoaChat', 'congThucHoaHoc', 'maSoTheKho', 'Cas', 'Code']
            .map((field) => ({ [field]: { [Op.like]: `%${search}%` } }));
    }
    const result = await db.qc_danhmuc_hoachat.findAndCountAll({
        where, limit, offset, order: [['tenHoaChat', 'ASC']]
    });
    return {
        items: result.rows,
        pagination: { page, limit, total: result.count, totalPages: Math.ceil(result.count / limit) }
    };
}

async function listPackageCatalog(query) {
    const { page, limit, offset } = pagination(query);
    const where = {};
    const search = String(query.q || '').trim();
    if (search) where.tenQuyCach = { [Op.like]: `%${search}%` };
    const result = await db.qc_danhmuc_quycach.findAndCountAll({
        where, limit, offset, order: [['tenQuyCach', 'ASC']]
    });
    return {
        items: result.rows,
        pagination: { page, limit, total: result.count, totalPages: Math.ceil(result.count / limit) }
    };
}

function voucherConfig(type) {
    if (type === 'nhap') return {
        Header: db.qc_phieu_nhap_hoachat,
        Detail: db.qc_phieu_nhap_hoachat_ct,
        idField: 'phieuNhapId',
        detailAlias: 'chiTiet',
        stockAlias: 'hoatChat',
        dateField: 'ngayNhap',
        direction: 1,
        headerAttributes: [
            'id', 'soPhieu', 'ngayNhap', 'nhaCungCap', 'soHoaDon', 'soChungTu',
            'nguoiGiao', 'nguoiNhan', 'trangThai', 'ghiChu', 'createdAt', 'updatedAt'
        ],
        headerAuditField: null
    };
    return {
        Header: db.qc_phieu_xuat_hoachat,
        Detail: db.qc_phieu_xuat_hoachat_ct,
        idField: 'phieuXuatId',
        detailAlias: 'chiTiet',
        stockAlias: 'hoatChat',
        dateField: 'ngayXuat',
        direction: -1,
        headerAttributes: [
            'id', 'soPhieu', 'ngayXuat', 'loaiXuat', 'boPhanNhan', 'nguoiNhan',
            'nguoiXuat', 'lyDoXuat', 'trangThai', 'ghiChu', 'nguoiChinhSuaCuoi',
            'createdAt', 'updatedAt'
        ],
        headerAuditField: 'nguoiChinhSuaCuoi'
    };
}

function headerAuditValues(config, user) {
    return config.headerAuditField ? { [config.headerAuditField]: actorName(user) } : {};
}

function formatVoucherNumber(date, sequence) {
    const [year, month, day] = date.split('-');
    return `${String(sequence).padStart(3, '0')}${day}${month}${year.slice(-2)}`;
}

async function nextVoucherNumber(type, date, transaction) {
    const config = voucherConfig(type);
    const [year, month, day] = date.split('-');
    const suffix = `${day}${month}${year.slice(-2)}`;
    const existing = await config.Header.findAll({
        attributes: ['soPhieu'],
        where: { soPhieu: { [Op.like]: `%${suffix}` } },
        transaction,
        lock: transaction.LOCK.UPDATE
    });
    const pattern = new RegExp(`^(\\d+)${suffix}$`);
    const maxSequence = existing.reduce((max, voucher) => {
        const match = pattern.exec(String(voucher.soPhieu || ''));
        return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    return formatVoucherNumber(date, maxSequence + 1);
}

function isVoucherNumberConflict(error) {
    if (!error || error.name !== 'SequelizeUniqueConstraintError') return false;
    if (error.fields && Object.prototype.hasOwnProperty.call(error.fields, 'soPhieu')) return true;
    if (Array.isArray(error.errors) && error.errors.some((item) => item.path === 'soPhieu')) return true;
    const message = `${error.message || ''} ${error.parent && error.parent.sqlMessage || ''}`;
    return /soPhieu|so_phieu/i.test(message);
}

async function listVouchers(type, query) {
    const config = voucherConfig(type);
    const { page, limit, offset } = pagination(query);
    const where = {};
    if (query.trangThai) where.trangThai = query.trangThai;
    const search = String(query.q || '').trim();
    if (search) where[Op.or] = [
        { soPhieu: { [Op.like]: `%${search}%` } },
        { nguoiNhan: { [Op.like]: `%${search}%` } },
        type === 'nhap'
            ? { nhaCungCap: { [Op.like]: `%${search}%` } }
            : { boPhanNhan: { [Op.like]: `%${search}%` } }
    ];
    const result = await config.Header.findAndCountAll({
        attributes: config.headerAttributes,
        where,
        distinct: true,
        limit, offset, order: [['id', 'DESC']]
    });
    return { items: result.rows, pagination: { page, limit, total: result.count, totalPages: Math.ceil(result.count / limit) } };
}

async function getVoucher(type, id) {
    const config = voucherConfig(type);
    const voucher = await config.Header.findByPk(id, {
        attributes: config.headerAttributes,
        include: [{ model: config.Detail, as: config.detailAlias, include: [{ model: db.qc_kho_hoatchat, as: config.stockAlias }] }]
    });
    if (!voucher) throw httpError('Không tìm thấy phiếu.', 404);
    return voucher;
}

async function loadChemicalCatalog(ids, transaction) {
    const uniqueIds = [...new Set(ids)];
    const rows = await db.qc_danhmuc_hoachat.findAll({
        where: { id: { [Op.in]: uniqueIds } },
        transaction
    });
    const byId = new Map(rows.map((row) => [Number(row.id), row]));
    const missing = uniqueIds.filter((id) => !byId.has(id));
    if (missing.length) throw httpError(`Không tìm thấy hoạt chất trong danh mục (ID ${missing.join(', ')}).`, 400);
    return byId;
}

async function resolveInboundDetails(details, user, transaction) {
    const catalogById = await loadChemicalCatalog(details.map((row) => row.danhMucHoaChatId), transaction);
    const stockByKey = new Map();
    const resolved = [];
    for (const detail of details) {
        const catalog = catalogById.get(detail.danhMucHoaChatId);
        if (detail.tenHoaChat !== catalog.tenHoaChat) {
            throw httpError(`Tên hoạt chất "${detail.tenHoaChat}" phải khớp chính xác với danh mục "${catalog.tenHoaChat}".`, 400);
        }
        const soLo = normalizedKey(detail.soLo);
        const quyCach = normalizedKey(detail.quyCach);
        const maSoTheKho = detail.maSoTheKho || catalog.maSoTheKho;
        const key = [catalog.id, maSoTheKho, soLo, quyCach].join('\u0000');
        let stock = stockByKey.get(key);
        if (!stock) {
            const where = { tenHoaChat: catalog.tenHoaChat };
            where.soLo = soLo ? soLo : { [Op.or]: ['', null] };
            where.quyCach = quyCach ? quyCach : { [Op.or]: ['', null] };
            where.maSoTheKho = maSoTheKho ? maSoTheKho : { [Op.or]: ['', null] };
            stock = await db.qc_kho_hoatchat.findOne({
                where,
                transaction,
                lock: transaction.LOCK.UPDATE
            });
        }
        const values = {
            tenHoaChat: catalog.tenHoaChat,
            congThucHoaHoc: detail.congThucHoaHoc || catalog.congThucHoaHoc,
            maSoTheKho,
            casCode: detail.casCode || catalog.Cas,
            maHoaChat: detail.maHoaChat || catalog.Code,
            soLo,
            quyCach,
            soKiemSoat: detail.soKiemSoat,
            hanDung: detail.hanDung,
            nsx: detail.nsx,
            ghiChu: detail.ghiChu || catalog.ghiChu,
            phanLoai: detail.phanLoai,
            viTriLuuTru: detail.viTriLuuTru
        };
        if (!stock) {
            stock = await db.qc_kho_hoatchat.create({
                ...values,
                tonKho: 0,
                soLuongNhapKho: 0,
                nguoiChinhSuaCuoi: actorName(user)
            }, { transaction });
        } else {
            await stock.update({
                ...values,
                nguoiChinhSuaCuoi: actorName(user)
            }, { transaction });
        }
        stockByKey.set(key, stock);
        resolved.push({
            ...detail,
            hoatChatId: stock.id,
            soLo,
            quyCach,
            maSoTheKho,
            casCode: detail.casCode || catalog.Cas
        });
    }
    return resolved;
}

function attachDetailFiles(details, files, existingById = new Map()) {
    const uploadsByIndex = new Map();
    for (const file of files || []) {
        const match = /^detailFiles\[(\d+)\]\[(\d+)\]$/.exec(file.fieldname);
        if (!match) throw httpError(`Tên trường tải tệp không hợp lệ: ${file.fieldname}.`, 400);
        const detailIndex = Number(match[1]);
        const slot = Number(match[2]);
        if (!Number.isSafeInteger(detailIndex) || !Number.isSafeInteger(slot) || slot < 0 || slot > 4) {
            throw httpError('Vị trí tệp chứng từ không hợp lệ.', 400);
        }
        if (!uploadsByIndex.has(detailIndex)) uploadsByIndex.set(detailIndex, []);
        uploadsByIndex.get(detailIndex).push({ slot, file });
    }
    for (const detailIndex of uploadsByIndex.keys()) {
        if (detailIndex >= details.length) {
            throw httpError(`Tệp chứng từ trỏ đến dòng ${detailIndex + 1} không tồn tại.`, 400);
        }
    }

    return details.map((detail, index) => {
        const existing = detail.id ? existingById.get(Number(detail.id)) : null;
        if (detail.id && !existing) {
            throw httpError(`Dòng chi tiết ID ${detail.id} không thuộc phiếu đang sửa.`, 400);
        }
        const indexedFiles = uploadsByIndex.get(index) || [];
        const newFiles = indexedFiles
            .sort((left, right) => left.slot - right.slot)
            .map(({ file }) => file.path
            .split(path.sep).join('/')
            .replace(/^.*?uploads\//, 'uploads/'));
        const result = { ...detail };
        setDetailFiles(result, [...(existing ? detailFiles(existing) : []), ...newFiles]);
        delete result.id;
        return result;
    });
}

async function validateOutboundDetails(details, user, transaction) {
    const catalogById = await loadChemicalCatalog(details.map((row) => row.danhMucHoaChatId), transaction);
    const ids = [...new Set(details.map((row) => row.hoatChatId))];
    const stocks = await db.qc_kho_hoatchat.findAll({
        where: { id: { [Op.in]: ids } },
        transaction
    });
    const stockById = new Map(stocks.map((row) => [Number(row.id), row]));
    const missing = ids.filter((id) => !stockById.has(id));
    if (missing.length) throw httpError(`Không tìm thấy lô tồn kho (ID ${missing.join(', ')}).`, 400);
    const resolved = [];
    for (const detail of details) {
        const catalog = catalogById.get(detail.danhMucHoaChatId);
        const stock = stockById.get(detail.hoatChatId);
        if (detail.tenHoaChat !== catalog.tenHoaChat || stock.tenHoaChat !== catalog.tenHoaChat) {
            throw httpError('Tên hoạt chất trên phiếu xuất phải khớp chính xác với danh mục và lô tồn kho.', 400);
        }
        if (
            normalizedKey(detail.soLo) !== normalizedKey(stock.soLo) ||
            normalizedKey(detail.quyCach) !== normalizedKey(stock.quyCach)
        ) {
            throw httpError(`Số lô và quy cách phải đúng theo lô tồn kho đã chọn: ${stock.soLo || '(trống)'} / ${stock.quyCach || '(trống)'}.`, 400);
        }
        const metadata = {
            congThucHoaHoc: detail.congThucHoaHoc || catalog.congThucHoaHoc,
            maHoaChat: detail.maHoaChat || catalog.Code,
            maSoTheKho: detail.maSoTheKho || catalog.maSoTheKho,
            casCode: detail.casCode || catalog.Cas,
            nguoiChinhSuaCuoi: actorName(user)
        };
        await stock.update(metadata, { transaction });
        resolved.push({ ...detail, maSoTheKho: metadata.maSoTheKho, casCode: metadata.casCode });
    }
    return resolved;
}

async function createVoucher(type, body, files, user) {
    const config = voucherConfig(type);
    const values = validateHeader(body, type, { allowMissingNumber: true });
    const inputDetails = validateDetails(body.chiTiet, type);
    const dateField = type === 'nhap' ? 'ngayNhap' : 'ngayXuat';
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            return await db.sequelize.transaction(async (transaction) => {
                const soPhieu = await nextVoucherNumber(type, values[dateField], transaction);
                const resolvedDetails = type === 'nhap'
                    ? await resolveInboundDetails(inputDetails, user, transaction)
                    : await validateOutboundDetails(inputDetails, user, transaction);
                const details = attachDetailFiles(resolvedDetails, files);
                const voucher = await config.Header.create({
                    ...values,
                    soPhieu,
                    trangThai: 'DRAFT',
                    ...headerAuditValues(config, user)
                }, { transaction });
                const rows = type === 'nhap' ? mergeInboundDetails(details) : details;
                await config.Detail.bulkCreate(rows.map((detail) => {
                    const {
                        danhMucHoaChatId, tenHoaChat, congThucHoaHoc, maHoaChat, nsx, id,
                        ...row
                    } = detail;
                    if (type === 'xuat') delete row.ngayMoNap;
                    return { ...row, [config.idField]: voucher.id };
                }), { transaction });
                await voucher.save({ transaction });
                return getVoucherInTransaction(type, voucher.id, transaction);
            });
        } catch (error) {
            if (!isVoucherNumberConflict(error) || attempt === 2) throw error;
        }
    }
}

async function getVoucherInTransaction(type, id, transaction) {
    const config = voucherConfig(type);
    return config.Header.findByPk(id, {
        attributes: config.headerAttributes,
        include: [{ model: config.Detail, as: config.detailAlias, include: [{ model: db.qc_kho_hoatchat, as: config.stockAlias }] }],
        transaction
    });
}

async function updateVoucher(type, id, body, files, user) {
    const config = voucherConfig(type);
    const values = validateHeader(body, type);
    const inputDetails = validateDetails(body.chiTiet, type);
    return db.sequelize.transaction(async (transaction) => {
        const voucher = await config.Header.findByPk(id, {
            attributes: config.headerAttributes,
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!voucher) throw httpError('Không tìm thấy phiếu.', 404);
        if (voucher.trangThai !== 'DRAFT') throw httpError('Chỉ được sửa phiếu ở trạng thái DRAFT.', 409);
        const resolvedDetails = type === 'nhap'
            ? await resolveInboundDetails(inputDetails, user, transaction)
            : await validateOutboundDetails(inputDetails, user, transaction);
        const existingRows = await config.Detail.findAll({
            where: { [config.idField]: voucher.id },
            transaction
        });
        const existingById = new Map(existingRows.map((row) => [Number(row.id), row]));
        const details = attachDetailFiles(resolvedDetails, files, existingById);
        await voucher.update({ ...values, ...headerAuditValues(config, user) }, { transaction });
        await config.Detail.destroy({ where: { [config.idField]: voucher.id }, transaction });
        const normalized = type === 'nhap' ? mergeInboundDetails(details) : details;
        await config.Detail.bulkCreate(normalized.map((detail) => {
            const {
                danhMucHoaChatId, tenHoaChat, congThucHoaHoc, maHoaChat, nsx, id,
                ...row
            } = detail;
            if (type === 'xuat') delete row.ngayMoNap;
            return { ...row, [config.idField]: voucher.id };
        }), { transaction });
        await voucher.save({ transaction });
        return getVoucherInTransaction(type, voucher.id, transaction);
    });
}

async function lockStockRows(details, transaction) {
    const ids = [...new Set(details.map((row) => Number(row.hoatChatId)))].sort((a, b) => a - b);
    const rows = await db.qc_kho_hoatchat.findAll({
        where: { id: { [Op.in]: ids } },
        order: [['id', 'ASC']],
        transaction,
        lock: transaction.LOCK.UPDATE
    });
    const stockById = new Map(rows.map((row) => [row.id, row]));
    for (const id of ids) {
        if (!stockById.has(id)) throw httpError(`Không tìm thấy hóa chất có ID ${id}.`, 404);
    }
    return stockById;
}

function sumQuantities(details) {
    const sums = new Map();
    details.forEach((row) => {
        sums.set(row.hoatChatId, (sums.get(row.hoatChatId) || 0) + Number(row.soLuong));
    });
    return sums;
}

async function postVoucher(type, id, body, user) {
    const config = voucherConfig(type);
    const transaction = await db.sequelize.transaction();
    try {
        const voucher = await config.Header.findByPk(id, {
            attributes: config.headerAttributes,
            include: [{ model: config.Detail, as: config.detailAlias }],
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!voucher) throw httpError('Không tìm thấy phiếu.', 404);
        if (voucher.trangThai !== 'DRAFT') throw httpError('Chỉ được ghi sổ phiếu ở trạng thái DRAFT.', 409);
        if (!voucher[config.detailAlias] || voucher[config.detailAlias].length === 0) {
            throw httpError('Phiếu chưa có dòng chi tiết.');
        }
        const stocks = await lockStockRows(voucher[config.detailAlias], transaction);
        const quantities = sumQuantities(voucher[config.detailAlias]);
        if (type === 'xuat') {
            for (const [stockId, quantity] of quantities) {
                const stock = stocks.get(stockId);
                if (Number(stock.tonKho || 0) < quantity) {
                    throw httpError(`Không đủ tồn kho "${stock.tenHoaChat}" (ID ${stockId}). Tồn hiện tại: ${stock.tonKho}; yêu cầu: ${quantity}.`, 409);
                }
            }
        }
        const changedBy = actorName(user);
        for (const [stockId, quantity] of quantities) {
            const stock = stocks.get(stockId);
            const nextStock = Number(stock.tonKho || 0) + config.direction * quantity;
            const update = { tonKho: Number(nextStock.toFixed(4)), nguoiChinhSuaCuoi: changedBy };
            if (type === 'nhap') {
                update.soLuongNhapKho = Number((Number(stock.soLuongNhapKho || 0) + quantity).toFixed(4));
                update.ngayNhan = voucher.ngayNhap;
                const lines = voucher[config.detailAlias].filter((line) => line.hoatChatId === stockId);
                const lastLine = lines[lines.length - 1];
                for (const field of ['viTriLuuTru', 'hanDung', 'soKiemSoat', 'ngayMoNap', 'phanLoai']) {
                    if (lastLine[field]) update[field] = lastLine[field];
                }
            } else {
                const requestedLines = Array.isArray(body.chiTiet) ? body.chiTiet : [];
                const openedLine = requestedLines.find((line) =>
                    Number(line.hoatChatId) === stockId &&
                    validDateOnly(line.ngayMoNap)
                );
                if (!stock.ngayMoNap && openedLine) update.ngayMoNap = openedLine.ngayMoNap;
            }
            await stock.update(update, { transaction });
            if (type === 'nhap') await stock.save({ transaction });
        }
        await voucher.update({
            trangThai: 'POSTED',
            ...(config.headerAuditField ? { [config.headerAuditField]: changedBy } : {})
        }, { transaction });
        await transaction.commit();
        return getVoucher(type, id);
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

async function cancelVoucher(type, id, user) {
    const config = voucherConfig(type);
    const transaction = await db.sequelize.transaction();
    try {
        const voucher = await config.Header.findByPk(id, {
            attributes: config.headerAttributes,
            include: [{ model: config.Detail, as: config.detailAlias }],
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!voucher) throw httpError('Không tìm thấy phiếu.', 404);
        if (!['DRAFT', 'POSTED'].includes(voucher.trangThai)) throw httpError('Phiếu đã hủy, không thể hủy lần nữa.', 409);
        if (voucher.trangThai === 'POSTED') {
            const stocks = await lockStockRows(voucher[config.detailAlias], transaction);
            const quantities = sumQuantities(voucher[config.detailAlias]);
            if (type === 'nhap') {
                for (const [stockId, quantity] of quantities) {
                    const stock = stocks.get(stockId);
                    if (Number(stock.tonKho || 0) < quantity) {
                        throw httpError(`Không thể hủy phiếu nhập: tồn kho "${stock.tenHoaChat}" đã thấp hơn lượng cần hoàn tác.`, 409);
                    }
                }
            }
            for (const [stockId, quantity] of quantities) {
                const stock = stocks.get(stockId);
                const delta = type === 'nhap' ? -quantity : quantity;
                await stock.update({
                    tonKho: Number((Number(stock.tonKho || 0) + delta).toFixed(4)),
                    nguoiChinhSuaCuoi: actorName(user)
                }, { transaction });
            }
        }
        await voucher.update({
            trangThai: 'CANCELLED',
            ...headerAuditValues(config, user)
        }, { transaction });
        await transaction.commit();
        return getVoucher(type, id);
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

module.exports = {
    FILE_FIELDS, actorName, detailFiles, setDetailFiles, mergeInboundDetails,
    formatVoucherNumber, nextVoucherNumber,
    listStock, exportStock, getStock, listChemicalCatalog, listPackageCatalog, listVouchers, getVoucher,
    createVoucher, updateVoucher, postVoucher, cancelVoucher
};
