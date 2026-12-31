const umzug = require('../config/umzug');
const db = require('../db/models');
const path = require('node:path');
const fs = require('node:fs');

/**
 * Lấy chi tiết tất cả migrations (đã chạy + chưa chạy)
 * kèm thông tin file (kích thước, ngày tạo)
 */
async function getMigrationDetails() {
    const [pending, executed] = await Promise.all([
        umzug.pending(),
        umzug.executed()
    ]);

    const migrationsDir = path.resolve(__dirname, '../db/migrations');

    const toDetail = (item, status) => {
        const filePath = path.join(migrationsDir, item.name + '.js');
        let size = null;
        let createdAt = null;
        try {
            const stat = fs.statSync(filePath);
            size = stat.size;
            createdAt = stat.birthtime;
        } catch (_) { /* file mungkin tidak ada */ }

        // Trích timestamp từ tên file: 20261119025515-create-taikhoan
        const tsMatch = item.name.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
        let migratedAt = null;
        if (tsMatch) {
            const [, y, mo, d, h, mi, s] = tsMatch;
            migratedAt = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}`);
        }

        return { name: item.name, status, size, createdAt, migratedAt };
    };

    return [
        ...executed.map(i => toDetail(i, 'executed')),
        ...pending.map(i => toDetail(i, 'pending'))
    ];
}

/** GET /admin/migrations */
const index = async (req, res) => {
    try {
        const migrations = await getMigrationDetails();
        const stats = {
            total: migrations.length,
            executed: migrations.filter(m => m.status === 'executed').length,
            pending: migrations.filter(m => m.status === 'pending').length
        };
        return res.render('pages/admin/migrations', {
            title: 'Migration Monitor - MEDCEN',
            migrations,
            stats
        });
    } catch (err) {
        console.error('[Migration] Lỗi tải danh sách migration:', err);
        req.flash('error', 'Không thể tải danh sách migration.');
        return res.redirect('/admin/dashboard');
    }
};

/** POST /admin/migrations/run — chạy tất cả migration đang chờ */
const runPending = async (req, res) => {
    try {
        const ran = await umzug.up();
        if (ran.length === 0) {
            req.flash('success', 'Không có migration nào cần chạy.');
        } else {
            req.flash('success', `Đã chạy ${ran.length} migration: ${ran.map(r => r.name).join(', ')}`);
        }
    } catch (err) {
        console.error('[Migration] Lỗi chạy migration:', err);
        req.flash('error', `Chạy migration thất bại: ${err.message}`);
    }
    return res.redirect('/admin/migrations');
};

/** POST /admin/migrations/rollback — hoàn tác migration gần nhất */
const rollbackLast = async (req, res) => {
    try {
        const rolledBack = await umzug.down();
        if (rolledBack.length === 0) {
            req.flash('success', 'Không có migration nào để rollback.');
        } else {
            req.flash('success', `Đã rollback: ${rolledBack.map(r => r.name).join(', ')}`);
        }
    } catch (err) {
        console.error('[Migration] Lỗi rollback migration:', err);
        req.flash('error', `Rollback thất bại: ${err.message}`);
    }
    return res.redirect('/admin/migrations');
};

/** POST /admin/migrations/:name/run — chạy 1 migration cụ thể */
const runOne = async (req, res) => {
    const { name } = req.params;
    try {
        await umzug.up({ to: name });
        req.flash('success', `Đã chạy migration: ${name}`);
    } catch (err) {
        console.error('[Migration] Lỗi chạy migration cụ thể:', err);
        req.flash('error', `Chạy migration "${name}" thất bại: ${err.message}`);
    }
    return res.redirect('/admin/migrations');
};

/** POST /admin/migrations/:name/rollback — rollback 1 migration cụ thể */
const rollbackOne = async (req, res) => {
    const { name } = req.params;
    try {
        await umzug.down({ to: name });
        req.flash('success', `Đã rollback migration: ${name}`);
    } catch (err) {
        console.error('[Migration] Lỗi rollback migration cụ thể:', err);
        req.flash('error', `Rollback "${name}" thất bại: ${err.message}`);
    }
    return res.redirect('/admin/migrations');
};

/** POST /admin/migrations/export-permissions — xuất quyền & nhóm quyền ra db/seed-data/permissions.json */
const exportPermissions = async (req, res) => {
    try {
        const [quyenRows, nhomRows, linkRows] = await Promise.all([
            db.quyen.findAll({ order: [['id', 'ASC']], raw: true }),
            db.nhomquyen.findAll({ order: [['id', 'ASC']], raw: true }),
            db.nhomquyen_quyen.findAll({ order: [['nhomQuyenId', 'ASC'], ['quyenId', 'ASC']], raw: true }),
        ]);

        const quyenById = new Map(quyenRows.map(q => [q.id, q.maQuyen]));
        const nhomById = new Map(nhomRows.map(n => [n.id, n.maNhom]));

        const quyens = quyenRows.map(q => ({
            maQuyen: q.maQuyen,
            tenQuyen: q.tenQuyen,
            nhomChucNang: q.nhomChucNang || null,
            moTa: q.moTa || null,
            isActive: Boolean(q.isActive),
        }));

        const nhomquyens = nhomRows.map(n => ({
            maNhom: n.maNhom,
            tenNhom: n.tenNhom,
            moTa: n.moTa || null,
            isSystem: Boolean(n.isSystem),
            isActive: Boolean(n.isActive),
        }));

        const seenLinks = new Set();
        const nhomquyen_quyens = [];
        for (const link of linkRows) {
            const maNhom = nhomById.get(link.nhomQuyenId);
            const maQuyen = quyenById.get(link.quyenId);
            if (!maNhom || !maQuyen) continue;
            const key = `${maNhom}::${maQuyen}`;
            if (seenLinks.has(key)) continue;
            seenLinks.add(key);
            nhomquyen_quyens.push({ maNhom, maQuyen });
        }

        const outPath = path.resolve(__dirname, '../db/seed-data/permissions.json');
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(
            outPath,
            JSON.stringify({ quyens, nhomquyens, nhomquyen_quyens }, null, 2) + '\n',
            'utf8'
        );

        req.flash(
            'success',
            `Đã xuất ${quyens.length} quyền, ${nhomquyens.length} nhóm quyền và ${nhomquyen_quyens.length} liên kết ra db/seed-data/permissions.json`
        );
    } catch (err) {
        console.error('[Migration] Lỗi xuất permissions.json:', err);
        req.flash('error', `Xuất cấu hình quyền thất bại: ${err.message}`);
    }
    return res.redirect('/admin/migrations');
};

module.exports = { index, runPending, rollbackLast, runOne, rollbackOne, exportPermissions };
