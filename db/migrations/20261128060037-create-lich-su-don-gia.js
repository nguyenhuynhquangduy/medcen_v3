'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('LichSuDonGia', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      thietBiId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'ThietBis', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      loaiGia: {
        type: Sequelize.ENUM('NHAP', 'BAN'),
        allowNull: false
      },
      giaCu: {
        type: Sequelize.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      giaMoi: {
        type: Sequelize.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      ngayApDung: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      nguoiSuaId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'taikhoans', key: 'MATK' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      lyDo: {
        type: Sequelize.TEXT,
        allowNull: true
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

    await queryInterface.addIndex('LichSuDonGia', ['thietBiId', 'loaiGia']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('LichSuDonGia');
  }
};
