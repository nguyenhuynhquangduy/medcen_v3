/**
 * Kiểm tra tài khoản có quyền admin hay không.
 */
function isAdmin(user) {
    return Boolean(user && (user.admin === 1 || user.admin === true));
}

/**
 * Yêu cầu người dùng đã đăng nhập.
 */
function ensureAuthenticated(req, res, next) {
    if (req.isAuthenticated && req.isAuthenticated()) {
        return next();
    }
    req.flash('error', 'Vui lòng đăng nhập để tiếp tục.');
    return res.redirect('/');
}

/**
 * Chỉ cho phép khách (chưa đăng nhập). Nếu đã đăng nhập, chuyển hướng theo quyền.
 */
function ensureGuest(req, res, next) {
    if (req.isAuthenticated && req.isAuthenticated() && req.user && (req.user.MATK || req.user.id)) {
        if (isAdmin(req.user)) {
            return res.redirect('/admin/dashboard');
        }
        return res.redirect('/profile');
    }
    return next();
}

/**
 * Yêu cầu tài khoản có quyền Admin.
 */
function ensureAdmin(req, res, next) {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
        req.flash('error', 'Vui lòng đăng nhập để tiếp tục.');
        return res.redirect('/');
    }
    if (!isAdmin(req.user)) {
        req.flash('error', 'Bạn không có quyền truy cập trang quản trị.');
        return res.redirect('/profile');
    }
    return next();
}

module.exports = {
    isAdmin,
    ensureAuthenticated,
    ensureGuest,
    ensureAdmin
};
