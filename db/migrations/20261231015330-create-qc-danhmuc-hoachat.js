'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_danhmuc_hoachats', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      tenHoaChat: {
        type: Sequelize.STRING
      },
      congThucHoaHoc: {
        type: Sequelize.STRING
      },
      maSoTheKho: {
        type: Sequelize.STRING
      },
      Cas: {
        type: Sequelize.STRING
      },
      Code: {
        type: Sequelize.STRING
      },
      ghiChu: {
        type: Sequelize.TEXT
      },
      capNhatLanCuoi: {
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
    await queryInterface.dropTable('qc_danhmuc_hoachats');
  }
};