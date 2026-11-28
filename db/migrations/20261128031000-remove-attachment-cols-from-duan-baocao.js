'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const duAnTable = await queryInterface.describeTable('duAns');
    if (duAnTable.tepDinhKem) {
      await queryInterface.removeColumn('duAns', 'tepDinhKem');
    }

    const baoCaoTable = await queryInterface.describeTable('baoCaoTienDos');
    if (baoCaoTable.tepMinhChung) {
      await queryInterface.removeColumn('baoCaoTienDos', 'tepMinhChung');
    }
  },

  async down(queryInterface, Sequelize) {
    const duAnTable = await queryInterface.describeTable('duAns');
    if (!duAnTable.tepDinhKem) {
      await queryInterface.addColumn('duAns', 'tepDinhKem', {
        type: Sequelize.TEXT,
        allowNull: true
      });
    }

    const baoCaoTable = await queryInterface.describeTable('baoCaoTienDos');
    if (!baoCaoTable.tepMinhChung) {
      await queryInterface.addColumn('baoCaoTienDos', 'tepMinhChung', {
        type: Sequelize.TEXT,
        allowNull: true
      });
    }
  }
};
