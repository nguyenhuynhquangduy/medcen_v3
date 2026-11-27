const { Op } = require('sequelize');
const ExcelJS = require('exceljs');
const moment = require('moment');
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
 * Parse chuỗi JSON additionalInfo an toàn để hiển thị IP, payload rút gọn và JSON đầy đủ.
 */
function parseAdditionalInfo(raw) {
    if (!raw) return { ip: '-', formatted: '', inlinePayload: '' };
    try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        const ip = parsed.ip || '-';
        const parts = [];
        for (const key of ['query', 'params', 'body']) {
            const val = parsed[key];
            if (val && typeof val === 'object' && Object.keys(val).length > 0) {
                parts.push(`${key}=${JSON.stringify(val)}`);
            }
        }
        return {
            ip,
            formatted: JSON.stringify(parsed, null, 2),
            inlinePayload: parts.join(' · ')
        };
    } catch {
        return {
            ip: '-',
            formatted: String(raw),
            inlinePayload: String(raw)
        };
    }
}

/**
 * Parse chuỗi ngày/giờ (YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm) thành Date.
 */
function parseDateBound(value, isEnd) {
    if (!value || typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed) return null;

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;

    if (isEnd) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
            parsed.setHours(23, 59, 59, 999);
        } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
            parsed.setSeconds(59, 999);
        }
    }
    return parsed;
}

/**
 * Tạo điều kiện lọc Sequelize và URLSearchParams dùng chung cho trang danh sách và xuất Excel.
 */
function buildFilterContext(query = {}) {
    const userId = query.userId || 'all';
    const method = (query.method || 'all').toUpperCase();
    const search = (query.search || '').trim();
    const fromDate = query.fromDate || '';
    const toDate = query.toDate || '';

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

    const fromBound = parseDateBound(fromDate, false);
    const toBound = parseDateBound(toDate, true);
    if (fromBound || toBound) {
        where.timestamp = {};
        if (fromBound) where.timestamp[Op.gte] = fromBound;
        if (toBound) where.timestamp[Op.lte] = toBound;
    }

    if (search) {
        where[Op.or] = [
            { action: { [Op.like]: `%${search}%` } },
            { additionalInfo: { [Op.like]: `%${search}%` } }
        ];
    }

    const baseParams = new URLSearchParams();
    if (userId !== 'all') baseParams.set('userId', userId);
    if (method !== 'ALL') baseParams.set('method', method);
    if (search) baseParams.set('search', search);
    if (fromDate) baseParams.set('fromDate', fromDate);
    if (toDate) baseParams.set('toDate', toDate);

    return {
        where,
        filters: { userId, method, search, fromDate, toDate },
        baseParams
    };
}

/**
 * Chuẩn hóa danh sách log kèm thông tin tài khoản và payload.
 */
function mapActivityRows(rows, userMap) {
    return rows.map(row => {
        const plain = row.toJSON();
        const parsedAction = parseAction(plain.action);
        const info = parseAdditionalInfo(plain.additionalInfo);
        return {
            ...plain,
            taikhoan: plain.MATK ? (userMap.get(plain.MATK) || null) : null,
            method: parsedAction.method,
            actionPath: parsedAction.path,
            ip: info.ip,
            formattedInfo: info.formatted,
            inlinePayload: info.inlinePayload
        };
    });
}

/**
 * GET /admin/activity-logs — Trang quản lý nhật ký hành vi người dùng
 */
const index = async (req, res) => {
    try {
        const { where, filters, baseParams } = buildFilterContext(req.query);
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = 40;
        const offset = (page - 1) * limit;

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
        const logs = mapActivityRows(rows, userMap);

        const totalPages = Math.max(1, Math.ceil(count / limit));
        const buildPageUrl = (targetPage) => {
            const p = new URLSearchParams(baseParams);
            p.set('page', String(targetPage));
            return `/admin/activity-logs?${p.toString()}`;
        };

        const exportQuery = baseParams.toString();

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
            filters,
            urls: {
                refresh: `/admin/activity-logs${exportQuery ? `?${exportQuery}` : ''}`,
                exportExcel: `/admin/activity-logs/export${exportQuery ? `?${exportQuery}` : ''}`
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
 * GET /admin/activity-logs/export — Xuất nhật ký hành vi người dùng ra file Excel (.xlsx)
 */
const exportExcel = async (req, res) => {
    try {
        const { where } = buildFilterContext(req.query);

        const [rows, users] = await Promise.all([
            db.log.findAll({
                where,
                order: [['timestamp', 'DESC'], ['id', 'DESC']]
            }),
            db.taikhoan.findAll({
                where: { isDelete: false },
                attributes: ['MATK', 'username', 'fullname', 'admin', 'tenPhongBan']
            })
        ]);

        const userMap = new Map(users.map(u => {
            const plain = u.toJSON();
            return [plain.MATK, plain];
        }));
        const logs = mapActivityRows(rows, userMap);

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'MEDCEN System';
        workbook.created = new Date();

        const sheet = workbook.addWorksheet('Activity Logs', {
            views: [{ state: 'frozen', ySplit: 1 }]
        });

        sheet.columns = [
            { header: 'STT', key: 'stt', width: 7 },
            { header: 'Thời gian', key: 'timestamp', width: 22 },
            { header: 'Tài khoản', key: 'username', width: 18 },
            { header: 'Họ tên', key: 'fullname', width: 24 },
            { header: 'Method', key: 'method', width: 11 },
            { header: 'Đường dẫn / Hành động', key: 'actionPath', width: 45 },
            { header: 'IP', key: 'ip', width: 18 },
            { header: 'Chi tiết (JSON)', key: 'formattedInfo', width: 60 }
        ];

        const headerRow = sheet.getRow(1);
        headerRow.height = 24;
        headerRow.eachCell((cell) => {
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF198754' } };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
            cell.border = {
                top: { style: 'thin', color: { argb: 'FF146C43' } },
                bottom: { style: 'thin', color: { argb: 'FF146C43' } }
            };
        });

        const methodStyles = {
            GET: { color: 'FF1D4ED8', bg: 'FFEFF6FF' },
            POST: { color: 'FF15803D', bg: 'FFECFDF5' },
            PUT: { color: 'FFB45309', bg: 'FFFEF3C7' },
            PATCH: { color: 'FFB45309', bg: 'FFFEF3C7' },
            DELETE: { color: 'FFB91C1C', bg: 'FFFEF2F2' }
        };

        logs.forEach((item, idx) => {
            const row = sheet.addRow({
                stt: idx + 1,
                timestamp: item.timestamp ? moment(item.timestamp).format('DD/MM/YYYY HH:mm:ss') : '-',
                username: item.taikhoan ? item.taikhoan.username : (item.MATK ? `MATK #${item.MATK}` : 'Khách'),
                fullname: item.taikhoan ? (item.taikhoan.fullname || item.taikhoan.username) : '-',
                method: item.method || '-',
                actionPath: item.actionPath || '-',
                ip: item.ip || '-',
                formattedInfo: item.formattedInfo || ''
            });

            row.alignment = { vertical: 'top', wrapText: true };
            row.getCell('stt').alignment = { vertical: 'top', horizontal: 'center' };
            row.getCell('timestamp').alignment = { vertical: 'top', horizontal: 'center' };
            row.getCell('method').alignment = { vertical: 'top', horizontal: 'center' };
            row.getCell('ip').alignment = { vertical: 'top', horizontal: 'center' };

            const style = methodStyles[item.method];
            if (style) {
                const methodCell = row.getCell('method');
                methodCell.font = { bold: true, color: { argb: style.color } };
                methodCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: style.bg } };
            }
        });

        const exportFileName = `activity-logs-${moment().format('YYYYMMDD-HHmmss')}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${exportFileName}"`);

        await workbook.xlsx.write(res);
        return res.end();
    } catch (err) {
        systemLogger.logError('ACTIVITY_LOG', 'Không thể xuất file Excel nhật ký hành vi', err);
        req.flash('error', 'Không thể xuất file Excel nhật ký hành vi.');
        return res.redirect('/admin/activity-logs');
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
    exportExcel,
    clear
};
