const fs = require('node:fs');
const path = require('node:path');
const { Op } = require('sequelize');
const db = require('../db/models');

const CLOSED_PROJECT_STATUSES = ['COMPLETED', 'CANCELLED'];

class AppError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
    }
}

function toLocalDateKey(dateValue) {
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getDeadlineStatus(hanChot, trangThai) {
    if (!hanChot || CLOSED_PROJECT_STATUSES.includes(trangThai)) {
        return { isDueToday: false, isOverdue: false };
    }
    const deadlineKey = toLocalDateKey(hanChot);
    const todayKey = toLocalDateKey(new Date());
    if (!deadlineKey || !todayKey) {
        return { isDueToday: false, isOverdue: false };
    }
    return {
        isDueToday: todayKey === deadlineKey,
        isOverdue: todayKey > deadlineKey
    };
}

function isOverdue(hanChot, trangThai) {
    return getDeadlineStatus(hanChot, trangThai).isOverdue;
}

function serializeLogData(data) {
    if (data === undefined || data === null) return null;
    if (typeof data === 'string') return data;
    return JSON.stringify(data);
}

async function writeAuditLog(transaction, { duAnId, nguoiThaoTacId, hanhDong, duLieuCu = null, duLieuMoi = null, ghiChu = null }) {
    return db.lichSuDuAn.create({
        duAnId,
        nguoiThaoTacId,
        hanhDong,
        duLieuCu: serializeLogData(duLieuCu),
        duLieuMoi: serializeLogData(duLieuMoi),
        ghiChu
    }, { transaction });
}

function ensureProjectOpen(duAn) {
    if (CLOSED_PROJECT_STATUSES.includes(duAn.trangThai)) {
        throw new AppError('Dự án đã hoàn tất hoặc đã bị hủy, không thể thực hiện thao tác này.', 400);
    }
}

function generateProjectCode() {
    const now = new Date();
    const y = now.getFullYear().toString().slice(-2);
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `DA${y}${m}${d}-${rand}`;
}

/**
 * Lấy danh sách dự án theo quyền:
 * - Quản lý (isManager): xem toàn bộ dự án
 * - Nhân viên: chỉ xem các dự án mình đang tham gia (isActive = true) hoặc từng tham gia
 */
async function listProjects({ userId, isManager, q = '', trangThai = '' }) {
    const where = {};

    if (q) {
        where[Op.or] = [
            { maDuAn: { [Op.like]: `%${q}%` } },
            { tenDuAn: { [Op.like]: `%${q}%` } },
            { moTa: { [Op.like]: `%${q}%` } }
        ];
    }

    if (trangThai) {
        where.trangThai = trangThai;
    }

    if (!isManager) {
        const memberships = await db.thanhVienDuAn.findAll({
            where: { nguoiDungId: userId, isActive: true },
            attributes: ['duAnId'],
            raw: true
        });
        const projectIds = memberships.map(m => m.duAnId);
        where.id = { [Op.in]: projectIds.length ? projectIds : [-1] };
    }

    const projects = await db.duAn.findAll({
        where,
        include: [
            {
                model: db.taikhoan,
                as: 'nguoiTao',
                attributes: ['MATK', 'username', 'fullname']
            },
            {
                model: db.thanhVienDuAn,
                as: 'thanhViens',
                where: { isActive: true },
                required: false,
                include: [{
                    model: db.taikhoan,
                    as: 'nguoiDung',
                    attributes: ['MATK', 'username', 'fullname', 'tenPhongBan']
                }]
            }
        ],
        order: [['createdAt', 'DESC']]
    });

    return projects.map(p => {
        const item = p.toJSON();
        const activeMembers = item.thanhViens || [];
        const totalMembers = activeMembers.length;
        const avgProgress = totalMembers > 0
            ? Math.round(activeMembers.reduce((sum, m) => sum + (Number(m.tienDoHienTai) || 0), 0) / totalMembers)
            : 0;
        const completedCount = activeMembers.filter(m => m.trangThaiCaNhan === 'COMPLETED').length;
        const pendingReviewCount = activeMembers.filter(m => m.trangThaiCaNhan === 'PENDING_REVIEW').length;
        const myMembership = activeMembers.find(m => Number(m.nguoiDungId) === Number(userId)) || null;

        const deadlineStatus = getDeadlineStatus(item.hanChot, item.trangThai);

        return {
            ...item,
            isOverdue: deadlineStatus.isOverdue,
            isDueToday: deadlineStatus.isDueToday,
            totalMembers,
            avgProgress,
            completedCount,
            pendingReviewCount,
            myMembership
        };
    });
}

/**
 * Lấy chi tiết dự án kèm thành viên, báo cáo tiến độ, lịch sử và danh sách nhân sự có thể thêm.
 */
async function getProjectDetail({ duAnId, userId, isManager }) {
    const project = await db.duAn.findByPk(duAnId, {
        include: [
            { model: db.taikhoan, as: 'nguoiTao', attributes: ['MATK', 'username', 'fullname'] },
            { model: db.taikhoan, as: 'nguoiChot', attributes: ['MATK', 'username', 'fullname'] },
            {
                model: db.thanhVienDuAn,
                as: 'thanhViens',
                include: [
                    { model: db.taikhoan, as: 'nguoiDung', attributes: ['MATK', 'username', 'fullname', 'tenPhongBan', 'chucVu'] },
                    { model: db.taikhoan, as: 'nguoiDuyet', attributes: ['MATK', 'username', 'fullname'] }
                ]
            },
            {
                model: db.baoCaoTienDo,
                as: 'baoCaos',
                include: [
                    { model: db.taikhoan, as: 'nguoiTao', attributes: ['MATK', 'username', 'fullname'] },
                    { model: db.thanhVienDuAn, as: 'thanhVienDuAn', attributes: ['id', 'trangThaiCaNhan', 'isActive'] },
                    {
                        model: db.tepDinhKem,
                        as: 'tepDinhKems',
                        include: [{ model: db.taikhoan, as: 'nguoiTaiLen', attributes: ['MATK', 'username', 'fullname'] }]
                    }
                ]
            },
            {
                model: db.tepDinhKem,
                as: 'tepDinhKems',
                where: { baoCaoTienDoId: null },
                required: false,
                include: [{ model: db.taikhoan, as: 'nguoiTaiLen', attributes: ['MATK', 'username', 'fullname'] }]
            },
            {
                model: db.lichSuDuAn,
                as: 'lichSus',
                include: [
                    { model: db.taikhoan, as: 'nguoiThaoTac', attributes: ['MATK', 'username', 'fullname'] }
                ]
            }
        ],
        order: [
            [{ model: db.thanhVienDuAn, as: 'thanhViens' }, 'isActive', 'DESC'],
            [{ model: db.thanhVienDuAn, as: 'thanhViens' }, 'id', 'ASC'],
            [{ model: db.baoCaoTienDo, as: 'baoCaos' }, 'createdAt', 'DESC'],
            [{ model: db.lichSuDuAn, as: 'lichSus' }, 'createdAt', 'DESC']
        ]
    });

    if (!project) {
        throw new AppError('Không tìm thấy dự án.', 404);
    }

    const data = project.toJSON();
    const activeMembers = (data.thanhViens || []).filter(m => m.isActive);
    const myMembership = activeMembers.find(m => Number(m.nguoiDungId) === Number(userId)) || null;

    if (!isManager && !myMembership) {
        const everMember = (data.thanhViens || []).some(m => Number(m.nguoiDungId) === Number(userId));
        if (!everMember) {
            throw new AppError('Bạn không có quyền xem dự án này.', 403);
        }
    }

    const activeUserIds = activeMembers.map(m => m.nguoiDungId);
    const availableUsers = isManager
        ? await db.taikhoan.findAll({
            where: {
                [Op.or]: [{ isDelete: false }, { isDelete: null }],
                status: 'active',
                ...(activeUserIds.length ? { MATK: { [Op.notIn]: activeUserIds } } : {})
            },
            attributes: ['MATK', 'username', 'fullname', 'tenPhongBan', 'chucVu'],
            order: [['fullname', 'ASC'], ['username', 'ASC']]
        })
        : [];

    const allActiveCompleted = activeMembers.length > 0 && activeMembers.every(m => m.trangThaiCaNhan === 'COMPLETED');
    const avgProgress = activeMembers.length > 0
        ? Math.round(activeMembers.reduce((sum, m) => sum + (Number(m.tienDoHienTai) || 0), 0) / activeMembers.length)
        : 0;

    const projectClosed = CLOSED_PROJECT_STATUSES.includes(data.trangThai);
    const canSubmitReport = Boolean(
        !projectClosed &&
        myMembership &&
        myMembership.isActive &&
        myMembership.vaiTro === 'NHAN_VIEN' &&
        !['PENDING_REVIEW', 'COMPLETED'].includes(myMembership.trangThaiCaNhan)
    );

    const baoCaos = (data.baoCaos || []).map(bc => {
        const canEditOrDelete = Boolean(
            canSubmitReport &&
            !bc.isLocked &&
            Number(bc.nguoiTaoId) === Number(userId)
        );
        return {
            ...bc,
            canEditOrDelete,
            tepDinhKems: (bc.tepDinhKems || []).map(f => ({
                ...f,
                canDelete: Boolean(canEditOrDelete && Number(f.nguoiTaiLenId) === Number(userId))
            }))
        };
    });

    const projectAttachments = (data.tepDinhKems || []).map(f => ({
        ...f,
        canDelete: Boolean(!projectClosed && Number(f.nguoiTaiLenId) === Number(userId))
    }));

    const deadlineStatus = getDeadlineStatus(data.hanChot, data.trangThai);

    return {
        project: {
            ...data,
            baoCaos,
            tepDinhKems: projectAttachments,
            isOverdue: deadlineStatus.isOverdue,
            isDueToday: deadlineStatus.isDueToday,
            isClosed: projectClosed,
            activeMembers,
            inactiveMembers: (data.thanhViens || []).filter(m => !m.isActive),
            allActiveCompleted,
            avgProgress
        },
        myMembership,
        canSubmitReport,
        availableUsers: availableUsers.map(u => u.toJSON())
    };
}

function removePhysicalFile(relativeOrAbsPath) {
    if (!relativeOrAbsPath) return;
    const absPath = path.isAbsolute(relativeOrAbsPath)
        ? relativeOrAbsPath
        : path.resolve(process.cwd(), relativeOrAbsPath);
    try {
        if (fs.existsSync(absPath)) {
            fs.unlinkSync(absPath);
        }
    } catch {
        // Bỏ qua lỗi xóa file vật lý nếu file không tồn tại
    }
}

async function saveUploadedAttachments(transaction, { duAnId, baoCaoTienDoId = null, nguoiTaiLenId, files = [] }) {
    if (!Array.isArray(files) || files.length === 0) return [];

    const targetDir = path.resolve(process.cwd(), 'uploads', 'du-an', String(duAnId));
    fs.mkdirSync(targetDir, { recursive: true });

    const rows = [];
    for (const file of files) {
        const currentAbsPath = path.resolve(file.path);
        const targetAbsPath = path.join(targetDir, file.filename);
        if (currentAbsPath !== targetAbsPath && fs.existsSync(currentAbsPath)) {
            fs.renameSync(currentAbsPath, targetAbsPath);
        }

        const relativePath = path.join('uploads', 'du-an', String(duAnId), file.filename).replace(/\\/g, '/');
        rows.push({
            duAnId,
            baoCaoTienDoId,
            nguoiTaiLenId,
            tenGoc: file.decodedOriginalName || file.originalname,
            tenLuuTru: file.filename,
            duongDan: relativePath,
            mimeType: file.mimetype,
            kichThuoc: file.size
        });
    }

    return db.tepDinhKem.bulkCreate(rows, { transaction });
}

/**
 * Tạo dự án mới + gán thành viên ban đầu (nếu có) trong 1 transaction.
 */
async function createProject({ payload, currentUserId, files = [] }) {
    const tenDuAn = String(payload.tenDuAn || '').trim();
    if (!tenDuAn) {
        files.forEach(f => removePhysicalFile(f.path));
        throw new AppError('Tên dự án không được để trống.', 400);
    }

    const maDuAn = String(payload.maDuAn || '').trim() || generateProjectCode();
    const existingCode = await db.duAn.findOne({ where: { maDuAn } });
    if (existingCode) {
        files.forEach(f => removePhysicalFile(f.path));
        throw new AppError(`Mã dự án "${maDuAn}" đã tồn tại.`, 400);
    }

    const memberIds = normalizeIdArray(payload.memberIds);

    try {
        return await db.sequelize.transaction(async (t) => {
            const project = await db.duAn.create({
                maDuAn,
                tenDuAn,
                moTa: payload.moTa ? String(payload.moTa).trim() : null,
                mucDoUuTien: payload.mucDoUuTien || 'MEDIUM',
                trangThai: 'ASSIGNED',
                ngayBatDau: payload.ngayBatDau || null,
                hanChot: payload.hanChot || null,
                nguoiTaoId: currentUserId
            }, { transaction: t });

            await saveUploadedAttachments(t, {
                duAnId: project.id,
                baoCaoTienDoId: null,
                nguoiTaiLenId: currentUserId,
                files
            });

            await writeAuditLog(t, {
                duAnId: project.id,
                nguoiThaoTacId: currentUserId,
                hanhDong: 'TAO_DU_AN',
                duLieuMoi: { maDuAn, tenDuAn, trangThai: 'ASSIGNED', hanChot: project.hanChot, soTepDinhKem: files.length },
                ghiChu: `Khởi tạo dự án "${tenDuAn}"`
            });

            if (memberIds.length > 0) {
                await addMembersInternal(t, project.id, memberIds, currentUserId);
            }

            return project;
        });
    } catch (err) {
        files.forEach(f => removePhysicalFile(f.path));
        throw err;
    }
}

function normalizeIdArray(input) {
    if (!input) return [];
    const arr = Array.isArray(input) ? input : [input];
    return [...new Set(arr.map(v => Number.parseInt(v, 10)).filter(n => !Number.isNaN(n) && n > 0))];
}

async function addMembersInternal(transaction, duAnId, memberIds, currentUserId) {
    const existingActive = await db.thanhVienDuAn.findAll({
        where: { duAnId, isActive: true },
        attributes: ['nguoiDungId'],
        transaction
    });
    const activeSet = new Set(existingActive.map(m => Number(m.nguoiDungId)));
    const newIds = memberIds.filter(id => !activeSet.has(id));

    if (newIds.length === 0) return [];

    const records = await db.thanhVienDuAn.bulkCreate(
        newIds.map(nguoiDungId => ({
            duAnId,
            nguoiDungId,
            vaiTro: 'NHAN_VIEN',
            trangThaiCaNhan: 'ASSIGNED',
            tienDoHienTai: 0,
            isActive: true
        })),
        { transaction }
    );

    await writeAuditLog(transaction, {
        duAnId,
        nguoiThaoTacId: currentUserId,
        hanhDong: 'THEM_THANH_VIEN',
        duLieuMoi: { nguoiDungIds: newIds },
        ghiChu: `Thêm ${newIds.length} nhân viên vào dự án`
    });

    return records;
}

/**
 * Thêm 1 hoặc nhiều nhân viên vào dự án.
 */
async function addMembers({ duAnId, memberIds, currentUserId }) {
    const ids = normalizeIdArray(memberIds);
    if (ids.length === 0) {
        throw new AppError('Vui lòng chọn ít nhất một nhân viên để thêm vào dự án.', 400);
    }

    return db.sequelize.transaction(async (t) => {
        const project = await db.duAn.findByPk(duAnId, { transaction: t });
        if (!project) throw new AppError('Không tìm thấy dự án.', 404);
        ensureProjectOpen(project);

        const added = await addMembersInternal(t, project.id, ids, currentUserId);
        if (added.length === 0) {
            throw new AppError('Các nhân viên được chọn đã là thành viên đang hoạt động của dự án.', 400);
        }
        return added;
    });
}

/**
 * Gỡ nhân viên khỏi dự án (soft remove: isActive = false, ngayGoBo = new Date()).
 */
async function removeMember({ duAnId, memberId, currentUserId }) {
    return db.sequelize.transaction(async (t) => {
        const project = await db.duAn.findByPk(duAnId, { transaction: t });
        if (!project) throw new AppError('Không tìm thấy dự án.', 404);
        ensureProjectOpen(project);

        const member = await db.thanhVienDuAn.findOne({
            where: { id: memberId, duAnId: project.id, isActive: true },
            transaction: t
        });
        if (!member) {
            throw new AppError('Không tìm thấy thành viên đang hoạt động trong dự án.', 404);
        }

        const oldState = { isActive: member.isActive, trangThaiCaNhan: member.trangThaiCaNhan };
        await member.update({
            isActive: false,
            ngayGoBo: new Date()
        }, { transaction: t });
        const username = await findUsername(member.nguoiDungId);
        await writeAuditLog(t, {
            duAnId: project.id,
            nguoiThaoTacId: currentUserId,
            hanhDong: 'GO_THANH_VIEN',
            duLieuCu: oldState,
            duLieuMoi: { nguoiDungId: member.nguoiDungId, isActive: false, ngayGoBo: member.ngayGoBo },
            ghiChu: `Gỡ nhân viên ${username}  (MATK: ${member.nguoiDungId}) khỏi dự án`
        });

        return member;
    });
}

/**
 * Cập nhật thông tin dự án (mô tả, deadline, mức ưu tiên, tệp đính kèm...).
 */
async function updateProject({ duAnId, payload, currentUserId, files = [] }) {
    try {
        return await db.sequelize.transaction(async (t) => {
            const project = await db.duAn.findByPk(duAnId, { transaction: t });
            if (!project) throw new AppError('Không tìm thấy dự án.', 404);
            ensureProjectOpen(project);

            const tenDuAn = String(payload.tenDuAn || '').trim();
            if (!tenDuAn) throw new AppError('Tên dự án không được để trống.', 400);

            const oldData = {
                tenDuAn: project.tenDuAn,
                mucDoUuTien: project.mucDoUuTien,
                ngayBatDau: project.ngayBatDau,
                hanChot: project.hanChot
            };

            await project.update({
                tenDuAn,
                moTa: payload.moTa !== undefined ? (String(payload.moTa).trim() || null) : project.moTa,
                mucDoUuTien: payload.mucDoUuTien || project.mucDoUuTien,
                ngayBatDau: payload.ngayBatDau || null,
                hanChot: payload.hanChot || null
            }, { transaction: t });

            await saveUploadedAttachments(t, {
                duAnId: project.id,
                baoCaoTienDoId: null,
                nguoiTaiLenId: currentUserId,
                files
            });

            await writeAuditLog(t, {
                duAnId: project.id,
                nguoiThaoTacId: currentUserId,
                hanhDong: 'CAP_NHAT_DU_AN',
                duLieuCu: oldData,
                duLieuMoi: {
                    tenDuAn: project.tenDuAn,
                    mucDoUuTien: project.mucDoUuTien,
                    ngayBatDau: project.ngayBatDau,
                    hanChot: project.hanChot,
                    soTepMoi: files.length
                },
                ghiChu: 'Cập nhật thông tin dự án'
            });

            return project;
        });
    } catch (err) {
        files.forEach(f => removePhysicalFile(f.path));
        throw err;
    }
}

/**
 * Nhân viên tạo báo cáo tiến độ (0-99%) hoặc báo cáo hoàn tất (100%).
 */
async function createReport({ duAn, thanhVien, currentUserId, payload, files = [] }) {
    const loaiBaoCao = String(payload.loaiBaoCao || 'TIEN_DO').trim().toUpperCase();
    if (!['TIEN_DO', 'HOAN_TAT'].includes(loaiBaoCao)) {
        files.forEach(f => removePhysicalFile(f.path));
        throw new AppError('Loại báo cáo không hợp lệ (chỉ nhận TIEN_DO hoặc HOAN_TAT).', 400);
    }

    const noiDung = String(payload.noiDung || '').trim();
    if (!noiDung) {
        files.forEach(f => removePhysicalFile(f.path));
        throw new AppError('Vui lòng nhập nội dung báo cáo.', 400);
    }

    let phanTram = Number.parseInt(payload.phanTramHoanThanh, 10);
    if (loaiBaoCao === 'HOAN_TAT') {
        phanTram = 100;
    } else if (Number.isNaN(phanTram) || phanTram < 0 || phanTram > 99) {
        files.forEach(f => removePhysicalFile(f.path));
        throw new AppError('Báo cáo tiến độ phải có phần trăm hoàn thành từ 0 đến 99.', 400);
    }

    try {
        return await db.sequelize.transaction(async (t) => {
            const oldMemberStatus = thanhVien.trangThaiCaNhan;
            const oldProjectStatus = duAn.trangThai;
            const isCompletion = loaiBaoCao === 'HOAN_TAT';

            const report = await db.baoCaoTienDo.create({
                duAnId: duAn.id,
                thanhVienDuAnId: thanhVien.id,
                nguoiTaoId: currentUserId,
                loaiBaoCao,
                phanTramHoanThanh: phanTram,
                noiDung,
                vuongMac: payload.vuongMac ? String(payload.vuongMac).trim() : null,
                isLocked: isCompletion
            }, { transaction: t });

            await saveUploadedAttachments(t, {
                duAnId: duAn.id,
                baoCaoTienDoId: report.id,
                nguoiTaiLenId: currentUserId,
                files
            });

            if (isCompletion) {
                await db.baoCaoTienDo.update(
                    { isLocked: true },
                    {
                        where: { thanhVienDuAnId: thanhVien.id },
                        transaction: t
                    }
                );

                await thanhVien.update({
                    trangThaiCaNhan: 'PENDING_REVIEW',
                    tienDoHienTai: 100,
                    ngayNopHoanTat: new Date()
                }, { transaction: t });
            } else {
                const nextMemberStatus = ['ASSIGNED', 'REVISION_REQUIRED'].includes(thanhVien.trangThaiCaNhan)
                    ? 'IN_PROGRESS'
                    : thanhVien.trangThaiCaNhan;

                await thanhVien.update({
                    trangThaiCaNhan: nextMemberStatus,
                    tienDoHienTai: phanTram
                }, { transaction: t });
            }

            if (duAn.trangThai === 'ASSIGNED') {
                await duAn.update({ trangThai: 'IN_PROGRESS' }, { transaction: t });
            }

            await writeAuditLog(t, {
                duAnId: duAn.id,
                nguoiThaoTacId: currentUserId,
                hanhDong: isCompletion ? 'NOP_BAO_CAO_HOAN_TAT' : 'BAO_CAO_TIEN_DO',
                duLieuCu: { trangThaiCaNhan: oldMemberStatus, trangThaiDuAn: oldProjectStatus },
                duLieuMoi: {
                    baoCaoId: report.id,
                    loaiBaoCao,
                    phanTramHoanThanh: phanTram,
                    trangThaiCaNhan: thanhVien.trangThaiCaNhan,
                    trangThaiDuAn: duAn.trangThai,
                    soTepDinhKem: files.length
                },
                ghiChu: isCompletion
                    ? 'Nhân viên nộp báo cáo hoàn tất (100%), chờ quản lý nghiệm thu'
                    : `Nhân viên cập nhật tiến độ (${phanTram}%)`
            });

            return report;
        });
    } catch (err) {
        files.forEach(f => removePhysicalFile(f.path));
        throw err;
    }
}

/**
 * Nhân viên sửa báo cáo của chính mình (khi chưa bị khóa).
 */
async function updateReport({ baoCao, thanhVien, currentUserId, payload, files = [] }) {
    const noiDung = String(payload.noiDung || '').trim();
    if (!noiDung) {
        files.forEach(f => removePhysicalFile(f.path));
        throw new AppError('Nội dung báo cáo không được để trống.', 400);
    }

    let phanTram = Number.parseInt(payload.phanTramHoanThanh, 10);
    if (baoCao.loaiBaoCao === 'HOAN_TAT') {
        phanTram = 100;
    } else if (Number.isNaN(phanTram) || phanTram < 0 || phanTram > 99) {
        files.forEach(f => removePhysicalFile(f.path));
        throw new AppError('Phần trăm hoàn thành phải từ 0 đến 99.', 400);
    }

    try {
        return await db.sequelize.transaction(async (t) => {
            const oldData = {
                phanTramHoanThanh: baoCao.phanTramHoanThanh,
                noiDung: baoCao.noiDung,
                vuongMac: baoCao.vuongMac
            };

            await baoCao.update({
                phanTramHoanThanh: phanTram,
                noiDung,
                vuongMac: payload.vuongMac !== undefined ? (String(payload.vuongMac).trim() || null) : baoCao.vuongMac
            }, { transaction: t });

            await saveUploadedAttachments(t, {
                duAnId: baoCao.duAnId,
                baoCaoTienDoId: baoCao.id,
                nguoiTaiLenId: currentUserId,
                files
            });

            if (baoCao.loaiBaoCao === 'TIEN_DO') {
                const latest = await db.baoCaoTienDo.findOne({
                    where: { thanhVienDuAnId: thanhVien.id },
                    order: [['createdAt', 'DESC'], ['id', 'DESC']],
                    transaction: t
                });
                if (latest && latest.id === baoCao.id) {
                    await thanhVien.update({ tienDoHienTai: phanTram }, { transaction: t });
                }
            }

            await writeAuditLog(t, {
                duAnId: baoCao.duAnId,
                nguoiThaoTacId: currentUserId,
                hanhDong: 'SUA_BAO_CAO',
                duLieuCu: oldData,
                duLieuMoi: { phanTramHoanThanh: phanTram, noiDung: baoCao.noiDung, soTepMoi: files.length },
                ghiChu: `Chỉnh sửa báo cáo #${baoCao.id}`
            });

            return baoCao;
        });
    } catch (err) {
        files.forEach(f => removePhysicalFile(f.path));
        throw err;
    }
}

/**
 * Nhân viên xóa báo cáo của chính mình (khi chưa bị khóa).
 */
async function deleteReport({ baoCao, thanhVien, currentUserId }) {
    const attachedFiles = await db.tepDinhKem.findAll({
        where: { baoCaoTienDoId: baoCao.id },
        raw: true
    });

    await db.sequelize.transaction(async (t) => {
        const deletedId = baoCao.id;
        const duAnId = baoCao.duAnId;
        const oldData = {
            id: deletedId,
            loaiBaoCao: baoCao.loaiBaoCao,
            phanTramHoanThanh: baoCao.phanTramHoanThanh,
            noiDung: baoCao.noiDung
        };

        await baoCao.destroy({ transaction: t });

        const latest = await db.baoCaoTienDo.findOne({
            where: { thanhVienDuAnId: thanhVien.id },
            order: [['createdAt', 'DESC'], ['id', 'DESC']],
            transaction: t
        });
        await thanhVien.update({
            tienDoHienTai: latest ? (latest.phanTramHoanThanh || 0) : 0
        }, { transaction: t });

        await writeAuditLog(t, {
            duAnId,
            nguoiThaoTacId: currentUserId,
            hanhDong: 'XOA_BAO_CAO',
            duLieuCu: oldData,
            ghiChu: `Xóa báo cáo #${deletedId}`
        });
    });

    attachedFiles.forEach(f => removePhysicalFile(f.duongDan));
}

/**
 * Quản lý chốt hoàn tất cho từng nhân viên.
 */
async function approveMember({ duAnId, memberId, currentUserId }) {
    return db.sequelize.transaction(async (t) => {
        const project = await db.duAn.findByPk(duAnId, { transaction: t });
        if (!project) throw new AppError('Không tìm thấy dự án.', 404);
        ensureProjectOpen(project);

        const member = await db.thanhVienDuAn.findOne({
            where: { id: memberId, duAnId: project.id, isActive: true },
            transaction: t
        });
        if (!member) throw new AppError('Không tìm thấy thành viên đang hoạt động.', 404);

        const oldStatus = member.trangThaiCaNhan;
        await member.update({
            trangThaiCaNhan: 'COMPLETED',
            tienDoHienTai: 100,
            nguoiDuyetId: currentUserId,
            ngayDuyet: new Date(),
            lyDoTraVe: null
        }, { transaction: t });

        await db.baoCaoTienDo.update(
            { isLocked: true },
            { where: { thanhVienDuAnId: member.id }, transaction: t }
        );
        const username = await findUsername(member.nguoiDungId);
        await writeAuditLog(t, {
            duAnId: project.id,
            nguoiThaoTacId: currentUserId,
            hanhDong: 'NGHIEM_THU_HOAN_TAT_THANH_VIEN',
            duLieuCu: { nguoiDungId: member.nguoiDungId, trangThaiCaNhan: oldStatus },
            duLieuMoi: { nguoiDungId: member.nguoiDungId, trangThaiCaNhan: 'COMPLETED' },
            ghiChu: `Chốt hoàn tất phần việc cho nhân viên ${username} (MATK: ${member.nguoiDungId})`
        });

        const remainingIncomplete = await db.thanhVienDuAn.count({
            where: {
                duAnId: project.id,
                isActive: true,
                trangThaiCaNhan: { [Op.ne]: 'COMPLETED' }
            },
            transaction: t
        });

        return { member, allMembersCompleted: remainingIncomplete === 0 };
    });
}

/**
 * Quản lý yêu cầu làm lại (trả về) cho nhân viên, bắt buộc có lý do trả về.
 */
async function returnMember({ duAnId, memberId, lyDoTraVe, currentUserId }) {
    const reason = String(lyDoTraVe || '').trim();
    if (!reason) {
        throw new AppError('Vui lòng nhập lý do trả về để nhân viên biết cần chỉnh sửa gì.', 400);
    }

    return db.sequelize.transaction(async (t) => {
        const project = await db.duAn.findByPk(duAnId, { transaction: t });
        if (!project) throw new AppError('Không tìm thấy dự án.', 404);
        ensureProjectOpen(project);

        const member = await db.thanhVienDuAn.findOne({
            where: { id: memberId, duAnId: project.id, isActive: true },
            transaction: t
        });
        if (!member) throw new AppError('Không tìm thấy thành viên đang hoạt động.', 404);

        const oldStatus = member.trangThaiCaNhan;
        await member.update({
            trangThaiCaNhan: 'REVISION_REQUIRED',
            lyDoTraVe: reason,
            nguoiDuyetId: currentUserId,
            ngayDuyet: new Date()
        }, { transaction: t });

        // Mở khóa lại quyền báo cáo cho nhân viên đó
        await db.baoCaoTienDo.update(
            { isLocked: false },
            { where: { thanhVienDuAnId: member.id }, transaction: t }
        );
        const username = await findUsername(member.nguoiDungId);

        await writeAuditLog(t, {
            duAnId: project.id,
            nguoiThaoTacId: currentUserId,
            hanhDong: 'TRA_VE_LAM_LAI',
            duLieuCu: { nguoiDungId: member.nguoiDungId, trangThaiCaNhan: oldStatus },
            duLieuMoi: { nguoiDungId: member.nguoiDungId, trangThaiCaNhan: 'REVISION_REQUIRED', lyDoTraVe: reason },
            ghiChu: `Trả về yêu cầu làm lại cho nhân viên ${username}  (MATK: ${member.nguoiDungId}): ${reason}`
        });

        return member;
    });
}

async function findUsername(id) {
    const taikhoan = await db.taikhoan.findByPk(id);

    return taikhoan
        ? taikhoan.fullname || taikhoan.username
        : 'noname';
}
/**
 * Quản lý chốt hoàn tất toàn bộ dự án.
 */
async function completeProject({ duAnId, currentUserId }) {
    return db.sequelize.transaction(async (t) => {
        const project = await db.duAn.findByPk(duAnId, { transaction: t });
        if (!project) throw new AppError('Không tìm thấy dự án.', 404);
        ensureProjectOpen(project);

        const oldStatus = project.trangThai;
        await project.update({
            trangThai: 'COMPLETED',
            nguoiChotId: currentUserId,
            ngayChot: new Date()
        }, { transaction: t });

        await writeAuditLog(t, {
            duAnId: project.id,
            nguoiThaoTacId: currentUserId,
            hanhDong: 'CHOT_HOAN_TAT_DU_AN',
            duLieuCu: { trangThai: oldStatus },
            duLieuMoi: { trangThai: 'COMPLETED', nguoiChotId: currentUserId },
            ghiChu: 'Quản lý chốt hoàn tất dự án'
        });

        return project;
    });
}

/**
 * Quản lý hủy dự án (bắt buộc nhập lý do hủy).
 */
async function cancelProject({ duAnId, lyDoHuy, currentUserId }) {
    const reason = String(lyDoHuy || '').trim();
    if (!reason) {
        throw new AppError('Vui lòng nhập lý do hủy dự án.', 400);
    }

    return db.sequelize.transaction(async (t) => {
        const project = await db.duAn.findByPk(duAnId, { transaction: t });
        if (!project) throw new AppError('Không tìm thấy dự án.', 404);
        ensureProjectOpen(project);

        const oldStatus = project.trangThai;
        await project.update({
            trangThai: 'CANCELLED',
            lyDoHuy: reason,
            nguoiChotId: currentUserId,
            ngayChot: new Date()
        }, { transaction: t });

        await writeAuditLog(t, {
            duAnId: project.id,
            nguoiThaoTacId: currentUserId,
            hanhDong: 'HUY_DU_AN',
            duLieuCu: { trangThai: oldStatus },
            duLieuMoi: { trangThai: 'CANCELLED', lyDoHuy: reason },
            ghiChu: `Hủy dự án: ${reason}`
        });

        return project;
    });
}

/**
 * Kiểm tra quyền xem/tải tệp đính kèm (Quản lý hoặc thành viên thuộc dự án).
 */
async function getAttachmentForDownload({ attachmentId, userId, isManager }) {
    const file = await db.tepDinhKem.findByPk(attachmentId);
    if (!file) {
        throw new AppError('Không tìm thấy tệp đính kèm.', 404);
    }

    if (!isManager) {
        const member = await db.thanhVienDuAn.findOne({
            where: {
                duAnId: file.duAnId,
                nguoiDungId: userId,
                isActive: true
            }
        });
        if (!member) {
            throw new AppError('Bạn không có quyền truy cập tệp đính kèm của dự án này.', 403);
        }
    }

    const absPath = path.resolve(process.cwd(), file.duongDan);
    if (!fs.existsSync(absPath)) {
        throw new AppError('Tệp vật lý không tồn tại trên hệ thống.', 404);
    }

    const isInline = file.mimeType === 'application/pdf' || file.mimeType.startsWith('image/');
    return {
        file,
        absPath,
        disposition: isInline ? 'inline' : 'attachment'
    };
}

/**
 * Xóa tệp đính kèm theo quy tắc 4 lớp:
 * - Dự án chưa đóng (COMPLETED / CANCELLED)
 * - Chỉ nguoiTaiLenId mới được xóa file của mình
 * - Nếu là tệp của báo cáo: thành viên phải active, báo cáo isLocked = false, trạng thái cá nhân chưa PENDING_REVIEW/COMPLETED
 * - Xóa trong DB thành công thì xóa luôn file vật lý trên ổ cứng.
 */
async function deleteAttachment({ attachmentId, userId, isManager }) {
    const file = await db.tepDinhKem.findByPk(attachmentId, {
        include: [
            { model: db.duAn, as: 'duAn' },
            { model: db.baoCaoTienDo, as: 'baoCaoTienDo' }
        ]
    });

    if (!file) {
        throw new AppError('Không tìm thấy tệp đính kèm.', 404);
    }

    const duAn = file.duAn;
    if (!duAn || CLOSED_PROJECT_STATUSES.includes(duAn.trangThai)) {
        throw new AppError('Dự án đã hoàn tất hoặc bị hủy, không thể xóa tệp đính kèm.', 403);
    }

    if (Number(file.nguoiTaiLenId) !== Number(userId)) {
        throw new AppError('Bạn chỉ được phép xóa tệp đính kèm do chính mình tải lên.', 403);
    }

    if (file.baoCaoTienDoId) {
        const baoCao = file.baoCaoTienDo;
        if (!baoCao || baoCao.isLocked) {
            throw new AppError('Báo cáo đã bị khóa, không thể xóa tệp đính kèm.', 403);
        }

        const thanhVien = await db.thanhVienDuAn.findOne({
            where: {
                duAnId: duAn.id,
                nguoiDungId: userId,
                isActive: true,
                vaiTro: 'NHAN_VIEN'
            }
        });
        if (!thanhVien || ['PENDING_REVIEW', 'COMPLETED'].includes(thanhVien.trangThaiCaNhan)) {
            throw new AppError('Phần việc của bạn không còn quyền chỉnh sửa hoặc đang chờ nghiệm thu.', 403);
        }
    } else if (!isManager) {
        const thanhVien = await db.thanhVienDuAn.findOne({
            where: {
                duAnId: duAn.id,
                nguoiDungId: userId,
                isActive: true
            }
        });
        if (!thanhVien || ['PENDING_REVIEW', 'COMPLETED'].includes(thanhVien.trangThaiCaNhan)) {
            throw new AppError('Bạn không có quyền xóa tệp đính kèm này.', 403);
        }
    }

    const duAnId = file.duAnId;
    const tenGoc = file.tenGoc;
    const duongDan = file.duongDan;

    await db.sequelize.transaction(async (t) => {
        await file.destroy({ transaction: t });
        await writeAuditLog(t, {
            duAnId,
            nguoiThaoTacId: userId,
            hanhDong: 'XOA_TEP_DINH_KEM',
            duLieuCu: { id: attachmentId, tenGoc, baoCaoTienDoId: file.baoCaoTienDoId },
            ghiChu: `Xóa tệp đính kèm "${tenGoc}"`
        });
    });

    removePhysicalFile(duongDan);
    return { duAnId, tenGoc };
}

module.exports = {
    AppError,
    isOverdue,
    listProjects,
    getProjectDetail,
    createProject,
    updateProject,
    addMembers,
    removeMember,
    createReport,
    updateReport,
    deleteReport,
    approveMember,
    returnMember,
    completeProject,
    cancelProject,
    getAttachmentForDownload,
    deleteAttachment
};
