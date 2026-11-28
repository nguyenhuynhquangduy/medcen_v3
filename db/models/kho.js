'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Kho extends Model {
    static associate(models) {
      Kho.hasMany(models.PhieuKho, { foreignKey: 'khoNguonId', as: 'phieuXuatKho' });
      Kho.hasMany(models.PhieuKho, { foreignKey: 'khoDichId', as: 'phieuNhapKho' });
      Kho.hasMany(models.ThietBiSeri, { foreignKey: 'khoHienTaiId', as: 'danhSachSeri' });
      Kho.hasMany(models.TonKho, { foreignKey: 'khoId', as: 'tonKhos' });
    }
  }

  Kho.init(
    {
      maKho: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      tenKho: {
        type: DataTypes.STRING(255),
        allowNull: false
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
      modelName: 'Kho',
      tableName: 'Khos'
    }
  );

  return Kho;
};
