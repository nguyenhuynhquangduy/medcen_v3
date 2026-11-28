'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class duAn extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      duAn.hasMany(models.thanhVienDuAn, {
        foreignKey: 'duAnId',
        as: 'thanhViens'
      });
      duAn.hasMany(models.baoCaoTienDo, {
        foreignKey: 'duAnId',
        as: 'baoCaos'
      });
      duAn.hasMany(models.lichSuDuAn, {
        foreignKey: 'duAnId',
        as: 'lichSus'
      });
      duAn.belongsTo(models.taikhoan, {
        foreignKey: 'nguoiTaoId',
        targetKey: 'MATK',
        as: 'nguoiTao'
      });
      duAn.belongsTo(models.taikhoan, {
        foreignKey: 'nguoiChotId',
        targetKey: 'MATK',
        as: 'nguoiChot'
      });
      duAn.hasMany(models.tepDinhKem, {
        foreignKey: 'duAnId',
        as: 'tepDinhKems'
      });
    }
  }
  duAn.init({
    maDuAn: DataTypes.STRING,
    tenDuAn: DataTypes.STRING,
    moTa: DataTypes.TEXT,
    mucDoUuTien: DataTypes.STRING,
    trangThai: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'ASSIGNED'
    },
    ngayBatDau: DataTypes.DATE,
    hanChot: DataTypes.DATE,
    nguoiTaoId: DataTypes.INTEGER,
    nguoiChotId: DataTypes.INTEGER,
    ngayChot: DataTypes.DATE,
    lyDoHuy: DataTypes.TEXT
  }, {
    sequelize,
    modelName: 'duAn',
  });
  return duAn;
};