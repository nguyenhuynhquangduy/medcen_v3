'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class TonKho extends Model {
    static associate(models) {
      TonKho.belongsTo(models.Kho, { foreignKey: 'khoId', as: 'kho' });
      TonKho.belongsTo(models.ThietBi, { foreignKey: 'thietBiId', as: 'thietBi' });
    }
  }

  TonKho.init(
    {
      khoId: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      thietBiId: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      soLuongTon: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
      }
    },
    {
      sequelize,
      modelName: 'TonKho',
      tableName: 'TonKhos',
      indexes: [
        {
          unique: true,
          fields: ['khoId', 'thietBiId'],
          name: 'ton_kho_kho_thiet_bi_unique'
        }
      ]
    }
  );

  return TonKho;
};
