'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class baoCaoTienDo extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      baoCaoTienDo.belongsTo(models.duAn, {
        foreignKey: 'duAnId',
        as: 'duAn'
      });
      baoCaoTienDo.belongsTo(models.thanhVienDuAn, {
        foreignKey: 'thanhVienDuAnId',
        as: 'thanhVienDuAn'
      });
      baoCaoTienDo.belongsTo(models.taikhoan, {
        foreignKey: 'nguoiTaoId',
        targetKey: 'MATK',
        as: 'nguoiTao'
      });
      baoCaoTienDo.hasMany(models.tepDinhKem, {
        foreignKey: 'baoCaoTienDoId',
        as: 'tepDinhKems'
      });
    }
  }
  baoCaoTienDo.init({
    duAnId: DataTypes.INTEGER,
    thanhVienDuAnId: DataTypes.INTEGER,
    nguoiTaoId: DataTypes.INTEGER,
    loaiBaoCao: DataTypes.STRING,
    phanTramHoanThanh: DataTypes.INTEGER,
    noiDung: DataTypes.TEXT,
    vuongMac: DataTypes.TEXT,
    isLocked: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    }
  }, {
    sequelize,
    modelName: 'baoCaoTienDo',
  });
  return baoCaoTienDo;
};