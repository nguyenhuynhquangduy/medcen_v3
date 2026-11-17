
const umzug = require('../config/umzug');

// Lấy danh sách migration đang chờ và đã thực thi
async function getStatus() {
    const [pending, executed] = await Promise.all([
        umzug.pending(),
        umzug.executed()
    ]);

    return {
        pending: pending.map(item => item.name),
        executed: executed.map(item => item.name)
    };
}

// Thực thi tất cả migration đang chờ
async function runPending() {
    const migrations = await umzug.up();

    return migrations.map(item => item.name);
}

// Hoàn tác migration gần nhất
async function rollbackLast() {
    const migrations = await umzug.down();

    return migrations.map(item => item.name);
}

module.exports = {
    getStatus,
    runPending,
    rollbackLast
};
