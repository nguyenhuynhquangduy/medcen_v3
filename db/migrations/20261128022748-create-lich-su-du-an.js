'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('lichSuDuAns', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      duAnId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'duAns',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      nguoiThaoTacId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'taikhoans',
          key: 'MATK'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      hanhDong: {
        type: Sequelize.STRING
      },
      duLieuCu: {
        type: Sequelize.TEXT
      },
      duLieuMoi: {
        type: Sequelize.TEXT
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
    await queryInterface.addIndex('lichSuDuAns', ['duAnId'], {
      name: 'idx_lichsuduan_duan'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('lichSuDuAns');
  }
};