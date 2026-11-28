'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ThietBi extends Model {
    static associate(models) {
      ThietBi.hasMany(models.LichSuDonGia, { foreignKey: 'thietBiId', as: 'lichSuDonGias' });
      ThietBi.hasMany(models.ChiTietPhieuKho, { foreignKey: 'thietBiId', as: 'chiTietPhieuKhos' });
      ThietBi.hasMany(models.ThietBiSeri, { foreignKey: 'thietBiId', as: 'seris' });
      ThietBi.hasMany(models.TonKho, { foreignKey: 'thietBiId', as: 'tonKhos' });
      ThietBi.hasMany(models.TepDinhKemKho, {
        foreignKey: 'doiTuongId',
        constraints: false,
        scope: { loaiDoiTuong: 'THIET_BI' },
        as: 'tepDinhKems'
      });
    }
  }

  ThietBi.init(
    {
      maTB: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      tenTB: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      donViTinh: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: 'Cái'
      },
      quanLySeri: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      donGiaNhapMacDinh: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      donGiaBanMacDinh: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      moTa: {
        type: DataTypes.TEXT,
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
      modelName: 'ThietBi',
      tableName: 'ThietBis'
    }
  );

  return ThietBi;
};
