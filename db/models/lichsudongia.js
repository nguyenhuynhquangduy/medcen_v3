'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class LichSuDonGia extends Model {
    static associate(models) {
      LichSuDonGia.belongsTo(models.ThietBi, { foreignKey: 'thietBiId', as: 'thietBi' });
      LichSuDonGia.belongsTo(models.taikhoan, { foreignKey: 'nguoiSuaId', targetKey: 'MATK', as: 'nguoiSua' });
    }
  }

  LichSuDonGia.init(
    {
      thietBiId: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      loaiGia: {
        type: DataTypes.ENUM('NHAP', 'BAN'),
        allowNull: false
      },
      giaCu: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      giaMoi: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      ngayApDung: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      },
      nguoiSuaId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      lyDo: {
        type: DataTypes.TEXT,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'LichSuDonGia',
      tableName: 'LichSuDonGia'
    }
  );

  return LichSuDonGia;
};
