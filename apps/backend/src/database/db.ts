import { drizzle, MySql2Database } from 'drizzle-orm/mysql2';
import { createPool, Pool } from 'mysql2/promise';
import * as schema from './schema';

export type Database = MySql2Database<typeof schema>;

export function createDatabase() {
  const pool: Pool = createPool({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'bva_att',
    password: process.env.DB_PASSWORD ?? 'bva_password',
    database: process.env.DB_NAME ?? 'bva_attendance',
    connectionLimit: 10,
    timezone: 'Z',
    dateStrings: false,
    enableKeepAlive: true,
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  });
  const db: Database = drizzle(pool, { schema, mode: 'default' });
  return { db, pool };
}
