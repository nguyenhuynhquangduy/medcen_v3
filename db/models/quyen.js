'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class quyen extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      quyen.belongsToMany(models.nhomquyen, {
        through: models.nhomquyen_quyen,
        foreignKey: 'quyenId',
        otherKey: 'nhomQuyenId',
        as: 'nhomquyens'
      });
      quyen.hasMany(models.nhomquyen_quyen, {
        foreignKey: 'quyenId',
        as: 'chiTietNhomQuyen'
      });
      quyen.hasMany(models.taikhoan_quyen, {
        foreignKey: 'quyenId',
        as: 'chiTietTaiKhoanQuyen'
      });
    }
  }
  quyen.init({
    maQuyen: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true
      }
    },
    tenQuyen: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    nhomChucNang: DataTypes.STRING,
    moTa: DataTypes.STRING,
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    }
  }, {
    sequelize,
    modelName: 'quyen',
  });
  return quyen;
};