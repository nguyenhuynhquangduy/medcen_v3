```js
Cài đặt package: npm install helmet express-rate-limit thành công.
trust proxy: Đã bật app.set('trust proxy', 1) tại app.js để Express nhận đúng req.ip và 
req.protocol khi đứng sau 1 lớp reverse proxy (Nginx/Cloudflare), đồng thời tương thích với express-rate-limit.
helmet: Đã cấu hình tại app.js với contentSecurityPolicy: false và crossOriginEmbedderPolicy: false để bảo vệ các HTTP security headers mà không làm gián đoạn inline script/Alpine.js/HTMX trong template Edge.
Endpoint /health: Đã thêm route GET /health tại app.js để kiểm tra kết nối MySQL qua db.sequelize.authenticate() (trả về 200 khi connected, 503 khi disconnected).
express-rate-limit cho /auth: Đã cấu hình authLimiter (tối đa 20 request / 15 phút theo IP) và gắn vào /auth tại app.js; khi vượt giới hạn sẽ ghi log SECURITY và trả về 429 (JSON cho AJAX hoặc flash error + redirect cho form).

Đã kiểm tra cú pháp bằng node -c app.js và nạp module helmet, express-rate-limit thành công (Modules OK).
```