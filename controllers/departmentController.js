const { Op } = require('sequelize');
const db = require('../db/models');

function trimOrNull(value) {
    if (value === undefined || value === null) return null;
    const trimmed = String(value).trim();
    return trimmed.length > 0 ? trimmed : null;
}

function intOrNull(value) {
    const trimmed = trimOrNull(value);
    if (!trimmed) return null;
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isNaN(parsed) ? null : parsed;
}

/**
 * GET /admin/departments — Danh sách & quản lý phòng ban
 */
const index = async (req, res, next) => {
    try {
        const search = trimOrNull(req.query.q) || '';

        const where = {
            [Op.or]: [{ isDelete: false }, { isDelete: null }]
        };

        if (search) {
            where[Op.and] = [
                {
                    [Op.or]: [
                        { MAPB: { [Op.like]: `%${search}%` } },
                        { tenPhongBan: { [Op.like]: `%${search}%` } },
                        { moTa: { [Op.like]: `%${search}%` } },
                        { truongPhong: { [Op.like]: `%${search}%` } },
                        { phoPhong: { [Op.like]: `%${search}%` } }
                    ]
                }
            ];
        }

        const [departments, userCounts] = await Promise.all([
            db.phongban.findAll({
                where,
                order: [['id', 'ASC']]
            }),
            db.taikhoan.findAll({
                attributes: ['MAPB', [db.sequelize.fn('COUNT', db.sequelize.col('MATK')), 'total']],
                where: {
                    MAPB: { [Op.ne]: null },
                    [Op.or]: [{ isDelete: false }, { isDelete: null }]
                },
                group: ['MAPB'],
                raw: true
            })
        ]);

        const countByMapb = new Map(
            userCounts.map(item => [item.MAPB, Number(item.total) || 0])
        );

        const departmentList = departments.map((d) => {
            const data = d.toJSON();
            return {
                ...data,
                memberCount: countByMapb.get(data.MAPB) || 0
            };
        });

        return res.render('pages/admin/departments', {
            title: 'Quản lý phòng ban - MEDCEN',
            departments: departmentList,
            filters: { q: search }
        });
    } catch (err) {
        console.error('Lỗi tải danh sách phòng ban:', err);
        return next(err);
    }
};

/**
 * POST /admin/departments — Tạo phòng ban mới
 */
const create = async (req, res) => {
    try {
        const MAPB = trimOrNull(req.body.MAPB);
        const tenPhongBan = trimOrNull(req.body.tenPhongBan);

        if (!MAPB || !tenPhongBan) {
            req.flash('error', 'Vui lòng nhập đầy đủ Mã phòng ban (MAPB) và Tên phòng ban (tenPhongBan).');
            return res.redirect('/admin/departments');
        }

        const existingCode = await db.phongban.findOne({ where: { MAPB } });
        if (existingCode) {
            req.flash('error', `Mã phòng ban "${MAPB}" đã tồn tại.`);
            return res.redirect('/admin/departments');
        }

        await db.phongban.create({
            MAPB,
            tenPhongBan,
            moTa: trimOrNull(req.body.moTa),
            truongPhong: trimOrNull(req.body.truongPhong),
            MATP: intOrNull(req.body.MATP),
            phoPhong: trimOrNull(req.body.phoPhong),
            MAPP: intOrNull(req.body.MAPP),
            isDelete: false
        });

        req.flash('success', `Đã tạo phòng ban "${tenPhongBan}" (${MAPB}) thành công.`);
        return res.redirect('/admin/departments');
    } catch (err) {
        console.error('Lỗi tạo phòng ban:', err);
        req.flash('error', `Không thể tạo phòng ban: ${err.message}`);
        return res.redirect('/admin/departments');
    }
};

/**
 * POST /admin/departments/:id/update — Cập nhật phòng ban
 */
const update = async (req, res) => {
    try {
        const department = await db.phongban.findByPk(req.params.id);
        if (!department) {
            req.flash('error', 'Không tìm thấy phòng ban cần sửa.');
            return res.redirect('/admin/departments');
        }

        const MAPB = trimOrNull(req.body.MAPB);
        const tenPhongBan = trimOrNull(req.body.tenPhongBan);

        if (!MAPB || !tenPhongBan) {
            req.flash('error', 'Mã phòng ban (MAPB) và Tên phòng ban (tenPhongBan) không được để trống.');
            return res.redirect('/admin/departments');
        }

        if (MAPB !== department.MAPB) {
            const duplicateCode = await db.phongban.findOne({
                where: {
                    MAPB,
                    id: { [Op.ne]: department.id }
                }
            });
            if (duplicateCode) {
                req.flash('error', `Mã phòng ban "${MAPB}" đã tồn tại.`);
                return res.redirect('/admin/departments');
            }
        }

        const oldMapb = department.MAPB;

        await department.update({
            MAPB,
            tenPhongBan,
            moTa: trimOrNull(req.body.moTa),
            truongPhong: trimOrNull(req.body.truongPhong),
            MATP: intOrNull(req.body.MATP),
            phoPhong: trimOrNull(req.body.phoPhong),
            MAPP: intOrNull(req.body.MAPP)
        });

        // Đồng bộ lại MAPB / tenPhongBan trên bảng taikhoan nếu có thay đổi
        if (oldMapb) {
            await db.taikhoan.update(
                { MAPB, tenPhongBan },
                { where: { MAPB: oldMapb } }
            );
        }

        req.flash('success', `Đã cập nhật phòng ban "${tenPhongBan}" (${MAPB}) thành công.`);
        return res.redirect('/admin/departments');
    } catch (err) {
        console.error('Lỗi cập nhật phòng ban:', err);
        req.flash('error', `Không thể cập nhật phòng ban: ${err.message}`);
        return res.redirect('/admin/departments');
    }
};

/**
 * POST /admin/departments/:id/delete — Xóa thật phòng ban khỏi database
 */
const destroy = async (req, res) => {
    try {
        const department = await db.phongban.findByPk(req.params.id);
        if (!department) {
            req.flash('error', 'Không tìm thấy phòng ban cần xóa.');
            return res.redirect('/admin/departments');
        }

        const deptName = department.tenPhongBan;
        const deptCode = department.MAPB;

        await department.destroy();

        req.flash('success', `Đã xóa phòng ban "${deptName}" (${deptCode}) khỏi hệ thống.`);
        return res.redirect('/admin/departments');
    } catch (err) {
        console.error('Lỗi xóa phòng ban:', err);
        req.flash('error', `Không thể xóa phòng ban: ${err.message}`);
        return res.redirect('/admin/departments');
    }
};

module.exports = {
    index,
    create,
    update,
    destroy
};
