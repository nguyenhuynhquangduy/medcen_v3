'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const db = require('../db/models');
const { AppError } = require('./khoErrors');

const { TepDinhKemKho, taikhoan } = db;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB / file
const MAX_FILE_COUNT = 10;

const ALLOWED_EXTENSIONS = {
    '.pdf': ['application/pdf'],
    '.jpg': ['image/jpeg'],
    '.jpeg': ['image/jpeg'],
    '.png': ['image/png'],
    '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    '.xls': ['application/vnd.ms-excel']
};

const VALID_OBJECT_TYPES = ['PHIEU_KHO', 'THIET_BI', 'NCC'];
const VALID_FILE_TYPES = ['HOA_DON', 'BBBG', 'ANH_SERI', 'KHAC'];

function getUploadBaseDir() {
    return path.resolve(process.cwd(), 'uploads', 'kho');
}

const storage = multer.diskStorage({
    destination(req, file, cb) {
        try {
            const dest = getUploadBaseDir();
            fs.mkdirSync(dest, { recursive: true });
            cb(null, dest);
        } catch (err) {
            cb(err);
        }
    },
    filename(req, file, cb) {
        const ext = path.extname(file.originalname || '').toLowerCase();
        const rand = crypto.randomBytes(6).toString('hex');
        const storedName = `${Date.now()}-${rand}${ext}`;
        cb(null, storedName);
    }
});

function fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = ALLOWED_EXTENSIONS[ext];
    if (!allowedMimes) {
        return cb(
            new AppError(
                `Định dạng tệp "${ext || 'không xác định'}" không được hỗ trợ. Chỉ chấp nhận .pdf, .jpg, .jpeg, .png, .xlsx, .xls.`
            )
        );
    }
    if (file.mimetype && !allowedMimes.includes(file.mimetype) && file.mimetype !== 'application/octet-stream') {
        return cb(new AppError(`Loại MIME "${file.mimetype}" không hợp lệ cho tệp "${file.originalname}".`));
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

function uploadKhoMiddleware(fieldName = 'files') {
    const mw = uploader.array(fieldName, MAX_FILE_COUNT);
    return (req, res, next) => {
        mw(req, res, (err) => {
            if (!err) return next();
            let message = err.message || 'Lỗi tải tệp lên.';
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    message = 'Dung lượng mỗi tệp không được vượt quá 10MB.';
                } else if (err.code === 'LIMIT_FILE_COUNT') {
                    message = `Chỉ được tải lên tối đa ${MAX_FILE_COUNT} tệp mỗi lần.`;
                }
            }
            if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
                return res.status(400).json({ success: false, message });
            }
            req.flash('error', message);
            return res.redirect(req.get('Referrer') || '/kho');
        });
    };
}

function fixMulterFilename(name) {
    try {
        return Buffer.from(name, 'latin1').toString('utf8');
    } catch {
        return name;
    }
}

async function saveUploadedFiles({ files = [], loaiDoiTuong, doiTuongId, loaiFile = 'KHAC', nguoiTaiLenId, transaction }) {
    if (!files || !files.length) return [];
    if (!VALID_OBJECT_TYPES.includes(loaiDoiTuong)) {
        throw new AppError('Loại đối tượng đính kèm không hợp lệ.');
    }
    const safeLoaiFile = VALID_FILE_TYPES.includes(loaiFile) ? loaiFile : 'KHAC';
    const records = files.map((f) => ({
        loaiDoiTuong,
        doiTuongId,
        loaiFile: safeLoaiFile,
        tenFileGoc: fixMulterFilename(f.originalname),
        tenFileLuu: f.filename,
        duongDan: path.posix.join('uploads', 'kho', f.filename),
        mimeType: f.mimetype || 'application/octet-stream',
        dungLuong: f.size || 0,
        nguoiTaiLenId: nguoiTaiLenId || null
    }));

    return TepDinhKemKho.bulkCreate(records, { transaction });
}

async function listAttachments(loaiDoiTuong, doiTuongId) {
    return TepDinhKemKho.findAll({
        where: { loaiDoiTuong, doiTuongId },
        include: [{ model: taikhoan, as: 'nguoiTaiLen', attributes: ['MATK', 'username', 'fullname'] }],
        order: [['id', 'DESC']]
    });
}

async function getAttachmentForDownload(id) {
    const file = await TepDinhKemKho.findByPk(id);
    if (!file) throw new AppError('Không tìm thấy tệp đính kèm.', 404);
    const absPath = path.resolve(process.cwd(), file.duongDan);
    if (!fs.existsSync(absPath)) {
        throw new AppError('Tệp vật lý không còn tồn tại trên máy chủ.', 404);
    }
    const isPreviewable = file.mimeType && (file.mimeType.startsWith('image/') || file.mimeType === 'application/pdf');
    return {
        file,
        absPath,
        disposition: isPreviewable ? 'inline' : 'attachment'
    };
}

async function deleteAttachment(id) {
    const file = await TepDinhKemKho.findByPk(id);
    if (!file) throw new AppError('Không tìm thấy tệp đính kèm.', 404);
    const absPath = path.resolve(process.cwd(), file.duongDan);
    await file.destroy();
    if (fs.existsSync(absPath)) {
        try {
            fs.unlinkSync(absPath);
        } catch {
            // ignore unlink failure
        }
    }
    return file;
}

module.exports = {
    uploadKhoMiddleware,
    saveUploadedFiles,
    listAttachments,
    getAttachmentForDownload,
    deleteAttachment
};
