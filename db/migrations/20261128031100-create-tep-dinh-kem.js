'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('tepDinhKems', {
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
      baoCaoTienDoId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'baoCaoTienDos',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      nguoiTaiLenId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'taikhoans',
          key: 'MATK'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      tenGoc: {
        type: Sequelize.STRING,
        allowNull: false
      },
      tenLuuTru: {
        type: Sequelize.STRING,
        allowNull: false
      },
      duongDan: {
        type: Sequelize.STRING,
        allowNull: false
      },
      mimeType: {
        type: Sequelize.STRING,
        allowNull: false
      },
      kichThuoc: {
        type: Sequelize.INTEGER,
        allowNull: false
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

    await queryInterface.addIndex('tepDinhKems', ['duAnId'], {
      name: 'idx_tepdinhkem_duan'
    });
    await queryInterface.addIndex('tepDinhKems', ['baoCaoTienDoId'], {
      name: 'idx_tepdinhkem_baocao'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('tepDinhKems');
  }
};
