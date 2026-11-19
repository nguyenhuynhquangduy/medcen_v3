const express = require('express');
const path = require('node:path');
const configureEdge = require('./config/edge');
const app = express();
const session = require('express-session');
require('dotenv').config();
const PORT = process.env.PORT || 3000;
const db = require('./db/models');
//midelleware của umzug thay vì lấy trực tiếp umzug
const migrationService = require('./services/migration.service');
// Xữ lý storage cho session
const SequelizeStore = require('connect-session-sequelize')(session.Store);

app.use(express.static(path.resolve(__dirname, '../public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const store = new SequelizeStore({
    db: db.sequelize,
    checkPeriod: 8 * 60 * 60 * 1000 // Thời gian kiểm tra và loại bỏ các phiên đã hết hạn (8 giờ)

});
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

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'edge');

//khởi tạo route
app.get('/', (req, res) => {
    res.render('./pages/home');
});


async function startServer() {
    app.locals.edge = await configureEdge();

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


    app.listen(PORT, () => {
        console.log(`[3] Server running: http://localhost:${PORT}`);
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
