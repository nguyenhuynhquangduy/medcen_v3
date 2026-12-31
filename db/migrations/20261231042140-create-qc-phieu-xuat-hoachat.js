'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_phieu_xuat_hoachats', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      soPhieu: {
        type: Sequelize.STRING
      },
      ngayXuat: {
        type: Sequelize.DATEONLY
      },
      loaiXuat: {
        type: Sequelize.STRING
      },
      boPhanNhan: {
        type: Sequelize.STRING
      },
      nguoiNhan: {
        type: Sequelize.STRING
      },
      nguoiXuat: {
        type: Sequelize.STRING
      },
      lyDoXuat: {
        type: Sequelize.TEXT
      },
      trangThai: {
        type: Sequelize.STRING
      },
      ghiChu: {
        type: Sequelize.TEXT
      },

      nguoiChinhSuaCuoi: {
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
    await queryInterface.dropTable('qc_phieu_xuat_hoachats');
  }
};