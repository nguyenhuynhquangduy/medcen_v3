'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class qc_phieu_nhap_hoachat extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      qc_phieu_nhap_hoachat.hasMany(models.qc_phieu_nhap_hoachat_ct, {
        foreignKey: 'phieuNhapId',
        as: 'chiTiet',
        onDelete: 'CASCADE',
        hooks: true,
      });
    }
  }
  qc_phieu_nhap_hoachat.init({
    soPhieu: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true
    },
    ngayNhap: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    nhaCungCap: DataTypes.STRING,
    soHoaDon: DataTypes.STRING,
    soChungTu: DataTypes.STRING,
    nguoiGiao: DataTypes.STRING,
    nguoiNhan: DataTypes.STRING,
    trangThai: {
      type: DataTypes.STRING(30),
      defaultValue: 'DRAFT'
    },
    ghiChu: DataTypes.TEXT,
    fileChungTu1: DataTypes.STRING,
    fileChungTu2: DataTypes.STRING,
    fileChungTu3: DataTypes.STRING,
    fileChungTu4: DataTypes.STRING,
    fileChungTu5: DataTypes.STRING,
    nguoiChinhSuaCuoi: DataTypes.STRING
  }, {
    sequelize,
    modelName: 'qc_phieu_nhap_hoachat',
  });
  return qc_phieu_nhap_hoachat;
};