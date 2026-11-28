'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class lichSuDuAn extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      lichSuDuAn.belongsTo(models.duAn, {
        foreignKey: 'duAnId',
        as: 'duAn'
      });
      lichSuDuAn.belongsTo(models.taikhoan, {
        foreignKey: 'nguoiThaoTacId',
        targetKey: 'MATK',
        as: 'nguoiThaoTac'
      });
    }
  }
  lichSuDuAn.init({
    duAnId: DataTypes.INTEGER,
    nguoiThaoTacId: DataTypes.INTEGER,
    hanhDong: DataTypes.STRING,
    duLieuCu: DataTypes.TEXT,
    duLieuMoi: DataTypes.TEXT,
    ghiChu: DataTypes.TEXT
  }, {
    sequelize,
    modelName: 'lichSuDuAn',
  });
  return lichSuDuAn;
};