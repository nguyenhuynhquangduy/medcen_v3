'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class nhomquyen extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      nhomquyen.belongsToMany(models.quyen, {
        through: models.nhomquyen_quyen,
        foreignKey: 'nhomQuyenId',
        otherKey: 'quyenId',
        as: 'quyens'
      });
      nhomquyen.belongsToMany(models.taikhoan, {
        through: models.taikhoan_nhomquyen,
        foreignKey: 'nhomQuyenId',
        otherKey: 'MATK',
        as: 'taikhoans'
      });
      nhomquyen.hasMany(models.nhomquyen_quyen, {
        foreignKey: 'nhomQuyenId',
        as: 'chiTietQuyen'
      });
      nhomquyen.hasMany(models.taikhoan_nhomquyen, {
        foreignKey: 'nhomQuyenId',
        as: 'chiTietTaiKhoan'
      });
    }
  }
  nhomquyen.init({
    maNhom: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true
      }
    },
    tenNhom: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    moTa: DataTypes.STRING,
    isSystem: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    }
  }, {
    sequelize,
    modelName: 'nhomquyen',
  });
  return nhomquyen;
};