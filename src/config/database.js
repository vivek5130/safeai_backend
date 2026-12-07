import pg from 'pg';
import { Sequelize } from 'sequelize';
import { env } from './env.js';

export const sequelize = env.SUPABASE_DB_URL
  ? new Sequelize(env.SUPABASE_DB_URL, {
      dialect: 'postgres',
      dialectModule: pg,
      logging: false,
      dialectOptions: env.DB_SSL === 'true' ? { ssl: { require: true, rejectUnauthorized: false } } : {}
    })
  : null;
