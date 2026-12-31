'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_kho_hoatchats', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      tenHoaChat: {
        type: Sequelize.STRING
      },
      congThucHoaHoc: {
        type: Sequelize.STRING
      },
      maSoTheKho: {
        type: Sequelize.STRING
      },
      casCode: {
        type: Sequelize.STRING
      },
      soLo: {
        type: Sequelize.STRING
      },
      soKiemSoat: {
        type: Sequelize.STRING
      },
      maHoaChat: {
        type: Sequelize.STRING
      },
      nsx: {
        type: Sequelize.STRING
      },
      quyCach: {
        type: Sequelize.STRING
      },
      hanDung: {
        type: Sequelize.STRING
      },
      ngayNhan: {
        type: Sequelize.DATEONLY
      },
      soLuongNhapKho: {
        type: Sequelize.DECIMAL
      },
      tonKho: {
        type: Sequelize.DECIMAL
      },
      ngayMoNap: {
        type: Sequelize.DATEONLY
      },
      ghiChu: {
        type: Sequelize.TEXT
      },
      phanLoai: {
        type: Sequelize.STRING
      },
      viTriLuuTru: {
        type: Sequelize.STRING
      },
      // 5 cột lưu file chứng từ
      fileChungTu1: {
        type: Sequelize.STRING
      },
      fileChungTu2: {
        type: Sequelize.STRING
      },
      fileChungTu3: {
        type: Sequelize.STRING
      },
      fileChungTu4: {
        type: Sequelize.STRING
      },
      fileChungTu5: {
        type: Sequelize.STRING
      },
      // Người chỉnh sửa cuối
      nguoiChinhSuaCuoi: {
        type: Sequelize.STRING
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
    await queryInterface.dropTable('qc_kho_hoatchats');
  }
};