'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class tepDinhKem extends Model {
    static associate(models) {
      tepDinhKem.belongsTo(models.duAn, {
        foreignKey: 'duAnId',
        as: 'duAn'
      });
      tepDinhKem.belongsTo(models.baoCaoTienDo, {
        foreignKey: 'baoCaoTienDoId',
        as: 'baoCaoTienDo'
      });
      tepDinhKem.belongsTo(models.taikhoan, {
        foreignKey: 'nguoiTaiLenId',
        targetKey: 'MATK',
        as: 'nguoiTaiLen'
      });
    }
  }

  tepDinhKem.init({
    duAnId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    baoCaoTienDoId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    nguoiTaiLenId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    tenGoc: {
      type: DataTypes.STRING,
      allowNull: false
    },
    tenLuuTru: {
      type: DataTypes.STRING,
      allowNull: false
    },
    duongDan: {
      type: DataTypes.STRING,
      allowNull: false
    },
    mimeType: {
      type: DataTypes.STRING,
      field: 'loaiFile',
      allowNull: false
    },
    kichThuoc: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'tepDinhKem'
  });

  return tepDinhKem;
};
