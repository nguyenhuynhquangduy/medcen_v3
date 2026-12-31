'use strict';

const fs = require('node:fs');
const path = require('node:path');
const service = require('../services/qcChemical.service');
const { hasPermission } = require('../middleware/auth');

function sendError(res, error) {
    const status = error.status || (error.name === 'SequelizeUniqueConstraintError' ? 409 : 500);
    return res.status(status).json({
        success: false,
        message: status >= 500 ? 'Đã xảy ra lỗi khi xử lý nghiệp vụ kho hóa chất.' : error.message,
        ...(status >= 500 && process.env.NODE_ENV !== 'production' ? { detail: error.message } : {})
    });
}

function asyncHandler(handler) {
    return async (req, res) => {
        try {
            const data = await handler(req);
            return res.json({ success: true, data });
        } catch (error) {
            return sendError(res, error);
        }
    };
}

function voucherHandlers(type) {
    return {
        list: asyncHandler((req) => service.listVouchers(type, req.query)),
        show: asyncHandler((req) => service.getVoucher(type, req.params.id)),
        create: asyncHandler((req) => service.createVoucher(type, req.body, req.files, req.user)),
        update: asyncHandler((req) => service.updateVoucher(type, req.params.id, req.body, req.files, req.user)),
        post: asyncHandler((req) => service.postVoucher(type, req.params.id, req.body, req.user)),
        cancel: asyncHandler((req) => service.cancelVoucher(type, req.params.id, req.user))
    };
}

const page = (view, title) => (req, res) => res.render(view, {
    title: `${title} - MEDCEN`,
    csrfToken: res.locals.csrfToken,
    canCreate: hasPermission(req.user, 'QC_KHO_HOACHAT', 'create'),
    canUpdate: hasPermission(req.user, 'QC_KHO_HOACHAT', 'update')
});

module.exports = {
    stock: {
        list: asyncHandler((req) => service.listStock(req.query)),
        show: asyncHandler((req) => service.getStock(req.params.id))
    },
    catalog: {
        chemicals: asyncHandler((req) => service.listChemicalCatalog(req.query)),
        packages: asyncHandler((req) => service.listPackageCatalog(req.query))
    },
    files: {
        download(req, res) {
            const relativePath = String(req.query.path || '').replace(/\\/g, '/');
            if (!/^uploads\/qc\/(nhap|xuat|hoachat)\/[A-Za-z0-9._-]+$/.test(relativePath)) {
                return res.status(400).json({ success: false, message: 'Đường dẫn chứng từ không hợp lệ.' });
            }
            const fullPath = path.resolve(process.cwd(), relativePath);
            const allowedRoot = path.resolve(process.cwd(), 'uploads', 'qc') + path.sep;
            if (!fullPath.startsWith(allowedRoot) || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
                return res.status(404).json({ success: false, message: 'Không tìm thấy tệp chứng từ.' });
            }
            return res.sendFile(fullPath, { dotfiles: 'deny' }, (error) => {
                if (error && !res.headersSent) sendError(res, error);
            });
        }
    },
    inbound: voucherHandlers('nhap'),
    outbound: voucherHandlers('xuat'),
    pages: {
        stock: page('pages/qc/kho-hoachat', 'Kho hóa chất QC'),
        inbound: page('pages/qc/phieu-nhap', 'Phiếu nhập hóa chất'),
        outbound: page('pages/qc/phieu-xuat', 'Phiếu xuất hóa chất')
    }
};
