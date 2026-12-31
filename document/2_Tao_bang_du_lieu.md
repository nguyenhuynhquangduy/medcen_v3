1. Tạo bảng tài khoản
npx sequelize model:generate --name taikhoan --attributes MATK:string,username:string,password:string,email:string,passwordEmail:string,phone:string,address:string,fullname:string,avatar:string,MAPB:string,tenPhongBan:string,chucVu:string,status:string,admin:integer,isDelete:boolean
2. Tạo bảng phòng ban
npx sequelize model:generate --name phongban --attributes MAPB:string,tenPhongBan:string,moTa:string,phoPhong:string,MAPP:integer,truongPhong:string,MATP:integer,isDelete:boolean
3. Bảng `quyen
npx sequelize model:generate --name quyen --attributes maQuyen:string,tenQuyen:string,nhomChucNang:string,moTa:string,isActive:boolean
4. Bảng `nhomquyen` *(Roles / Permission Groups)*

npx sequelize model:generate --name nhomquyen --attributes maNhom:string,tenNhom:string,moTa:string,isSystem:boolean,isActive:boolean
5. nhomquyen_quyen
npx sequelize model:generate --name nhomquyen_quyen --attributes nhomQuyenId:integer,quyenId:integer,coTheTao:boolean,coTheXem:boolean,coTheSua:boolean,coTheXoa:boolean
6. taikhoan_nhomquyen
npx sequelize model:generate --name taikhoan_nhomquyen --attributes MATK:integer,nhomQuyenId:integer
7. taikhoan_quyen
npx sequelize model:generate --name taikhoan_quyen --attributes MATK:integer,quyenId:integer,coTheTao:boolean,coTheXem:boolean,coTheSua:boolean,coTheXoa:boolean,capNhatLanCuoi:date
8. qc_danhmuc_hoachat
npx sequelize model:generate --name qc_danhmuc_hoachat --attributes tenHoaChat:string,congThucHoaHoc:string,maSoTheKho:string,Cas:string,Code:string,ghiChu:text,capNhatLanCuoi:string
9. qc_danhmuc_chatchuan //chat doi chieu
npx sequelize model:generate --name qc_danhmuc_chatchuan --attributes tenChatDoiChieu:string,congThucHoaHoc:string,maSoTheKho:string,Cas:String,ghiChu:text,capNhatLanCuoi:string 

10. qc_danhmuc_quycach 
npx sequelize model:generate  --name qc_danhmuc_quycach --attributes tenQuyCach:string,ghiChu:string,capNhatLanCuoi:string

11. qc_kho_hoatchats
npx sequelize-cli model:generate  --name qc_kho_hoatchat --attributes tenHoaChat:string,congThucHoaHoc:string,maSoTheKho:string,casCode:string,soLo:string,soKiemSoat:string,maHoaChat:string,nsx:string,quyCach:string,hanDung:string,ngayNhan:dateonly,soLuongNhapKho:decimal,tonKho:decimal,ngayMoNap:dateonly,ghiChu:text,phanLoai:string,viTriLuuTru:string,fileChungTu1:string,fileChungTu2:string,fileChungTu3:string,fileChungTu4:string,fileChungTu5:string,nguoiChinhSuaCuoi:string
# Phiếu nhập hóa chất (Header - bỏ 5 cột chứng từ)
npx sequelize-cli model:generate 
  --name qc_phieu_nhap_hoachat 
  --attributes soPhieu:string,ngayNhap:dateonly,nhaCungCap:string,soHoaDon:string,soChungTu:string,nguoiGiao:string,nguoiNhan:string,trangThai:string,ghiChu:text,nguoiChinhSuaCuoi:string

# Chi tiết phiếu nhập hóa chất (Detail - chứng từ đi theo lô + quy cách)
npx sequelize-cli model:generate 
  --name qc_phieu_nhap_hoachat_ct 
  --attributes phieuNhapId:integer,hoatChatId:integer,maSoTheKho:string,casCode:string,soLo:string,quyCach:string,soKiemSoat:string,hanDung:string,donViTinh:string,soLuong:decimal,donGia:decimal,thanhTien:decimal,viTriLuuTru:string,ghiChu:text,fileChungTu1:string,fileChungTu2:string,fileChungTu3:string,fileChungTu4:string,fileChungTu5:string

# Phiếu xuất hóa chất (Header - bỏ 5 cột chứng từ)
npx sequelize-cli model:generate 
  --name qc_phieu_xuat_hoachat 
  --attributes soPhieu:string,ngayXuat:dateonly,loaiXuat:string,boPhanNhan:string,nguoiNhan:string,nguoiXuat:string,lyDoXuat:text,trangThai:string,ghiChu:text,nguoiChinhSuaCuoi:string

# Chi tiết phiếu xuất hóa chất (Detail - chứng từ đi theo lô + quy cách)
npx sequelize-cli model:generate 
  --name qc_phieu_xuat_hoachat_ct 
  --attributes phieuXuatId:integer,hoatChatId:integer,maSoTheKho:string,casCode:string,soLo:string,quyCach:string,soKiemSoat:string,hanDung:string,donViTinh:string,soLuong:decimal,viTriLuuTru:string,ghiChu:text,fileChungTu1:string,fileChungTu2:string,fileChungTu3:string,fileChungTu4:string,fileChungTu5:string