import { app } from './app.js';
import { env } from './config/env.js';
import { sequelize } from './config/database.js';
import './models/index.js';

if (!sequelize) throw new Error('SUPABASE_DB_URL is required. Copy .env.example to .env and configure it.');
await sequelize.authenticate();
await sequelize.sync();
app.listen(env.PORT, () => console.log(`SafeAI API listening on http://localhost:${env.PORT}`));
