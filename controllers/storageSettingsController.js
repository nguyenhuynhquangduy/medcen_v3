'use strict';

const uploadStorage = require('../services/uploadStorage.service');

function index(req, res, next) {
    try {
        return res.render('pages/admin/storage-settings', {
            title: 'Cài đặt lưu trữ - MEDCEN',
            uploadRoot: uploadStorage.getUploadRootDir(),
            defaultUploadRoot: uploadStorage.getDefaultUploadRoot()
        });
    } catch (error) {
        return next(error);
    }
}

function saveUploadPath(req, res) {
    try {
        uploadStorage.saveUploadRoot(req.body.uploadRoot);
        req.flash('success', 'Đã lưu đường dẫn lưu file tải lên.');
    } catch (error) {
        req.flash('error', `Không thể lưu đường dẫn: ${error.message}`);
    }
    return res.redirect('/admin/settings');
}

module.exports = { index, saveUploadPath };
