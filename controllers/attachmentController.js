const { isAdmin, hasPermission } = require('../middleware/auth');
const { getCurrentUserId } = require('../middleware/projectReportAuth');
const projectService = require('../services/project.service');

function isManager(user) {
    return isAdmin(user) || hasPermission(user, 'duan', ['read', 'create', 'update', 'delete']);
}

function isApiRequest(req) {
    return Boolean(
        req.xhr ||
        req.headers['hx-request'] ||
        (req.headers.accept && req.headers.accept.includes('application/json'))
    );
}

/**
 * GET /tep-dinh-kem/:id — Xem trước (PDF/Ảnh) hoặc Tải xuống (Excel) có kiểm tra quyền dự án
 */
const downloadOrPreview = async (req, res, next) => {
    try {
        const userId = getCurrentUserId(req.user);
        const manager = isManager(req.user);

        const { file, absPath, disposition } = await projectService.getAttachmentForDownload({
            attachmentId: req.params.id,
            userId,
            isManager: manager
        });

        const encodedName = encodeURIComponent(file.tenGoc);
        res.setHeader('Content-Type', file.mimeType);
        res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodedName}`);
        return res.sendFile(absPath);
    } catch (err) {
        if (err instanceof projectService.AppError) {
            if (isApiRequest(req)) {
                return res.status(err.statusCode).json({ success: false, message: err.message });
            }
            return res.status(err.statusCode).render('./partials/error', {
                message: err.message,
                error: { status: err.statusCode }
            });
        }
        return next(err);
    }
};

/**
 * DELETE /tep-dinh-kem/:id | POST /tep-dinh-kem/:id/delete — Xóa tệp đính kèm theo quy tắc 4 lớp
 */
const destroy = async (req, res, next) => {
    try {
        const userId = getCurrentUserId(req.user);
        const manager = isManager(req.user);

        const result = await projectService.deleteAttachment({
            attachmentId: req.params.id,
            userId,
            isManager: manager
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, message: 'Đã xóa tệp đính kèm.', data: result });
        }
        req.flash('success', `Đã xóa tệp "${result.tenGoc}".`);
        return res.redirect(`/du-an/${result.duAnId}`);
    } catch (err) {
        if (err instanceof projectService.AppError) {
            if (isApiRequest(req)) {
                return res.status(err.statusCode).json({ success: false, message: err.message });
            }
            return res.status(err.statusCode).render('./partials/error', {
                message: err.message,
                error: { status: err.statusCode }
            });
        }
        return next(err);
    }
};

module.exports = {
    downloadOrPreview,
    destroy
};
