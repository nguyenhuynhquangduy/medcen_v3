'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class phongban extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  phongban.init({
    MAPB: DataTypes.STRING,
    tenPhongBan: DataTypes.STRING,
    moTa: DataTypes.STRING,
    phoPhong: DataTypes.STRING,
    MAPP: DataTypes.INTEGER,
    truongPhong: DataTypes.STRING,
    MATP: DataTypes.INTEGER,
    isDelete: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    }
  }, {
    sequelize,
    modelName: 'phongban',
  });
  return phongban;
};