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
