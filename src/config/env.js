import { existsSync } from 'node:fs';
import { config } from 'dotenv';
import { z } from 'zod';

const envPath = existsSync('.env') ? '.env' : ',env';
config({ path: envPath, quiet: true });

const envSchema = z.object({
  SUPABASE_DB_URL: z.string().url().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DB_SSL: z.enum(['true', 'false']).default('true')
});

export const env = envSchema.parse(process.env);
