'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('thanhVienDuAns', {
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
      nguoiDungId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'taikhoans',
          key: 'MATK'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      vaiTro: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'NHAN_VIEN'
      },
      trangThaiCaNhan: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'ASSIGNED'
      },
      tienDoHienTai: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0
      },
      ngayNopHoanTat: {
        type: Sequelize.DATE
      },
      nguoiDuyetId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'taikhoans',
          key: 'MATK'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      ngayDuyet: {
        type: Sequelize.DATE
      },
      lyDoTraVe: {
        type: Sequelize.TEXT
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true
      },
      ngayGoBo: {
        type: Sequelize.DATE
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
    await queryInterface.addIndex('thanhVienDuAns', ['duAnId', 'nguoiDungId'], {
      name: 'idx_thanhvienduan_duan_nguoidung'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('thanhVienDuAns');
  }
};