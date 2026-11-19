
const path = require('node:path');
const { Umzug, SequelizeStorage } = require('umzug');

const db = require('../db/models');

const queryInterface = db.sequelize.getQueryInterface();

const umzug = new Umzug({
    migrations: {
        glob: path.resolve(__dirname, '../db/migrations/*.js').replace(/\\/g, '/'),

        resolve: ({ name, path: migrationPath }) => {
            const migration = require(migrationPath);

            return {
                name,
                up: () => migration.up(queryInterface, db.Sequelize),
                down: () => migration.down(queryInterface, db.Sequelize)
            };
        }
    },

    context: queryInterface,

    storage: new SequelizeStorage({
        sequelize: db.sequelize
    }),

    logger: console
});
if (require.main === module) {
    umzug.runAsCLI();
}
module.exports = umzug;
//  node .\utils\check_umzug.js pending
// node .\utils\check_umzug.js  executed