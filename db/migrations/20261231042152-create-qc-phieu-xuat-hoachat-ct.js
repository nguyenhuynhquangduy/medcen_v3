'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_phieu_xuat_hoachat_cts', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      phieuXuatId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'qc_phieu_xuat_hoachats', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      hoatChatId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'qc_kho_hoatchats', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      maSoTheKho: {
        type: Sequelize.STRING
      },
      casCode: {
        type: Sequelize.STRING
      },
      soLo: {
        type: Sequelize.STRING(100),
        allowNull: false,
        defaultValue: ''
      },
      quyCach: {
        type: Sequelize.STRING(100),
        allowNull: false,
        defaultValue: ''
      },
      soKiemSoat: {
        type: Sequelize.STRING
      },
      hanDung: {
        type: Sequelize.STRING
      },
      donViTinh: {
        type: Sequelize.STRING
      },
      soLuong: {
        type: Sequelize.DECIMAL
      },
      viTriLuuTru: {
        type: Sequelize.STRING
      },
      ghiChu: {
        type: Sequelize.TEXT
      },
      fileChungTu1: {
        type: Sequelize.STRING
      },
      fileChungTu2: {
        type: Sequelize.STRING
      },
      fileChungTu3: {
        type: Sequelize.STRING
      },
      fileChungTu4: {
        type: Sequelize.STRING
      },
      fileChungTu5: {
        type: Sequelize.STRING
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
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('qc_phieu_xuat_hoachat_cts');
  }
};