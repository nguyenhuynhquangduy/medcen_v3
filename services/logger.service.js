const fs = require('node:fs');
const path = require('node:path');
const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');

const LOG_DIR = path.resolve(__dirname, '../logs');

if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
}

const jsonLineFormat = winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
);

const consoleFormat = winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.printf(({ timestamp, level, category, message, stack }) => {
        const tag = category ? `[${category}]` : '';
        return `${timestamp} ${level} ${tag} ${message}${stack ? `\n${stack}` : ''}`;
    })
);

const systemRotateTransport = new DailyRotateFile({
    dirname: LOG_DIR,
    filename: 'system-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '30d',
    level: 'info',
    format: jsonLineFormat
});

const errorRotateTransport = new DailyRotateFile({
    dirname: LOG_DIR,
    filename: 'error-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '30d',
    level: 'error',
    format: jsonLineFormat
});

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    defaultMeta: {
        pid: process.pid,
        env: process.env.NODE_ENV || 'development'
    },
    transports: [
        systemRotateTransport,
        errorRotateTransport
    ]
});

if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston.transports.Console({
        format: consoleFormat
    }));
}

/**
 * Ghi log khởi động hệ thống.
 */
function logStartup(message, meta = {}) {
    logger.info(message, {
        category: 'STARTUP',
        ...meta
    });
}

/**
 * Ghi log tắt / dừng hệ thống.
 */
function logShutdown(message, meta = {}) {
    logger.warn(message, {
        category: 'SHUTDOWN',
        uptimeSeconds: Math.round(process.uptime()),
        ...meta
    });
}

/**
 * Ghi log lỗi hệ thống chuẩn hóa kèm stack trace nếu có Error object.
 */
function logError(category, message, error = null, meta = {}) {
    const payload = {
        category: category || 'SYSTEM_ERROR',
        ...meta
    };

    if (error instanceof Error) {
        payload.errorName = error.name;
        payload.errorMessage = error.message;
        payload.stack = error.stack;
        if (error.status) payload.status = error.status;
        if (error.code) payload.code = error.code;
    } else if (error && typeof error === 'object') {
        Object.assign(payload, error);
    }

    logger.error(message, payload);
}

/**
 * Ghi log cảnh báo hệ thống.
 */
function logWarn(category, message, meta = {}) {
    logger.warn(message, {
        category: category || 'WARNING',
        ...meta
    });
}

/**
 * Ghi log thông tin hệ thống.
 */
function logInfo(category, message, meta = {}) {
    logger.info(message, {
        category: category || 'SYSTEM',
        ...meta
    });
}

/**
 * Kiểm tra tên file log hợp lệ (tránh path traversal).
 */
function isSafeLogFileName(fileName) {
    if (!fileName || typeof fileName !== 'string') return false;
    const base = path.basename(fileName);
    return base === fileName && /^[a-zA-Z0-9._-]+\.log$/.test(base);
}

/**
 * Liệt kê tất cả file log trong thư mục logs/.
 */
function listLogFiles() {
    if (!fs.existsSync(LOG_DIR)) return [];
    const files = fs.readdirSync(LOG_DIR)
        .filter(name => name.endsWith('.log'))
        .map(name => {
            const fullPath = path.join(LOG_DIR, name);
            const stat = fs.statSync(fullPath);
            return {
                name,
                type: name.startsWith('error-') ? 'error' : 'system',
                size: stat.size,
                updatedAt: stat.mtime
            };
        })
        .sort((a, b) => b.updatedAt - a.updatedAt);

    return files;
}

/**
 * Đọc và lọc các bản ghi log từ file được chọn.
 */
function readLogEntries({ file = '', level = 'all', category = 'all', search = '', limit = 300 } = {}) {
    const files = listLogFiles();
    let selectedFile = '';

    if (file && isSafeLogFileName(file) && files.some(f => f.name === file)) {
        selectedFile = file;
    } else {
        const defaultSystem = files.find(f => f.type === 'system');
        selectedFile = defaultSystem ? defaultSystem.name : (files[0]?.name || '');
    }

    const emptyResult = {
        files,
        selectedFile,
        entries: [],
        categories: [],
        stats: { total: 0, error: 0, warn: 0, info: 0, startup: 0, shutdown: 0 }
    };

    if (!selectedFile) return emptyResult;

    const filePath = path.join(LOG_DIR, selectedFile);
    if (!fs.existsSync(filePath)) return emptyResult;

    const raw = fs.readFileSync(filePath, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean);

    const parsedEntries = [];
    const categorySet = new Set();
    const stats = { total: 0, error: 0, warn: 0, info: 0, startup: 0, shutdown: 0 };

    for (let i = 0; i < lines.length; i++) {
        let entry;
        try {
            entry = JSON.parse(lines[i]);
        } catch {
            entry = {
                timestamp: null,
                level: 'info',
                category: 'RAW',
                message: lines[i]
            };
        }

        const normLevel = String(entry.level || 'info').toLowerCase();
        const normCategory = String(entry.category || 'SYSTEM').toUpperCase();

        stats.total++;
        if (normLevel === 'error') stats.error++;
        else if (normLevel === 'warn') stats.warn++;
        else stats.info++;

        if (normCategory === 'STARTUP') stats.startup++;
        if (normCategory === 'SHUTDOWN') stats.shutdown++;

        categorySet.add(normCategory);

        parsedEntries.push({
            id: `${selectedFile}-${i + 1}`,
            line: i + 1,
            timestamp: entry.timestamp || null,
            level: normLevel,
            category: normCategory,
            message: entry.message || '',
            stack: entry.stack || '',
            pid: entry.pid || null,
            env: entry.env || null,
            meta: extractDisplayMeta(entry)
        });
    }

    // Mới nhất lên đầu
    parsedEntries.reverse();

    const searchLower = search.trim().toLowerCase();
    const filtered = parsedEntries.filter(item => {
        if (level !== 'all' && item.level !== level) return false;
        if (category !== 'all' && item.category !== category) return false;
        if (searchLower) {
            const haystack = `${item.message} ${item.category} ${item.stack} ${item.meta}`.toLowerCase();
            if (!haystack.includes(searchLower)) return false;
        }
        return true;
    });

    return {
        files,
        selectedFile,
        entries: filtered.slice(0, limit),
        totalFiltered: filtered.length,
        categories: Array.from(categorySet).sort(),
        stats
    };
}

function extractDisplayMeta(entry) {
    const ignored = new Set(['timestamp', 'level', 'category', 'message', 'stack', 'pid', 'env']);
    const metaObj = {};
    for (const [k, v] of Object.entries(entry)) {
        if (!ignored.has(k) && v !== undefined && v !== null && v !== '') {
            metaObj[k] = v;
        }
    }
    return Object.keys(metaObj).length ? JSON.stringify(metaObj, null, 2) : '';
}

/**
 * Xóa nội dung một file log cụ thể.
 */
function clearLogFile(fileName) {
    if (!isSafeLogFileName(fileName)) {
        throw new Error('Tên file log không hợp lệ.');
    }
    const filePath = path.join(LOG_DIR, fileName);
    if (!fs.existsSync(filePath)) {
        throw new Error('Không tìm thấy file log.');
    }
    fs.writeFileSync(filePath, '', 'utf8');
}

module.exports = {
    logger,
    LOG_DIR,
    logStartup,
    logShutdown,
    logError,
    logWarn,
    logInfo,
    listLogFiles,
    readLogEntries,
    clearLogFile
};
