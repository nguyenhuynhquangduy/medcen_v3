const bcrypt = require('bcryptjs');
const db = require('../db/models');

/**
 * Trang Profile dành cho tài khoản thường (và người dùng đã đăng nhập).
 */
const getProfile = async (req, res, next) => {
    try {
        const currentUser = await db.taikhoan.findByPk(req.user.MATK || req.user.id);
        const profileData = currentUser ? currentUser.toJSON() : req.user;

        return res.render('pages/profile', {
            title: 'Hồ Sơ Cá Nhân - MEDCEN',
            profile: profileData
        });
    } catch (err) {
        console.error('Lỗi tải trang Profile:', err);
        return next(err);
    }
};

/**
 * Xử lý đổi mật khẩu cho người dùng đang đăng nhập.
 */
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body || {};

        if (!currentPassword || !newPassword || !confirmPassword) {
            req.flash('error', 'Vui lòng nhập đầy đủ mật khẩu cũ, mật khẩu mới và nhập lại mật khẩu.');
            return res.redirect('/profile');
        }

        const rawNewPassword = String(newPassword);
        if (!rawNewPassword.trim() || rawNewPassword.length < 6) {
            req.flash('error', 'Mật khẩu mới phải có ít nhất 6 ký tự và không được chỉ chứa khoảng trắng.');
            return res.redirect('/profile');
        }

        if (rawNewPassword !== String(confirmPassword)) {
            req.flash('error', 'Mật khẩu mới và nhập lại mật khẩu không khớp.');
            return res.redirect('/profile');
        }

        if (String(currentPassword) === rawNewPassword) {
            req.flash('error', 'Mật khẩu mới không được trùng với mật khẩu cũ.');
            return res.redirect('/profile');
        }

        const userId = req.user && (req.user.MATK || req.user.id);
        const currentUser = await db.taikhoan.scope('withPassword').findByPk(userId);
        if (!currentUser) {
            req.flash('error', 'Không tìm thấy thông tin tài khoản.');
            return res.redirect('/profile');
        }

        const isMatch = await bcrypt.compare(String(currentPassword), currentUser.password || '');
        if (!isMatch) {
            req.flash('error', 'Mật khẩu cũ không chính xác.');
            return res.redirect('/profile');
        }

        const hashedPassword = await bcrypt.hash(rawNewPassword, 10);
        await currentUser.update({ password: hashedPassword });

        req.flash('success', 'Đổi mật khẩu thành công.');
        return res.redirect('/profile');
    } catch (err) {
        console.error('Lỗi đổi mật khẩu:', err);
        req.flash('error', 'Đã xảy ra lỗi khi đổi mật khẩu, vui lòng thử lại.');
        return res.redirect('/profile');
    }
};

module.exports = {
    getProfile,
    changePassword
};
