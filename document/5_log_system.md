Cài đặt thư viện & cấu hình .gitignore

Cài đặt winston và winston-daily-rotate-file trong package.json.
Thêm logs/ vào .gitignore để không đẩy file log lên Git.

Tạo service ghi & đọc log tập trung

logger.service.js:
Tự động xoay file theo ngày trong thư mục logs/ (system-YYYY-MM-DD.log cho toàn bộ sự kiện và error-YYYY-MM-DD.log riêng cho lỗi, giới hạn 20m/file, lưu tối đa 30d).
Cung cấp các hàm chuẩn hóa: logStartup, logShutdown, logError, logWarn, logInfo.
Cung cấp các hàm đọc, lọc theo mức độ (error/warn/info), phân loại (category), tìm kiếm từ khóa và làm trống file log an toàn.

Tích hợp ghi log hệ thống trong app.js

Khởi động (STARTUP): Ghi lại thời gian, cổng, môi trường và phiên bản ứng dụng khi server listen thành công hoặc thất bại.
Tắt hệ thống (SHUTDOWN): Bắt các tín hiệu SIGINT, SIGTERM, SIGBREAK để ghi log thời điểm tắt kèm uptimeSeconds và đóng kết nối server/Sequelize an toàn.
Cơ sở dữ liệu (DATABASE): Ghi log kết nối CSDL thành công/thất bại và các migration đã chạy.
Lỗi & bảo mật: Ghi log lỗi 500+ (HTTP_ERROR), cảnh báo 404 (HTTP_404), lỗi CSRF (SECURITY), cũng như uncaughtException và unhandledRejection (UNCAUGHT).

Trang hiển thị trực quan & gắn vào Sidebar

systemLogController.js & admin.js: Thêm các route bảo vệ bởi ensureAdmin:
GET /admin/logs: Xem & lọc nhật ký.
GET /admin/logs/download: Tải file .log.
POST /admin/logs/clear: Làm trống nội dung file log đang chọn.
logs.edge: Giao diện Tabler gồm 4 thẻ thống kê (Tổng bản ghi, Lỗi hệ thống, Cảnh báo/Tắt, Lần khởi động), bộ lọc theo file/level/category/từ khóa và bảng sự kiện cho phép bấm Xem để mở rộng stack trace và metadata JSON.
sidebar.edge: Thêm mục Nhật ký hệ thống (/admin/logs) trong nhóm Quản trị hệ thống (chỉ hiển thị với Admin).