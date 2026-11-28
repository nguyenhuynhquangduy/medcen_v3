Toàn bộ quy trình quản lý công việc theo dự án (hỗ trợ nhiều nhân viên và cô lập quyền báo cáo) được gói gọn trong 4 giai đoạn và 3 nguyên tắc kiểm soát:
# 1. Quy trình 4 giai đoạn
## 1. Khởi tạo & Gán nhân viên (Quản lý):
Tạo dự án (mô tả, deadline, mức ưu tiên) ở trạng thái ASSIGNED.Thêm linh hoạt số lượng nhân viên vào dự án (project_members). Nếu gỡ nhân viên giữa chừng, chỉ đánh dấu ngừng hoạt động (is_active = false) để thu hồi quyền mà vẫn giữ lịch sử báo cáo cũ.
## 2. Thực hiện & Báo cáo tiến độ (Nhân viên):
Nhân viên trong dự án cập nhật tiến độ (%, ghi chú, vướng mắc, minh chứng) vào bảng nhật ký riêng. Lần báo cáo đầu tiên tự động chuyển trạng thái sang IN_PROGRESS.
Cô lập quyền: Nhân viên chỉ được chỉnh sửa/xóa báo cáo của chính mình, tuyệt đối không can thiệp vào báo cáo của đồng nghiệp cùng dự án.
## 3.Báo cáo hoàn tất (Nhân viên):
Khi xong phần việc, nhân viên nhấn Báo cáo hoàn tất và đính kèm kết quả cuối cùng.
Trạng thái chuyển sang PENDING_REVIEW (100%) và tạm khóa quyền chỉnh sửa báo cáo của nhân viên đó để chờ duyệt.
## 4. Nghiệm thu & Chốt hoàn tất (Quản lý):
Đạt: Quản lý chốt hoàn tất → COMPLETED, lưu người duyệt/thời điểm duyệt và khóa chỉ đọc (read-only). Khi tất cả thành viên đều xong (hoặc quản lý chủ động đóng), dự án kết thúc.
Chưa đạt: Quản lý trả về → REVISION_REQUIRED (bắt buộc nhập lý do) → mở lại quyền để nhân viên sửa và lặp lại Bước 2 & 3.
Hủy: Quản lý có thể chuyển dự án sang CANCELLED (bắt buộc nhập lý do) trước khi chốt hoàn tất.
# 2. Nguyên tắc kiểm soát bắt buộc
Kiểm tra 4 lớp ở Backend: Mọi yêu cầu sửa/xóa báo cáo đều phải thỏa mãn đồng thời: (1) Dự án chưa đóng, (2) Đang là thành viên is_active = true, (3) Là tác giả của báo cáo (created_by), và (4) Phần việc cá nhân chưa ở trạng thái PENDING_REVIEW hoặc COMPLETED. Vi phạm trả về 403 Forbidden.
Quá hạn (Overdue): Tính động bằng cách so sánh thời gian hiện tại với deadline khi dự án chưa kết thúc, không tạo thành một trạng thái riêng.
Minh bạch dữ liệu (Audit Log): Quản lý không sửa trực tiếp nội dung báo cáo của nhân viên; hệ thống tự động ghi log mọi thay đổi về trạng thái, deadline và danh sách thành viên.
# . Lệnh tạo Model & Migration bằng sequelize-cli
# 1. Bảng Dự án / Công việc tổng
npx sequelize model:generate --name duAn --attributes maDuAn:string,tenDuAn:string,moTa:text,mucDoUuTien:string,trangThai:string,ngayBatDau:date,hanChot:date,nguoiTaoId:integer,nguoiChotId:integer,ngayChot:date,lyDoHuy:text,tepDinhKem:text

# 2. Bảng Thành viên dự án (Quan hệ Nhiều-Nhiều + Trạng thái thực hiện riêng từng nhân viên)
npx sequelize model:generate --name thanhVienDuAn --attributes duAnId:integer,nguoiDungId:integer,vaiTro:string,trangThaiCaNhan:string,tienDoHienTai:integer,ngayNopHoanTat:date,nguoiDuyetId:integer,ngayDuyet:date,lyDoTraVe:text,isActive:boolean,ngayGoBo:date

# 3. Bảng Báo cáo tiến độ & Báo cáo hoàn tất
npx sequelize model:generate --name baoCaoTienDo --attributes duAnId:integer,thanhVienDuAnId:integer,nguoiTaoId:integer,loaiBaoCao:string,phanTramHoanThanh:integer,noiDung:text,vuongMac:text,tepMinhChung:text,isLocked:boolean

# 4. Bảng Nhật ký kiểm toán (Audit Log)
npx sequelize model:generate --name lichSuDuAn --attributes duAnId:integer,nguoiThaoTacId:integer,hanhDong:string,duLieuCu:text,duLieuMoi:text,ghiChu:text

## Bổ sung file cho báo cáo tiến độ
# 5. Bảng Quản lý tệp đính kèm (dùng chung cho cả Dự án và Báo cáo)
npx sequelize model:generate --name tepDinhKem --attributes duAnId:integer,baoCaoTienDoId:integer,nguoiTaiLenId:integer,tenGoc:string,tenLuuTru:string,duongDan:string,loaiFile:string,kichThuoc:integer