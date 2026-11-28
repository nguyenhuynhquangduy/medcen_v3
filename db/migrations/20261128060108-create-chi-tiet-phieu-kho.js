'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('ChiTietPhieuKhos', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      phieuKhoId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'PhieuKhos', key: 'id' },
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
      soLuong: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1
      },
      donGia: {
        type: Sequelize.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      thanhTien: {
        type: Sequelize.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      danhSachSeri: {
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

    await queryInterface.addIndex('ChiTietPhieuKhos', ['phieuKhoId']);
    await queryInterface.addIndex('ChiTietPhieuKhos', ['thietBiId']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('ChiTietPhieuKhos');
  }
};
