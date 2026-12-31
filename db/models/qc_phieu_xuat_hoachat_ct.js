'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class qc_phieu_xuat_hoachat_ct extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      qc_phieu_xuat_hoachat_ct.belongsTo(models.qc_phieu_xuat_hoachat, {
        foreignKey: 'phieuXuatId',
        as: 'phieuXuat',
      });
      qc_phieu_xuat_hoachat_ct.belongsTo(models.qc_kho_hoatchat, {
        foreignKey: 'hoatChatId',
        as: 'hoatChat',
      });
    }
  }
  qc_phieu_xuat_hoachat_ct.init({
    phieuXuatId: { type: DataTypes.INTEGER, allowNull: false },
    hoatChatId: { type: DataTypes.INTEGER, allowNull: false },
    maSoTheKho: DataTypes.STRING,
    casCode: DataTypes.STRING,
    soLo: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
    quyCach: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
    soKiemSoat: DataTypes.STRING,
    hanDung: DataTypes.STRING,
    donViTinh: DataTypes.STRING,
    soLuong: { type: DataTypes.DECIMAL(18, 4), allowNull: false },
    viTriLuuTru: DataTypes.STRING,
    fileChungTu1: DataTypes.TEXT,
    fileChungTu2: DataTypes.TEXT,
    fileChungTu3: DataTypes.TEXT,
    fileChungTu4: DataTypes.TEXT,
    fileChungTu5: DataTypes.TEXT,
    ghiChu: DataTypes.TEXT,
  }, {
    sequelize,
    modelName: 'qc_phieu_xuat_hoachat_ct',
    indexes: [
      {
        fields: ['phieuXuatId', 'hoatChatId', 'soLo', 'quyCach'],
        name: 'idx_qc_xuat_hc_ct_phieu_lo_quycach',
      },
    ],
  });
  return qc_phieu_xuat_hoachat_ct;
};