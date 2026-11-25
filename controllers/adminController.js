const db = require('../db/models');
const loginAttemptService = require('../services/loginAttempt.service');

/**
 * Trang Dashboard dành riêng cho Admin.
 */
const getDashboard = async (req, res) => {
    try {
        const users = await db.taikhoan.findAll({
            where: { isDelete: false },
            order: [['id', 'ASC']]
        });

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
            totalUsers: userList.length,
            activeUsers: userList.filter(u => u.status === 'active').length,
            adminUsers: userList.filter(u => u.admin === 1 || u.admin === true).length,
            lockedUsers: userList.filter(u => u.isLocked).length
        };

        return res.render('pages/admin/dashboard', {
            title: 'Admin Dashboard - MEDCEN',
            stats,
            users: userList
        });
    } catch (err) {
        console.error('Lỗi tải Admin Dashboard:', err);
        req.flash('error', 'Không thể tải dữ liệu trang quản trị.');
        return res.redirect('/');
    }
};

/**
 * Mở khóa tài khoản bị khóa tạm thời do nhập sai quá 5 lần.
 */
const unlockUser = async (req, res) => {
    try {
        const userId = req.params.id;
        const targetUser = await db.taikhoan.findByPk(userId);

        if (!targetUser || targetUser.isDelete) {
            req.flash('error', 'Không tìm thấy tài khoản cần mở khóa.');
            return res.redirect('/admin/dashboard');
        }

        await loginAttemptService.reset(targetUser.username, targetUser);
        req.flash('success', `Đã mở khóa tài khoản "${targetUser.username}" thành công.`);
        return res.redirect('/admin/dashboard');
    } catch (err) {
        console.error('Lỗi mở khóa tài khoản:', err);
        req.flash('error', 'Không thể mở khóa tài khoản.');
        return res.redirect('/admin/dashboard');
    }
};

module.exports = {
    getDashboard,
    unlockUser
};
