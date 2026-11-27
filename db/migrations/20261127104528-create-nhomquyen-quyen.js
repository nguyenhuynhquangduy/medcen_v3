'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('nhomquyen_quyens', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      nhomQuyenId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'nhomquyens',
          key: 'id'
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
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
    await queryInterface.addIndex('nhomquyen_quyens', ['nhomQuyenId', 'quyenId'], {
      unique: true,
      name: 'uq_nhomquyen_quyen'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('nhomquyen_quyens');
  }
};