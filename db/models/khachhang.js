'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class KhachHang extends Model {
    static associate(models) {
      KhachHang.hasMany(models.PhieuKho, { foreignKey: 'khachHangId', as: 'phieuKhos' });
      KhachHang.hasMany(models.ThietBiSeri, { foreignKey: 'khachHangId', as: 'thietBiDaMua' });
    }
  }

  KhachHang.init(
    {
      maKH: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      tenKH: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      soDienThoai: {
        type: DataTypes.STRING(30),
        allowNull: true
      },
      diaChi: {
        type: DataTypes.STRING(500),
        allowNull: true
      },
      trangThai: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
      }
    },
    {
      sequelize,
      modelName: 'KhachHang',
      tableName: 'KhachHangs'
    }
  );

  return KhachHang;
};
