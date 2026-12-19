import { drizzle, MySql2Database } from 'drizzle-orm/mysql2';
import { createPool, Pool } from 'mysql2/promise';
import * as schema from '../../src/database/schema';
import { env } from './config';

export type Database = MySql2Database<typeof schema>;

export const pool: Pool = createPool({
  host: env('DB_HOST', 'localhost'),
  port: Number(env('DB_PORT', '3306')),
  user: env('DB_USER', process.env.NODE_ENV === 'production' ? '' : 'bva_att'),
  password: env('DB_PASSWORD', process.env.NODE_ENV === 'production' ? '' : 'bva_password'),
  database: env('DB_NAME', 'bva_attendance'),
  connectionLimit: 10,
  timezone: 'Z',
  dateStrings: false,
  enableKeepAlive: true,
  allowPublicKeyRetrieval: env('DB_ALLOW_PUBLIC_KEY_RETRIEVAL', 'false') === 'true',
});

export const db: Database = drizzle(pool, { schema, mode: 'default' });
