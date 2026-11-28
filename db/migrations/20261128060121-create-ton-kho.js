'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('TonKhos', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      khoId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Khos', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      thietBiId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'ThietBis', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      soLuongTon: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    await queryInterface.addIndex('TonKhos', ['khoId', 'thietBiId'], {
      unique: true,
      name: 'ton_kho_kho_thiet_bi_unique'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('TonKhos');
  }
};
