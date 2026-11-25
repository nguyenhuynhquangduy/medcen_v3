const db = require('../db/models');

/**
 * Trang Profile dành cho tài khoản thường (và người dùng đã đăng nhập).
 */
const getProfile = async (req, res) => {
    try {
        const currentUser = await db.taikhoan.findByPk(req.user.id);
        const profileData = currentUser ? currentUser.toJSON() : req.user;

        return res.render('pages/profile', {
            title: 'Hồ Sơ Cá Nhân - MEDCEN',
            profile: profileData
        });
    } catch (err) {
        console.error('Lỗi tải trang Profile:', err);
        req.flash('error', 'Không thể tải thông tin hồ sơ.');
        return res.redirect('/');
    }
};

module.exports = {
    getProfile
};
