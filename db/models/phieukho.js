'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PhieuKho extends Model {
    static associate(models) {
      PhieuKho.belongsTo(models.Kho, { foreignKey: 'khoNguonId', as: 'khoNguon' });
      PhieuKho.belongsTo(models.Kho, { foreignKey: 'khoDichId', as: 'khoDich' });
      PhieuKho.belongsTo(models.NhaCungCap, { foreignKey: 'nhaCungCapId', as: 'nhaCungCap' });
      PhieuKho.belongsTo(models.KhachHang, { foreignKey: 'khachHangId', as: 'khachHang' });
      PhieuKho.belongsTo(models.taikhoan, { foreignKey: 'nguoiTaoId', targetKey: 'MATK', as: 'nguoiTao' });
      PhieuKho.belongsTo(models.taikhoan, { foreignKey: 'nguoiChotId', targetKey: 'MATK', as: 'nguoiChot' });
      PhieuKho.hasMany(models.ChiTietPhieuKho, { foreignKey: 'phieuKhoId', as: 'chiTiets', onDelete: 'CASCADE' });
      PhieuKho.hasMany(models.ThietBiSeri, { foreignKey: 'phieuNhapId', as: 'seriNhaps' });
      PhieuKho.hasMany(models.ThietBiSeri, { foreignKey: 'phieuXuatId', as: 'seriXuats' });
      PhieuKho.hasMany(models.TepDinhKemKho, {
        foreignKey: 'doiTuongId',
        constraints: false,
        scope: { loaiDoiTuong: 'PHIEU_KHO' },
        as: 'tepDinhKems'
      });
    }
  }

  PhieuKho.init(
    {
      maPhieu: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      loaiPhieu: {
        type: DataTypes.ENUM('TON_DAU_KY', 'NHAP_MUA', 'XUAT_BAN', 'CHUYEN_KHO'),
        allowNull: false
      },
      ngayChungTu: {
        type: DataTypes.DATEONLY,
        allowNull: false
      },
      soHoaDon: {
        type: DataTypes.STRING(100),
        allowNull: true
      },
      ngayHoaDon: {
        type: DataTypes.DATEONLY,
        allowNull: true
      },
      khoNguonId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      khoDichId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      nhaCungCapId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      khachHangId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      trangThaiHoaDon: {
        type: DataTypes.ENUM('DU', 'THIEU', 'KHONG_CO'),
        allowNull: false,
        defaultValue: 'KHONG_CO'
      },
      trangThaiBBBG: {
        type: DataTypes.ENUM('DU', 'THIEU', 'KHONG_CO'),
        allowNull: false,
        defaultValue: 'KHONG_CO'
      },
      tongTien: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      ghiChu: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      trangThaiPhieu: {
        type: DataTypes.ENUM('NHAP_NHAP', 'DA_CHOT', 'DA_HUY'),
        allowNull: false,
        defaultValue: 'NHAP_NHAP'
      },
      nguoiTaoId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      nguoiChotId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      ngayChot: {
        type: DataTypes.DATE,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'PhieuKho',
      tableName: 'PhieuKhos'
    }
  );

  return PhieuKho;
};
