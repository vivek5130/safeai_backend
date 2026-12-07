import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Service = sequelize?.define('Service', {
  name: { type: DataTypes.STRING(80), primaryKey: true, allowNull: false },
  region: { type: DataTypes.STRING(80), allowNull: false }
}, { tableName: 'services', timestamps: false, underscored: true });
