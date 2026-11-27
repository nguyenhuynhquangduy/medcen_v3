'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('phongbans', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      MAPB: {
        type: Sequelize.STRING
      },
      tenPhongBan: {
        type: Sequelize.STRING
      },
      moTa: {
        type: Sequelize.STRING
      },
      phoPhong: {
        type: Sequelize.STRING
      },
      MAPP: {
        type: Sequelize.INTEGER
      },
      truongPhong: {
        type: Sequelize.STRING
      },
      MATP: {
        type: Sequelize.INTEGER
      },
      isDelete: {
        type: Sequelize.BOOLEAN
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
    await queryInterface.dropTable('phongbans');
  }
};