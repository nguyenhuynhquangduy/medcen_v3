'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class qc_danhmuc_hoachat extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  qc_danhmuc_hoachat.init({
    tenHoaChat: DataTypes.STRING,
    congThucHoaHoc: DataTypes.STRING,
    maSoTheKho: DataTypes.STRING,
    Cas: DataTypes.STRING,
    Code: DataTypes.STRING,
    ghiChu: DataTypes.TEXT,
    capNhatLanCuoi: DataTypes.STRING
  }, {
    sequelize,
    modelName: 'qc_danhmuc_hoachat',
  });
  return qc_danhmuc_hoachat;
};