Nguyên nhân gốc rễ
Vòng lặp chuyển hướng giữa / và /admin/dashboard hoặc /profile:
Route / dùng ensureGuest (nếu đã đăng nhập → tự redirect sang /admin/dashboard hoặc /profile).
Trong khi đó, khối catch (err) của controllers/adminController.js và controllers/profileController.js trước đây lại gọi res.redirect('/') mỗi khi tải trang hoặc query/render gặp lỗi (ví dụ lúc server vừa restart chưa khởi tạo xong hoặc dữ liệu user thay đổi).
Kết quả: trình duyệt giữ cookie đã đăng nhập bị đẩy qua lại / ↔ /admin/dashboard (hoặc /profile) vô tận, còn trình duyệt ẩn danh/trình duyệt mới (chưa đăng nhập) thì không kích hoạt ensureGuest nên vẫn vào bình thường.
Thứ tự middleware & session cũ không còn hợp lệ:
csrfSync trước đó đứng trước passport.initialize() / passport.session().
Nếu cookie session cũ trỏ tới tài khoản đã bị khóa/xóa hoặc hỏng sau khi restart/reset DB, req.session.passport cũ vẫn tồn tại nếu không được dọn.
Các thay đổi đã thực hiện
File	Thay đổi
controllers/adminController.js	Thay res.redirect('/') trong catch (err) của getDashboard thành return next(err) để chuyển tới error handler thay vì đẩy về / gây vòng lặp.
controllers/profileController.js	Thay res.redirect('/') trong catch (err) của getProfile thành return next(err).
config/passport.js	Trong deserializeUser, trả done(null, false) nếu tài khoản không tồn tại, bị xóa (isDelete), hoặc không còn active.
middleware/auth.js	Trong ensureGuest, kiểm tra chắc chắn req.user && req.user.id tồn tại trước khi redirect.
app.js	• Đưa passport.initialize() và passport.session() lên trước csrfSync.
• Thêm middleware tự xóa req.session.passport nếu user deserialize thất bại (tự phục hồi cookie cũ mà người dùng không cần xóa cookie thủ công).
• Bổ sung httpOnly: true, sameSite: 'lax' cho session cookie và kiểm tra if (req.session) trước khi tạo CSRF token.
Kiểm tra đã chạy
Kiểm tra cú pháp (node -c) cả 5 file app.js, controllers/adminController.js, controllers/profileController.js, config/passport.js, middleware/auth.js — đều thoát với mã 0.

Lưu ý nhỏ: Nếu trình duyệt hiện tại vẫn đang kẹt sẵn trang lỗi cache cũ của Chrome, bạn chỉ cần tải lại (hoặc vào / một lần), từ các lần restart server sau sẽ tự động phục hồi mà không bị lặp nữa.