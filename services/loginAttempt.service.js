const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 1 * 60 * 1000; // 1 phút
const LOCK_DURATION_MS = 10 * 60 * 1000; // 10 phút

// Lưu tạm trong bộ nhớ cho cả tài khoản chưa tồn tại hoặc trường hợp chưa đồng bộ DB
const memoryAttempts = new Map();

function normalizeKey(username) {
    return String(username || '').trim().toLowerCase();
}

function parseHistory(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter(ts => typeof ts === 'number');
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter(ts => typeof ts === 'number') : [];
    } catch {
        return [];
    }
}

function formatRemainingTime(ms) {
    const totalSeconds = Math.max(1, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    if (minutes > 0 && seconds > 0) {
        return `${minutes} phút ${seconds} giây`;
    }
    if (minutes > 0) {
        return `${minutes} phút`;
    }
    return `${seconds} giây`;
}

function getMemoryRecord(key) {
    if (!memoryAttempts.has(key)) {
        memoryAttempts.set(key, { history: [], lockedUntil: null });
    }
    return memoryAttempts.get(key);
}

/**
 * Kiểm tra tài khoản có đang bị khóa hay không.
 * Nếu hết thời gian khóa (10 phút), tự động mở khóa.
 */
async function checkLock(username, userRecord = null) {
    const key = normalizeKey(username);
    const now = Date.now();
    const mem = getMemoryRecord(key);

    const dbLockedUntilMs = userRecord && userRecord.lockedUntil
        ? new Date(userRecord.lockedUntil).getTime()
        : 0;
    const memLockedUntilMs = mem.lockedUntil || 0;
    const effectiveLockedUntilMs = Math.max(dbLockedUntilMs, memLockedUntilMs);

    if (effectiveLockedUntilMs > now) {
        const remainingMs = effectiveLockedUntilMs - now;
        return {
            locked: true,
            remainingMs,
            remainingText: formatRemainingTime(remainingMs),
            lockedUntil: new Date(effectiveLockedUntilMs)
        };
    }

    // Nếu đã từng bị khóa nhưng hết hạn 10 phút -> tự động reset
    if (effectiveLockedUntilMs > 0 && effectiveLockedUntilMs <= now) {
        await reset(username, userRecord);
    }

    return {
        locked: false,
        remainingMs: 0,
        remainingText: '',
        lockedUntil: null
    };
}

/**
 * Ghi nhận 1 lần đăng nhập thất bại trong cửa sổ 1 phút.
 * Đủ 5 lần sai trong 1 phút -> khóa 10 phút.
 */
async function recordFailure(username, userRecord = null) {
    const key = normalizeKey(username);
    const now = Date.now();
    const cutoff = now - ATTEMPT_WINDOW_MS;
    const mem = getMemoryRecord(key);

    // Lấy lịch sử từ DB nếu tài khoản tồn tại (để đồng bộ chính xác), ngược lại dùng bộ nhớ
    const baseHistory = userRecord
        ? parseHistory(userRecord.failedLoginHistory)
        : mem.history;
    const recentHistory = baseHistory
        .filter(ts => ts > cutoff)
        .sort((a, b) => a - b);

    recentHistory.push(now);

    if (recentHistory.length >= MAX_ATTEMPTS) {
        const lockedUntilDate = new Date(now + LOCK_DURATION_MS);
        mem.history = [];
        mem.lockedUntil = lockedUntilDate.getTime();

        if (userRecord && typeof userRecord.update === 'function') {
            await userRecord.update({
                failedLoginAttempts: MAX_ATTEMPTS,
                failedLoginHistory: JSON.stringify([]),
                lockedUntil: lockedUntilDate
            });
        }

        return {
            locked: true,
            attempts: MAX_ATTEMPTS,
            remainingAttempts: 0,
            lockedUntil: lockedUntilDate,
            remainingText: formatRemainingTime(LOCK_DURATION_MS)
        };
    }

    mem.history = recentHistory;
    mem.lockedUntil = null;

    if (userRecord && typeof userRecord.update === 'function') {
        await userRecord.update({
            failedLoginAttempts: recentHistory.length,
            failedLoginHistory: JSON.stringify(recentHistory),
            lockedUntil: null
        });
    }

    return {
        locked: false,
        attempts: recentHistory.length,
        remainingAttempts: MAX_ATTEMPTS - recentHistory.length,
        lockedUntil: null,
        remainingText: ''
    };
}

/**
 * Xóa bộ đếm sai và mở khóa tài khoản.
 */
async function reset(username, userRecord = null) {
    const key = normalizeKey(username);
    memoryAttempts.delete(key);

    if (userRecord && typeof userRecord.update === 'function') {
        const needsUpdate =
            userRecord.failedLoginAttempts !== 0 ||
            userRecord.failedLoginHistory !== null ||
            userRecord.lockedUntil !== null;

        if (needsUpdate) {
            await userRecord.update({
                failedLoginAttempts: 0,
                failedLoginHistory: null,
                lockedUntil: null
            });
        }
    }
}

/**
 * Kiểm tra nhanh trạng thái khóa của bản ghi user (dùng cho giao diện Admin).
 */
function isUserCurrentlyLocked(userRecord) {
    if (!userRecord || !userRecord.lockedUntil) return false;
    return new Date(userRecord.lockedUntil).getTime() > Date.now();
}

module.exports = {
    MAX_ATTEMPTS,
    ATTEMPT_WINDOW_MS,
    LOCK_DURATION_MS,
    checkLock,
    recordFailure,
    reset,
    formatRemainingTime,
    isUserCurrentlyLocked
};
