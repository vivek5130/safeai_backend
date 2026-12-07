import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Service } from './Service.js';

export const UsageRecord = sequelize?.define('UsageRecord', {
  id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  serviceName: { type: DataTypes.STRING(80), allowNull: false, field: 'service_name' },
  region: { type: DataTypes.STRING(80), allowNull: false },
  requests: { type: DataTypes.BIGINT, allowNull: false },
  errors: { type: DataTypes.BIGINT, allowNull: false },
  p95Ms: { type: DataTypes.DOUBLE, allowNull: true, field: 'p95_ms' },
  costUsd: { type: DataTypes.DECIMAL(12, 2), allowNull: true, field: 'cost_usd' }
}, {
  tableName: 'usage_records',
  timestamps: false,
  underscored: true,
  indexes: [{ unique: true, fields: ['date', 'service_name', 'region'] }]
});

if (UsageRecord && Service) UsageRecord.belongsTo(Service, { foreignKey: 'serviceName', targetKey: 'name', as: 'service', constraints: false });
