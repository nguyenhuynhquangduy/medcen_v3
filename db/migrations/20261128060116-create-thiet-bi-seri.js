'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('ThietBiSeris', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      soSeri: {
        type: Sequelize.STRING(100),
        allowNull: false,
        unique: true
      },
      thietBiId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'ThietBis', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      khoHienTaiId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'Khos', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      trangThai: {
        type: Sequelize.ENUM('TRONG_KHO', 'DA_XUAT_KHACH', 'DANG_CHUYEN_KHO', 'BAO_HANH'),
        allowNull: false,
        defaultValue: 'TRONG_KHO'
      },
      phieuNhapId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'PhieuKhos', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      phieuXuatId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'PhieuKhos', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      khachHangId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'KhachHangs', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      ghiChu: {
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

    await queryInterface.addIndex('ThietBiSeris', ['thietBiId', 'khoHienTaiId', 'trangThai']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('ThietBiSeris');
  }
};
