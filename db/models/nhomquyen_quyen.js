'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class nhomquyen_quyen extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      nhomquyen_quyen.belongsTo(models.nhomquyen, {
        foreignKey: 'nhomQuyenId',
        as: 'nhomquyen'
      });
      nhomquyen_quyen.belongsTo(models.quyen, {
        foreignKey: 'quyenId',
        as: 'quyen'
      });
    }
  }
  nhomquyen_quyen.init({
    nhomQuyenId: {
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
    }
  }, {
    sequelize,
    modelName: 'nhomquyen_quyen',
  });
  return nhomquyen_quyen;
};