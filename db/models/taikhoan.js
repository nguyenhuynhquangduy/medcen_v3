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
      // define association here
    }
  }
  taikhoan.init({
    MATK: DataTypes.STRING,
    username: DataTypes.STRING,
    password: DataTypes.STRING,
    email: DataTypes.STRING,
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