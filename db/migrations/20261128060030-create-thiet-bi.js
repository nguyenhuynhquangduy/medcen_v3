'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('ThietBis', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      maTB: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true
      },
      tenTB: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      donViTinh: {
        type: Sequelize.STRING(50),
        allowNull: false,
        defaultValue: 'Cái'
      },
      quanLySeri: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      donGiaNhapMacDinh: {
        type: Sequelize.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      donGiaBanMacDinh: {
        type: Sequelize.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      moTa: {
        type: Sequelize.TEXT,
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
    await queryInterface.dropTable('ThietBis');
  }
};
