'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class taikhoan_quyen extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      taikhoan_quyen.belongsTo(models.taikhoan, {
        foreignKey: 'MATK',
        targetKey: 'MATK',
        as: 'taikhoan'
      });
      taikhoan_quyen.belongsTo(models.quyen, {
        foreignKey: 'quyenId',
        as: 'quyen'
      });
    }
  }
  taikhoan_quyen.init({
    MATK: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    quyenId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    coTheTao: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    coTheXem: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    coTheSua: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    coTheXoa: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    capNhatLanCuoi: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'taikhoan_quyen',
  });
  return taikhoan_quyen;
};