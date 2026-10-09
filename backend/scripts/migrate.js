require('dotenv').config();
const connectDB = require('../config/db');
const sequelize = connectDB.sequelize;

// Import all models to register them with Sequelize
const User = require('../models/User');
const CollegeProfile = require('../models/CollegeProfile');
const StudentProfile = require('../models/StudentProfile');
const CompanyProfile = require('../models/CompanyProfile');
const Course = require('../models/Course');
const Assessment = require('../models/Assessment');
const Dispute = require('../models/Dispute');
const Interview = require('../models/Interview');

const runMigrations = async () => {
  try {
    console.log('Connecting to PostgreSQL database for migration...');
    await sequelize.authenticate();
    console.log('Connected successfully!');
    
    console.log('Running migrations (syncing schema)...');
    // force: true drops existing tables and recreates them
    await sequelize.sync({ force: true });
    
    console.log('Migrations executed successfully. Database schema is up to date!');
    process.exit(0);
  } catch (error) {
    console.error('Error executing migrations:', error.message);
    process.exit(1);
  }
};

runMigrations();
