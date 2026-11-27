1. Tạo bảng tài khoản
npx sequelize model:generate --name taikhoan --attributes MATK:string,username:string,password:string,email:string,passwordEmail:string,phone:string,address:string,fullname:string,avatar:string,MAPB:string,tenPhongBan:string,chucVu:string,status:string,admin:integer,isDelete:boolean
2. Tạo bảng phòng ban
npx sequelize model:generate --name phongban --attributes MAPB:string,tenPhongBan:string,moTa:string,phoPhong:string,MAPP:integer,truongPhong:string,MATP:integer,isDelete:boolean