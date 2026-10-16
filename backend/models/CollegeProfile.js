import SequelizePkg from 'sequelize';
const { DataTypes } = SequelizePkg;
const sequelize = { define: () => ({ hasMany: () => {}, belongsTo: () => {}, prototype: {} }) };
import User from './User.js';

const CollegeProfile = sequelize.define('CollegeProfile', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  collegeName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  studentRoster: {
    type: DataTypes.JSONB,
    defaultValue: [],
  },
}, {
  tableName: 'college_profiles',
  timestamps: true,
});

// Compatibility layer for _id
Object.defineProperty(CollegeProfile.prototype, '_id', {
  get() {
    return this.id;
  }
});

// Define association
CollegeProfile.belongsTo(User, { foreignKey: 'userId', as: 'user' });

export default CollegeProfile;
