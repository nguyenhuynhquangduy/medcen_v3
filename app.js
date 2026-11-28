const express = require('express');
const path = require('node:path');
const moment = require('moment');
const configureEdge = require('./config/edge');
const app = express();
const session = require('express-session');
require('dotenv').config();
const flash = require('connect-flash');
const favicon = require('serve-favicon');
const cors = require('cors');
const PORT = process.env.PORT || 3000;
const db = require('./db/models');
const passport = require('passport');
const systemLogger = require('./services/logger.service');
const { isAdmin, hasPermission } = require('./middleware/auth');

//midelleware của umzug thay vì lấy trực tiếp umzug
const migrationService = require('./services/migration.service');
const initAdminAccount = require('./config/init-admin');
// Xữ lý storage cho session
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const SECRET = process.env.SECRET || 'secret';

const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : null;

app.use(cors({
    origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'x-csrf-token'],
}));

app.use(express.static(path.resolve(__dirname, 'public')));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({
    limit: '50mb',
    extended: true
}));
//Khai báo đường dẫn thư viện tabler
app.use('/tabler', express.static(
    path.resolve(__dirname, './node_modules/@tabler/core/dist')));
app.use('/tabler-icons', express.static(
    path.resolve(__dirname, './node_modules/@tabler/icons-webfont/dist')));
// Alpine.js
app.use('/alpine', express.static(
    path.resolve(__dirname, './node_modules/alpinejs/dist')
));

// HTMX
app.use('/htmx', express.static(
    path.resolve(__dirname, './node_modules/htmx.org/dist')
));
app.use(favicon(path.join(__dirname, 'public', '/images/ico/favicon_1.ico')));
const packageJson = require('./package.json');
app.locals.pretty = true;
app.locals.version = packageJson.version;
console.log("version:", packageJson.version);
const store = new SequelizeStore({
    db: db.sequelize,
    // checkPeriod: 8 * 60 * 60 * 1000 // Thời gian kiểm tra và loại bỏ các phiên đã hết hạn (8 giờ)
    checkExpirationInterval: 15 * 60 * 1000 // dọn session hết hạn mỗi 15 phút
});
// store.sync(); //chuyển vào start để chạy bất đồng bộ (await)
const SESSION_MAX_AGE = 8 * 60 * 60 * 1000;

app.use(session({
    secret: SECRET,
    cookie: {
        maxAge: SESSION_MAX_AGE, // Thời gian sống của cookie (8 giờ)
        httpOnly: true,
        sameSite: 'lax'
    },
    store: store,
    resave: false, // Không lưu lại phiên nếu không có sự thay đổi
    saveUninitialized: false //Chỉ lưu lại phiên khi có dữ liệu
}));// session secret 

// Sử dụng connect-flash (đặt sau session)
app.use(flash());

// Khởi tạo Passport trước CSRF và routes
require('./config/passport')(passport);
app.use(passport.initialize());
app.use(passport.session());

// Tự động dọn session passport cũ/không còn user hợp lệ (tránh kẹt cookie sau khi reset DB hoặc restart)
app.use((req, res, next) => {
    if (req.session && req.session.passport && req.session.passport.user && !req.user) {
        delete req.session.passport;
    }
    next();
});

// CSRF protection using csrf-sync
const { csrfSync } = require('csrf-sync');
const {
    generateToken,
    csrfSynchronisedProtection,
    invalidCsrfTokenError,
} = csrfSync({
    // Đọc token từ body field "_csrf" (form HTML), header "x-csrf-token" (AJAX) hoặc query "_csrf" (multipart/form-data)
    getTokenFromRequest: (req) => req.body?._csrf || req.headers['x-csrf-token'] || req.query?._csrf,
});

// Generate token và expose cho Edge templates
app.use((req, res, next) => {
    if (req.session) {
        const token = generateToken(req);
        res.locals.csrfToken = token;
    } else {
        res.locals.csrfToken = '';
    }
    next();
});

// Apply CSRF protection middleware (tự động bỏ qua GET, HEAD, OPTIONS)
app.use(csrfSynchronisedProtection);

// Log khi CSRF pass thành công
app.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        console.log('[CSRF] ✅ Token validated |', req.method, req.originalUrl);
    }
    next();
});

// Truyền biến dùng chung vào res.locals trước khi vào routes
app.use((req, res, next) => {
    res.locals.user = req.user || null;
    res.locals.isAuthenticated = req.isAuthenticated ? req.isAuthenticated() : false;
    res.locals.isAdmin = isAdmin(req.user);
    res.locals.can = (maQuyen, actions = 'read') => hasPermission(req.user, maQuyen, actions);
    res.locals.currentPath = req.path;
    res.locals.moment = moment;
    res.locals.successMessages = req.flash('success');
    res.locals.errorMessages = req.flash('error');
    next();
});

//cấu hình edge
app.engine('edge', (filePath, options, callback) => {
    const template = path.relative(viewsPath, filePath)
        .replace(/\.edge$/, '')
        .split(path.sep)
        .join('/');

    app.locals.edge
        .createRenderer()
        .share(options)
        .render(template)
        .then(html => callback(null, html), callback);
});

const viewsPath = path.join(__dirname, 'views');

app.set('views', viewsPath);
app.set('view engine', 'edge');

app.locals.pretty = true;

//khởi tạo route
app.get('/test', (req, res) => {
    res.render('./pages/home');
});
app.use('/', require('./routes/home'));
app.use('/auth', require('./routes/auth'));
app.use('/admin', require('./routes/admin'));
app.use('/profile', require('./routes/profile'));
app.use('/du-an', require('./routes/project'));
app.use('/tep-dinh-kem', require('./routes/attachment'));
app.use('/kho', require('./routes/kho'));
// Đặt trước middleware bắt 404 / error handler trong app.js
app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
    res.status(204).end();
});
// catch 404 and forward to error handler
app.use(function (req, res, next) {
    var err = new Error('Không tìm thấy đường dẫn này, vui lòng quay lại trang chủ để tiếp tục !');
    systemLogger.logWarn('HTTP_404', `404 Not Found: ${req.method} ${req.originalUrl}`, {
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
        user: req.user?.username || null
    });
    err.status = 404;
    next(err);
});

// Error handler: CSRF token validation first, then generic errors
app.use(function (err, req, res, next) {
    if (err === invalidCsrfTokenError) {
        systemLogger.logWarn('SECURITY', `CSRF token không hợp lệ: ${req.method} ${req.originalUrl}`, {
            method: req.method,
            url: req.originalUrl,
            ip: req.ip,
            user: req.user?.username || null
        });
        req.flash('error', 'Phiên làm việc không hợp lệ, vui lòng thử lại.');
        return res.redirect(req.get('Referer') || '/');
    }

    const isDev = app.get('env') === 'development';
    const status = err.status || 500;
    if (status >= 500) {
        systemLogger.logError('HTTP_ERROR', `Lỗi hệ thống (${status}) tại ${req.method} ${req.originalUrl}: ${err.message}`, err, {
            method: req.method,
            url: req.originalUrl,
            ip: req.ip,
            user: req.user?.username || null
        });
    }
    res.status(status);
    return res.render('./partials/error', {
        message: isDev ? err.message : 'Đã xảy ra lỗi, vui lòng thử lại sau.',
        error: isDev ? err : {}
    });
});

let serverInstance = null;
let isShuttingDown = false;

async function gracefulShutdown(signal, exitCode = 0) {
    if (isShuttingDown) return;
    isShuttingDown = true;

    systemLogger.logShutdown(`Hệ thống đang tắt (tín hiệu: ${signal})`, { signal, exitCode });

    const closeServer = () => new Promise(resolve => {
        if (!serverInstance) return resolve();
        serverInstance.close(() => resolve());
        setTimeout(resolve, 3000).unref();
    });

    try {
        await closeServer();
        await db.sequelize.close();
    } catch (err) {
        systemLogger.logError('SHUTDOWN', 'Lỗi khi đóng kết nối trong lúc tắt server', err);
    } finally {
        process.exit(exitCode);
    }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT', 0));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM', 0));
process.on('SIGBREAK', () => gracefulShutdown('SIGBREAK', 0));

process.on('uncaughtException', (err) => {
    systemLogger.logError('UNCAUGHT', `Uncaught Exception: ${err.message}`, err);
    gracefulShutdown('uncaughtException', 1);
});

process.on('unhandledRejection', (reason) => {
    const err = reason instanceof Error ? reason : new Error(String(reason));
    systemLogger.logError('UNCAUGHT', `Unhandled Rejection: ${err.message}`, err);
});

async function startServer() {
    app.locals.edge = await configureEdge();
    app.locals.edge.global('version', packageJson.version);

    try {
        await db.sequelize.authenticate();
        systemLogger.logInfo('DATABASE', 'Kết nối cơ sở dữ liệu thành công');
    } catch (error) {
        systemLogger.logError('DATABASE', 'Kết nối cơ sở dữ liệu thất bại', error);
    }

    const migrated = await migrationService.runPending();
    if (migrated.length) {
        systemLogger.logInfo('DATABASE', `Đã chạy ${migrated.length} migration: ${migrated.join(', ')}`, { migrated });
    } else {
        console.log('[2] No pending migrations.');
    }

    const migrationStatus = await migrationService.getStatus();
    console.log('Migration status:', migrationStatus);

    await store.sync();
    await initAdminAccount();

    serverInstance = app.listen(PORT, () => {
        const nowTime = new Date().toLocaleString('vi-VN');
        const mode = process.env.NODE_ENV !== 'production' ? 'development' : 'production';
        systemLogger.logStartup(`Hệ thống khởi động thành công (${mode}) tại cổng ${PORT}`, {
            port: PORT,
            url: `http://localhost:${PORT}`,
            version: packageJson.version,
            localTime: nowTime
        });
    });
    /*Vì configureEdge() là hàm bất đồng bộ: nó phải tải module Edge.js và tạo instance trước
     khi dùng được.
    Nếu gọi app.listen() ngay bên ngoài, server bắt đầu nhận request trong lúc Edge có thể chưa
     khởi tạo xong. Request đầu tiên khi đó vẫn có thể gặp app.locals.edge === undefined
    */
}

startServer().catch(error => {
    systemLogger.logError('STARTUP', 'Khởi động server thất bại', error);
    process.exitCode = 1;
});
