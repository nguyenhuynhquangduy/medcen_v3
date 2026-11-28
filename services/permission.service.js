const db = require('../db/models');

/**
 * Tính lại bảng quyết định `taikhoan_quyen` cho một tài khoản từ các nhóm quyền đang tham gia (OR logic).
 * Nếu tài khoản không còn nhóm nào có quyền, các dòng quyền tương ứng sẽ được xóa.
 * syncUserPermissionsFromGroups: tự động gộp quyền cao nhất (OR trên 4 cờ C-R-U-D) từ tất cả nhóm user đang tham gia xuống bảng taikhoan_quyen.
 * updateUserRoles: cập nhật nhóm quyền của user (taikhoan_nhomquyen) và đồng bộ xuống taikhoan_quyen.
 * syncRoleMembers: đồng bộ quyền của nhóm xuống toàn bộ thành viên trong nhóm.
 * updateUserDirectPermissions: lưu chỉnh sửa CRUD chi tiết trực tiếp cho từng user.
 */
async function syncUserPermissionsFromGroups(matk, options = {}) {
    const transaction = options.transaction || null;

    const userRoles = await db.taikhoan_nhomquyen.findAll({
        where: { MATK: matk },
        include: [{
            model: db.nhomquyen,
            as: 'nhomquyen',
            where: { isActive: true },
            required: true,
            include: [{
                model: db.nhomquyen_quyen,
                as: 'chiTietQuyen',
                required: false,
                include: [{
                    model: db.quyen,
                    as: 'quyen',
                    where: { isActive: true },
                    required: true
                }]
            }]
        }],
        transaction
    });

    const mergedByQuyenId = new Map();

    for (const userRole of userRoles) {
        const chiTietList = userRole.nhomquyen?.chiTietQuyen || [];
        for (const item of chiTietList) {
            const quyenId = item.quyenId;
            const current = mergedByQuyenId.get(quyenId) || {
                coTheTao: false,
                coTheXem: false,
                coTheSua: false,
                coTheXoa: false
            };

            current.coTheTao = current.coTheTao || Boolean(item.coTheTao);
            current.coTheXem = current.coTheXem || Boolean(item.coTheXem);
            current.coTheSua = current.coTheSua || Boolean(item.coTheSua);
            current.coTheXoa = current.coTheXoa || Boolean(item.coTheXoa);

            if (current.coTheTao || current.coTheXem || current.coTheSua || current.coTheXoa) {
                mergedByQuyenId.set(quyenId, current);
            }
        }
    }

    const activeQuyenIds = Array.from(mergedByQuyenId.keys());
    const now = new Date();

    if (activeQuyenIds.length === 0) {
        await db.taikhoan_quyen.destroy({
            where: { MATK: matk },
            transaction
        });
        return;
    }

    // Xóa các quyền không còn trong bất kỳ nhóm nào
    await db.taikhoan_quyen.destroy({
        where: {
            MATK: matk,
            quyenId: { [db.Sequelize.Op.notIn]: activeQuyenIds }
        },
        transaction
    });

    for (const [quyenId, flags] of mergedByQuyenId.entries()) {
        const existing = await db.taikhoan_quyen.findOne({
            where: { MATK: matk, quyenId },
            transaction
        });

        if (existing) {
            await existing.update({
                ...flags,
                capNhatLanCuoi: now
            }, { transaction });
        } else {
            await db.taikhoan_quyen.create({
                MATK: matk,
                quyenId,
                ...flags,
                capNhatLanCuoi: now
            }, { transaction });
        }
    }
}

/**
 * Cập nhật danh sách nhóm quyền của user và đồng bộ xuống `taikhoan_quyen`.
 */
async function updateUserRoles(matk, nhomQuyenIds = []) {
    const cleanRoleIds = [...new Set(
        (Array.isArray(nhomQuyenIds) ? nhomQuyenIds : [nhomQuyenIds])
            .map(id => Number.parseInt(id, 10))
            .filter(id => Number.isInteger(id) && id > 0)
    )];

    return db.sequelize.transaction(async (transaction) => {
        await db.taikhoan_nhomquyen.destroy({
            where: { MATK: matk },
            transaction
        });

        if (cleanRoleIds.length > 0) {
            await db.taikhoan_nhomquyen.bulkCreate(
                cleanRoleIds.map(nhomQuyenId => ({
                    MATK: matk,
                    nhomQuyenId
                })),
                { transaction }
            );
        }

        await syncUserPermissionsFromGroups(matk, { transaction });
    });
}

/**
 * Đồng bộ quyền của một nhóm xuống toàn bộ thành viên đang thuộc nhóm đó.
 */
async function syncRoleMembers(nhomQuyenId, transaction = null) {
    const members = await db.taikhoan_nhomquyen.findAll({
        where: { nhomQuyenId },
        attributes: ['MATK'],
        raw: true,
        transaction
    });

    const uniqueMatks = [...new Set(members.map(m => m.MATK))];
    for (const matk of uniqueMatks) {
        await syncUserPermissionsFromGroups(matk, { transaction });
    }
    return uniqueMatks.length;
}

/**
 * Cập nhật trực tiếp bảng quyết định `taikhoan_quyen` cho một user (cho phép bỏ/chọn từng cờ CRUD).
 */
async function updateUserDirectPermissions(matk, permissionEntries = []) {
    return db.sequelize.transaction(async (transaction) => {
        const now = new Date();
        const keepQuyenIds = [];

        for (const entry of permissionEntries) {
            const quyenId = Number.parseInt(entry.quyenId, 10);
            if (!Number.isInteger(quyenId) || quyenId <= 0) continue;

            const flags = {
                coTheTao: Boolean(entry.coTheTao),
                coTheXem: Boolean(entry.coTheXem),
                coTheSua: Boolean(entry.coTheSua),
                coTheXoa: Boolean(entry.coTheXoa)
            };

            const hasAny = flags.coTheTao || flags.coTheXem || flags.coTheSua || flags.coTheXoa;
            if (!hasAny) continue;

            keepQuyenIds.push(quyenId);

            const existing = await db.taikhoan_quyen.findOne({
                where: { MATK: matk, quyenId },
                transaction
            });

            if (existing) {
                await existing.update({ ...flags, capNhatLanCuoi: now }, { transaction });
            } else {
                await db.taikhoan_quyen.create({
                    MATK: matk,
                    quyenId,
                    ...flags,
                    capNhatLanCuoi: now
                }, { transaction });
            }
        }

        if (keepQuyenIds.length === 0) {
            await db.taikhoan_quyen.destroy({
                where: { MATK: matk },
                transaction
            });
        } else {
            await db.taikhoan_quyen.destroy({
                where: {
                    MATK: matk,
                    quyenId: { [db.Sequelize.Op.notIn]: keepQuyenIds }
                },
                transaction
            });
        }
    });
}

module.exports = {
    syncUserPermissionsFromGroups,
    updateUserRoles,
    syncRoleMembers,
    updateUserDirectPermissions
};
