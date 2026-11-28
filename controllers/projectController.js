const { Op } = require('sequelize');
const db = require('../db/models');
const { isAdmin, hasPermission } = require('../middleware/auth');
const { getCurrentUserId } = require('../middleware/projectReportAuth');
const projectService = require('../services/project.service');

function isManager(user) {
    return isAdmin(user) || hasPermission(user, 'duan', ['create', 'update', 'delete']);
}

function isApiRequest(req) {
    return Boolean(
        req.xhr ||
        req.headers['hx-request'] ||
        (req.headers.accept && req.headers.accept.includes('application/json'))
    );
}

function handleActionError(req, res, err, fallbackUrl) {
    const status = err.statusCode || 500;
    if (isApiRequest(req)) {
        return res.status(status).json({ success: false, message: err.message });
    }
    req.flash('error', err.message || 'Đã xảy ra lỗi khi xử lý yêu cầu.');
    return res.redirect(fallbackUrl);
}

/**
 * GET /du-an — Danh sách dự án
 */
const index = async (req, res, next) => {
    try {
        const userId = getCurrentUserId(req.user);
        const manager = isManager(req.user);
        const q = String(req.query.q || '').trim();
        const trangThai = String(req.query.trangThai || '').trim();

        const [projects, users] = await Promise.all([
            projectService.listProjects({ userId, isManager: manager, q, trangThai }),
            manager
                ? db.taikhoan.findAll({
                    where: {
                        [Op.or]: [{ isDelete: false }, { isDelete: null }],
                        status: 'active'
                    },
                    attributes: ['MATK', 'username', 'fullname', 'tenPhongBan', 'chucVu'],
                    order: [['fullname', 'ASC'], ['username', 'ASC']]
                })
                : Promise.resolve([])
        ]);

        if (isApiRequest(req)) {
            return res.json({ success: true, data: projects });
        }

        return res.render('pages/projects/index', {
            title: 'Quản lý dự án - MEDCEN',
            projects,
            users: users.map(u => u.toJSON()),
            isManager: manager,
            filters: { q, trangThai }
        });
    } catch (err) {
        return next(err);
    }
};

/**
 * GET /du-an/:id — Chi tiết dự án, thành viên, báo cáo tiến độ & lịch sử
 */
const show = async (req, res, next) => {
    try {
        const userId = getCurrentUserId(req.user);
        const manager = isManager(req.user);
        const detail = await projectService.getProjectDetail({
            duAnId: req.params.id,
            userId,
            isManager: manager
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, data: detail });
        }

        return res.render('pages/projects/detail', {
            title: `${detail.project.tenDuAn} - Quản lý dự án`,
            ...detail,
            isManager: manager,
            currentUserId: userId
        });
    } catch (err) {
        if (err instanceof projectService.AppError) {
            if (isApiRequest(req)) {
                return res.status(err.statusCode).json({ success: false, message: err.message });
            }
            req.flash('error', err.message);
            return res.redirect('/du-an');
        }
        return next(err);
    }
};

/**
 * POST /du-an — Tạo dự án mới (Quản lý)
 */
const create = async (req, res) => {
    try {
        const currentUserId = getCurrentUserId(req.user);
        const project = await projectService.createProject({
            payload: req.body,
            currentUserId,
            files: req.files || []
        });

        if (isApiRequest(req)) {
            return res.status(201).json({ success: true, data: project });
        }
        req.flash('success', `Đã tạo dự án "${project.tenDuAn}" (${project.maDuAn}) thành công.`);
        return res.redirect(`/du-an/${project.id}`);
    } catch (err) {
        return handleActionError(req, res, err, '/du-an');
    }
};

/**
 * POST /du-an/:id/update — Cập nhật thông tin dự án (Quản lý)
 */
const update = async (req, res) => {
    const redirectUrl = `/du-an/${req.params.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        const project = await projectService.updateProject({
            duAnId: req.params.id,
            payload: req.body,
            currentUserId,
            files: req.files || []
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, data: project });
        }
        req.flash('success', 'Đã cập nhật thông tin dự án.');
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * POST /du-an/:id/members — Thêm 1 hoặc nhiều nhân viên vào dự án (Quản lý)
 */
const addMembers = async (req, res) => {
    const redirectUrl = `/du-an/${req.params.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        const added = await projectService.addMembers({
            duAnId: req.params.id,
            memberIds: req.body.memberIds || req.body.nguoiDungIds || req.body.nguoiDungId,
            currentUserId
        });

        if (isApiRequest(req)) {
            return res.status(201).json({ success: true, data: added });
        }
        req.flash('success', `Đã thêm ${added.length} nhân viên vào dự án.`);
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * POST /du-an/:id/members/:memberId/remove — Gỡ mềm nhân viên (Quản lý)
 */
const removeMember = async (req, res) => {
    const redirectUrl = `/du-an/${req.params.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        await projectService.removeMember({
            duAnId: req.params.id,
            memberId: req.params.memberId,
            currentUserId
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, message: 'Đã gỡ nhân viên khỏi dự án.' });
        }
        req.flash('success', 'Đã gỡ nhân viên khỏi dự án (vẫn giữ nguyên lịch sử báo cáo).');
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * POST /du-an/:duAnId/bao-cao — Nhân viên gửi báo cáo tiến độ / hoàn tất
 */
const createReport = async (req, res) => {
    const redirectUrl = `/du-an/${req.params.duAnId}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        const report = await projectService.createReport({
            duAn: req.duAn,
            thanhVien: req.thanhVienDuAn,
            currentUserId,
            payload: req.body,
            files: req.files || []
        });

        if (isApiRequest(req)) {
            return res.status(201).json({ success: true, data: report });
        }
        req.flash(
            'success',
            report.loaiBaoCao === 'HOAN_TAT'
                ? 'Đã nộp báo cáo hoàn tất (100%) và chuyển trạng thái chờ nghiệm thu.'
                : 'Đã gửi báo cáo tiến độ thành công.'
        );
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * PUT /du-an/bao-cao/:baoCaoId | POST /du-an/bao-cao/:baoCaoId/update — Sửa báo cáo
 */
const updateReport = async (req, res) => {
    const redirectUrl = `/du-an/${req.duAn.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        const report = await projectService.updateReport({
            baoCao: req.baoCao,
            thanhVien: req.thanhVienDuAn,
            currentUserId,
            payload: req.body,
            files: req.files || []
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, data: report });
        }
        req.flash('success', 'Đã cập nhật báo cáo tiến độ.');
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * DELETE /du-an/bao-cao/:baoCaoId | POST /du-an/bao-cao/:baoCaoId/delete — Xóa báo cáo
 */
const deleteReport = async (req, res) => {
    const redirectUrl = `/du-an/${req.duAn.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        await projectService.deleteReport({
            baoCao: req.baoCao,
            thanhVien: req.thanhVienDuAn,
            currentUserId
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, message: 'Đã xóa báo cáo.' });
        }
        req.flash('success', 'Đã xóa báo cáo tiến độ.');
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * POST /du-an/:id/members/:memberId/approve — Quản lý chốt hoàn tất cho từng nhân viên
 */
const approveMember = async (req, res) => {
    const redirectUrl = `/du-an/${req.params.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        const result = await projectService.approveMember({
            duAnId: req.params.id,
            memberId: req.params.memberId,
            currentUserId
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, data: result });
        }
        const msg = result.allMembersCompleted
            ? 'Đã duyệt hoàn tất nhân viên. Tất cả thành viên đã hoàn tất — bạn có thể bấm "Chốt hoàn tất dự án".'
            : 'Đã nghiệm thu hoàn tất phần việc của nhân viên.';
        req.flash('success', msg);
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * POST /du-an/:id/members/:memberId/return — Quản lý yêu cầu làm lại (trả về)
 */
const returnMember = async (req, res) => {
    const redirectUrl = `/du-an/${req.params.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        await projectService.returnMember({
            duAnId: req.params.id,
            memberId: req.params.memberId,
            lyDoTraVe: req.body.lyDoTraVe,
            currentUserId
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, message: 'Đã trả về yêu cầu nhân viên làm lại.' });
        }
        req.flash('success', 'Đã trả về yêu cầu làm lại và mở khóa quyền báo cáo cho nhân viên.');
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * POST /du-an/:id/complete — Quản lý chốt hoàn tất dự án
 */
const completeProject = async (req, res) => {
    const redirectUrl = `/du-an/${req.params.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        await projectService.completeProject({
            duAnId: req.params.id,
            currentUserId
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, message: 'Đã chốt hoàn tất dự án.' });
        }
        req.flash('success', 'Đã chốt hoàn tất dự án thành công.');
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

/**
 * POST /du-an/:id/cancel — Quản lý hủy dự án
 */
const cancelProject = async (req, res) => {
    const redirectUrl = `/du-an/${req.params.id}`;
    try {
        const currentUserId = getCurrentUserId(req.user);
        await projectService.cancelProject({
            duAnId: req.params.id,
            lyDoHuy: req.body.lyDoHuy,
            currentUserId
        });

        if (isApiRequest(req)) {
            return res.json({ success: true, message: 'Đã hủy dự án.' });
        }
        req.flash('success', 'Đã hủy dự án.');
        return res.redirect(redirectUrl);
    } catch (err) {
        return handleActionError(req, res, err, redirectUrl);
    }
};

module.exports = {
    index,
    show,
    create,
    update,
    addMembers,
    removeMember,
    createReport,
    updateReport,
    deleteReport,
    approveMember,
    returnMember,
    completeProject,
    cancelProject
};
