'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class taikhoan_nhomquyen extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      taikhoan_nhomquyen.belongsTo(models.taikhoan, {
        foreignKey: 'MATK',
        targetKey: 'MATK',
        as: 'taikhoan'
      });
      taikhoan_nhomquyen.belongsTo(models.nhomquyen, {
        foreignKey: 'nhomQuyenId',
        as: 'nhomquyen'
      });
    }
  }
  taikhoan_nhomquyen.init({
    MATK: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    nhomQuyenId: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'taikhoan_nhomquyen',
  });
  return taikhoan_nhomquyen;
};