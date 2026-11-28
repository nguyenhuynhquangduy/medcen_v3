'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('PhieuKhos', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      maPhieu: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true
      },
      loaiPhieu: {
        type: Sequelize.ENUM('TON_DAU_KY', 'NHAP_MUA', 'XUAT_BAN', 'CHUYEN_KHO'),
        allowNull: false
      },
      ngayChungTu: {
        type: Sequelize.DATEONLY,
        allowNull: false
      },
      soHoaDon: {
        type: Sequelize.STRING(100),
        allowNull: true
      },
      ngayHoaDon: {
        type: Sequelize.DATEONLY,
        allowNull: true
      },
      khoNguonId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'Khos', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      khoDichId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'Khos', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      nhaCungCapId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'NhaCungCaps', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      khachHangId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'KhachHangs', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      trangThaiHoaDon: {
        type: Sequelize.ENUM('DU', 'THIEU', 'KHONG_CO'),
        allowNull: false,
        defaultValue: 'KHONG_CO'
      },
      trangThaiBBBG: {
        type: Sequelize.ENUM('DU', 'THIEU', 'KHONG_CO'),
        allowNull: false,
        defaultValue: 'KHONG_CO'
      },
      tongTien: {
        type: Sequelize.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0
      },
      ghiChu: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      trangThaiPhieu: {
        type: Sequelize.ENUM('NHAP_NHAP', 'DA_CHOT', 'DA_HUY'),
        allowNull: false,
        defaultValue: 'NHAP_NHAP'
      },
      nguoiTaoId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'taikhoans', key: 'MATK' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      nguoiChotId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'taikhoans', key: 'MATK' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      ngayChot: {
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

    await queryInterface.addIndex('PhieuKhos', ['loaiPhieu', 'trangThaiPhieu']);
    await queryInterface.addIndex('PhieuKhos', ['ngayChungTu']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('PhieuKhos');
  }
};
