const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const db = require('../db/models');
const loginAttemptService = require('../services/loginAttempt.service');

const STATUS_OPTIONS = [
    { value: 'active', label: 'Đang hoạt động (active)' },
    { value: 'inactive', label: 'Nghỉ việc / Ngừng hoạt động' },
    { value: 'suspended', label: 'Tạm ngưng' }
];

function trimOrNull(value) {
    if (value === undefined || value === null) return null;
    const trimmed = String(value).trim();
    return trimmed.length > 0 ? trimmed : null;
}

async function resolveDepartment(mapbInput) {
    const cleanMapb = trimOrNull(mapbInput);
    if (!cleanMapb) {
        return { MAPB: null, tenPhongBan: null };
    }

    const dept = await db.phongban.findOne({
        where: {
            MAPB: cleanMapb,
            [Op.or]: [{ isDelete: false }, { isDelete: null }]
        }
    });
    if (!dept) {
        return null;
    }

    return {
        MAPB: dept.MAPB,
        tenPhongBan: dept.tenPhongBan
    };
}

/**
 * GET /admin/users — Danh sách & quản lý tài khoản
 */
const index = async (req, res, next) => {
    try {
        const search = trimOrNull(req.query.q) || '';
        const statusFilter = trimOrNull(req.query.status) || '';
        const deptFilter = trimOrNull(req.query.mapb) || '';

        const where = {
            [Op.or]: [{ isDelete: false }, { isDelete: null }]
        };

        if (search) {
            where[Op.and] = [
                {
                    [Op.or]: [
                        { username: { [Op.like]: `%${search}%` } },
                        { fullname: { [Op.like]: `%${search}%` } },
                        { email: { [Op.like]: `%${search}%` } },
                        { phone: { [Op.like]: `%${search}%` } },
                        { chucVu: { [Op.like]: `%${search}%` } }
                    ]
                }
            ];
        }

        if (statusFilter) {
            where.status = statusFilter;
        }

        if (deptFilter) {
            where.MAPB = deptFilter;
        }

        const [users, departments] = await Promise.all([
            db.taikhoan.findAll({
                where,
                order: [['MATK', 'ASC']]
            }),
            db.phongban.findAll({
                where: { [Op.or]: [{ isDelete: false }, { isDelete: null }] },
                order: [['tenPhongBan', 'ASC']]
            })
        ]);

        const now = Date.now();
        const userList = users.map((u) => {
            const data = u.toJSON();
            const isLocked = Boolean(data.lockedUntil && new Date(data.lockedUntil).getTime() > now);
            const lockRemainingText = isLocked
                ? loginAttemptService.formatRemainingTime(new Date(data.lockedUntil).getTime() - now)
                : '';

            return {
                ...data,
                isLocked,
                lockRemainingText
            };
        });

        const stats = {
            total: userList.length,
            active: userList.filter(u => u.status === 'active').length,
            inactive: userList.filter(u => u.status !== 'active').length,
            admins: userList.filter(u => u.admin === 1 || u.admin === true).length
        };

        return res.render('pages/admin/users', {
            title: 'Quản lý tài khoản - MEDCEN',
            users: userList,
            departments: departments.map(d => d.toJSON()),
            statusOptions: STATUS_OPTIONS,
            stats,
            filters: {
                q: search,
                status: statusFilter,
                mapb: deptFilter
            }
        });
    } catch (err) {
        console.error('Lỗi tải danh sách tài khoản:', err);
        return next(err);
    }
};

/**
 * POST /admin/users — Tạo tài khoản mới
 */
const create = async (req, res) => {
    try {
        const username = trimOrNull(req.body.username);
        const rawPassword = req.body.password !== undefined && req.body.password !== null
            ? String(req.body.password)
            : '';

        if (!username || !rawPassword.trim()) {
            req.flash('error', 'Vui lòng nhập đầy đủ Tên đăng nhập (username) và Mật khẩu (password).');
            return res.redirect('/admin/users');
        }

        const existingUsername = await db.taikhoan.findOne({ where: { username } });
        if (existingUsername) {
            req.flash('error', `Tên đăng nhập "${username}" đã tồn tại.`);
            return res.redirect('/admin/users');
        }

        const email = trimOrNull(req.body.email);
        if (email) {
            const existingEmail = await db.taikhoan.findOne({ where: { email } });
            if (existingEmail) {
                req.flash('error', `Email "${email}" đã được sử dụng bởi tài khoản khác.`);
                return res.redirect('/admin/users');
            }
        }

        const deptInfo = await resolveDepartment(req.body.MAPB);
        if (deptInfo === null) {
            req.flash('error', 'Phòng ban được chọn không tồn tại.');
            return res.redirect('/admin/users');
        }

        const hashedPassword = await bcrypt.hash(rawPassword, 10);
        const status = trimOrNull(req.body.status) || 'active';
        const chucVu = trimOrNull(req.body.chucVu) || 'Nhân viên';
        const admin = String(req.body.admin) === '1' ? 1 : 0;

        await db.taikhoan.create({
            username,
            password: hashedPassword,
            fullname: trimOrNull(req.body.fullname),
            email,
            phone: trimOrNull(req.body.phone),
            address: trimOrNull(req.body.address),
            MAPB: deptInfo.MAPB,
            tenPhongBan: deptInfo.tenPhongBan,
            chucVu,
            status,
            admin,
            isDelete: false
        });

        req.flash('success', `Đã tạo tài khoản "${username}" thành công.`);
        return res.redirect('/admin/users');
    } catch (err) {
        console.error('Lỗi tạo tài khoản:', err);
        req.flash('error', `Không thể tạo tài khoản: ${err.message}`);
        return res.redirect('/admin/users');
    }
};

/**
 * POST /admin/users/:id/update — Cập nhật tài khoản
 */
const update = async (req, res) => {
    try {
        const userId = req.params.id;
        const targetUser = await db.taikhoan.findByPk(userId);
        if (!targetUser) {
            req.flash('error', 'Không tìm thấy tài khoản cần sửa.');
            return res.redirect('/admin/users');
        }

        const username = trimOrNull(req.body.username);
        if (!username) {
            req.flash('error', 'Tên đăng nhập (username) không được để trống.');
            return res.redirect('/admin/users');
        }

        if (username !== targetUser.username) {
            const duplicateUsername = await db.taikhoan.findOne({
                where: {
                    username,
                    MATK: { [Op.ne]: targetUser.MATK }
                }
            });
            if (duplicateUsername) {
                req.flash('error', `Tên đăng nhập "${username}" đã tồn tại.`);
                return res.redirect('/admin/users');
            }
        }

        const email = trimOrNull(req.body.email);
        if (email && email !== targetUser.email) {
            const duplicateEmail = await db.taikhoan.findOne({
                where: {
                    email,
                    MATK: { [Op.ne]: targetUser.MATK }
                }
            });
            if (duplicateEmail) {
                req.flash('error', `Email "${email}" đã được sử dụng bởi tài khoản khác.`);
                return res.redirect('/admin/users');
            }
        }

        const deptInfo = await resolveDepartment(req.body.MAPB);
        if (deptInfo === null) {
            req.flash('error', 'Phòng ban được chọn không tồn tại.');
            return res.redirect('/admin/users');
        }

        const updatePayload = {
            username,
            fullname: trimOrNull(req.body.fullname),
            email,
            phone: trimOrNull(req.body.phone),
            address: trimOrNull(req.body.address),
            MAPB: deptInfo.MAPB,
            tenPhongBan: deptInfo.tenPhongBan,
            chucVu: trimOrNull(req.body.chucVu) || 'Nhân viên',
            status: trimOrNull(req.body.status) || 'active',
            admin: String(req.body.admin) === '1' ? 1 : 0
        };

        const rawPassword = req.body.password !== undefined && req.body.password !== null
            ? String(req.body.password)
            : '';
        if (rawPassword.length > 0) {
            if (!rawPassword.trim()) {
                req.flash('error', 'Mật khẩu mới không được chỉ chứa khoảng trắng.');
                return res.redirect('/admin/users');
            }
            updatePayload.password = await bcrypt.hash(rawPassword, 10);
        }

        await targetUser.update(updatePayload);
        req.flash('success', `Đã cập nhật tài khoản "${username}" thành công.`);
        return res.redirect('/admin/users');
    } catch (err) {
        console.error('Lỗi cập nhật tài khoản:', err);
        req.flash('error', `Không thể cập nhật tài khoản: ${err.message}`);
        return res.redirect('/admin/users');
    }
};

/**
 * POST /admin/users/:id/delete — Xóa thật tài khoản khỏi database
 */
const destroy = async (req, res) => {
    try {
        const userId = req.params.id;
        const targetUser = await db.taikhoan.findByPk(userId);
        if (!targetUser) {
            req.flash('error', 'Không tìm thấy tài khoản cần xóa.');
            return res.redirect('/admin/users');
        }

        const currentUserId = req.user && (req.user.MATK ?? req.user.id);
        if (Number(targetUser.MATK) === Number(currentUserId)) {
            req.flash('error', 'Không thể tự xóa tài khoản đang đăng nhập.');
            return res.redirect('/admin/users');
        }

        const deletedUsername = targetUser.username;
        await targetUser.destroy();

        req.flash('success', `Đã xóa tài khoản "${deletedUsername}" khỏi hệ thống.`);
        return res.redirect('/admin/users');
    } catch (err) {
        console.error('Lỗi xóa tài khoản:', err);
        req.flash('error', `Không thể xóa tài khoản: ${err.message}`);
        return res.redirect('/admin/users');
    }
};

/**
 * POST /admin/users/:id/unlock — Mở khóa tài khoản từ trang quản lý tài khoản
 */
const unlock = async (req, res) => {
    try {
        const targetUser = await db.taikhoan.findByPk(req.params.id);
        if (!targetUser) {
            req.flash('error', 'Không tìm thấy tài khoản cần mở khóa.');
            return res.redirect('/admin/users');
        }

        await loginAttemptService.reset(targetUser.username, targetUser);
        req.flash('success', `Đã mở khóa tài khoản "${targetUser.username}" thành công.`);
        return res.redirect('/admin/users');
    } catch (err) {
        console.error('Lỗi mở khóa tài khoản:', err);
        req.flash('error', 'Không thể mở khóa tài khoản.');
        return res.redirect('/admin/users');
    }
};

module.exports = {
    index,
    create,
    update,
    destroy,
    unlock
};
