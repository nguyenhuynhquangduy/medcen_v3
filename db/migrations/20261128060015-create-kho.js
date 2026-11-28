'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Khos', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      maKho: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true
      },
      tenKho: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      diaChi: {
        type: Sequelize.STRING(500),
        allowNull: true
      },
      trangThai: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true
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
    await queryInterface.dropTable('Khos');
  }
};
