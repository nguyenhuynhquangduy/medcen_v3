'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('tepDinhKems', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      duAnId: {
        type: Sequelize.INTEGER
      },
      baoCaoTienDoId: {
        type: Sequelize.INTEGER
      },
      nguoiTaiLenId: {
        type: Sequelize.INTEGER
      },
      tenGoc: {
        type: Sequelize.STRING
      },
      tenLuuTru: {
        type: Sequelize.STRING
      },
      duongDan: {
        type: Sequelize.STRING
      },
      loaiFile: {
        type: Sequelize.STRING
      },
      kichThuoc: {
        type: Sequelize.INTEGER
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
    await queryInterface.dropTable('tepDinhKems');
  }
};