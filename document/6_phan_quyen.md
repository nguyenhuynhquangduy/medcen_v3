# Thiết kế hệ thống phân quyền (RBAC + CRUD Matrix)

Tài liệu này chốt thiết kế cuối cùng cho hệ thống phân quyền của `medcen_v2`, sử dụng 5 bảng tiếng Việt (kèm chú thích tiếng Anh) với 4 quyền CRUD trên mỗi module/tài nguyên.

---

## 1. Lệnh tạo Model & Migration (`npx sequelize model:generate`)

> **Lưu ý:** `MATK` trong model `taikhoan` hiện là `INTEGER(20)` (`db/models/taikhoan.js`), do đó các bảng nối dùng `MATK:integer` để khớp kiểu khóa ngoại.

### 1.1. Bảng `quyen` *(Permissions / Resources)*
```bash
npx sequelize model:generate --name quyen --attributes maQuyen:string,tenQuyen:string,nhomChucNang:string,moTa:string,isActive:boolean
```

### 1.2. Bảng `nhomquyen` *(Roles / Permission Groups)*
```bash
npx sequelize model:generate --name nhomquyen --attributes maNhom:string,tenNhom:string,moTa:string,isSystem:boolean,isActive:boolean
```

### 1.3. Bảng `nhomquyen_quyen` *(Role Permissions Matrix)*
```bash
npx sequelize model:generate --name nhomquyen_quyen --attributes nhomQuyenId:integer,quyenId:integer,coTheTao:boolean,coTheXem:boolean,coTheSua:boolean,coTheXoa:boolean
```

### 1.4. Bảng `taikhoan_nhomquyen` *(User Roles)*
```bash
npx sequelize model:generate --name taikhoan_nhomquyen --attributes MATK:integer,nhomQuyenId:integer
```

### 1.5. Bảng `taikhoan_quyen` *(Effective User Permissions — Bảng quyết định)*
```bash
npx sequelize model:generate --name taikhoan_quyen --attributes MATK:integer,quyenId:integer,coTheTao:boolean,coTheXem:boolean,coTheSua:boolean,coTheXoa:boolean,capNhatLanCuoi:date
```

---

## 2. Chi tiết các trường & Ràng buộc cần bổ sung trong Migration/Model

Sau khi chạy các lệnh `model:generate` ở trên, cần bổ sung các ràng buộc (`unique`, `defaultValue`, `allowNull`, `references`) vào file migration và model tương ứng:

| Bảng | Cột | Ghi chú tiếng Anh | Ràng buộc đề xuất |
| :--- | :--- | :--- | :--- |
| **`quyen`** | `maQuyen` | `permission_code` | `allowNull: false, unique: true` (vd: `taikhoan`, `phongban`) |
| | `tenQuyen` | `permission_name` | `allowNull: false` (vd: `Quản lý tài khoản`) |
| | `nhomChucNang` | `module_group` | Phân nhóm hiển thị trên UI (vd: `Hệ thống`, `Nghiệp vụ`) |
| | `moTa` | `description` | `allowNull: true` |
| | `isActive` | `active_status` | `defaultValue: true` |
| **`nhomquyen`** | `maNhom` | `role_code` | `allowNull: false, unique: true` (vd: `IT`, `BAN_GIAM_DOC`) |
| | `tenNhom` | `role_name` | `allowNull: false` |
| | `moTa` | `description` | `allowNull: true` |
| | `isSystem` | `system_role_flag` | `defaultValue: false` (bảo vệ nhóm hệ thống, tránh xóa nhầm) |
| | `isActive` | `active_status` | `defaultValue: true` |
| **`nhomquyen_quyen`** | `nhomQuyenId` | `role_id` | FK → `nhomquyen.id` (`ON DELETE CASCADE`) |
| | `quyenId` | `permission_id` | FK → `quyen.id` (`ON DELETE CASCADE`) |
| | `coTheTao` | `can_create (C)` | `defaultValue: false` |
| | `coTheXem` | `can_read (R)` | `defaultValue: false` |
| | `coTheSua` | `can_update (U)` | `defaultValue: false` |
| | `coTheXoa` | `can_delete (D)` | `defaultValue: false` |
| | *Index* | `unique_role_permission` | Unique composite `(nhomQuyenId, quyenId)` |
| **`taikhoan_nhomquyen`** | `MATK` | `account_id` | FK → `taikhoan.MATK` (`ON DELETE CASCADE`) |
| | `nhomQuyenId` | `role_id` | FK → `nhomquyen.id` (`ON DELETE CASCADE`) |
| | *Index* | `unique_account_role` | Unique composite `(MATK, nhomQuyenId)` |
| **`taikhoan_quyen`** | `MATK` | `account_id` | FK → `taikhoan.MATK` (`ON DELETE CASCADE`) |
| | `quyenId` | `permission_id` | FK → `quyen.id` (`ON DELETE CASCADE`) |
| | `coTheTao` | `can_create (C)` | `defaultValue: false` |
| | `coTheXem` | `can_read (R)` | `defaultValue: false` |
| | `coTheSua` | `can_update (U)` | `defaultValue: false` |
| | `coTheXoa` | `can_delete (D)` | `defaultValue: false` |
| | `capNhatLanCuoi` | `synced_at` | `allowNull: true` |
| | *Index* | `unique_account_permission` | Unique composite `(MATK, quyenId)` |

---

## 3. Quy tắc đồng bộ & vận hành

1. **Gán user vào nhóm (`taikhoan_nhomquyen`):**
   - Hệ thống lấy toàn bộ `nhomquyen_quyen` của các nhóm mà user đang tham gia, gộp theo mức cao nhất (`OR` từng cờ `coTheTao`, `coTheXem`, `coTheSua`, `coTheXoa`) rồi lưu vào `taikhoan_quyen`.
   - Ví dụ: User thuộc nhóm `IT` (`CRUD`) và `Ban giám đốc` (`R`) → `taikhoan_quyen` nhận `CRUD`.
2. **Thu hồi / chỉnh quyền lẻ cho từng user:**
   - Admin bỏ check trực tiếp trên `taikhoan_quyen` của user (ví dụ bỏ `coTheXoa = false` cho user `long`). Hệ thống kiểm tra dựa vào `taikhoan_quyen` nên user `long` sẽ không thực hiện được thao tác xóa.
3. **Gỡ user khỏi nhóm:**
   - Tính lại `taikhoan_quyen` theo các nhóm còn lại của user; nếu không còn nhóm nào giữ quyền đó thì xóa dòng tương ứng hoặc đưa 4 cờ về `false`.
4. **Cập nhật quyền của nhóm (`nhomquyen_quyen`):**
   - Không tự động ghi đè các user đã chỉnh riêng nếu không yêu cầu; cung cấp tùy chọn **"Đồng bộ quyền nhóm xuống thành viên"** (hoặc nút **"Áp dụng lại mặc định theo nhóm"** cho từng user) để Admin chủ động quyết định.
5. **Tác vụ đặc thù ngoài CRUD chuẩn:**
   - Quy ước vào 4 nhóm CRUD (ví dụ: Xem / Tải / Export → `coTheXem`; Mở khóa tài khoản `unlock` → `coTheSua`) hoặc tách thành một `maQuyen` riêng trong bảng `quyen`.

---

## 4. Tích hợp Middleware động, Passport & Edge.js

### 4.1. Nạp quyền trong `config/passport.js` (`deserializeUser`)
Query `taikhoan_quyen` (kèm `quyen.maQuyen`) và gắn vào `req.user.permissionsMap` để tra cứu $O(1)$:
```js
req.user.permissionsMap = {
  taikhoan: { create: true, read: true, update: true, delete: false },
  phongban: { create: true, read: true, update: true, delete: true }
};
```
Vì `deserializeUser` chạy ở mỗi request, mọi thay đổi quyền trong `taikhoan_quyen` sẽ có hiệu lực ngay lập tức ở request tiếp theo.

### 4.2. Middleware động trong `middleware/auth.js`
Thiết kế hàm factory `requirePermission(maQuyen, actions)` (nhận 1 hành động hoặc mảng hành động `create | read | update | delete`):
```js
// Kiểm tra 1 quyền CRUD
router.get('/users', requirePermission('taikhoan', 'read'), userAdminController.index);
router.post('/users', requirePermission('taikhoan', 'create'), userAdminController.create);

// Cho phép nếu có ít nhất 1 trong các quyền (OR)
router.post('/users/:id/unlock', requirePermission('taikhoan', ['update', 'delete']), userAdminController.unlock);
```
- Chưa đăng nhập → trả `401` (nếu AJAX/HTMX/JSON) hoặc redirect `/`.
- `isAdmin(req.user)` (`taikhoan.admin === 1`) → **bypass** (Super Admin luôn có toàn quyền).
- Kiểm tra `req.user.permissionsMap?.[maQuyen]?.[action] === true`.
- Không đủ quyền → trả HTTP `403` JSON nếu là request AJAX/HTMX (`req.xhr || req.headers['hx-request'] || req.headers.accept?.includes('application/json')`), còn request trình duyệt bình thường thì flash lỗi + redirect hoặc render trang `403`.

### 4.3. Kiểm tra quyền trên giao diện Edge.js (`app.js` & `views/partials/sidebar.edge`)
Expose helper `can(maQuyen, action)` qua `res.locals`:
```edge
@if(can('taikhoan', 'read'))
  <!-- Hiện menu Quản lý tài khoản -->
@endif

@if(can('taikhoan', 'create'))
  <button>Thêm tài khoản</button>
@endif
```

## 5. Phân quyền kho hóa chất QC

- Dùng quyền riêng `QC_KHO_HOACHAT` cho màn hình kho, phiếu nhập/xuất và tệp chứng từ; quyền `QC` hiện hữu tiếp tục dành cho quản lý danh mục QC.
- Quyền đọc bảo vệ các trang, danh sách và tải chứng từ; quyền tạo cho phép lập phiếu; quyền sửa cho phép cập nhật nháp, ghi sổ và hủy phiếu.
- Seed mặc định gán quyền xem/tạo/sửa cho các nhóm `IT`, `BGD` và `kho`.
