'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class taikhoan extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      taikhoan.belongsToMany(models.nhomquyen, {
        through: models.taikhoan_nhomquyen,
        foreignKey: 'MATK',
        otherKey: 'nhomQuyenId',
        as: 'nhomquyens'
      });
      taikhoan.hasMany(models.taikhoan_nhomquyen, {
        foreignKey: 'MATK',
        sourceKey: 'MATK',
        as: 'chiTietNhomQuyen'
      });
      taikhoan.hasMany(models.taikhoan_quyen, {
        foreignKey: 'MATK',
        sourceKey: 'MATK',
        as: 'chiTietQuyen'
      });
    }
  }
  taikhoan.init({
    MATK: {
      type: DataTypes.INTEGER(20),
      primaryKey: true
    },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true,
        notWhitespace(value) {
          if (!value || !value.trim()) {
            throw new Error('Username không được chỉ chứa khoảng trắng');
          }
        }
      }
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true,
        notWhitespace(value) {
          if (!value || !value.trim()) {
            throw new Error('Password không được chỉ chứa khoảng trắng');
          }
        }
      }
    },
    email: {
      type: DataTypes.STRING(254),
      unique: true,// đảm bảo tính duy nhất
      // validate: {
      //     isEmail: true
      // }
    },
    passwordEmail: DataTypes.STRING,
    phone: DataTypes.STRING,
    address: DataTypes.STRING,
    fullname: DataTypes.STRING,
    avatar: DataTypes.STRING,
    MAPB: DataTypes.STRING,
    tenPhongBan: DataTypes.STRING,
    chucVu: DataTypes.STRING,
    status: {
      type: DataTypes.STRING(30),
      defaultValue: "active"
    }
    ,
    admin: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    isDelete: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    failedLoginAttempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    failedLoginHistory: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    lockedUntil: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'taikhoan',
    defaultScope: {
      attributes: {
        exclude: ['password']
      }
    },
    scopes: {
      withPassword: {
        attributes: {}
      }
    }
  });
  return taikhoan;
};