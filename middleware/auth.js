const ACTION_ALIASES = {
    c: 'create',
    create: 'create',
    tao: 'create',
    r: 'read',
    read: 'read',
    view: 'read',
    xem: 'read',
    u: 'update',
    update: 'update',
    edit: 'update',
    sua: 'update',
    d: 'delete',
    delete: 'delete',
    xoa: 'delete'
};

/**
 * Chuẩn hóa tên hành động phân quyền về create | read | update | delete.
 */
function normalizeAction(action) {
    const key = String(action || '').trim().toLowerCase();
    return ACTION_ALIASES[key] || key;
}

/**
 * Kiểm tra request có phải AJAX / HTMX / JSON API hay không.
 */
function isApiOrAjaxRequest(req) {
    return Boolean(
        req.xhr ||
        req.headers['hx-request'] ||
        (req.headers.accept && req.headers.accept.includes('application/json'))
    );
}

/**
 * Kiểm tra tài khoản có quyền admin hay không.
 */
function isAdmin(user) {
    return Boolean(user && (user.admin === 1 || user.admin === true));
}

/**
 * Kiểm tra user có ít nhất 1 trong các quyền (C/R/U/D) trên maQuyen hay không.
 * Super Admin (admin === 1) luôn trả về true.
 */
function hasPermission(user, maQuyen, actions = 'read') {
    if (!user) return false;
    if (isAdmin(user)) return true;
    if (!maQuyen || !user.permissionsMap) return false;

    const perm = user.permissionsMap[maQuyen];
    if (!perm) return false;

    const actionList = Array.isArray(actions) ? actions : [actions];
    return actionList.some((act) => Boolean(perm[normalizeAction(act)]));
}

/**
 * Yêu cầu người dùng đã đăng nhập.
 */
function ensureAuthenticated(req, res, next) {
    if (req.isAuthenticated && req.isAuthenticated()) {
        return next();
    }
    if (isApiOrAjaxRequest(req)) {
        return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để tiếp tục.' });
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
        if (isApiOrAjaxRequest(req)) {
            return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để tiếp tục.' });
        }
        req.flash('error', 'Vui lòng đăng nhập để tiếp tục.');
        return res.redirect('/');
    }
    if (!isAdmin(req.user)) {
        if (isApiOrAjaxRequest(req)) {
            return res.status(403).json({ success: false, message: 'Bạn không có quyền truy cập trang quản trị.' });
        }
        req.flash('error', 'Bạn không có quyền truy cập trang quản trị.');
        return res.redirect('/profile');
    }
    return next();
}

/**
 * Middleware động kiểm tra quyền CRUD theo maQuyen và action (1 hoặc mảng hành động).
 */
function requirePermission(maQuyen, actions = 'read') {
    return function (req, res, next) {
        if (!req.isAuthenticated || !req.isAuthenticated() || !req.user) {
            if (isApiOrAjaxRequest(req)) {
                return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để tiếp tục.' });
            }
            req.flash('error', 'Vui lòng đăng nhập để tiếp tục.');
            return res.redirect('/');
        }

        if (hasPermission(req.user, maQuyen, actions)) {
            return next();
        }

        if (isApiOrAjaxRequest(req)) {
            return res.status(403).json({ success: false, message: 'Bạn không có quyền thực hiện thao tác này.' });
        }
        req.flash('error', 'Bạn không có quyền truy cập chức năng này.');
        return res.redirect(req.get('Referrer') || '/');
    };
}

module.exports = {
    isAdmin,
    hasPermission,
    ensureAuthenticated,
    ensureGuest,
    ensureAdmin,
    requirePermission
};
