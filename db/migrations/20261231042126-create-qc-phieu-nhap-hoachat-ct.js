'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_phieu_nhap_hoachat_cts', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      phieuNhapId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'qc_phieu_nhap_hoachats', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      hoatChatId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'qc_kho_hoatchats', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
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
      quyCach: {
        type: Sequelize.STRING
      },
      soKiemSoat: {
        type: Sequelize.STRING
      },
      hanDung: {
        type: Sequelize.STRING
      },
      donViTinh: {
        type: Sequelize.STRING
      },
      soLuong: {
        type: Sequelize.DECIMAL
      },
      donGia: {
        type: Sequelize.DECIMAL
      },
      thanhTien: {
        type: Sequelize.DECIMAL
      },
      phanLoai: {
        type: Sequelize.STRING
      },
      viTriLuuTru: {
        type: Sequelize.STRING
      },
      ngayMoNap: {
        type: Sequelize.DATEONLY,
      },
      ghiChu: {
        type: Sequelize.TEXT
      },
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
    // Cùng phiếu + cùng hóa chất + cùng lô + cùng quy cách -> 1 dòng để BE cộng dồn
    // Khác quy cách -> dòng riêng
    await queryInterface.addIndex(
      'qc_phieu_nhap_hoachat_cts',
      ['phieuNhapId', 'hoatChatId', 'soLo', 'quyCach'],
      { unique: true, name: 'uq_qc_nhap_hc_ct_phieu_lo_quycach' }
    );
    await queryInterface.addIndex('qc_phieu_nhap_hoachat_cts', ['hoatChatId']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('qc_phieu_nhap_hoachat_cts');
  }
};