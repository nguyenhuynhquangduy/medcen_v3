'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('duAns', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      maDuAn: {
        type: Sequelize.STRING
      },
      tenDuAn: {
        type: Sequelize.STRING
      },
      moTa: {
        type: Sequelize.TEXT
      },
      mucDoUuTien: {
        type: Sequelize.STRING
      },
      trangThai: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'ASSIGNED'
      },
      ngayBatDau: {
        type: Sequelize.DATE
      },
      hanChot: {
        type: Sequelize.DATE
      },
      nguoiTaoId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'taikhoans',
          key: 'MATK'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      nguoiChotId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'taikhoans',
          key: 'MATK'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      ngayChot: {
        type: Sequelize.DATE
      },
      lyDoHuy: {
        type: Sequelize.TEXT
      },
      tepDinhKem: {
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
    await queryInterface.dropTable('duAns');
  }
};