'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class qc_phieu_nhap_hoachat_ct extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      qc_phieu_nhap_hoachat_ct.belongsTo(models.qc_phieu_nhap_hoachat, {
        foreignKey: 'phieuNhapId',
        as: 'phieuNhap',
      });
      qc_phieu_nhap_hoachat_ct.belongsTo(models.qc_kho_hoatchat, {
        foreignKey: 'hoatChatId',
        as: 'hoatChat',
      });

    }
  }
  qc_phieu_nhap_hoachat_ct.init({
    phieuNhapId: { type: DataTypes.INTEGER, allowNull: false },
    hoatChatId: { type: DataTypes.INTEGER, allowNull: false },
    maSoTheKho: DataTypes.STRING,
    casCode: DataTypes.STRING,
    soLo: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
    quyCach: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
    soKiemSoat: DataTypes.STRING,
    hanDung: DataTypes.STRING,
    donViTinh: DataTypes.STRING,
    soLuong: { type: DataTypes.DECIMAL(18, 4), allowNull: false },
    donGia: { type: DataTypes.DECIMAL(18, 4), defaultValue: 0 },
    thanhTien: { type: DataTypes.DECIMAL(18, 4), defaultValue: 0 },
    ngayMoNap: DataTypes.DATEONLY,
    phanLoai: DataTypes.STRING,
    viTriLuuTru: DataTypes.STRING,
    fileChungTu1: DataTypes.STRING,
    fileChungTu2: DataTypes.STRING,
    fileChungTu3: DataTypes.STRING,
    fileChungTu4: DataTypes.STRING,
    fileChungTu5: DataTypes.STRING,
    ghiChu: DataTypes.TEXT,
  }, {
    sequelize,
    modelName: 'qc_phieu_nhap_hoachat_ct',
    indexes: [
      {
        unique: true,
        fields: ['phieuNhapId', 'hoatChatId', 'soLo', 'quyCach'],
        name: 'uq_qc_nhap_hc_ct_phieu_lo_quycach',
      },
    ],
  });
  return qc_phieu_nhap_hoachat_ct;
};