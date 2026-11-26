const { Op } = require('sequelize');
const db = require('../db/models');
const systemLogger = require('../services/logger.service');

/**
 * Tách HTTP method và đường dẫn từ chuỗi action (vd: "POST /signin").
 */
function parseAction(actionStr = '') {
    const str = String(actionStr || '').trim();
    const spaceIdx = str.indexOf(' ');
    if (spaceIdx === -1) {
        return { method: 'OTHER', path: str || '-' };
    }
    return {
        method: str.slice(0, spaceIdx).toUpperCase(),
        path: str.slice(spaceIdx + 1) || '/'
    };
}

/**
 * Parse chuỗi JSON additionalInfo an toàn để hiển thị IP và payload.
 */
function parseAdditionalInfo(raw) {
    if (!raw) return { ip: '-', formatted: '' };
    try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        const ip = parsed.ip || '-';
        return {
            ip,
            formatted: JSON.stringify(parsed, null, 2)
        };
    } catch {
        return {
            ip: '-',
            formatted: String(raw)
        };
    }
}

/**
 * GET /admin/activity-logs — Trang quản lý nhật ký hành vi người dùng
 */
const index = async (req, res) => {
    try {
        const userId = req.query.userId || 'all';
        const method = (req.query.method || 'all').toUpperCase();
        const search = (req.query.search || '').trim();
        const fromDate = req.query.fromDate || '';
        const toDate = req.query.toDate || '';
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = 30;
        const offset = (page - 1) * limit;

        const where = {};

        if (userId !== 'all') {
            const parsedId = parseInt(userId, 10);
            if (!Number.isNaN(parsedId)) {
                where.MATK = parsedId;
            }
        }

        if (method !== 'ALL') {
            where.action = { [Op.like]: `${method} %` };
        }

        if (fromDate || toDate) {
            where.timestamp = {};
            if (fromDate) {
                where.timestamp[Op.gte] = new Date(`${fromDate}T00:00:00`);
            }
            if (toDate) {
                where.timestamp[Op.lte] = new Date(`${toDate}T23:59:59`);
            }
        }

        if (search) {
            where[Op.or] = [
                { action: { [Op.like]: `%${search}%` } },
                { additionalInfo: { [Op.like]: `%${search}%` } }
            ];
        }

        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const [
            { count, rows },
            users,
            totalAll,
            todayCount,
            writeCount,
            distinctUsers
        ] = await Promise.all([
            db.log.findAndCountAll({
                where,
                order: [['timestamp', 'DESC'], ['id', 'DESC']],
                limit,
                offset
            }),
            db.taikhoan.findAll({
                where: { isDelete: false },
                attributes: ['MATK', 'username', 'fullname', 'admin', 'tenPhongBan'],
                order: [['MATK', 'ASC']]
            }),
            db.log.count(),
            db.log.count({ where: { timestamp: { [Op.gte]: startOfToday } } }),
            db.log.count({
                where: {
                    [Op.or]: [
                        { action: { [Op.like]: 'POST %' } },
                        { action: { [Op.like]: 'PUT %' } },
                        { action: { [Op.like]: 'PATCH %' } },
                        { action: { [Op.like]: 'DELETE %' } }
                    ]
                }
            }),
            db.log.count({ distinct: true, col: 'MATK' })
        ]);

        const userList = users.map(u => u.toJSON());
        const userMap = new Map(userList.map(u => [u.MATK, u]));

        const logs = rows.map(row => {
            const plain = row.toJSON();
            const parsedAction = parseAction(plain.action);
            const info = parseAdditionalInfo(plain.additionalInfo);
            return {
                ...plain,
                taikhoan: plain.MATK ? (userMap.get(plain.MATK) || null) : null,
                method: parsedAction.method,
                actionPath: parsedAction.path,
                ip: info.ip,
                formattedInfo: info.formatted
            };
        });

        const totalPages = Math.max(1, Math.ceil(count / limit));
        const baseParams = new URLSearchParams();
        if (userId !== 'all') baseParams.set('userId', userId);
        if (method !== 'ALL') baseParams.set('method', method);
        if (search) baseParams.set('search', search);
        if (fromDate) baseParams.set('fromDate', fromDate);
        if (toDate) baseParams.set('toDate', toDate);

        const buildPageUrl = (targetPage) => {
            const p = new URLSearchParams(baseParams);
            p.set('page', String(targetPage));
            return `/admin/activity-logs?${p.toString()}`;
        };

        return res.render('pages/admin/activity-logs', {
            title: 'Nhật ký hành vi người dùng - MEDCEN',
            logs,
            users: userList,
            stats: {
                totalAll,
                todayCount,
                writeCount,
                distinctUsers
            },
            filters: {
                userId,
                method,
                search,
                fromDate,
                toDate
            },
            pagination: {
                page,
                totalPages,
                totalFiltered: count,
                hasPrev: page > 1,
                hasNext: page < totalPages,
                prevUrl: buildPageUrl(page - 1),
                nextUrl: buildPageUrl(page + 1)
            }
        });
    } catch (err) {
        systemLogger.logError('ACTIVITY_LOG', 'Không thể tải trang nhật ký hành vi người dùng', err);
        req.flash('error', 'Không thể tải nhật ký hành vi người dùng.');
        return res.redirect('/admin/dashboard');
    }
};

/**
 * POST /admin/activity-logs/clear — Dọn dẹp nhật ký cũ (hoặc toàn bộ)
 */
const clear = async (req, res) => {
    try {
        const mode = req.body.mode || '30d';
        let deleted = 0;

        if (mode === 'all') {
            deleted = await db.log.destroy({ where: {} });
            req.flash('success', `Đã xóa toàn bộ ${deleted} bản ghi nhật ký hành vi.`);
        } else {
            const days = parseInt(mode, 10) || 30;
            const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
            deleted = await db.log.destroy({
                where: {
                    timestamp: { [Op.lt]: cutoff }
                }
            });
            req.flash('success', `Đã xóa ${deleted} bản ghi nhật ký cũ hơn ${days} ngày.`);
        }

        systemLogger.logInfo('ACTIVITY_LOG', `Quản trị viên ${req.user?.username || 'admin'} đã dọn dẹp ${deleted} bản ghi activity log (mode: ${mode})`);
    } catch (err) {
        systemLogger.logError('ACTIVITY_LOG', 'Lỗi khi xóa nhật ký hành vi người dùng', err);
        req.flash('error', 'Không thể xóa nhật ký hành vi.');
    }
    return res.redirect('/admin/activity-logs');
};

module.exports = {
    index,
    clear
};
