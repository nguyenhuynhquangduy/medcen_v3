const umzug = require('../config/umzug');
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

module.exports = { index, runPending, rollbackLast, runOne, rollbackOne };
