'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('taikhoans', 'failedLoginAttempts', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0
    });
    await queryInterface.addColumn('taikhoans', 'failedLoginHistory', {
      type: Sequelize.TEXT,
      allowNull: true
    });
    await queryInterface.addColumn('taikhoans', 'lockedUntil', {
      type: Sequelize.DATE,
      allowNull: true
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('taikhoans', 'lockedUntil');
    await queryInterface.removeColumn('taikhoans', 'failedLoginHistory');
    await queryInterface.removeColumn('taikhoans', 'failedLoginAttempts');
  }
};
