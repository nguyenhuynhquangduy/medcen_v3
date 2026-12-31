'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const uploadStorage = require('../services/uploadStorage.service');

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 100;
const ALLOWED_EXTENSIONS = {
    '.pdf': ['application/pdf'],
    '.jpg': ['image/jpeg'],
    '.jpeg': ['image/jpeg'],
    '.png': ['image/png'],
    '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    '.xls': ['application/vnd.ms-excel']
};

class QcUploadError extends Error {
    constructor(message) {
        super(message);
        this.status = 400;
        this.name = 'QcUploadError';
    }
}

async function removeUploadedFiles(files) {
    await Promise.all((files || []).map(async (file) => {
        try {
            await fs.promises.unlink(file.path);
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
        }
    }));
}

async function rejectUploadedFiles(req, res, next, message) {
    try {
        await removeUploadedFiles(req.files);
    } catch (error) {
        return next(error);
    }
    return res.status(400).json({ success: false, message });
}

function uploadQcFiles(category) {
    const storage = multer.diskStorage({
        destination(req, file, callback) {
            const directory = uploadStorage.getUploadDirectory('qc', category);
            try {
                fs.mkdirSync(directory, { recursive: true });
                callback(null, directory);
            } catch (error) {
                callback(error);
            }
        },
        filename(req, file, callback) {
            callback(null, `${Date.now()}-${crypto.randomUUID()}${path.extname(file.originalname || '').toLowerCase()}`);
        }
    });
    const uploader = multer({
        storage,
        limits: { fileSize: MAX_FILE_SIZE, files: MAX_FILES },
        fileFilter(req, file, callback) {
            const extension = path.extname(file.originalname || '').toLowerCase();
            const allowedMimes = ALLOWED_EXTENSIONS[extension];
            if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
                return callback(new QcUploadError(
                    `Tệp "${file.originalname}" không hợp lệ. Chỉ nhận PDF, JPG, PNG, XLSX và XLS.`
                ));
            }
            return callback(null, true);
        }
    }).any();

    return (req, res, next) => uploader(req, res, async (error) => {
        if (error) {
            if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ success: false, message: 'Dung lượng tối đa là 10MB cho mỗi tệp.' });
            }
            if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_COUNT') {
                return res.status(400).json({ success: false, message: `Chỉ nhận tối đa ${MAX_FILES} tệp trong một lần gửi.` });
            }
            if (error instanceof multer.MulterError) {
                return res.status(400).json({ success: false, message: `Không thể nhận tệp tải lên: ${error.message}` });
            }
            if (error instanceof QcUploadError) {
                return res.status(400).json({ success: false, message: error.message });
            }
            return next(error);
        }

        const usedSlots = new Set();
        for (const file of req.files || []) {
            const match = /^detailFiles\[(\d+)\]\[(\d+)\]$/.exec(file.fieldname);
            if (!match || Number(match[1]) >= 500 || Number(match[2]) > 4) {
                return rejectUploadedFiles(
                    req, res, next,
                    'Tệp phải được gắn vào một trong 5 ô chứng từ của dòng chi tiết.'
                );
            }
            const slotKey = `${match[1]}:${match[2]}`;
            if (usedSlots.has(slotKey)) {
                return rejectUploadedFiles(req, res, next, 'Mỗi ô chứng từ chỉ được chọn một tệp.');
            }
            usedSlots.add(slotKey);
        }
        return next();
    });
}

module.exports = { uploadQcFiles };
