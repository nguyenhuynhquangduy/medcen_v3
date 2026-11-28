'use strict';

const { Op } = require('sequelize');
const moment = require('moment');
const db = require('../db/models');
const { AppError, toCents, fromCents, calcThanhTien, parseSerialList } = require('./khoErrors');
const uploadService = require('./uploadService');

const {
    PhieuKho,
    ChiTietPhieuKho,
    ThietBi,
    ThietBiSeri,
    TonKho,
    Kho,
    NhaCungCap,
    KhachHang,
    TepDinhKemKho,
    taikhoan,
    sequelize
} = db;

const PREFIX_MAP = {
    TON_DAU_KY: 'TDK',
    NHAP_MUA: 'PN',
    XUAT_BAN: 'PX',
    CHUYEN_KHO: 'CK'
};

const VALID_LOAI_PHIEU = Object.keys(PREFIX_MAP);
const VALID_DOC_STATUS = ['DU', 'THIEU', 'KHONG_CO'];

async function generateMaPhieu(loaiPhieu, ngayChungTu, transaction) {
    const prefix = PREFIX_MAP[loaiPhieu];
    if (!prefix) throw new AppError('Loại phiếu không hợp lệ.');

    const ym = moment(ngayChungTu || new Date()).format('YYYYMM');
    const base = `${prefix}-${ym}-`;

    const lastTicket = await PhieuKho.findOne({
        where: { maPhieu: { [Op.like]: `${base}%` } },
        order: [['maPhieu', 'DESC']],
        transaction,
        lock: transaction.LOCK.UPDATE
    });

    let nextSeq = 1;
    if (lastTicket && lastTicket.maPhieu) {
        const suffix = lastTicket.maPhieu.slice(base.length);
        const parsed = parseInt(suffix, 10);
        if (Number.isInteger(parsed) && parsed >= 1) {
            nextSeq = parsed + 1;
        }
    }
    return `${base}${String(nextSeq).padStart(3, '0')}`;
}

function validateHeaderByType(loaiPhieu, data) {
    if (!VALID_LOAI_PHIEU.includes(loaiPhieu)) {
        throw new AppError('Loại phiếu kho không hợp lệ.');
    }
    if (!data.ngayChungTu) {
        throw new AppError('Ngày chứng từ là bắt buộc.');
    }

    const khoNguonId = data.khoNguonId ? parseInt(data.khoNguonId, 10) : null;
    const khoDichId = data.khoDichId ? parseInt(data.khoDichId, 10) : null;
    const nhaCungCapId = data.nhaCungCapId ? parseInt(data.nhaCungCapId, 10) : null;
    const khachHangId = data.khachHangId ? parseInt(data.khachHangId, 10) : null;

    if (loaiPhieu === 'TON_DAU_KY') {
        if (!khoDichId) throw new AppError('Phiếu Tồn đầu kỳ phải chọn Kho nhập.');
    } else if (loaiPhieu === 'NHAP_MUA') {
        if (!khoDichId) throw new AppError('Phiếu Nhập mua phải chọn Kho nhập.');
        if (!nhaCungCapId) throw new AppError('Phiếu Nhập mua phải chọn Nhà cung cấp.');
    } else if (loaiPhieu === 'XUAT_BAN') {
        if (!khoNguonId) throw new AppError('Phiếu Xuất bán phải chọn Kho xuất.');
        if (!khachHangId) throw new AppError('Phiếu Xuất bán phải chọn Khách hàng.');
    } else if (loaiPhieu === 'CHUYEN_KHO') {
        if (!khoNguonId || !khoDichId) throw new AppError('Phiếu Chuyển kho phải chọn cả Kho nguồn và Kho đích.');
        if (khoNguonId === khoDichId) throw new AppError('Kho nguồn và Kho đích không được trùng nhau.');
    }

    return {
        khoNguonId,
        khoDichId,
        nhaCungCapId,
        khachHangId,
        trangThaiHoaDon: VALID_DOC_STATUS.includes(data.trangThaiHoaDon) ? data.trangThaiHoaDon : 'KHONG_CO',
        trangThaiBBBG: VALID_DOC_STATUS.includes(data.trangThaiBBBG) ? data.trangThaiBBBG : 'KHONG_CO'
    };
}

function normalizeItems(rawItems) {
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
        throw new AppError('Phiếu kho phải có ít nhất 1 dòng thiết bị.');
    }

    const normalized = [];
    let totalCents = 0;

    for (let i = 0; i < rawItems.length; i++) {
        const row = rawItems[i];
        const thietBiId = parseInt(row.thietBiId, 10);
        const soLuong = parseInt(row.soLuong, 10);
        if (!Number.isInteger(thietBiId) || thietBiId <= 0) {
            throw new AppError(`Dòng ${i + 1}: Vui lòng chọn thiết bị hợp lệ.`);
        }
        if (!Number.isInteger(soLuong) || soLuong <= 0) {
            throw new AppError(`Dòng ${i + 1}: Số lượng phải lớn hơn 0.`);
        }
        const donGia = fromCents(toCents(row.donGia ?? 0));
        if (donGia < 0) {
            throw new AppError(`Dòng ${i + 1}: Đơn giá không được âm.`);
        }
        const thanhTien = calcThanhTien(soLuong, donGia);
        totalCents += toCents(thanhTien);

        const serials = parseSerialList(row.danhSachSeri || row.soSeris);
        normalized.push({
            thietBiId,
            soLuong,
            donGia,
            thanhTien,
            danhSachSeri: serials.length > 0 ? JSON.stringify(serials) : null
        });
    }

    return {
        items: normalized,
        tongTien: fromCents(totalCents)
    };
}

async function listPhieuKhos({ q = '', loaiPhieu = '', trangThaiPhieu = '', tuNgay = '', denNgay = '' } = {}) {
    const where = {};
    if (q && q.trim()) {
        const kw = `%${q.trim()}%`;
        where[Op.or] = [{ maPhieu: { [Op.like]: kw } }, { soHoaDon: { [Op.like]: kw } }, { ghiChu: { [Op.like]: kw } }];
    }
    if (loaiPhieu && VALID_LOAI_PHIEU.includes(loaiPhieu)) {
        where.loaiPhieu = loaiPhieu;
    }
    if (trangThaiPhieu && ['NHAP_NHAP', 'DA_CHOT', 'DA_HUY'].includes(trangThaiPhieu)) {
        where.trangThaiPhieu = trangThaiPhieu;
    }
    if (tuNgay && denNgay) {
        where.ngayChungTu = { [Op.between]: [tuNgay, denNgay] };
    } else if (tuNgay) {
        where.ngayChungTu = { [Op.gte]: tuNgay };
    } else if (denNgay) {
        where.ngayChungTu = { [Op.lte]: denNgay };
    }

    return PhieuKho.findAll({
        where,
        include: [
            { model: Kho, as: 'khoNguon', attributes: ['id', 'maKho', 'tenKho'] },
            { model: Kho, as: 'khoDich', attributes: ['id', 'maKho', 'tenKho'] },
            { model: NhaCungCap, as: 'nhaCungCap', attributes: ['id', 'maNCC', 'tenNCC'] },
            { model: KhachHang, as: 'khachHang', attributes: ['id', 'maKH', 'tenKH'] },
            { model: taikhoan, as: 'nguoiTao', attributes: ['MATK', 'username', 'fullname'] }
        ],
        order: [['id', 'DESC']]
    });
}

async function getPhieuKhoDetail(id) {
    const phieu = await PhieuKho.findByPk(id, {
        include: [
            { model: Kho, as: 'khoNguon' },
            { model: Kho, as: 'khoDich' },
            { model: NhaCungCap, as: 'nhaCungCap' },
            { model: KhachHang, as: 'khachHang' },
            { model: taikhoan, as: 'nguoiTao', attributes: ['MATK', 'username', 'fullname'] },
            { model: taikhoan, as: 'nguoiChot', attributes: ['MATK', 'username', 'fullname'] },
            {
                model: ChiTietPhieuKho,
                as: 'chiTiets',
                include: [{ model: ThietBi, as: 'thietBi' }]
            },
            {
                model: TepDinhKemKho,
                as: 'tepDinhKems',
                include: [{ model: taikhoan, as: 'nguoiTaiLen', attributes: ['MATK', 'username', 'fullname'] }]
            },
            {
                model: ThietBiSeri,
                as: 'seriNhaps',
                include: [{ model: ThietBi, as: 'thietBi', attributes: ['id', 'maTB', 'tenTB'] }]
            },
            {
                model: ThietBiSeri,
                as: 'seriXuats',
                include: [{ model: ThietBi, as: 'thietBi', attributes: ['id', 'maTB', 'tenTB'] }]
            }
        ],
        order: [[{ model: ChiTietPhieuKho, as: 'chiTiets' }, 'id', 'ASC']]
    });
    if (!phieu) throw new AppError('Không tìm thấy phiếu kho.', 404);
    return phieu;
}

async function createPhieuKho(data, userId, files = []) {
    const header = validateHeaderByType(data.loaiPhieu, data);
    const { items, tongTien } = normalizeItems(data.items);

    return sequelize.transaction(async (transaction) => {
        const maPhieu = await generateMaPhieu(data.loaiPhieu, data.ngayChungTu, transaction);

        const phieu = await PhieuKho.create(
            {
                maPhieu,
                loaiPhieu: data.loaiPhieu,
                ngayChungTu: data.ngayChungTu,
                soHoaDon: data.soHoaDon ? String(data.soHoaDon).trim() : null,
                ngayHoaDon: data.ngayHoaDon || null,
                khoNguonId: header.khoNguonId,
                khoDichId: header.khoDichId,
                nhaCungCapId: header.nhaCungCapId,
                khachHangId: header.khachHangId,
                trangThaiHoaDon: header.trangThaiHoaDon,
                trangThaiBBBG: header.trangThaiBBBG,
                tongTien,
                ghiChu: data.ghiChu ? String(data.ghiChu).trim() : null,
                trangThaiPhieu: 'NHAP_NHAP',
                nguoiTaoId: userId || null
            },
            { transaction }
        );

        await ChiTietPhieuKho.bulkCreate(
            items.map((item) => ({
                phieuKhoId: phieu.id,
                ...item
            })),
            { transaction }
        );

        if (files && files.length > 0) {
            await uploadService.saveUploadedFiles({
                files,
                loaiDoiTuong: 'PHIEU_KHO',
                doiTuongId: phieu.id,
                loaiFile: data.loaiFile || 'KHAC',
                nguoiTaiLenId: userId,
                transaction
            });
        }

        return phieu;
    });
}

async function updatePhieuKho(id, data, userId, files = []) {
    return sequelize.transaction(async (transaction) => {
        const phieu = await PhieuKho.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!phieu) throw new AppError('Không tìm thấy phiếu kho.', 404);
        if (phieu.trangThaiPhieu !== 'NHAP_NHAP') {
            throw new AppError('Chỉ được phép chỉnh sửa phiếu đang ở trạng thái Nháp (NHAP_NHAP).');
        }

        const loaiPhieu = phieu.loaiPhieu; // giữ nguyên loại phiếu để không lệch mã phiếu
        const header = validateHeaderByType(loaiPhieu, data);
        const { items, tongTien } = normalizeItems(data.items);

        await phieu.update(
            {
                ngayChungTu: data.ngayChungTu,
                soHoaDon: data.soHoaDon ? String(data.soHoaDon).trim() : null,
                ngayHoaDon: data.ngayHoaDon || null,
                khoNguonId: header.khoNguonId,
                khoDichId: header.khoDichId,
                nhaCungCapId: header.nhaCungCapId,
                khachHangId: header.khachHangId,
                trangThaiHoaDon: header.trangThaiHoaDon,
                trangThaiBBBG: header.trangThaiBBBG,
                tongTien,
                ghiChu: data.ghiChu ? String(data.ghiChu).trim() : null
            },
            { transaction }
        );

        await ChiTietPhieuKho.destroy({ where: { phieuKhoId: phieu.id }, transaction });
        await ChiTietPhieuKho.bulkCreate(
            items.map((item) => ({
                phieuKhoId: phieu.id,
                ...item
            })),
            { transaction }
        );

        if (files && files.length > 0) {
            await uploadService.saveUploadedFiles({
                files,
                loaiDoiTuong: 'PHIEU_KHO',
                doiTuongId: phieu.id,
                loaiFile: data.loaiFile || 'KHAC',
                nguoiTaiLenId: userId,
                transaction
            });
        }

        return phieu;
    });
}

async function deletePhieuKho(id) {
    return sequelize.transaction(async (transaction) => {
        const phieu = await PhieuKho.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!phieu) throw new AppError('Không tìm thấy phiếu kho.', 404);
        if (phieu.trangThaiPhieu !== 'NHAP_NHAP') {
            throw new AppError('Không thể xóa phiếu đã chốt hoặc đã hủy. Vui lòng dùng chức năng Hủy phiếu.');
        }
        await ChiTietPhieuKho.destroy({ where: { phieuKhoId: phieu.id }, transaction });
        await phieu.destroy({ transaction });
        return { id };
    });
}

/**
 * Chốt phiếu kho (POST /phieu-kho/:id/chot)
 */
async function chotPhieu(id, userId, serialsByDetailOrEquip = {}) {
    return sequelize.transaction(async (transaction) => {
        const phieu = await PhieuKho.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!phieu) throw new AppError('Không tìm thấy phiếu kho.', 404);
        if (phieu.trangThaiPhieu !== 'NHAP_NHAP') {
            throw new AppError('Phiếu kho không ở trạng thái Nháp (NHAP_NHAP), không thể chốt.');
        }

        const chiTiets = await ChiTietPhieuKho.findAll({
            where: { phieuKhoId: phieu.id },
            include: [{ model: ThietBi, as: 'thietBi' }],
            order: [['id', 'ASC']],
            transaction
        });

        if (!chiTiets.length) {
            throw new AppError('Phiếu kho không có dòng chi tiết thiết bị nào.');
        }

        const isInbound = phieu.loaiPhieu === 'TON_DAU_KY' || phieu.loaiPhieu === 'NHAP_MUA';
        const isOutbound = phieu.loaiPhieu === 'XUAT_BAN' || phieu.loaiPhieu === 'CHUYEN_KHO';
        const seenSerialsInTicket = new Set();

        for (const item of chiTiets) {
            const tb = item.thietBi;
            if (!tb) throw new AppError(`Thiết bị ID ${item.thietBiId} không tồn tại.`);

            // Lấy danh sách Seri từ tham số truyền vào hoặc từ cột danhSachSeri đã lưu ở bản nháp
            const overrideRaw = serialsByDetailOrEquip[item.id] ?? serialsByDetailOrEquip[item.thietBiId];
            const serials = overrideRaw !== undefined ? parseSerialList(overrideRaw) : parseSerialList(item.danhSachSeri);

            if (tb.quanLySeri) {
                if (serials.length !== item.soLuong) {
                    throw new AppError(
                        `Thiết bị "${tb.tenTB}" yêu cầu quản lý Seri: cần đúng ${item.soLuong} số Seri (hiện có ${serials.length}).`
                    );
                }
                const localSet = new Set();
                for (const s of serials) {
                    if (localSet.has(s) || seenSerialsInTicket.has(s)) {
                        throw new AppError(`Số Seri "${s}" bị trùng lặp trong phiếu.`);
                    }
                    localSet.add(s);
                    seenSerialsInTicket.add(s);
                }
            }

            if (isInbound) {
                if (!phieu.khoDichId) throw new AppError('Thiếu thông tin Kho nhập.');

                if (tb.quanLySeri) {
                    const existingSeris = await ThietBiSeri.findAll({
                        where: { soSeri: { [Op.in]: serials } },
                        attributes: ['soSeri'],
                        transaction
                    });
                    if (existingSeris.length > 0) {
                        const dupList = existingSeris.map((e) => e.soSeri).join(', ');
                        throw new AppError(`Các số Seri sau đã tồn tại trong hệ thống: ${dupList}`);
                    }

                    await ThietBiSeri.bulkCreate(
                        serials.map((soSeri) => ({
                            soSeri,
                            thietBiId: item.thietBiId,
                            khoHienTaiId: phieu.khoDichId,
                            trangThai: 'TRONG_KHO',
                            phieuNhapId: phieu.id
                        })),
                        { transaction }
                    );

                    // Đồng bộ lại danhSachSeri trên ChiTietPhieuKho
                    await item.update({ danhSachSeri: JSON.stringify(serials) }, { transaction });
                }

                const [tonKho] = await TonKho.findOrCreate({
                    where: { khoId: phieu.khoDichId, thietBiId: item.thietBiId },
                    defaults: { soLuongTon: 0 },
                    transaction
                });
                await tonKho.increment('soLuongTon', { by: item.soLuong, transaction });
            } else if (isOutbound) {
                if (!phieu.khoNguonId) throw new AppError('Thiếu thông tin Kho xuất.');

                const tonNguon = await TonKho.findOne({
                    where: { khoId: phieu.khoNguonId, thietBiId: item.thietBiId },
                    transaction,
                    lock: transaction.LOCK.UPDATE
                });
                const currentQty = tonNguon ? tonNguon.soLuongTon : 0;
                if (currentQty < item.soLuong) {
                    throw new AppError(
                        `Thiết bị "${tb.tenTB}" không đủ tồn kho tại kho nguồn (Cần: ${item.soLuong}, Tồn hiện tại: ${currentQty}).`
                    );
                }

                if (tb.quanLySeri) {
                    const validSeris = await ThietBiSeri.findAll({
                        where: {
                            soSeri: { [Op.in]: serials },
                            thietBiId: item.thietBiId,
                            khoHienTaiId: phieu.khoNguonId,
                            trangThai: 'TRONG_KHO'
                        },
                        transaction,
                        lock: transaction.LOCK.UPDATE
                    });

                    if (validSeris.length !== item.soLuong) {
                        const foundSet = new Set(validSeris.map((s) => s.soSeri));
                        const invalid = serials.filter((s) => !foundSet.has(s));
                        throw new AppError(
                            `Các số Seri của "${tb.tenTB}" không hợp lệ hoặc không ở trạng thái TRONG_KHO tại kho nguồn: ${invalid.join(', ')}`
                        );
                    }

                    if (phieu.loaiPhieu === 'XUAT_BAN') {
                        await ThietBiSeri.update(
                            {
                                trangThai: 'DA_XUAT_KHACH',
                                phieuXuatId: phieu.id,
                                khachHangId: phieu.khachHangId
                            },
                            {
                                where: { soSeri: { [Op.in]: serials } },
                                transaction
                            }
                        );
                    } else if (phieu.loaiPhieu === 'CHUYEN_KHO') {
                        await ThietBiSeri.update(
                            {
                                khoHienTaiId: phieu.khoDichId
                            },
                            {
                                where: { soSeri: { [Op.in]: serials } },
                                transaction
                            }
                        );
                    }

                    await item.update({ danhSachSeri: JSON.stringify(serials) }, { transaction });
                }

                await tonNguon.decrement('soLuongTon', { by: item.soLuong, transaction });

                if (phieu.loaiPhieu === 'CHUYEN_KHO') {
                    const [tonDich] = await TonKho.findOrCreate({
                        where: { khoId: phieu.khoDichId, thietBiId: item.thietBiId },
                        defaults: { soLuongTon: 0 },
                        transaction
                    });
                    await tonDich.increment('soLuongTon', { by: item.soLuong, transaction });
                }
            }
        }

        await phieu.update(
            {
                trangThaiPhieu: 'DA_CHOT',
                nguoiChotId: userId || null,
                ngayChot: new Date()
            },
            { transaction }
        );

        return phieu;
    });
}

/**
 * Hủy phiếu đã chốt (hoặc phiếu nháp) - Hoàn tác tồn kho & Seri an toàn
 */
async function huyPhieu(id, userId, lyDo = '') {
    return sequelize.transaction(async (transaction) => {
        const phieu = await PhieuKho.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!phieu) throw new AppError('Không tìm thấy phiếu kho.', 404);
        if (phieu.trangThaiPhieu === 'DA_HUY') {
            throw new AppError('Phiếu kho này đã bị hủy trước đó.');
        }

        if (phieu.trangThaiPhieu === 'NHAP_NHAP') {
            const noteAppend = lyDo ? `\n[Hủy nháp]: ${lyDo}` : '';
            await phieu.update(
                {
                    trangThaiPhieu: 'DA_HUY',
                    ghiChu: `${phieu.ghiChu || ''}${noteAppend}`.trim() || null
                },
                { transaction }
            );
            return phieu;
        }

        // Phiếu đang ở trạng thái DA_CHOT -> Hoàn tác
        const chiTiets = await ChiTietPhieuKho.findAll({
            where: { phieuKhoId: phieu.id },
            include: [{ model: ThietBi, as: 'thietBi' }],
            transaction
        });

        if (phieu.loaiPhieu === 'NHAP_MUA' || phieu.loaiPhieu === 'TON_DAU_KY') {
            // Kiểm tra toàn bộ Seri thuộc phiếu nhập phải còn TRONG_KHO tại đúng kho nhập
            const seris = await ThietBiSeri.findAll({
                where: { phieuNhapId: phieu.id },
                transaction,
                lock: transaction.LOCK.UPDATE
            });

            const invalidSeris = seris.filter(
                (s) => s.trangThai !== 'TRONG_KHO' || s.khoHienTaiId !== phieu.khoDichId || s.phieuXuatId !== null
            );
            if (invalidSeris.length > 0) {
                throw new AppError(
                    `Không thể hủy phiếu nhập vì có ${invalidSeris.length} số Seri đã được xuất hoặc chuyển kho (VD: ${invalidSeris[0].soSeri}).`
                );
            }

            // Kiểm tra tồn kho đủ để trừ ngược
            for (const item of chiTiets) {
                const ton = await TonKho.findOne({
                    where: { khoId: phieu.khoDichId, thietBiId: item.thietBiId },
                    transaction,
                    lock: transaction.LOCK.UPDATE
                });
                const qty = ton ? ton.soLuongTon : 0;
                if (qty < item.soLuong) {
                    throw new AppError(
                        `Không thể hủy phiếu vì tồn kho hiện tại của "${item.thietBi?.tenTB || item.thietBiId}" (${qty}) nhỏ hơn số lượng cần hoàn tác (${item.soLuong}).`
                    );
                }
                await ton.decrement('soLuongTon', { by: item.soLuong, transaction });
            }

            if (seris.length > 0) {
                await ThietBiSeri.destroy({
                    where: { phieuNhapId: phieu.id },
                    transaction
                });
            }
        } else if (phieu.loaiPhieu === 'XUAT_BAN') {
            for (const item of chiTiets) {
                const [ton] = await TonKho.findOrCreate({
                    where: { khoId: phieu.khoNguonId, thietBiId: item.thietBiId },
                    defaults: { soLuongTon: 0 },
                    transaction
                });
                await ton.increment('soLuongTon', { by: item.soLuong, transaction });
            }

            await ThietBiSeri.update(
                {
                    trangThai: 'TRONG_KHO',
                    khoHienTaiId: phieu.khoNguonId,
                    phieuXuatId: null,
                    khachHangId: null
                },
                {
                    where: { phieuXuatId: phieu.id },
                    transaction
                }
            );
        } else if (phieu.loaiPhieu === 'CHUYEN_KHO') {
            for (const item of chiTiets) {
                const tonDich = await TonKho.findOne({
                    where: { khoId: phieu.khoDichId, thietBiId: item.thietBiId },
                    transaction,
                    lock: transaction.LOCK.UPDATE
                });
                const qtyDich = tonDich ? tonDich.soLuongTon : 0;
                if (qtyDich < item.soLuong) {
                    throw new AppError(
                        `Không thể hủy phiếu chuyển kho vì tồn kho tại kho đích của "${item.thietBi?.tenTB || item.thietBiId}" không đủ để hoàn tác.`
                    );
                }

                const serials = parseSerialList(item.danhSachSeri);
                if (item.thietBi?.quanLySeri && serials.length > 0) {
                    const matched = await ThietBiSeri.findAll({
                        where: {
                            soSeri: { [Op.in]: serials },
                            khoHienTaiId: phieu.khoDichId,
                            trangThai: 'TRONG_KHO'
                        },
                        transaction,
                        lock: transaction.LOCK.UPDATE
                    });
                    if (matched.length !== serials.length) {
                        throw new AppError(
                            `Không thể hủy phiếu chuyển kho vì một số Seri của "${item.thietBi.tenTB}" không còn ở kho đích.`
                        );
                    }
                    await ThietBiSeri.update(
                        { khoHienTaiId: phieu.khoNguonId },
                        { where: { soSeri: { [Op.in]: serials } }, transaction }
                    );
                }

                await tonDich.decrement('soLuongTon', { by: item.soLuong, transaction });
                const [tonNguon] = await TonKho.findOrCreate({
                    where: { khoId: phieu.khoNguonId, thietBiId: item.thietBiId },
                    defaults: { soLuongTon: 0 },
                    transaction
                });
                await tonNguon.increment('soLuongTon', { by: item.soLuong, transaction });
            }
        }

        const noteAppend = lyDo ? `\n[Hủy phiếu đã chốt bởi ID ${userId}]: ${lyDo}` : '';
        await phieu.update(
            {
                trangThaiPhieu: 'DA_HUY',
                ghiChu: `${phieu.ghiChu || ''}${noteAppend}`.trim() || null
            },
            { transaction }
        );

        return phieu;
    });
}

module.exports = {
    listPhieuKhos,
    getPhieuKhoDetail,
    createPhieuKho,
    updatePhieuKho,
    deletePhieuKho,
    chotPhieu,
    huyPhieu
};
