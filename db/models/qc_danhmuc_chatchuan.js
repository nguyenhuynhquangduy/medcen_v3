'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class qc_danhmuc_chatchuan extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  qc_danhmuc_chatchuan.init({
    tenChatDoiChieu: DataTypes.STRING,
    congThucHoaHoc: DataTypes.STRING,
    maSoTheKho: DataTypes.STRING,
    Cas: DataTypes.STRING,
    ghiChu: DataTypes.TEXT,
    capNhatLanCuoi: DataTypes.STRING
  }, {
    sequelize,
    modelName: 'qc_danhmuc_chatchuan',
  });
  return qc_danhmuc_chatchuan;
};