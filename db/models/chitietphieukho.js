'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ChiTietPhieuKho extends Model {
    static associate(models) {
      ChiTietPhieuKho.belongsTo(models.PhieuKho, { foreignKey: 'phieuKhoId', as: 'phieuKho' });
      ChiTietPhieuKho.belongsTo(models.ThietBi, { foreignKey: 'thietBiId', as: 'thietBi' });
    }
  }

  ChiTietPhieuKho.init(
    {
      phieuKhoId: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      thietBiId: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      soLuong: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
      },
      donGia: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      thanhTien: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      danhSachSeri: {
        type: DataTypes.TEXT,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'ChiTietPhieuKho',
      tableName: 'ChiTietPhieuKhos'
    }
  );

  return ChiTietPhieuKho;
};
