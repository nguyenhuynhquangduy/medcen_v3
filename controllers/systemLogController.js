const path = require('node:path');
const fs = require('node:fs');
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

        const data = systemLogger.readLogEntries({
            file,
            level,
            category,
            search,
            limit: 300
        });

        const selectedFile = data.selectedFile || '';
        const refreshParams = new URLSearchParams({
            file: selectedFile,
            level,
            category,
            search
        });

        return res.render('pages/admin/logs', {
            title: 'Nhật ký hệ thống - MEDCEN',
            ...data,
            filters: {
                file: selectedFile,
                level,
                category,
                search
            },
            urls: {
                refresh: `/admin/logs?${refreshParams.toString()}`,
                download: `/admin/logs/download?file=${encodeURIComponent(selectedFile)}`,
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
    download,
    clear
};
