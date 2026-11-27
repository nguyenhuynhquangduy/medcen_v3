const path = require('node:path');
const fs = require('node:fs');
const ExcelJS = require('exceljs');
const moment = require('moment');
const systemLogger = require('../services/logger.service');

/**
 * GET /admin/logs — Trang hiển thị nhật ký hệ thống
 */
const index = async (req, res) => {
    try {
        const file = req.query.file || '';
        const level = req.query.level || 'all';
        const category = req.query.category || 'all';
        const search = req.query.search || '';
        const from = req.query.from || '';
        const to = req.query.to || '';

        const data = systemLogger.readLogEntries({
            file,
            level,
            category,
            search,
            from,
            to,
            limit: 300
        });

        const selectedFile = data.selectedFile || '';
        const filterParams = new URLSearchParams({
            file: selectedFile,
            level,
            category,
            search,
            from,
            to
        });

        return res.render('pages/admin/logs', {
            title: 'Nhật ký hệ thống - MEDCEN',
            ...data,
            filters: {
                file: selectedFile,
                level,
                category,
                search,
                from,
                to
            },
            urls: {
                refresh: `/admin/logs?${filterParams.toString()}`,
                download: `/admin/logs/download?file=${encodeURIComponent(selectedFile)}`,
                exportExcel: `/admin/logs/export?${filterParams.toString()}`,
                clearFilter: `/admin/logs?file=${encodeURIComponent(selectedFile)}`
            }
        });
    } catch (err) {
        systemLogger.logError('SYSTEM_LOG', 'Không thể tải trang nhật ký hệ thống', err);
        req.flash('error', 'Không thể tải nhật ký hệ thống.');
        return res.redirect('/admin/dashboard');
    }
};

/**
 * GET /admin/logs/export — Xuất log ra file Excel (.xlsx) theo bộ lọc và thời gian được chọn
 */
const exportExcel = async (req, res) => {
    try {
        const file = req.query.file || '';
        const level = req.query.level || 'all';
        const category = req.query.category || 'all';
        const search = req.query.search || '';
        const from = req.query.from || '';
        const to = req.query.to || '';

        const data = systemLogger.readLogEntries({
            file,
            level,
            category,
            search,
            from,
            to,
            limit: null
        });

        if (!data.selectedFile) {
            req.flash('error', 'Không có file log để xuất Excel.');
            return res.redirect('/admin/logs');
        }

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'MEDCEN System';
        workbook.created = new Date();

        const sheet = workbook.addWorksheet('System Logs', {
            views: [{ state: 'frozen', ySplit: 1 }]
        });

        sheet.columns = [
            { header: 'STT', key: 'stt', width: 7 },
            { header: 'Thời gian', key: 'timestamp', width: 22 },
            { header: 'Mức độ', key: 'level', width: 12 },
            { header: 'Phân loại', key: 'category', width: 18 },
            { header: 'PID', key: 'pid', width: 10 },
            { header: 'Nội dung sự kiện', key: 'message', width: 55 },
            { header: 'Metadata', key: 'meta', width: 45 },
            { header: 'Stack trace', key: 'stack', width: 60 }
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

        data.entries.forEach((entry, idx) => {
            const levelUpper = (entry.level || 'info').toUpperCase();
            const row = sheet.addRow({
                stt: idx + 1,
                timestamp: entry.timestamp ? moment(entry.timestamp).format('DD/MM/YYYY HH:mm:ss') : '-',
                level: levelUpper,
                category: entry.category || '-',
                pid: entry.pid || '-',
                message: entry.message || '',
                meta: entry.meta || '',
                stack: entry.stack || ''
            });

            row.alignment = { vertical: 'top', wrapText: true };
            row.getCell('stt').alignment = { vertical: 'top', horizontal: 'center' };
            row.getCell('timestamp').alignment = { vertical: 'top', horizontal: 'center' };
            row.getCell('level').alignment = { vertical: 'top', horizontal: 'center' };
            row.getCell('pid').alignment = { vertical: 'top', horizontal: 'center' };

            const levelCell = row.getCell('level');
            if (levelUpper === 'ERROR') {
                levelCell.font = { bold: true, color: { argb: 'FFD63939' } };
                levelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCE8E8' } };
            } else if (levelUpper === 'WARN') {
                levelCell.font = { bold: true, color: { argb: 'FFD97706' } };
                levelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
            } else {
                levelCell.font = { bold: true, color: { argb: 'FF2FB344' } };
                levelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEAF7ED' } };
            }
        });

        const baseName = path.basename(data.selectedFile, '.log');
        const exportFileName = `logs-${baseName}-${moment().format('YYYYMMDD-HHmmss')}.xlsx`;

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${exportFileName}"`);

        await workbook.xlsx.write(res);
        return res.end();
    } catch (err) {
        systemLogger.logError('SYSTEM_LOG', 'Không thể xuất file Excel nhật ký hệ thống', err);
        req.flash('error', 'Không thể xuất file Excel.');
        return res.redirect('/admin/logs');
    }
};

/**
 * GET /admin/logs/download — Tải file log về máy
 */
const download = (req, res) => {
    const file = req.query.file || '';
    const files = systemLogger.listLogFiles();
    if (!file || !files.some(f => f.name === file)) {
        req.flash('error', 'File log không tồn tại.');
        return res.redirect('/admin/logs');
    }
    const filePath = path.join(systemLogger.LOG_DIR, path.basename(file));
    if (!fs.existsSync(filePath)) {
        req.flash('error', 'Không tìm thấy file log.');
        return res.redirect('/admin/logs');
    }
    return res.download(filePath, path.basename(file));
};

/**
 * POST /admin/logs/clear — Xóa nội dung file log đang chọn
 */
const clear = (req, res) => {
    const file = req.body.file || '';
    try {
        systemLogger.clearLogFile(file);
        systemLogger.logInfo('SYSTEM_LOG', `Quản trị viên ${req.user?.username || 'admin'} đã xóa nội dung file log ${file}`);
        req.flash('success', `Đã làm trống file log "${file}".`);
    } catch (err) {
        req.flash('error', err.message || 'Không thể xóa file log.');
    }
    return res.redirect(`/admin/logs?file=${encodeURIComponent(file)}`);
};

module.exports = {
    index,
    exportExcel,
    download,
    clear
};
