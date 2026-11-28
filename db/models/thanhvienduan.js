'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class thanhVienDuAn extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      thanhVienDuAn.belongsTo(models.duAn, {
        foreignKey: 'duAnId',
        as: 'duAn'
      });
      thanhVienDuAn.belongsTo(models.taikhoan, {
        foreignKey: 'nguoiDungId',
        targetKey: 'MATK',
        as: 'nguoiDung'
      });
      thanhVienDuAn.belongsTo(models.taikhoan, {
        foreignKey: 'nguoiDuyetId',
        targetKey: 'MATK',
        as: 'nguoiDuyet'
      });
      thanhVienDuAn.hasMany(models.baoCaoTienDo, {
        foreignKey: 'thanhVienDuAnId',
        as: 'baoCaos'
      });
    }
  }
  thanhVienDuAn.init({
    duAnId: DataTypes.INTEGER,
    nguoiDungId: DataTypes.INTEGER,
    vaiTro: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'NHAN_VIEN'
    },
    trangThaiCaNhan: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'ASSIGNED'
    },
    tienDoHienTai: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    ngayNopHoanTat: DataTypes.DATE,
    nguoiDuyetId: DataTypes.INTEGER,
    ngayDuyet: DataTypes.DATE,
    lyDoTraVe: DataTypes.TEXT,
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    ngayGoBo: DataTypes.DATE
  }, {
    sequelize,
    modelName: 'thanhVienDuAn',
  });
  return thanhVienDuAn;
};