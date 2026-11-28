'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ThietBiSeri extends Model {
    static associate(models) {
      ThietBiSeri.belongsTo(models.ThietBi, { foreignKey: 'thietBiId', as: 'thietBi' });
      ThietBiSeri.belongsTo(models.Kho, { foreignKey: 'khoHienTaiId', as: 'khoHienTai' });
      ThietBiSeri.belongsTo(models.PhieuKho, { foreignKey: 'phieuNhapId', as: 'phieuNhap' });
      ThietBiSeri.belongsTo(models.PhieuKho, { foreignKey: 'phieuXuatId', as: 'phieuXuat' });
      ThietBiSeri.belongsTo(models.KhachHang, { foreignKey: 'khachHangId', as: 'khachHang' });
    }
  }

  ThietBiSeri.init(
    {
      soSeri: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true
      },
      thietBiId: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      khoHienTaiId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      trangThai: {
        type: DataTypes.ENUM('TRONG_KHO', 'DA_XUAT_KHACH', 'DANG_CHUYEN_KHO', 'BAO_HANH'),
        allowNull: false,
        defaultValue: 'TRONG_KHO'
      },
      phieuNhapId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      phieuXuatId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      khachHangId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      ghiChu: {
        type: DataTypes.TEXT,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'ThietBiSeri',
      tableName: 'ThietBiSeris'
    }
  );

  return ThietBiSeri;
};
