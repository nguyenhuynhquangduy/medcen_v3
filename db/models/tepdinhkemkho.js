'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class TepDinhKemKho extends Model {
    static associate(models) {
      TepDinhKemKho.belongsTo(models.taikhoan, { foreignKey: 'nguoiTaiLenId', targetKey: 'MATK', as: 'nguoiTaiLen' });
      TepDinhKemKho.belongsTo(models.PhieuKho, { foreignKey: 'doiTuongId', constraints: false, as: 'phieuKho' });
      TepDinhKemKho.belongsTo(models.ThietBi, { foreignKey: 'doiTuongId', constraints: false, as: 'thietBi' });
      TepDinhKemKho.belongsTo(models.NhaCungCap, { foreignKey: 'doiTuongId', constraints: false, as: 'nhaCungCap' });
    }
  }

  TepDinhKemKho.init(
    {
      loaiDoiTuong: {
        type: DataTypes.ENUM('PHIEU_KHO', 'THIET_BI', 'NCC'),
        allowNull: false
      },
      doiTuongId: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      loaiFile: {
        type: DataTypes.ENUM('HOA_DON', 'BBBG', 'ANH_SERI', 'KHAC'),
        allowNull: false,
        defaultValue: 'KHAC'
      },
      tenFileGoc: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      tenFileLuu: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      duongDan: {
        type: DataTypes.STRING(500),
        allowNull: false
      },
      mimeType: {
        type: DataTypes.STRING(150),
        allowNull: true
      },
      dungLuong: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
      },
      nguoiTaiLenId: {
        type: DataTypes.INTEGER,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'TepDinhKemKho',
      tableName: 'TepDinhKemKhos'
    }
  );

  return TepDinhKemKho;
};
