import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sequelize } from '../src/config/database.js';
import { Service, UsageRecord } from '../src/models/index.js';
import { cleanUsageRows } from '../src/services/dataCleaning.js';

if (!sequelize) throw new Error('SUPABASE_DB_URL is required to seed the database');
const here = path.dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(await fs.readFile(path.join(here, '../service-usage.json'), 'utf8'));
const { rows, rejected } = cleanUsageRows(source);
await sequelize.authenticate();
await sequelize.sync();
await sequelize.transaction(async (transaction) => {
  const serviceMap = new Map();
  for (const row of rows) serviceMap.set(row.serviceName, { name: row.serviceName, region: row.region });
  await Service.bulkCreate([...serviceMap.values()], { updateOnDuplicate: ['region'], transaction });
  await UsageRecord.bulkCreate(rows, {
    updateOnDuplicate: ['requests', 'errors', 'p95Ms', 'costUsd'],
    transaction
  });
});
console.log(`Loaded ${rows.length} cleaned rows; skipped ${rejected.length} invalid rows.`);
if (rejected.length) console.log(JSON.stringify(rejected));
await sequelize.close();
