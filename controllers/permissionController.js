const { Op } = require('sequelize');
const db = require('../db/models');
const permissionService = require('../services/permission.service');

// Tab 1 — Danh mục Quyền (quyen): Tìm kiếm, Tạo, Sửa, Xóa quyền.
// Tab 2 — Nhóm quyền (nhomquyen): Tìm kiếm, Tạo, Sửa, Xóa nhóm (chặn xóa nhóm isSystem: true), và cấu hình ma trận thêm/xóa/chọn CRUD từng quyền cho nhóm (kèm tùy chọn đồng bộ ngay xuống thành viên).
// Tab 3 — Phân quyền Người dùng: Tìm kiếm tài khoản, Gán nhiều nhóm quyền cho user, Chỉnh CRUD chi tiết từng quyền của user, và nút Khôi phục theo nhóm.
function trimOrNull(value) {
    if (value === undefined || value === null) return null;
    const trimmed = String(value).trim();
    return trimmed.length > 0 ? trimmed : null;
}

function isChecked(value) {
    return value === true || value === 'true' || value === '1' || value === 'on' || value === 1;
}

function redirectTab(res, tab = 'quyen') {
    const allowedTabs = ['quyen', 'nhomquyen', 'phanquyen'];
    const safeTab = allowedTabs.includes(tab) ? tab : 'quyen';
    return res.redirect(`/admin/permissions?tab=${safeTab}`);
}

/**
 * Parse ma trận quyền từ form body dạng `perms[q_<quyenId>][coTheTao|coTheXem|coTheSua|coTheXoa]`.
 * Dùng tiền tố `q_` để tránh `qs` tự chuyển object key số thành sparse array (lệch index 0-based).
 */
function parsePermissionMatrix(bodyPerms) {
    if (!bodyPerms || typeof bodyPerms !== 'object') return [];
    return Object.entries(bodyPerms).map(([rawKey, flags]) => {
        const cleanId = String(rawKey).replace(/^q_/, '');
        return {
            quyenId: Number.parseInt(cleanId, 10),
            coTheTao: isChecked(flags?.coTheTao),
            coTheXem: isChecked(flags?.coTheXem),
            coTheSua: isChecked(flags?.coTheSua),
            coTheXoa: isChecked(flags?.coTheXoa)
        };
    }).filter(item => Number.isInteger(item.quyenId) && item.quyenId > 0);
}

/**
 * GET /admin/permissions — Trang quản trị phân quyền (3 tab: Quyền, Nhóm quyền, Phân quyền User)
 */
const index = async (req, res, next) => {
    try {
        const activeTab = ['quyen', 'nhomquyen', 'phanquyen'].includes(req.query.tab)
            ? req.query.tab
            : 'quyen';
        const search = trimOrNull(req.query.q) || '';

        const [quyens, nhomquyens, users] = await Promise.all([
            db.quyen.findAll({
                order: [['nhomChucNang', 'ASC'], ['id', 'ASC']]
            }),
            db.nhomquyen.findAll({
                include: [
                    {
                        model: db.nhomquyen_quyen,
                        as: 'chiTietQuyen',
                        include: [{ model: db.quyen, as: 'quyen' }]
                    },
                    {
                        model: db.taikhoan_nhomquyen,
                        as: 'chiTietTaiKhoan',
                        attributes: ['id', 'MATK']
                    }
                ],
                order: [['id', 'ASC']]
            }),
            db.taikhoan.findAll({
                where: {
                    [Op.or]: [{ isDelete: false }, { isDelete: null }]
                },
                include: [
                    {
                        model: db.nhomquyen,
                        as: 'nhomquyens',
                        through: { attributes: [] },
                        required: false
                    },
                    {
                        model: db.taikhoan_quyen,
                        as: 'chiTietQuyen',
                        include: [{ model: db.quyen, as: 'quyen' }],
                        required: false
                    }
                ],
                order: [['MATK', 'ASC']]
            })
        ]);

        const quyenList = quyens.map(q => q.toJSON());

        const nhomQuyenList = nhomquyens.map((nq) => {
            const data = nq.toJSON();
            const permMap = {};
            for (const ct of (data.chiTietQuyen || [])) {
                permMap[ct.quyenId] = {
                    coTheTao: Boolean(ct.coTheTao),
                    coTheXem: Boolean(ct.coTheXem),
                    coTheSua: Boolean(ct.coTheSua),
                    coTheXoa: Boolean(ct.coTheXoa),
                    tenQuyen: ct.quyen?.tenQuyen || '',
                    maQuyen: ct.quyen?.maQuyen || ''
                };
            }
            return {
                ...data,
                permMap,
                permissionCount: (data.chiTietQuyen || []).length,
                memberCount: (data.chiTietTaiKhoan || []).length
            };
        });

        const userList = users.map((u) => {
            const data = u.toJSON();
            const permMap = {};
            for (const ct of (data.chiTietQuyen || [])) {
                permMap[ct.quyenId] = {
                    coTheTao: Boolean(ct.coTheTao),
                    coTheXem: Boolean(ct.coTheXem),
                    coTheSua: Boolean(ct.coTheSua),
                    coTheXoa: Boolean(ct.coTheXoa),
                    tenQuyen: ct.quyen?.tenQuyen || '',
                    maQuyen: ct.quyen?.maQuyen || ''
                };
            }
            return {
                ...data,
                roleIds: (data.nhomquyens || []).map(r => r.id),
                permMap,
                permissionCount: (data.chiTietQuyen || []).length
            };
        });

        // Lọc tìm kiếm theo tab đang mở
        const keyword = search.toLowerCase();
        const filteredQuyens = keyword && activeTab === 'quyen'
            ? quyenList.filter(q =>
                (q.maQuyen || '').toLowerCase().includes(keyword) ||
                (q.tenQuyen || '').toLowerCase().includes(keyword) ||
                (q.nhomChucNang || '').toLowerCase().includes(keyword)
            )
            : quyenList;

        const filteredNhomQuyens = keyword && activeTab === 'nhomquyen'
            ? nhomQuyenList.filter(nq =>
                (nq.maNhom || '').toLowerCase().includes(keyword) ||
                (nq.tenNhom || '').toLowerCase().includes(keyword)
            )
            : nhomQuyenList;

        const filteredUsers = keyword && activeTab === 'phanquyen'
            ? userList.filter(u =>
                (u.username || '').toLowerCase().includes(keyword) ||
                (u.fullname || '').toLowerCase().includes(keyword) ||
                (u.tenPhongBan || '').toLowerCase().includes(keyword)
            )
            : userList;

        return res.render('pages/admin/permissions', {
            title: 'Quản trị phân quyền - MEDCEN',
            activeTab,
            search,
            quyens: filteredQuyens,
            allQuyens: quyenList,
            nhomquyens: filteredNhomQuyens,
            allNhomQuyens: nhomQuyenList,
            users: filteredUsers,
            stats: {
                totalQuyens: quyenList.length,
                totalNhomQuyens: nhomQuyenList.length,
                totalUsers: userList.length
            }
        });
    } catch (err) {
        console.error('Lỗi tải trang quản trị phân quyền:', err);
        return next(err);
    }
};

// ============================================================================
// TAB 1: CRUD QUYỀN (quyen)
// ============================================================================

const createQuyen = async (req, res) => {
    try {
        const maQuyen = trimOrNull(req.body.maQuyen);
        const tenQuyen = trimOrNull(req.body.tenQuyen);
        if (!maQuyen || !tenQuyen) {
            req.flash('error', 'Vui lòng nhập đầy đủ Mã quyền và Tên quyền.');
            return redirectTab(res, 'quyen');
        }

        const existing = await db.quyen.findOne({ where: { maQuyen } });
        if (existing) {
            req.flash('error', `Mã quyền "${maQuyen}" đã tồn tại.`);
            return redirectTab(res, 'quyen');
        }

        await db.quyen.create({
            maQuyen,
            tenQuyen,
            nhomChucNang: trimOrNull(req.body.nhomChucNang) || 'Chung',
            moTa: trimOrNull(req.body.moTa),
            isActive: req.body.isActive === undefined ? true : isChecked(req.body.isActive)
        });

        req.flash('success', `Đã tạo quyền "${tenQuyen}" (${maQuyen}).`);
        return redirectTab(res, 'quyen');
    } catch (err) {
        req.flash('error', `Không thể tạo quyền: ${err.message}`);
        return redirectTab(res, 'quyen');
    }
};

const updateQuyen = async (req, res) => {
    try {
        const quyen = await db.quyen.findByPk(req.params.id);
        if (!quyen) {
            req.flash('error', 'Không tìm thấy quyền cần cập nhật.');
            return redirectTab(res, 'quyen');
        }

        const maQuyen = trimOrNull(req.body.maQuyen);
        const tenQuyen = trimOrNull(req.body.tenQuyen);
        if (!maQuyen || !tenQuyen) {
            req.flash('error', 'Mã quyền và Tên quyền không được để trống.');
            return redirectTab(res, 'quyen');
        }

        const duplicate = await db.quyen.findOne({
            where: { maQuyen, id: { [Op.ne]: quyen.id } }
        });
        if (duplicate) {
            req.flash('error', `Mã quyền "${maQuyen}" đã được sử dụng.`);
            return redirectTab(res, 'quyen');
        }

        await quyen.update({
            maQuyen,
            tenQuyen,
            nhomChucNang: trimOrNull(req.body.nhomChucNang) || 'Chung',
            moTa: trimOrNull(req.body.moTa),
            isActive: isChecked(req.body.isActive)
        });

        req.flash('success', `Đã cập nhật quyền "${tenQuyen}".`);
        return redirectTab(res, 'quyen');
    } catch (err) {
        req.flash('error', `Không thể cập nhật quyền: ${err.message}`);
        return redirectTab(res, 'quyen');
    }
};

const deleteQuyen = async (req, res) => {
    try {
        const quyen = await db.quyen.findByPk(req.params.id);
        if (!quyen) {
            req.flash('error', 'Không tìm thấy quyền cần xóa.');
            return redirectTab(res, 'quyen');
        }

        const tenQuyen = quyen.tenQuyen;
        await quyen.destroy();

        req.flash('success', `Đã xóa quyền "${tenQuyen}".`);
        return redirectTab(res, 'quyen');
    } catch (err) {
        req.flash('error', `Không thể xóa quyền: ${err.message}`);
        return redirectTab(res, 'quyen');
    }
};

// ============================================================================
// TAB 2: CRUD NHÓM QUYỀN (nhomquyen) & GÁN QUYỀN VÀO NHÓM (nhomquyen_quyen)
// ============================================================================

const createNhomQuyen = async (req, res) => {
    try {
        const maNhom = trimOrNull(req.body.maNhom);
        const tenNhom = trimOrNull(req.body.tenNhom);
        if (!maNhom || !tenNhom) {
            req.flash('error', 'Vui lòng nhập đầy đủ Mã nhóm và Tên nhóm.');
            return redirectTab(res, 'nhomquyen');
        }

        const existing = await db.nhomquyen.findOne({ where: { maNhom } });
        if (existing) {
            req.flash('error', `Mã nhóm "${maNhom}" đã tồn tại.`);
            return redirectTab(res, 'nhomquyen');
        }

        await db.nhomquyen.create({
            maNhom,
            tenNhom,
            moTa: trimOrNull(req.body.moTa),
            isSystem: false,
            isActive: req.body.isActive === undefined ? true : isChecked(req.body.isActive)
        });

        req.flash('success', `Đã tạo nhóm quyền "${tenNhom}" (${maNhom}).`);
        return redirectTab(res, 'nhomquyen');
    } catch (err) {
        req.flash('error', `Không thể tạo nhóm quyền: ${err.message}`);
        return redirectTab(res, 'nhomquyen');
    }
};

const updateNhomQuyen = async (req, res) => {
    try {
        const nhom = await db.nhomquyen.findByPk(req.params.id);
        if (!nhom) {
            req.flash('error', 'Không tìm thấy nhóm quyền.');
            return redirectTab(res, 'nhomquyen');
        }

        const maNhom = trimOrNull(req.body.maNhom);
        const tenNhom = trimOrNull(req.body.tenNhom);
        if (!maNhom || !tenNhom) {
            req.flash('error', 'Mã nhóm và Tên nhóm không được để trống.');
            return redirectTab(res, 'nhomquyen');
        }

        const duplicate = await db.nhomquyen.findOne({
            where: { maNhom, id: { [Op.ne]: nhom.id } }
        });
        if (duplicate) {
            req.flash('error', `Mã nhóm "${maNhom}" đã tồn tại.`);
            return redirectTab(res, 'nhomquyen');
        }

        await nhom.update({
            maNhom,
            tenNhom,
            moTa: trimOrNull(req.body.moTa),
            isActive: isChecked(req.body.isActive)
        });

        req.flash('success', `Đã cập nhật nhóm quyền "${tenNhom}".`);
        return redirectTab(res, 'nhomquyen');
    } catch (err) {
        req.flash('error', `Không thể cập nhật nhóm quyền: ${err.message}`);
        return redirectTab(res, 'nhomquyen');
    }
};

const deleteNhomQuyen = async (req, res) => {
    try {
        const nhom = await db.nhomquyen.findByPk(req.params.id);
        if (!nhom) {
            req.flash('error', 'Không tìm thấy nhóm quyền.');
            return redirectTab(res, 'nhomquyen');
        }

        if (nhom.isSystem) {
            req.flash('error', `Không thể xóa nhóm hệ thống "${nhom.tenNhom}".`);
            return redirectTab(res, 'nhomquyen');
        }

        const memberRows = await db.taikhoan_nhomquyen.findAll({
            where: { nhomQuyenId: nhom.id },
            attributes: ['MATK'],
            raw: true
        });
        const affectedMatks = [...new Set(memberRows.map(m => m.MATK))];
        const tenNhom = nhom.tenNhom;

        await db.sequelize.transaction(async (transaction) => {
            await nhom.destroy({ transaction });
            for (const matk of affectedMatks) {
                await permissionService.syncUserPermissionsFromGroups(matk, { transaction });
            }
        });

        req.flash('success', `Đã xóa nhóm quyền "${tenNhom}".`);
        return redirectTab(res, 'nhomquyen');
    } catch (err) {
        req.flash('error', `Không thể xóa nhóm quyền: ${err.message}`);
        return redirectTab(res, 'nhomquyen');
    }
};

/**
 * POST /admin/permissions/nhomquyens/:id/permissions
 * Thêm / xóa / cập nhật ma trận CRUD quyền của một nhóm.
 */
const saveNhomQuyenPermissions = async (req, res) => {
    try {
        const nhom = await db.nhomquyen.findByPk(req.params.id);
        if (!nhom) {
            req.flash('error', 'Không tìm thấy nhóm quyền.');
            return redirectTab(res, 'nhomquyen');
        }

        const entries = parsePermissionMatrix(req.body.perms);
        const shouldSyncMembers = isChecked(req.body.syncMembers);
        let syncedCount = 0;

        await db.sequelize.transaction(async (transaction) => {
            await db.nhomquyen_quyen.destroy({
                where: { nhomQuyenId: nhom.id },
                transaction
            });

            const rowsToInsert = entries
                .filter(e => e.coTheTao || e.coTheXem || e.coTheSua || e.coTheXoa)
                .map(e => ({
                    nhomQuyenId: nhom.id,
                    quyenId: e.quyenId,
                    coTheTao: e.coTheTao,
                    coTheXem: e.coTheXem,
                    coTheSua: e.coTheSua,
                    coTheXoa: e.coTheXoa
                }));

            if (rowsToInsert.length > 0) {
                await db.nhomquyen_quyen.bulkCreate(rowsToInsert, { transaction });
            }

            if (shouldSyncMembers) {
                syncedCount = await permissionService.syncRoleMembers(nhom.id, transaction);
            }
        });

        const syncMsg = shouldSyncMembers ? ` và đã đồng bộ xuống ${syncedCount} thành viên` : '';
        req.flash('success', `Đã lưu phân quyền cho nhóm "${nhom.tenNhom}"${syncMsg}.`);
        return redirectTab(res, 'nhomquyen');
    } catch (err) {
        req.flash('error', `Không thể lưu quyền cho nhóm: ${err.message}`);
        return redirectTab(res, 'nhomquyen');
    }
};

// ============================================================================
// TAB 3: PHÂN QUYỀN USER (Gán nhóm + Chỉnh CRUD từng quyền)
// ============================================================================

const saveUserRoles = async (req, res) => {
    try {
        const matk = Number.parseInt(req.params.matk, 10);
        const user = await db.taikhoan.findByPk(matk);
        if (!user) {
            req.flash('error', 'Không tìm thấy tài khoản.');
            return redirectTab(res, 'phanquyen');
        }

        const roleIds = req.body.nhomQuyenIds || [];
        await permissionService.updateUserRoles(matk, roleIds);

        req.flash('success', `Đã cập nhật nhóm quyền và đồng bộ quyền cho "${user.fullname || user.username}".`);
        return redirectTab(res, 'phanquyen');
    } catch (err) {
        req.flash('error', `Không thể cập nhật nhóm quyền cho user: ${err.message}`);
        return redirectTab(res, 'phanquyen');
    }
};

const saveUserPermissions = async (req, res) => {
    try {
        const matk = Number.parseInt(req.params.matk, 10);
        const user = await db.taikhoan.findByPk(matk);
        if (!user) {
            req.flash('error', 'Không tìm thấy tài khoản.');
            return redirectTab(res, 'phanquyen');
        }

        const entries = parsePermissionMatrix(req.body.perms);
        await permissionService.updateUserDirectPermissions(matk, entries);

        req.flash('success', `Đã lưu quyền chi tiết (CRUD) cho "${user.fullname || user.username}".`);
        return redirectTab(res, 'phanquyen');
    } catch (err) {
        req.flash('error', `Không thể lưu quyền chi tiết cho user: ${err.message}`);
        return redirectTab(res, 'phanquyen');
    }
};

const syncUserFromRoles = async (req, res) => {
    try {
        const matk = Number.parseInt(req.params.matk, 10);
        const user = await db.taikhoan.findByPk(matk);
        if (!user) {
            req.flash('error', 'Không tìm thấy tài khoản.');
            return redirectTab(res, 'phanquyen');
        }

        await permissionService.syncUserPermissionsFromGroups(matk);

        req.flash('success', `Đã khôi phục quyền của "${user.fullname || user.username}" theo mặc định các nhóm đang tham gia.`);
        return redirectTab(res, 'phanquyen');
    } catch (err) {
        req.flash('error', `Không thể đồng bộ lại quyền: ${err.message}`);
        return redirectTab(res, 'phanquyen');
    }
};

module.exports = {
    index,
    createQuyen,
    updateQuyen,
    deleteQuyen,
    createNhomQuyen,
    updateNhomQuyen,
    deleteNhomQuyen,
    saveNhomQuyenPermissions,
    saveUserRoles,
    saveUserPermissions,
    syncUserFromRoles
};
