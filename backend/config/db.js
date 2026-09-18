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
    console.warn(`Database Connection Warning: ${error.message}`);
    console.warn('Backend is running in fallback/mock development mode.');
  }
};

connectDB.sequelize = sequelize;
connectDB.pool = pool;

module.exports = connectDB;
module.exports.sequelize = sequelize;
module.exports.pool = pool;

