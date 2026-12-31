'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class qc_phieu_xuat_hoachat extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      qc_phieu_xuat_hoachat.hasMany(models.qc_phieu_xuat_hoachat_ct, {
        foreignKey: 'phieuXuatId',
        as: 'chiTiet',
        onDelete: 'CASCADE',
        hooks: true,
      });
    }
  }
  qc_phieu_xuat_hoachat.init({
    soPhieu: { type: DataTypes.STRING, allowNull: false, unique: true },
    ngayXuat: { type: DataTypes.DATEONLY, allowNull: false },
    loaiXuat: { type: DataTypes.STRING, defaultValue: 'THU_NGHIEM' },
    boPhanNhan: DataTypes.STRING,
    nguoiNhan: DataTypes.STRING,
    nguoiXuat: DataTypes.STRING,
    lyDoXuat: DataTypes.TEXT,
    trangThai: { type: DataTypes.STRING, defaultValue: 'DRAFT' },
    ghiChu: DataTypes.TEXT,
    fileChungTu1: DataTypes.TEXT,
    fileChungTu2: DataTypes.TEXT,
    fileChungTu3: DataTypes.TEXT,
    fileChungTu4: DataTypes.TEXT,
    fileChungTu5: DataTypes.TEXT,
    nguoiChinhSuaCuoi: DataTypes.STRING,
  }, {
    sequelize,
    modelName: 'qc_phieu_xuat_hoachat',
  });
  return qc_phieu_xuat_hoachat;
};