const { Sequelize } = require('sequelize');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.POSTGRESQL_URI,
});

const sequelize = new Sequelize(process.env.POSTGRESQL_URI || 'postgres://localhost:5432/pragati', {
  dialect: 'postgres',
  logging: false,
});

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL Connected via Sequelize...');
  } catch (error) {
    console.error(`Database Connection Error: ${error.message}`);
    process.exit(1);
  }
};

connectDB.sequelize = sequelize;
connectDB.pool = pool;

module.exports = connectDB;
module.exports.sequelize = sequelize;
module.exports.pool = pool;

