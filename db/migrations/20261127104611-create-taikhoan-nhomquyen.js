'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('taikhoan_nhomquyens', {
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
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
    await queryInterface.addIndex('taikhoan_nhomquyens', ['MATK', 'nhomQuyenId'], {
      unique: true,
      name: 'uq_taikhoan_nhomquyen'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('taikhoan_nhomquyens');
  }
};