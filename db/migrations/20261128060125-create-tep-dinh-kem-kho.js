'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('TepDinhKemKhos', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      loaiDoiTuong: {
        type: Sequelize.ENUM('PHIEU_KHO', 'THIET_BI', 'NCC'),
        allowNull: false
      },
      doiTuongId: {
        type: Sequelize.INTEGER,
        allowNull: false
      },
      loaiFile: {
        type: Sequelize.ENUM('HOA_DON', 'BBBG', 'ANH_SERI', 'KHAC'),
        allowNull: false,
        defaultValue: 'KHAC'
      },
      tenFileGoc: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      tenFileLuu: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      duongDan: {
        type: Sequelize.STRING(500),
        allowNull: false
      },
      mimeType: {
        type: Sequelize.STRING(150),
        allowNull: true
      },
      dungLuong: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0
      },
      nguoiTaiLenId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'taikhoans', key: 'MATK' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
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

    await queryInterface.addIndex('TepDinhKemKhos', ['loaiDoiTuong', 'doiTuongId']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('TepDinhKemKhos');
  }
};
