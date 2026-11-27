const passport = require('passport');
const { isAdmin } = require('../middleware/auth');
const systemLogger = require('../services/logger.service');

const REMEMBER_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 ngày
const DEFAULT_MAX_AGE = 8 * 60 * 60 * 1000; // 8 giờ

/**
 * Xử lý đăng nhập POST /signin kết hợp Passport LocalStrategy & bcryptjs.
 */

// Bộ nhớ tạm để theo dõi nỗ lực đăng nhập (Key: IP, Value: { count, lastAttempt, lockUntil })
const loginAttempts = new Map();
const postSignin = (req, res, next) => {
    const { username, password } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.ip;
    const now = Date.now();

    // Lấy thông tin tracking của IP này
    let track = loginAttempts.get(ip) || { count: 0, lastAttempt: 0, lockUntil: 0 };

    // 1. Kiểm tra nếu đang trong thời gian bị khóa (10 phút)
    if (track.lockUntil > now) {
        const timeLeft = Math.ceil((track.lockUntil - now) / 60000);
        req.flash('error', `Tài khoản tạm thời bị khóa do nhập sai nhiều lần. Vui lòng thử lại sau ${timeLeft} phút.`);
        return res.redirect('/');
    }

    // 2. Kiểm tra khoảng cách giữa các lần đăng nhập (3 giây)
    if (now - track.lastAttempt < 3000) {
        req.flash('error', 'Thao tác quá nhanh, vui lòng đợi 3 giây giữa mỗi lần thử.');
        return res.redirect('/');
    }

    // Cập nhật thời điểm thử đăng nhập cuối cùng
    track.lastAttempt = now;
    loginAttempts.set(ip, track);

    console.log(`${username} đang đăng nhập từ IP: ${ip}`);

    passport.authenticate('signin', (err, user, info) => {
        if (err) {
            systemLogger.logError('AUTH', 'Lỗi hệ thống khi đăng nhập', err, { ip: req.ip });
            req.flash('error', 'Đã xảy ra lỗi hệ thống khi đăng nhập. Vui lòng thử lại.');
            return res.redirect('/');
        }

        if (!user) {
            const errorMsg = (info && info.message)
                ? info.message
                : 'Tên đăng nhập hoặc mật khẩu không chính xác.';
            req.flash('error', errorMsg);
            return res.redirect('/');
        }

        req.logIn(user, (loginErr) => {
            if (loginErr) {
                systemLogger.logError('AUTH', 'Lỗi khởi tạo phiên đăng nhập', loginErr, {
                    username: user?.username || null,
                    ip: req.ip
                });
                req.flash('error', 'Không thể khởi tạo phiên làm việc. Vui lòng thử lại.');
                return res.redirect('/');
            }

            // Cấu hình thời gian sống của session theo lựa chọn "Ghi nhớ tài khoản"
            if (req.session && req.session.cookie) {
                req.session.cookie.maxAge = req.body.remember
                    ? REMEMBER_MAX_AGE
                    : DEFAULT_MAX_AGE;
            }

            req.flash('success', `Chào mừng ${user.fullname || user.username} đăng nhập hệ thống!`);

            // Phân luồng theo quyền: Admin -> /admin/dashboard, Tài khoản thường -> /profile
            if (isAdmin(user)) {
                return res.redirect('/admin/dashboard');
            }
            return res.redirect('/profile');
        });
    })(req, res, next);
};

/**
 * Đăng xuất tài khoản.
 */
const logout = (req, res, next) => {
    req.logout((err) => {
        if (err) {
            return next(err);
        }
        req.flash('success', 'Bạn đã đăng xuất khỏi hệ thống.');
        req.session.save(() => {
            return res.redirect('/');
        });
    });
};

module.exports = {
    postSignin,
    logout
};
