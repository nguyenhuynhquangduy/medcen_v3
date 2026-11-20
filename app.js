const express = require('express');
const path = require('node:path');
const configureEdge = require('./config/edge');
const app = express();
const session = require('express-session');
require('dotenv').config();
const flash = require('connect-flash');
const favicon = require('serve-favicon');
const PORT = process.env.PORT || 3000;
const db = require('./db/models');
//midelleware của umzug thay vì lấy trực tiếp umzug
const migrationService = require('./services/migration.service');
// Xữ lý storage cho session
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const SECRET = process.env.SECRET || 'secret';

app.use(express.static(path.resolve(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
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
    cookie: { maxAge: SESSION_MAX_AGE }, // Thời gian sống của cookie (8 giờ)
    store: store,
    resave: false, // Không lưu lại phiên nếu không có sự thay đổi
    saveUninitialized: false //Chỉ lưu lại phiên khi có dữ liệu
}));// session secret 

// Sử dụng connect-flash
app.use(flash());// ✅ Đặt sau session
//cấu hình edge
app.engine('edge', (filePath, options, callback) => {
    const template = path.relative(viewsPath, filePath)
        .replace(/\.edge$/, '')
        .split(path.sep)
        .join('/');

    app.locals.edge
        .render(template, options)
        .then(html => callback(null, html), callback);
});

const viewsPath = path.join(__dirname, 'views');

app.set('views', viewsPath);
app.set('view engine', 'edge');

//khởi tạo route
app.get('/test', (req, res) => {
    res.render('./pages/home');
});
const index = require('./routes/home');
app.use('/', index)
// session-based flash messages (Middleware để quản lý flash message)
app.use(function (req, res, next) {
    var err = req.session.error,
        msg = req.session.notice,
        success = req.session.success;

    delete req.session.error;
    delete req.session.success;
    delete req.session.notice;

    if (err) res.locals.error = err;
    if (msg) res.locals.notice = msg;
    if (success) res.locals.success = success;
    next();
});
// Middleware để đặt flash messages vào res.locals
app.use((req, res, next) => {
    res.locals.successMessages = req.flash('success');
    res.locals.errorMessages = req.flash('error');
    // res.locger.infoals.user = req.user || null;  // Gán thông tin người dùng vào res.locals
    next();
});
// Đặt trước middleware bắt 404 / error handler trong app.js
app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
    res.status(204).end();
});
// catch 404 and forward to error handler
app.use(function (req, res, next) {
    var err = new Error('Không tìm thấy đường dẫn này, vui lòng quay lại trang chủ để tiếp tục !');
    console.warn('[404]', req.method, req.originalUrl);
    err.status = 404;
    next(err);
});

// // error handler for development environment
// if (app.get('env') === 'development') {
//     app.use(function (err, req, res, next) {
//         res.status(err.status || 500);
//         res.render('./partials/error', {
//             message: err.message,
//             error: err
//         });
//     });
// }
// // error handler for production environment
// app.use(function (err, req, res, next) {
//     res.status(err.status || 500);
//     res.render('./partials/error', {
//         message: err.message,
//         error: {}
//     });
// });
app.use(function (err, req, res, next) {
    const isDev = app.get('env') === 'development';

    console.error(err);

    res.status(err.status || 500);

    return res.render('./partials/error', {
        message: isDev ? err.message : 'Đã xảy ra lỗi, vui lòng thử lại sau.',
        error: isDev ? err : {}
    });
});

async function startServer() {
    app.locals.edge = await configureEdge();
    app.locals.edge.global('version', packageJson.version);

    try {
        await db.sequelize.authenticate();
        console.log('[1] Database connected');
    } catch (error) {
        console.error('[1]Database connection failed', error);
    }

    const migrated = await migrationService.runPending();
    console.log(
        migrated.length
            ? `[2] Migrations executed: ${migrated.join(', ')}`
            : '[2] No pending migrations.'
    );

    const migrationStatus = await migrationService.getStatus();
    console.log('Migration status:', migrationStatus);

    await store.sync();

    app.listen(PORT, () => {
        console.log(`[3] Server running: http://localhost:${PORT}`);

        const nowTime = new Date().toLocaleString();
        if (process.env.NODE_ENV !== 'production') {
            // logger.info(`Kết nối máy chủ development local at ${nowTime}`);
            console.log(`Kết nối máy chủ development local at ${nowTime}`);
        } else {
            // logger.info(`Kết nối máy chủ sản xuất at ${nowTime}`);
            console.log(`Kết nối máy chủ sản xuất at ${nowTime}`);
        }
    });
    /*Vì configureEdge() là hàm bất đồng bộ: nó phải tải module Edge.js và tạo instance trước
     khi dùng được.
    Nếu gọi app.listen() ngay bên ngoài, server bắt đầu nhận request trong lúc Edge có thể chưa
     khởi tạo xong. Request đầu tiên khi đó vẫn có thể gặp app.locals.edge === undefined
    */
}

startServer().catch(error => {
    console.error('Failed to start server:', error);
    process.exitCode = 1;
});
