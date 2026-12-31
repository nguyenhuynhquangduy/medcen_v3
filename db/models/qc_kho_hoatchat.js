'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class qc_kho_hoatchat extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      qc_kho_hoatchat.hasMany(models.qc_phieu_nhap_hoachat_ct, {
        foreignKey: 'hoatChatId',
        as: 'chiTietNhap',
      });
      qc_kho_hoatchat.hasMany(models.qc_phieu_xuat_hoachat_ct, {
        foreignKey: 'hoatChatId',
        as: 'chiTietXuat',
      });
    }
  }
  qc_kho_hoatchat.init({
    tenHoaChat: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    congThucHoaHoc: DataTypes.STRING,
    maSoTheKho: DataTypes.STRING,
    casCode: DataTypes.STRING,
    soLo: DataTypes.STRING,
    soKiemSoat: DataTypes.STRING,
    maHoaChat: DataTypes.STRING,
    nsx: DataTypes.STRING,
    quyCach: DataTypes.STRING,
    hanDung: DataTypes.STRING,
    ngayNhan: DataTypes.DATEONLY,
    soLuongNhapKho: DataTypes.DECIMAL,
    tonKho: {
      type: DataTypes.DECIMAL(18, 4),
      defaultValue: 0
    },
    ngayMoNap: DataTypes.DATEONLY,
    ghiChu: DataTypes.TEXT,
    phanLoai: DataTypes.STRING,
    viTriLuuTru: DataTypes.STRING,
    fileChungTu1: DataTypes.STRING,
    fileChungTu2: DataTypes.STRING,
    fileChungTu3: DataTypes.STRING,
    fileChungTu4: DataTypes.STRING,
    fileChungTu5: DataTypes.STRING,
    nguoiChinhSuaCuoi: DataTypes.STRING
  }, {
    sequelize,
    modelName: 'qc_kho_hoatchat',
  });
  return qc_kho_hoatchat;
};