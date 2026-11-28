# Thiết kế Cơ sở dữ liệu (Database Schema)
Hệ thống nên chia thành 4 nhóm bảng chính:
    Nhóm 1: 
    Danh mục nền (Master Data)Kho (Warehouses): id, maKho, tenKho (VD: Kho Trụ Sở, Kho Ngã Năm), diaChi, trangThai.NhaCungCap (Suppliers): id, maNCC, tenNCC (VD: Công ty TNHH Kỹ thuật Tầm Nhìn Toàn Cầu), maSoThue, soDienThoai, diaChi.KhachHang (Customers): id, maKH, tenKH (VD: 2k Mộc Hóa), soDienThoai, diaChi.ThietBi (Equipment): id, maTB, tenTB (Máy T70, Pin DB2160, Cáp chuyển đổi...), donViTinh, quanLySeri (Boolean) (đánh dấu thiết bị bắt buộc nhập Seri như Máy/Pin/Sạc, còn phụ kiện nhỏ như Cáp chỉ quản lý số lượng), donGiaNhapMacDinh, donGiaBanMacDinh.LichSuDonGia (PriceHistory): id, thietBiId, loaiGia (NHAP | BAN), giaCu, giaMoi, ngayApDung, nguoiSuaId, lyDo.
    Nhóm 2: 
    Nghiệp vụ Kho (Header - Detail)Dùng chung cấu trúc phiếu cho cả Nhập, Xuất và Tồn đầu kỳ để dễ đối soát:PhieuKho (InventoryTickets):id, maPhieu (tự sinh: PN-202609-001, PX-202609-001).loaiPhieu: TON_DAU_KY | NHAP_MUA | XUAT_BAN | CHUYEN_KHO.ngayChungTu, soHoaDon (VD: 9028, 9191), ngayHoaDon.khoNguonId, khoDichId (dùng khi chuyển kho).nhaCungCapId (nếu là phiếu nhập), khachHangId (nếu là phiếu xuất).trangThaiHoaDon (DU | THIEU | KHONG_CO), trangThaiBBBG (DU | THIEU | KHONG_CO).tongTien, ghiChu, trangThaiPhieu (NHAP_NHAP | DA_CHOT | DA_HUY), nguoiTaoId.ChiTietPhieuKho (InventoryTicketItems):id, phieuKhoId, thietBiId, soLuong.donGia (lưu cứng đơn giá tại thời điểm lập phiếu để khi cập nhật giá mới trong Danh mục, báo cáo cũ không bị sai lệch).thanhTien.
    Nhóm 3:
     Quản lý Số Seri & Tồn kho thực tếThietBiSeri (SerialNumbers):id, soSeri (Unique), thietBiId, khoHienTaiId.trangThai: TRONG_KHO | DA_XUAT_KHACH | DANG_CHUYEN_KHO | BAO_HANH.phieuNhapId, phieuXuatId, khachHangId.TonKho (InventoryStock):khoId, thietBiId, soLuongTon.(Cập nhật tự động qua Database Transaction mỗi khi chốt phiếu để truy vấn tồn kho tức thì, không phải cộng dồn lại từ đầu).
Nhóm 4: File đính kèm (Attachments)TepDinhKem (Attachments):id, loaiDoiTuong (PHIEU_KHO | THIET_BI | NCC), doiTuongId.loaiFile (HOA_DON | BBBG | ANH_SERI | KHAC), tenFile, duongDan, dungLuong, nguoiTaiLenId, ngayTao.
# Luồng vận hành logic (Workflow)
Khởi tạo & Tồn đầu kỳ:
Tạo danh mục Kho, NCC, Thiết bị (kèm đơn giá ban đầu).Lập 1 phiếu loại TON_DAU_KY ngày 05/09/2026 để đưa số lượng ban đầu vào TonKho.
## Quy trình Nhập kho (từ NCC):
Tạo phiếu NHAP_MUA $\rightarrow$ Chọn NCC, nhập Số HĐ, Ngày HĐ, trạng thái Hóa đơn/BBBG, đính kèm file PDF hóa đơn/ảnh BBBG.Thêm dòng thiết bị, số lượng (hệ thống tự gợi ý đơn giá nhập gần nhất, cho phép sửa nếu hóa đơn có chiết khấu).Với thiết bị có quanLySeri = true, bắt buộc nhập/quét đủ số Seri khớp với số lượng.Chốt phiếu: Cộng TonKho + thêm mới các dòng vào ThietBiSeri với trạng thái TRONG_KHO.
## Quy trình Xuất kho (giao Khách hàng / Chi nhánh):
Tạo phiếu XUAT_BAN (cho khách như 2k Mộc Hóa) hoặc CHUYEN_KHO (cho Ngã Năm).Chọn thiết bị $\rightarrow$ Nếu có Seri, người dùng chọn đích danh các số Seri đang có trạng thái TRONG_KHO (chặn tuyệt đối việc xuất nhầm hoặc xuất trùng 1 Seri cho 2 khách).Chốt phiếu: Trừ TonKho + đổi trạng thái Seri sang DA_XUAT_KHACH và gắn khachHangId.
##Quy trình Chỉnh sửa Đơn giá:
Khi thay đổi giá ở bảng ThietBi, hệ thống tự động ghi 1 dòng vào LichSuDonGia (lưu giá cũ, giá mới, thời điểm, người sửa). Các phiếu cũ đã chốt giữ nguyên giá cũ.
##   Báo cáo & Xuất Excel:
    Từ dữ liệu chuẩn hóa này, phần mềm dễ dàng truy vấn ra Báo cáo Nhập - Xuất - Tồn, Tra cứu lịch sử theo Số Seri, hoặc tự động xoay bảng (Pivot) xuất ra file Excel giống hệt mẫu cũ nếu bộ phận kế toán/quản lý vẫn quen xem theo form ngang.
Trong nghiệp vụ thực tế của bạn, các điểm như Ngã Năm là kho chi nhánh nội bộ (cần theo dõi tồn kho tiếp tại đó) hay chỉ là đại lý/khách hàng (xuất đi là hết tồn kho)? Xác định rõ điểm này sẽ chốt được việc có cần tính năng Điều 
```js
 1. Quy trình nghiệp vụ tóm tắt
 - Thiết lập danh mục nền: Tạo danh mục Kho, NhaCungCap, KhachHang, ThietBi (cấu hình cờ quanLySeri để phân biệt thiết bị cần quản lý Seri như Máy/Pin/Sạc với phụ kiện không cần Seri như Cáp, kèm đơn giá nhập/bán mặc định).
 - Khởi tạo tồn đầu kỳ: Tạo phiếu loại TON_DAU_KY để chốt số lượng và danh sách Seri đang có sẵn tại từng kho tại thời điểm bắt đầu dùng phần mềm.
 - Nhập kho (NHAP_MUA):Chọn Nhà cung cấp, nhập Số HĐ, Ngày HĐ, trạng thái Hóa đơn / BBBG (DU / THIEU / KHONG_CO), đính kèm file chứng từ (PDF, ảnh, Excel).Chọn thiết bị, nhập số lượng, đơn giá (mặc định lấy từ danh mục nhưng cho phép sửa theo thực tế hóa đơn và lưu cứng vào chi tiết phiếu).Nếu thiết bị có quanLySeri = true, bắt buộc nhập đủ danh sách Seri khớp số lượng (hệ thống chặn trùng lặp toàn hệ thống).Chốt phiếu (DA_CHOT): Chạy Database Transaction $\rightarrow$ Cộng TonKho + thêm mới các dòng vào ThietBiSeri với trạng thái TRONG_KHO.
 - Xuất kho (XUAT_BAN / CHUYEN_KHO):Chọn Khách hàng (nếu xuất bán) hoặc Kho đích (nếu điều chuyển nội bộ).Chọn thiết bị $\rightarrow$ Hệ thống kiểm tra tồn kho khả dụng. Nếu có Seri, người dùng chọn đích danh các số Seri đang có trạng thái TRONG_KHO tại kho nguồn.Chốt phiếu (DA_CHOT): Chạy Transaction $\rightarrow$ Trừ TonKho kho nguồn (cộng kho đích nếu là CHUYEN_KHO) + cập nhật ThietBiSeri sang DA_XUAT_KHACH (gắn khachHangId) hoặc đổi khoHienTaiId.
 - Chỉnh sửa đơn giá: Khi cập nhật donGiaNhapMacDinh hoặc donGiaBanMacDinh tại bảng ThietBi, hệ thống tự động ghi 1 bản ghi vào LichSuDonGia (giá cũ, giá mới, người sửa, lý do). Dữ liệu các phiếu đã chốt trước đó giữ nguyên.
 - Tra cứu & Báo cáo: Xem tồn kho tức thì theo kho, tra cứu lịch sử vòng đời theo Số Seri, và xuất báo cáo Nhập - Xuất - Tồn (kèm tùy chọn xoay bảng ngang giống mẫu Excel cũ).   
  2. Lệnh khởi tạo bảng bằng sequelize-cliChạy lần lượt các lệnh sau (đã sắp xếp theo thứ tự khóa ngoại và dùng kiểu string cho các cột trạng thái để tránh lỗi ký tự đặc biệt trên Windows PowerShell/CMD; sau đó tinh chỉnh ENUM, DECIMAL(18,2) và khóa ngoại trong file migration):
  # 1. Danh mục Kho
    npx sequelize-cli model:generate --name Kho --attributes maKho:string,tenKho:string,diaChi:string,trangThai:boolean

    # 2. Danh mục Nhà cung cấp
    npx sequelize-cli model:generate --name NhaCungCap --attributes maNCC:string,tenNCC:string,maSoThue:string,soDienThoai:string,diaChi:string,trangThai:boolean

    # 3. Danh mục Khách hàng
    npx sequelize-cli model:generate --name KhachHang --attributes maKH:string,tenKH:string,soDienThoai:string,diaChi:string,trangThai:boolean

    # 4. Danh mục Thiết bị
    npx sequelize-cli model:generate --name ThietBi --attributes maTB:string,tenTB:string,donViTinh:string,quanLySeri:boolean,donGiaNhapMacDinh:decimal,donGiaBanMacDinh:decimal,moTa:text,trangThai:boolean

    # 5. Lịch sử chỉnh sửa đơn giá
    npx sequelize-cli model:generate --name LichSuDonGia --attributes thietBiId:integer,loaiGia:string,giaCu:decimal,giaMoi:decimal,ngayApDung:date,nguoiSuaId:integer,lyDo:text

    # 6. Phiếu kho (Header chung cho Tồn đầu kỳ / Nhập mua / Xuất bán / Chuyển kho)
    npx sequelize-cli model:generate --name PhieuKho --attributes maPhieu:string,loaiPhieu:string,ngayChungTu:dateonly,soHoaDon:string,ngayHoaDon:dateonly,khoNguonId:integer,khoDichId:integer,nhaCungCapId:integer,khachHangId:integer,trangThaiHoaDon:string,trangThaiBBBG:string,tongTien:decimal,ghiChu:text,trangThaiPhieu:string,nguoiTaoId:integer,nguoiChotId:integer,ngayChot:date

    # 7. Chi tiết phiếu kho (Detail)
    npx sequelize-cli model:generate --name ChiTietPhieuKho --attributes phieuKhoId:integer,thietBiId:integer,soLuong:integer,donGia:decimal,thanhTien:decimal

    # 8. Quản lý Số Seri thiết bị
    npx sequelize-cli model:generate --name ThietBiSeri --attributes soSeri:string,thietBiId:integer,khoHienTaiId:integer,trangThai:string,phieuNhapId:integer,phieuXuatId:integer,khachHangId:integer,ghiChu:text

    # 9. Tồn kho thực tế theo từng kho
    npx sequelize-cli model:generate --name TonKho --attributes khoId:integer,thietBiId:integer,soLuongTon:integer

    # 10. File đính kèm chứng từ (Hóa đơn, BBBG, Ảnh Seri...)
    npx sequelize-cli model:generate --name TepDinhKemKho --attributes loaiDoiTuong:string,doiTuongId:integer,loaiFile:string,tenFileGoc:string,tenFileLuu:string,duongDan:string,mimeType:string,dungLuong:integer,nguoiTaiLenId:integer
3. Form đặc tả (Prompt) cho AI Coding Agent thực hiện
# ĐẶC TẢ MODULE QUẢN LÝ KHO & THIẾT BỊ THEO SỐ SERI

## 1. Mục tiêu
Xây dựng module Quản lý Nhập - Xuất - Tồn thiết bị có hỗ trợ quản lý theo Số Seri, lịch sử thay đổi đơn giá và đính kèm chứng từ (Hóa đơn, BBBG, ảnh chụp).
Stack công nghệ: Node.js, Express, Sequelize ORM (MariaDB/MySQL), Multer (upload file). Tuân thủ cấu trúc thư mục, middleware xác thực (`req.user`) và template engine hiện có của dự án.

## 2. Yêu cầu chuẩn hóa Migration & Model (Sequelize)
Từ 10 model đã tạo (`Kho`, `NhaCungCap`, `KhachHang`, `ThietBi`, `LichSuDonGia`, `PhieuKho`, `ChiTietPhieuKho`, `ThietBiSeri`, `TonKho`, `TepDinhKemKho`), hãy cập nhật các file migration và model với ràng buộc chặt chẽ:
- **Kiểu tiền tệ:** Tất cả cột giá/tiền (`donGiaNhapMacDinh`, `donGiaBanMacDinh`, `giaCu`, `giaMoi`, `donGia`, `thanhTien`, `tongTien`) dùng `DataTypes.DECIMAL(18, 2)` với `defaultValue: 0`.
- **Ràng buộc ENUM:**
  - `LichSuDonGia.loaiGia`: `ENUM('NHAP', 'BAN')`
  - `PhieuKho.loaiPhieu`: `ENUM('TON_DAU_KY', 'NHAP_MUA', 'XUAT_BAN', 'CHUYEN_KHO')`
  - `PhieuKho.trangThaiHoaDon` & `trangThaiBBBG`: `ENUM('DU', 'THIEU', 'KHONG_CO')`, default `'KHONG_CO'`
  - `PhieuKho.trangThaiPhieu`: `ENUM('NHAP_NHAP', 'DA_CHOT', 'DA_HUY')`, default `'NHAP_NHAP'`
  - `ThietBiSeri.trangThai`: `ENUM('TRONG_KHO', 'DA_XUAT_KHACH', 'DANG_CHUYEN_KHO', 'BAO_HANH')`, default `'TRONG_KHO'`
  - `TepDinhKemKho.loaiDoiTuong`: `ENUM('PHIEU_KHO', 'THIET_BI', 'NCC')`
  - `TepDinhKemKho.loaiFile`: `ENUM('HOA_DON', 'BBBG', 'ANH_SERI', 'KHAC')`
- **Unique & Index:**
  - Unique đơn: `Kho.maKho`, `NhaCungCap.maNCC`, `KhachHang.maKH`, `ThietBi.maTB`, `PhieuKho.maPhieu`, `ThietBiSeri.soSeri`.
  - Unique kép: `TonKho` trên cặp `(khoId, thietBiId)`.
- **Associations:** Khai báo đầy đủ `hasMany` / `belongsTo` giữa các bảng. Liên kết `nguoiTaoId`, `nguoiChotId`, `nguoiSuaId`, `nguoiTaiLenId` với bảng User/Tài khoản hiện có của hệ thống.

## 3. Yêu cầu Logic Nghiệp vụ Bắt buộc (Service Layer)
Mọi thao tác thay đổi tồn kho và Seri PHẢI bọc trong `sequelize.transaction()`.

### A. Danh mục Thiết bị & Lịch sử Đơn giá
- Khi cập nhật `ThietBi`: So sánh `donGiaNhapMacDinh` và `donGiaBanMacDinh` mới với giá trị cũ trong DB. Nếu có thay đổi, tự động insert bản ghi vào `LichSuDonGia` (ghi nhận `giaCu`, `giaMoi`, `nguoiSuaId`, `lyDo`, `ngayApDung`).
- Tuyệt đối không sửa đơn giá trên các `ChiTietPhieuKho` đã chốt khi giá danh mục thay đổi.

### B. Tạo & Chốt Phiếu Kho (`PhieuKho`)
- Tự động sinh `maPhieu` theo quy tắc: `TDK-YYYYMM-XXX`, `PN-YYYYMM-XXX`, `PX-YYYYMM-XXX`, `CK-YYYYMM-XXX`.
- Tính toán `thanhTien = soLuong * donGia` (dùng phép tính chính xác, tránh sai số float) và tổng hợp `tongTien` cho `PhieuKho`.
- Phiếu ở trạng thái `NHAP_NHAP` được phép sửa/xóa. Phiếu `DA_CHOT` không được sửa trực tiếp.
- **Logic khi Chốt phiếu (`POST /phieu-kho/:id/chot`):**
  1. Kiểm tra phiếu phải ở trạng thái `NHAP_NHAP`.
  2. Với từng dòng trong `ChiTietPhieuKho`:
     - Nếu `loaiPhieu` là `TON_DAU_KY` hoặc `NHAP_MUA`:
       - Nếu `ThietBi.quanLySeri === true`: Validate danh sách `soSeri` gửi lên phải đúng bằng `soLuong`, không trùng nhau và chưa tồn tại trong `ThietBiSeri`. Thực hiện `bulkCreate` vào `ThietBiSeri` với `khoHienTaiId = khoDichId`, `trangThai = 'TRONG_KHO'`, `phieuNhapId = phieuKho.id`.
       - Cộng `soLuong` vào `TonKho` của `(khoDichId, thietBiId)` (dùng `findOrCreate` + `increment`).
     - Nếu `loaiPhieu` là `XUAT_BAN` hoặc `CHUYEN_KHO`:
       - Kiểm tra `TonKho` tại `khoNguonId` phải `>= soLuong`. Nếu thiếu, rollback và báo lỗi rõ tên thiết bị thiếu.
       - Nếu `ThietBi.quanLySeri === true`: Validate các `soSeri` chọn xuất phải đúng `soLuong`, thuộc đúng `thietBiId`, đang có `khoHienTaiId === khoNguonId` và `trangThai === 'TRONG_KHO'`.
       - Trừ `TonKho` tại `khoNguonId`.
       - Nếu là `XUAT_BAN`: Update `ThietBiSeri` thành `trangThai = 'DA_XUAT_KHACH'`, `phieuXuatId = phieuKho.id`, `khachHangId = phieuKho.khachHangId`.
       - Nếu là `CHUYEN_KHO`: Cộng `TonKho` tại `khoDichId` và update `ThietBiSeri` thành `khoHienTaiId = khoDichId`.
  3. Cập nhật `trangThaiPhieu = 'DA_CHOT'`, `nguoiChotId`, `ngayChot`.

### C. Hủy phiếu đã chốt (Hoàn tác an toàn)
- Khi hủy phiếu `NHAP_MUA` đã chốt: Chỉ cho phép hủy nếu toàn bộ Seri thuộc phiếu đó vẫn đang ở `TRONG_KHO` tại đúng kho nhập và `TonKho` còn đủ để trừ ngược.
- Khi hủy phiếu `XUAT_BAN` đã chốt: Cộng lại `TonKho` và trả trạng thái Seri về `TRONG_KHO`, xóa `phieuXuatId` và `khachHangId`.

### D. File đính kèm (`TepDinhKemKho`)
- Cấu hình `multer` lưu vào thư mục `uploads/kho/` (tên file lưu dùng timestamp + random để tránh trùng).
- Chỉ chấp nhận định dạng: `.pdf`, `.jpg`, `.jpeg`, `.png`, `.xlsx`, `.xls`, giới hạn 10MB/file.
- Hỗ trợ upload nhiều file theo từng phiếu kho, phân loại rõ `HOA_DON`, `BBBG`, `ANH_SERI`, `KHAC` và cho phép tải xuống / xem trực tiếp.

## 4. Các màn hình & Báo cáo cần xây dựng
1. **Quản lý Danh mục:** CRUD cho Kho, Nhà cung cấp, Khách hàng, Thiết bị (trong trang chi tiết Thiết bị có tab xem `LichSuDonGia`).
2. **Quản lý Phiếu Nhập / Xuất / Chuyển kho:**
   - Form lập phiếu động: Thêm/xóa nhiều dòng thiết bị. Khi chọn thiết bị có `quanLySeri = true`, hiển thị ô nhập nhanh danh sách Seri (mỗi dòng 1 Seri khi Nhập, hoặc modal tick chọn Seri đang tồn kho khi Xuất).
   - Khu vực đính kèm file chứng từ và đánh dấu trạng thái Hóa đơn / BBBG.
3. **Tra cứu Tồn kho & Số Seri:**
   - Bảng tồn kho lọc theo Kho, Thiết bị.
   - Ô tìm kiếm nhanh theo `soSeri` trả về đầy đủ vòng đời: Nhập ngày nào, từ NCC nào, số HĐ nào, hiện ở kho nào hay đã xuất cho khách hàng nào.
4. **Xuất báo cáo Excel:**
   - Xuất bảng tổng hợp Nhập - Xuất - Tồn theo khoảng thời gian.
   - Có thêm tùy chọn **Xuất bảng tổng hợp Nhập kho dạng ngang (Pivot)** theo cấu trúc: STT | Số HĐ | Ngày HĐ | Tên NCC | [Các cột tên thiết bị tự động sinh] | Danh sách Số Seri | Hóa đơn | BBBG | Ghi chú.

## 5. Thứ tự thực hiện
1. Tinh chỉnh toàn bộ file Migration và Model, chạy migrate kiểm tra không lỗi.
2. Viết Service Layer (tách riêng `thietBiService`, `phieuKhoService`, `tonKhoService`, `uploadService`).
3. Viết Controller & Routes + Validation đầu vào.
4. Xây dựng Giao diện (Views) và tính năng Xuất Excel.