'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_phieu_nhap_hoachats', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      soPhieu: {
        type: Sequelize.STRING
      },
      ngayNhap: {
        type: Sequelize.DATEONLY
      },
      nhaCungCap: {
        type: Sequelize.STRING
      },
      soHoaDon: {
        type: Sequelize.STRING
      },
      soChungTu: {
        type: Sequelize.STRING
      },
      nguoiGiao: {
        type: Sequelize.STRING
      },
      nguoiNhan: {
        type: Sequelize.STRING
      },
      trangThai: {
        type: Sequelize.STRING
      },
      ghiChu: {
        type: Sequelize.TEXT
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
    await queryInterface.dropTable('qc_phieu_nhap_hoachats');
  }
};