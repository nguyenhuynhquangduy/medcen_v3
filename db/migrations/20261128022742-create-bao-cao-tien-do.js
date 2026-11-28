'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('baoCaoTienDos', {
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
      thanhVienDuAnId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'thanhVienDuAns',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      nguoiTaoId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'taikhoans',
          key: 'MATK'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      loaiBaoCao: {
        type: Sequelize.STRING
      },
      phanTramHoanThanh: {
        type: Sequelize.INTEGER
      },
      noiDung: {
        type: Sequelize.TEXT
      },
      vuongMac: {
        type: Sequelize.TEXT
      },
      tepMinhChung: {
        type: Sequelize.TEXT
      },
      isLocked: {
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
    await queryInterface.addIndex('baoCaoTienDos', ['duAnId'], {
      name: 'idx_baocaotiendo_duan'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('baoCaoTienDos');
  }
};