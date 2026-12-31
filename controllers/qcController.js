const { Op } = require('sequelize');
const db = require('../db/models');
const { hasPermission } = require('../middleware/auth');

const PAGE_SIZE = 20;
const LAST_UPDATED_FIELD = { name: 'capNhatLanCuoi', label: 'Cập nhật lần cuối' };
const UPDATED_AT_FIELD = {
    name: 'updatedAt',
    label: 'Updated',
    type: 'datetime'
};

const CATALOGS = {
    chatChuan: {
        model: db.qc_danhmuc_chatchuan,
        path: '/qc/danh-muc/chat-chuan',
        title: 'Danh mục chất chuẩn',
        nameField: 'tenChatDoiChieu',
        fields: [
            { name: 'tenChatDoiChieu', label: 'Tên chất đối chiếu', required: true },
            { name: 'congThucHoaHoc', label: 'Công thức hóa học' },
            { name: 'maSoTheKho', label: 'Mã số thẻ kho' },
            { name: 'Cas', label: 'CAS' },
            { name: 'ghiChu', label: 'Ghi chú', type: 'textarea' }
        ],
        lastUpdatedField: LAST_UPDATED_FIELD
    },
    hoaChat: {
        model: db.qc_danhmuc_hoachat,
        path: '/qc/danh-muc/hoa-chat',
        title: 'Danh mục hóa chất',
        nameField: 'tenHoaChat',
        fields: [
            { name: 'tenHoaChat', label: 'Tên hóa chất', required: true },
            { name: 'congThucHoaHoc', label: 'Công thức hóa học' },
            { name: 'maSoTheKho', label: 'Mã số thẻ kho' },
            { name: 'Cas', label: 'CAS' },
            { name: 'Code', label: 'Mã hóa chất' },
            { name: 'ghiChu', label: 'Ghi chú', type: 'textarea' }
        ],
        lastUpdatedField: LAST_UPDATED_FIELD
    },
    quyCach: {
        model: db.qc_danhmuc_quycach,
        path: '/qc/danh-muc/quy-cach',
        title: 'Danh mục quy cách',
        nameField: 'tenQuyCach',
        fields: [
            { name: 'tenQuyCach', label: 'Tên quy cách', required: true },
            { name: 'ghiChu', label: 'Ghi chú' }
        ],
        lastUpdatedField: LAST_UPDATED_FIELD
    }
};

function trimOrNull(value) {
    if (value === undefined || value === null) return null;
    const trimmed = String(value).trim();
    return trimmed.length > 0 ? trimmed : null;
}

function getLastUpdatedBy(user) {
    const MATK = trimOrNull(user && user.MATK);
    const username = trimOrNull(user && user.username);
    if (!MATK || !username) {
        throw new Error('Không xác định được tài khoản thực hiện thao tác.');
    }
    return `${MATK}-${username}`;
}

function createCatalogHandlers(catalog) {
    const index = async (req, res, next) => {
        try {
            const search = trimOrNull(req.query.q) || '';
            const requestedPage = Number(req.query.page);
            const safeRequestedPage = Number.isSafeInteger(requestedPage) && requestedPage > 0
                ? requestedPage
                : 1;
            const where = {};

            if (search) {
                where[Op.or] = [...catalog.fields, catalog.lastUpdatedField].map((field) => ({
                    [field.name]: { [Op.like]: `%${search}%` }
                }));
            }

            const totalFiltered = await catalog.model.count({ where });
            const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
            const page = Math.min(safeRequestedPage, totalPages);
            const records = await catalog.model.findAll({
                where,
                order: [['id', 'DESC']],
                limit: PAGE_SIZE,
                offset: (page - 1) * PAGE_SIZE
            });

            const buildPageUrl = (targetPage) => {
                const params = new URLSearchParams();
                if (search) params.set('q', search);
                params.set('page', String(targetPage));
                return `${catalog.path}?${params.toString()}`;
            };

            return res.render('pages/qc/danhmuc', {
                title: `${catalog.title} - MEDCEN`,
                catalogTitle: catalog.title,
                listPath: catalog.path,
                fields: catalog.fields,
                columns: [...catalog.fields, catalog.lastUpdatedField, UPDATED_AT_FIELD],
                records: records.map((record) => {
                    const data = record.toJSON();
                    return { ...data, editData: JSON.stringify(data) };
                }),
                filters: { q: search },
                permissions: {
                    create: hasPermission(req.user, 'QC', 'create'),
                    update: hasPermission(req.user, 'QC', 'update'),
                    delete: hasPermission(req.user, 'QC', 'delete')
                },
                pagination: {
                    page,
                    totalPages,
                    totalFiltered,
                    hasPrev: page > 1,
                    hasNext: page < totalPages,
                    prevUrl: buildPageUrl(page - 1),
                    nextUrl: buildPageUrl(page + 1)
                }
            });
        } catch (err) {
            return next(err);
        }
    };

    const create = async (req, res) => {
        try {
            const values = {};
            for (const field of catalog.fields) {
                values[field.name] = trimOrNull(req.body[field.name]);
            }
            values[catalog.lastUpdatedField.name] = getLastUpdatedBy(req.user);

            if (!values[catalog.nameField]) {
                req.flash('error', `Vui lòng nhập ${catalog.fields.find(field => field.name === catalog.nameField).label}.`);
                return res.redirect(catalog.path);
            }

            await catalog.model.create(values);
            req.flash('success', `Đã thêm "${values[catalog.nameField]}" vào ${catalog.title.toLowerCase()}.`);
            return res.redirect(catalog.path);
        } catch (err) {
            console.error(`Lỗi tạo bản ghi ${catalog.title}:`, err);
            req.flash('error', `Không thể tạo bản ghi: ${err.message}`);
            return res.redirect(catalog.path);
        }
    };

    const update = async (req, res) => {
        try {
            const record = await catalog.model.findByPk(req.params.id);
            if (!record) {
                req.flash('error', `Không tìm thấy bản ghi ${catalog.title.toLowerCase()} cần cập nhật.`);
                return res.redirect(catalog.path);
            }

            const values = {};
            for (const field of catalog.fields) {
                values[field.name] = trimOrNull(req.body[field.name]);
            }
            values[catalog.lastUpdatedField.name] = getLastUpdatedBy(req.user);

            if (!values[catalog.nameField]) {
                req.flash('error', `Vui lòng nhập ${catalog.fields.find(field => field.name === catalog.nameField).label}.`);
                return res.redirect(catalog.path);
            }

            await record.update(values);
            req.flash('success', `Đã cập nhật "${values[catalog.nameField]}".`);
            return res.redirect(catalog.path);
        } catch (err) {
            console.error(`Lỗi cập nhật bản ghi ${catalog.title}:`, err);
            req.flash('error', `Không thể cập nhật bản ghi: ${err.message}`);
            return res.redirect(catalog.path);
        }
    };

    const destroy = async (req, res) => {
        try {
            const record = await catalog.model.findByPk(req.params.id);
            if (!record) {
                req.flash('error', `Không tìm thấy bản ghi ${catalog.title.toLowerCase()} cần xóa.`);
                return res.redirect(catalog.path);
            }

            const name = record[catalog.nameField];
            await record.destroy();
            req.flash('success', `Đã xóa "${name}" khỏi ${catalog.title.toLowerCase()}.`);
            return res.redirect(catalog.path);
        } catch (err) {
            console.error(`Lỗi xóa bản ghi ${catalog.title}:`, err);
            req.flash('error', `Không thể xóa bản ghi: ${err.message}`);
            return res.redirect(catalog.path);
        }
    };

    return { index, create, update, destroy };
}

const chatChuan = createCatalogHandlers(CATALOGS.chatChuan);
const hoaChat = createCatalogHandlers(CATALOGS.hoaChat);
const quyCach = createCatalogHandlers(CATALOGS.quyCach);

module.exports = { chatChuan, hoaChat, quyCach };

