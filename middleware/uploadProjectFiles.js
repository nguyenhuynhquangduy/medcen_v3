const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const uploadStorage = require('../services/uploadStorage.service');

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB / file
const MAX_FILE_COUNT = 5; // Tối đa 5 file / lần tải lên

const ALLOWED_EXTENSIONS = {
    '.pdf': ['application/pdf'],
    '.jpg': ['image/jpeg'],
    '.jpeg': ['image/jpeg'],
    '.png': ['image/png'],
    '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    '.xls': ['application/vnd.ms-excel']
};

class FileUploadValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'FileUploadValidationError';
        this.statusCode = 400;
    }
}

function getUploadBaseDir() {
    return uploadStorage.getUploadDirectory('du-an');
}

function resolveProjectFolder(req) {
    const duAnId = req.duAn?.id || req.params?.duAnId || req.params?.id || req.body?.duAnId;
    if (duAnId && /^\d+$/.test(String(duAnId))) {
        return String(duAnId);
    }
    return 'temp';
}

const storage = multer.diskStorage({
    destination(req, file, cb) {
        try {
            const folder = resolveProjectFolder(req);
            const dest = path.join(getUploadBaseDir(), folder);
            fs.mkdirSync(dest, { recursive: true });
            cb(null, dest);
        } catch (err) {
            cb(err);
        }
    },
    filename(req, file, cb) {
        const ext = path.extname(file.originalname || '').toLowerCase();
        const storedName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
        cb(null, storedName);
    }
});

function fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = ALLOWED_EXTENSIONS[ext];

    if (!allowedMimes) {
        return cb(
            new FileUploadValidationError(
                `Định dạng tệp "${ext || 'không xác định'}" không được hỗ trợ. Chỉ chấp nhận PDF, JPG, PNG, XLSX, XLS.`
            )
        );
    }

    if (!allowedMimes.includes(file.mimetype)) {
        return cb(
            new FileUploadValidationError(
                `MIME type "${file.mimetype}" không hợp lệ cho tệp "${file.originalname}".`
            )
        );
    }

    return cb(null, true);
}

const uploader = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: MAX_FILE_SIZE,
        files: MAX_FILE_COUNT
    }
});

function isApiOrAjaxRequest(req) {
    return Boolean(
        req.xhr ||
        req.headers['hx-request'] ||
        (req.headers.accept && req.headers.accept.includes('application/json'))
    );
}

function sendBadRequest(req, res, message) {
    if (isApiOrAjaxRequest(req)) {
        return res.status(400).json({ success: false, message });
    }
    return res.status(400).render('./partials/error', {
        message,
        error: { status: 400 }
    });
}

function decodeOriginalName(rawName) {
    if (!rawName) return 'file';
    try {
        const decoded = Buffer.from(rawName, 'latin1').toString('utf8');
        // Nếu chuỗi gốc không bị mojibake, giữ nguyên; nếu decode utf8 hợp lệ hơn thì dùng decoded
        return /[\uFFFD]/.test(decoded) ? rawName : decoded;
    } catch {
        return rawName;
    }
}

/**
 * Middleware upload tối đa 5 tệp đính kèm (tối đa 10MB/tệp) cho dự án / báo cáo.
 * Trả về 400 Bad Request rõ ràng nếu sai định dạng hoặc vượt giới hạn.
 */
function uploadProjectFiles(fieldName = 'files') {
    const handler = uploader.array(fieldName, MAX_FILE_COUNT);

    return function (req, res, next) {
        handler(req, res, (err) => {
            if (err) {
                if (err instanceof multer.MulterError) {
                    if (err.code === 'LIMIT_FILE_SIZE') {
                        return sendBadRequest(req, res, 'Dung lượng tệp vượt quá giới hạn tối đa 10MB/tệp.');
                    }
                    if (err.code === 'LIMIT_FILE_COUNT') {
                        return sendBadRequest(req, res, `Chỉ được tải lên tối đa ${MAX_FILE_COUNT} tệp mỗi lần.`);
                    }
                    return sendBadRequest(req, res, `Lỗi tải tệp lên: ${err.message}`);
                }
                if (err instanceof FileUploadValidationError) {
                    return sendBadRequest(req, res, err.message);
                }
                return next(err);
            }

            if (Array.isArray(req.files)) {
                req.files = req.files.map((f) => ({
                    ...f,
                    decodedOriginalName: decodeOriginalName(f.originalname)
                }));
            }

            return next();
        });
    };
}

module.exports = {
    MAX_FILE_SIZE,
    MAX_FILE_COUNT,
    ALLOWED_EXTENSIONS,
    getUploadBaseDir,
    uploadProjectFiles
};
