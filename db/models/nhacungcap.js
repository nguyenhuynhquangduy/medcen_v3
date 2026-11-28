'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class NhaCungCap extends Model {
    static associate(models) {
      NhaCungCap.hasMany(models.PhieuKho, { foreignKey: 'nhaCungCapId', as: 'phieuKhos' });
      NhaCungCap.hasMany(models.TepDinhKemKho, {
        foreignKey: 'doiTuongId',
        constraints: false,
        scope: { loaiDoiTuong: 'NCC' },
        as: 'tepDinhKems'
      });
    }
  }

  NhaCungCap.init(
    {
      maNCC: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      tenNCC: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      maSoThue: {
        type: DataTypes.STRING(50),
        allowNull: true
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
      modelName: 'NhaCungCap',
      tableName: 'NhaCungCaps'
    }
  );

  return NhaCungCap;
};
