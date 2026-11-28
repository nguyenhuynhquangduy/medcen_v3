const db = require('../db/models');

const CLOSED_PROJECT_STATUSES = ['COMPLETED', 'CANCELLED'];
const LOCKED_MEMBER_STATUSES = ['PENDING_REVIEW', 'COMPLETED'];

function getCurrentUserId(user) {
    if (!user) return null;
    return user.MATK ?? user.id ?? null;
}

function isApiOrAjaxRequest(req) {
    return Boolean(
        req.xhr ||
        req.headers['hx-request'] ||
        (req.headers.accept && req.headers.accept.includes('application/json')) ||
        (req.originalUrl && req.originalUrl.startsWith('/api/'))
    );
}

function sendForbidden(req, res, message) {
    if (isApiOrAjaxRequest(req)) {
        return res.status(403).json({ success: false, message });
    }
    return res.status(403).render('./partials/error', {
        message,
        error: { status: 403 }
    });
}

function sendNotFound(req, res, message) {
    if (isApiOrAjaxRequest(req)) {
        return res.status(404).json({ success: false, message });
    }
    return res.status(404).render('./partials/error', {
        message,
        error: { status: 404 }
    });
}

/**
 * Middleware kiểm soát phân quyền 4 lớp cho mọi thao tác tạo / sửa / xóa báo cáo tiến độ.
 * @param {'create' | 'update' | 'delete'} action
 */
function checkReportPermission(action = 'create') {
    return async function (req, res, next) {
        try {
            const currentUserId = getCurrentUserId(req.user);
            if (!currentUserId) {
                if (isApiOrAjaxRequest(req)) {
                    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để tiếp tục.' });
                }
                req.flash('error', 'Vui lòng đăng nhập để tiếp tục.');
                return res.redirect('/');
            }

            let duAnId = req.params.duAnId || req.params.projectId || req.body?.duAnId;
            let baoCao = null;

            // Với hành động Sửa/Xóa: lấy bản ghi báo cáo trước để xác định duAnId và tác giả
            if (action === 'update' || action === 'delete') {
                const baoCaoId = req.params.baoCaoId || req.params.reportId || req.params.id;
                if (!baoCaoId) {
                    return sendNotFound(req, res, 'Không xác định được báo cáo cần thao tác.');
                }

                baoCao = await db.baoCaoTienDo.findByPk(baoCaoId);
                if (!baoCao) {
                    return sendNotFound(req, res, 'Không tìm thấy báo cáo tiến độ.');
                }
                duAnId = baoCao.duAnId;
            } else if (!duAnId && req.params.id) {
                duAnId = req.params.id;
            }

            if (!duAnId) {
                return sendNotFound(req, res, 'Không xác định được dự án.');
            }

            const duAn = await db.duAn.findByPk(duAnId);
            if (!duAn) {
                return sendNotFound(req, res, 'Không tìm thấy dự án.');
            }

            // Lớp 1: duAn.trangThai KHÔNG PHẢI 'COMPLETED' hoặc 'CANCELLED'
            if (CLOSED_PROJECT_STATUSES.includes(duAn.trangThai)) {
                return sendForbidden(
                    req,
                    res,
                    'Dự án đã kết thúc hoặc đã bị hủy, không thể thao tác báo cáo.'
                );
            }

            // Lớp 2: currentUser.id tồn tại trong thanhVienDuAn với isActive === true và vaiTro === 'NHAN_VIEN'
            const thanhVien = await db.thanhVienDuAn.findOne({
                where: {
                    duAnId: duAn.id,
                    nguoiDungId: currentUserId,
                    isActive: true,
                    vaiTro: 'NHAN_VIEN'
                }
            });

            if (!thanhVien) {
                return sendForbidden(
                    req,
                    res,
                    'Bạn không phải thành viên đang hoạt động với vai trò nhân viên trong dự án này.'
                );
            }

            // Lớp 3: Với hành động Sửa/Xóa, bắt buộc baoCao.nguoiTaoId === currentUser.id
            if ((action === 'update' || action === 'delete') && Number(baoCao.nguoiTaoId) !== Number(currentUserId)) {
                return sendForbidden(
                    req,
                    res,
                    'Bạn chỉ được phép sửa hoặc xóa báo cáo do chính mình tạo.'
                );
            }

            // Lớp 4: thanhVienDuAn.trangThaiCaNhan KHÔNG PHẢI 'PENDING_REVIEW' hoặc 'COMPLETED'
            if (LOCKED_MEMBER_STATUSES.includes(thanhVien.trangThaiCaNhan) || (baoCao && baoCao.isLocked)) {
                return sendForbidden(
                    req,
                    res,
                    'Phần việc của bạn đang chờ nghiệm thu hoặc đã hoàn tất, quyền chỉnh sửa báo cáo đang bị khóa.'
                );
            }

            req.duAn = duAn;
            req.thanhVienDuAn = thanhVien;
            if (baoCao) {
                req.baoCao = baoCao;
            }

            return next();
        } catch (err) {
            return next(err);
        }
    };
}

module.exports = {
    CLOSED_PROJECT_STATUSES,
    LOCKED_MEMBER_STATUSES,
    getCurrentUserId,
    checkReportPermission
};
