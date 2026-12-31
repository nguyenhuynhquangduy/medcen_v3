const path = require('node:path');
const fs = require('node:fs');
const db = require('../db/models/index');

const PERMISSIONS_FILE = path.resolve(__dirname, '../db/seed-data/permissions.json');

async function initPermissions() {
    if (!fs.existsSync(PERMISSIONS_FILE)) {
        return;
    }

    try {
        const raw = fs.readFileSync(PERMISSIONS_FILE, 'utf8');
        const data = JSON.parse(raw);
        const quyens = Array.isArray(data.quyens) ? data.quyens : [];
        const nhomquyens = Array.isArray(data.nhomquyens) ? data.nhomquyens : [];
        const links = Array.isArray(data.nhomquyen_quyens) ? data.nhomquyen_quyens : [];

        let createdQuyens = 0;
        let createdNhoms = 0;
        let createdLinks = 0;
        const newChemicalStockLinks = [];

        const quyenMap = new Map();
        for (const item of quyens) {
            const [record, created] = await db.quyen.findOrCreate({
                where: { maQuyen: item.maQuyen },
                defaults: {
                    maQuyen: item.maQuyen,
                    tenQuyen: item.tenQuyen,
                    nhomChucNang: item.nhomChucNang || null,
                    moTa: item.moTa || null,
                    isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
                },
            });
            if (created) createdQuyens += 1;
            quyenMap.set(item.maQuyen, record.id);
        }

        const nhomMap = new Map();
        for (const item of nhomquyens) {
            const [record, created] = await db.nhomquyen.findOrCreate({
                where: { maNhom: item.maNhom },
                defaults: {
                    maNhom: item.maNhom,
                    tenNhom: item.tenNhom,
                    moTa: item.moTa || null,
                    isSystem: item.isSystem !== undefined ? Boolean(item.isSystem) : false,
                    isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
                },
            });
            if (created) createdNhoms += 1;
            nhomMap.set(item.maNhom, record.id);
        }

        for (const link of links) {
            const nhomQuyenId = nhomMap.get(link.maNhom);
            const quyenId = quyenMap.get(link.maQuyen);
            if (!nhomQuyenId || !quyenId) continue;

            const [, created] = await db.nhomquyen_quyen.findOrCreate({
                where: { nhomQuyenId, quyenId },
                defaults: {
                    nhomQuyenId,
                    quyenId,
                    coTheTao: Boolean(link.coTheTao),
                    coTheXem: Boolean(link.coTheXem),
                    coTheSua: Boolean(link.coTheSua),
                    coTheXoa: Boolean(link.coTheXoa),
                },
            });
            if (created) {
                createdLinks += 1;
                if (link.maQuyen === 'QC_KHO_HOACHAT') {
                    newChemicalStockLinks.push({
                        nhomQuyenId,
                        quyenId,
                        flags: {
                            coTheTao: Boolean(link.coTheTao),
                            coTheXem: Boolean(link.coTheXem),
                            coTheSua: Boolean(link.coTheSua),
                            coTheXoa: Boolean(link.coTheXoa)
                        }
                    });
                }
            }
        }

        for (const rolePermission of newChemicalStockLinks) {
            const members = await db.taikhoan_nhomquyen.findAll({
                where: { nhomQuyenId: rolePermission.nhomQuyenId },
                attributes: ['MATK'],
                raw: true
            });
            for (const { MATK } of members) {
                const existing = await db.taikhoan_quyen.findOne({
                    where: { MATK, quyenId: rolePermission.quyenId }
                });
                const current = existing ? existing.toJSON() : {};
                const flags = Object.fromEntries(
                    Object.entries(rolePermission.flags).map(([field, value]) => [field, Boolean(current[field] || value)])
                );
                if (existing) {
                    await existing.update({ ...flags, capNhatLanCuoi: new Date() });
                } else {
                    await db.taikhoan_quyen.create({
                        MATK,
                        quyenId: rolePermission.quyenId,
                        ...flags,
                        capNhatLanCuoi: new Date()
                    });
                }
            }
        }

        if (createdQuyens || createdNhoms || createdLinks) {
            console.log(
                `✅ Đã nhập cấu hình phân quyền mặc định: +${createdQuyens} quyền, +${createdNhoms} nhóm quyền, +${createdLinks} liên kết`
            );
        }
    } catch (err) {
        console.error('⚠️ Lỗi khi nhập cấu hình quyền mặc định:', err);
    }
}

module.exports = initPermissions;
