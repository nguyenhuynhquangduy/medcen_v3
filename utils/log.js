const db = require("../db/models/index");

const logAction = async (req, res, next) => {
    try {
        const MATK = req.user ? req.user.MATK : null;
        const action = req.method + ' ' + req.originalUrl;

        // Lấy IP của người dùng (hỗ trợ cả trường hợp qua Proxy/Load Balancer)
        const ip = req.headers['x-forwarded-for'] || req.ip || req.connection?.remoteAddress;

        // Tạo bản sao của body để tránh thay đổi dữ liệu gốc của request
        let logBody = { ...req.body };
        // Bảo mật: Không bao giờ lưu mật khẩu dưới dạng văn bản thuần vào log
        if (logBody.password) logBody.password = '********';

        let additionalInfo = {
            ip,
            body: logBody,
            params: req.params,
            query: req.query
        };

        // Chuyển đổi additionalInfo thành chuỗi JSON
        additionalInfo = JSON.stringify(additionalInfo);

        // Lưu log vào cơ sở dữ liệu
        let timestamp = new Date();
        await db.log.create({
            MATK,
            action,
            timestamp,
            additionalInfo
        });

        next(); // Tiếp tục xử lý tiếp theo
    } catch (err) {
        console.error('Error logging action:', err);
        next(); // Không làm gián đoạn request chính nếu ghi log thất bại
    }
};

module.exports = logAction;
