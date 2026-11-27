'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('taikhoan_quyens', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      MATK: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'taikhoans',
          key: 'MATK'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      quyenId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'quyens',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      coTheTao: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      coTheXem: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      coTheSua: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      coTheXoa: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      capNhatLanCuoi: {
        type: Sequelize.DATE,
        allowNull: true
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
    await queryInterface.addIndex('taikhoan_quyens', ['MATK', 'quyenId'], {
      unique: true,
      name: 'uq_taikhoan_quyen'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('taikhoan_quyens');
  }
};