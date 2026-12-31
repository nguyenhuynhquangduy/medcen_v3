'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class qc_danhmuc_quycach extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  qc_danhmuc_quycach.init({
    tenQuyCach: DataTypes.STRING,
    ghiChu: DataTypes.STRING,
    capNhatLanCuoi: DataTypes.STRING
  }, {
    sequelize,
    modelName: 'qc_danhmuc_quycach',
  });
  return qc_danhmuc_quycach;
};