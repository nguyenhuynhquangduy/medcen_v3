```js
//
# Bước 1: Tạo 2 nhánh từ nhánh main hiện tại
Giả sử code hiện tại đang ở main và đã sạch (đã commit hết):
# Tạo và chuyển sang nhánh chạy web công ty
git checkout -b web-cty
git push -u origin web-cty

# Quay lại main, tạo và chuyển sang nhánh Electron ở nhà
git checkout main
git checkout -b electron-home
git push -u origin electron-home

Bước 2: Nguyên tắc phát triển song song
Khi sửa lỗi hoặc thêm tính năng mới (nghiệp vụ chung):

Code và commit trên nhánh main.

Sau đó kéo (merge) cập nhật từ main sang từng nhánh con:
# Cập nhật cho bản Web công ty
git checkout web-cty
git merge main

# Cập nhật cho bản Electron ở nhà
git checkout electron-home
git merge main
Khi chỉnh sửa đặc thù cho từng môi trường:
Sửa giao diện cửa sổ Electron, auto-update, đóng gói .exe $\rightarrow$ chỉ làm trên electron-home.
Sửa cấu hình Nginx/reverse proxy, phân quyền nội bộ công ty $\rightarrow$ chỉ làm trên web-cty.
Tuyệt đối không merge ngược từ electron-home hay web-cty về main để tránh làm bẩn mã nguồn lõi.
3. Lưu ý để tránh xung đột (Merge Conflict)
Tách biệt file cấu hình: Đưa các thông số như host database, port, đường dẫn thư mục upload vào file .env (và đảm bảo .env nằm trong .gitignore) để mỗi máy tự giữ thông số riêng mà không đụng chạm code.

Cô lập mã khởi động (Entry Point): Giữ file app.js / server.js của Express ở dạng xuất module (ví dụ chỉ khởi tạo app Express, chưa gọi app.listen()). Khi đó:

Nhánh web-cty chỉ cần một file www hoặc index.js gọi app.listen(PORT).

Nhánh electron-home chỉ cần file electron.js gọi app.listen() trên cổng nội bộ (hoặc cổng động) rồi mở BrowserWindow trỏ vào http://localhost:....